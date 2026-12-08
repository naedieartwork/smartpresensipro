import { supabaseService } from './supabaseClient';
import { sidobeService } from './sidobeService';
import { settingsService } from './settingsService';
import { WorkerState, WaQueueItem, WorkerDelayMode } from '../types';

export interface WorkerLogEntry {
  id: string;
  timestamp: string;
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

type WorkerListener = (state: WorkerState, logs: WorkerLogEntry[]) => void;

function randomIntInclusive(min: number, max: number): number {
  const safeMin = Math.ceil(Math.min(min, max));
  const safeMax = Math.floor(Math.max(min, max));
  return Math.floor(Math.random() * (safeMax - safeMin + 1)) + safeMin;
}

function formatDurationHuman(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins <= 0) return `${secs} detik`;
  if (secs === 0) return `${mins} menit`;
  return `${mins} menit ${secs} detik`;
}

const MAX_CONSECUTIVE_FAILURES = 3;
const IDLE_QUEUE_POLL_INTERVAL_MS = 12000;

class QueueWorkerService {
  private state: WorkerState;
  private logs: WorkerLogEntry[] = [];
  private listeners: WorkerListener[] = [];
  private loopTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private countdownIntervalId: ReturnType<typeof setInterval> | null = null;
  private activeDelayCancel: (() => void) | null = null;
  private isProcessingStep: boolean = false;
  private isResumingDelay: boolean = false;

  constructor() {
    const antiSpam = settingsService.getSettings().waAntiSpam;
    const initialTarget = randomIntInclusive(
      antiSpam.cooldownBatchMin,
      antiSpam.cooldownBatchMax
    );

    this.state = {
      isRunning: true,
      isPaused: false,
      isAutoPaused: false,
      autoPauseReason: null,
      consecutiveFailures: 0,
      currentProcessingId: null,
      currentTypingTarget: null,
      countdownSeconds: 0,
      currentDelayTotalSeconds: 0,
      delayMode: 'idle',
      batchProcessedCount: 0,
      nextCooldownTarget: initialTarget,
      cooldownCount: 0,
      totalSent: 0,
      totalFailed: 0,
      lastRunTimestamp: null,
      lastLog: 'Worker siap dijalankan.',
    };

    this.addLog(
      'info',
      `Sistem Antrean Anti-Spam diinisialisasi (Validasi Nomor WA, Typing 2–4d, Random Jitter ${antiSpam.jitterMinSeconds}–${antiSpam.jitterMaxSeconds}d, Batch Cooldown 2–3m / ${initialTarget} pesan, Circuit Breaker ${MAX_CONSECUTIVE_FAILURES}x error).`
    );

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.wakeUpIfIdle(300);
        } else if (this.state.delayMode === 'idle' && !this.isProcessingStep && this.loopTimeoutId) {
          clearTimeout(this.loopTimeoutId);
          this.loopTimeoutId = null;
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('wa_queue_enqueued', () => {
        this.wakeUpIfIdle(250);
      });
    }

    this.start();
  }

  public wakeUpIfIdle(delayMs: number = 250) {
    if (
      !this.state.isRunning ||
      this.state.isPaused ||
      this.isProcessingStep ||
      this.isResumingDelay ||
      this.state.delayMode !== 'idle'
    ) {
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    this.scheduleNextStep(delayMs);
  }

  public subscribe(listener: WorkerListener): () => void {
    this.listeners.push(listener);
    listener({ ...this.state }, [...this.logs]);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn({ ...this.state }, [...this.logs]));
  }

  public getState(): WorkerState {
    return { ...this.state };
  }

  public getLogs(): WorkerLogEntry[] {
    return [...this.logs];
  }

  private addLog(type: WorkerLogEntry['type'], text: string) {
    const entry: WorkerLogEntry = {
      id: 'log-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 5),
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      type,
      text,
    };
    this.logs.unshift(entry);
    if (this.logs.length > 50) this.logs.pop();
    this.state.lastLog = text;
    this.notify();
  }

  private clearTimers() {
    if (this.loopTimeoutId) {
      clearTimeout(this.loopTimeoutId);
      this.loopTimeoutId = null;
    }
    if (this.countdownIntervalId) {
      clearInterval(this.countdownIntervalId);
      this.countdownIntervalId = null;
    }
    if (this.activeDelayCancel) {
      const cancel = this.activeDelayCancel;
      this.activeDelayCancel = null;
      cancel();
    }
  }

  public start() {
    if (!this.state.isRunning) {
      this.state.isRunning = true;
      this.state.isPaused = false;
      this.state.isAutoPaused = false;
      this.state.autoPauseReason = null;
      this.addLog('info', 'Worker diaktifkan.');
    }
    this.scheduleNextStep(500);
  }

  public pause() {
    this.state.isPaused = true;
    this.state.isAutoPaused = false;
    this.state.autoPauseReason = null;
    this.isResumingDelay = false;
    this.clearTimers();
    this.addLog('warning', 'Worker dijeda (Paused) oleh administrator.');
    this.notify();
  }

  public resume() {
    if (!this.state.isPaused && this.state.isRunning) {
      return;
    }
    const wasAutoPaused = this.state.isAutoPaused;
    this.state.isPaused = false;
    this.state.isAutoPaused = false;
    this.state.autoPauseReason = null;
    this.state.consecutiveFailures = 0;
    this.state.isRunning = true;

    this.addLog(
      'info',
      wasAutoPaused
        ? 'Antrean dilanjutkan kembali oleh administrator (penghitung error beruntun direset).'
        : 'Worker dilanjutkan (Resumed).'
    );

    if (
      this.state.countdownSeconds > 0 &&
      this.state.delayMode !== 'idle' &&
      this.state.delayMode !== 'typing' &&
      !this.isProcessingStep &&
      !this.isResumingDelay
    ) {
      void this.resumeRemainingCountdown();
    } else {
      this.state.delayMode = 'idle';
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      this.state.currentTypingTarget = null;
      this.notify();
      this.scheduleNextStep(200);
    }
  }

  public togglePause() {
    if (this.state.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  private triggerAutoPause(lastErrorReason: string) {
    this.state.isPaused = true;
    this.state.isAutoPaused = true;
    this.state.autoPauseReason = lastErrorReason;
    this.state.delayMode = 'idle';
    this.state.countdownSeconds = 0;
    this.state.currentDelayTotalSeconds = 0;
    this.state.currentTypingTarget = null;
    this.isResumingDelay = false;
    this.clearTimers();
    this.addLog(
      'error',
      `[Circuit Breaker] Auto-Pause aktif setelah ${this.state.consecutiveFailures}x gagal beruntun (${lastErrorReason}). Klik "Lanjutkan Antrean" setelah koneksi/gateway normal.`
    );
    this.notify();
  }

  private async resumeRemainingCountdown() {
    const mode = this.state.delayMode;
    if (mode === 'idle' || mode === 'typing') {
      this.scheduleNextStep(150);
      return;
    }

    this.isResumingDelay = true;
    const remaining = this.state.countdownSeconds;
    const total = this.state.currentDelayTotalSeconds || remaining;

    const completed = await this.runCountdown(remaining, mode, total);
    this.isResumingDelay = false;

    if (!completed || this.state.isPaused || !this.state.isRunning) {
      return;
    }

    if (mode === 'cooldown') {
      this.completeCooldownCycle();
    }
    this.scheduleNextStep(150);
  }

  private scheduleNextStep(delayMs: number) {
    if (this.loopTimeoutId) {
      clearTimeout(this.loopTimeoutId);
      this.loopTimeoutId = null;
    }
    if (!this.state.isRunning || this.state.isPaused) return;
    if (typeof document !== 'undefined' && document.hidden && this.state.delayMode === 'idle') {
      return;
    }
    this.loopTimeoutId = setTimeout(() => {
      void this.processNextItem();
    }, delayMs);
  }

  private completeCooldownCycle() {
    const antiSpam = settingsService.getSettings().waAntiSpam;
    this.state.batchProcessedCount = 0;
    this.state.nextCooldownTarget = randomIntInclusive(
      antiSpam.cooldownBatchMin,
      antiSpam.cooldownBatchMax
    );
    this.addLog(
      'info',
      `[Cooldown Selesai] Siap melanjutkan gelombang baru (target istirahat berikutnya setelah ${this.state.nextCooldownTarget} pesan terkirim).`
    );
  }

  /**
   * Logika Utama Worker Anti-Spam Lanjutan:
   * 1. Ambil 1 baris antrean status 'pending' tertua dari Supabase
   * 2. Ubah status menjadi 'processing' agar tidak diambil ulang
   * 3. Cek validitas nomor WhatsApp sebelum mengirim (jika tidak terdaftar -> langsung tandai 'failed' & lanjut antrean berikutnya)
   * 4. Jalankan simulasi mengetik (typing indicator) acak 2–4 detik (dengan fallback aman)
   * 5. Kirim pesan via Sidobe WA Gateway
   * 6. Update status 'sent' / 'failed', pantau Circuit Breaker (3x error beruntun -> Auto-Pause)
   * 7. Terapkan Random Jitter (15–35 detik) atau Batch Cooldown (2–3 menit setiap 20–25 pesan terkirim)
   */
  private async processNextItem() {
    if (!this.state.isRunning || this.state.isPaused || this.isProcessingStep || this.isResumingDelay) {
      return;
    }

    if (typeof document !== 'undefined' && document.hidden && this.state.delayMode === 'idle') {
      return;
    }

    this.isProcessingStep = true;
    try {
      // 1. Cari 1 baris antrean tertua dengan status 'pending'
      const pendingItem: WaQueueItem | null = await supabaseService.getNextPendingQueueItem();

      if (!pendingItem) {
        this.state.currentProcessingId = null;
        this.state.currentTypingTarget = null;
        this.state.countdownSeconds = 0;
        this.state.currentDelayTotalSeconds = 0;
        this.state.delayMode = 'idle';
        this.notify();
        this.isProcessingStep = false;
        this.scheduleNextStep(IDLE_QUEUE_POLL_INTERVAL_MS);
        return;
      }

      // 2. Baris pending ditemukan -> tandai 'processing'
      this.state.currentProcessingId = pendingItem.id;
      this.state.currentTypingTarget = null;
      this.state.delayMode = 'idle';
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      this.state.lastRunTimestamp = new Date().toISOString();
      await supabaseService.updateQueueStatus(pendingItem.id, 'processing');
      this.addLog(
        'info',
        `[Validasi] Memeriksa nomor WA ${pendingItem.no_wa_tujuan} (${pendingItem.student_name || 'Wali Siswa'})...`
      );

      // 3. Pengecekan validitas nomor WhatsApp sebelum kirim
      const validation = await sidobeService.checkWhatsAppNumber(pendingItem.no_wa_tujuan);

      if (!this.state.isRunning || this.state.isPaused) {
        await supabaseService.updateQueueStatus(pendingItem.id, 'pending');
        this.state.currentProcessingId = null;
        this.isProcessingStep = false;
        this.notify();
        return;
      }

      if (!validation.isValid) {
        const invalidMsg = validation.reason || 'Nomor tidak terdaftar di WhatsApp';
        await supabaseService.updateQueueStatus(pendingItem.id, 'failed', invalidMsg);
        this.state.totalFailed += 1;
        this.state.currentProcessingId = null;
        this.isProcessingStep = false;
        this.addLog(
          'warning',
          `[Dilewati] ${pendingItem.no_wa_tujuan} ditandai gagal: ${invalidMsg}. Melanjutkan antrean berikutnya.`
        );
        this.scheduleNextStep(250);
        return;
      }

      // 4. Simulasi Mengetik (Typing Indicator) selama 2 hingga 4 detik secara acak
      const typingSeconds = randomIntInclusive(2, 4);
      this.state.currentTypingTarget = pendingItem.no_wa_tujuan;
      this.addLog(
        'info',
        `[Mengetik] Simulasi status mengetik ke ${pendingItem.no_wa_tujuan} selama ${typingSeconds} detik...`
      );

      // Panggil endpoint composing/typing secara non-blocking dengan fallback try-catch aman
      void sidobeService.sendTypingIndicator(pendingItem.no_wa_tujuan, typingSeconds * 1000);

      const completedTyping = await this.runCountdown(
        typingSeconds,
        'typing',
        typingSeconds
      );
      this.state.currentTypingTarget = null;

      if (!completedTyping || this.state.isPaused || !this.state.isRunning) {
        // Jika dijeda saat masih simulasi mengetik, kembalikan ke pending agar tidak hilang
        await supabaseService.updateQueueStatus(pendingItem.id, 'pending');
        this.state.currentProcessingId = null;
        this.isProcessingStep = false;
        this.notify();
        return;
      }

      // 5. Eksekusi pengiriman via Sidobe WA Gateway
      this.addLog(
        'info',
        `[Mengirim] Mengirim pesan ke ${pendingItem.no_wa_tujuan} (${pendingItem.student_name || 'Wali Siswa'})...`
      );
      const result = await sidobeService.sendMessage(
        pendingItem.no_wa_tujuan,
        pendingItem.isi_pesan
      );

      let wasSentSuccess = false;
      let triggeredAutoPause = false;

      if (result.success) {
        // 6a. Update status ke 'sent', reset penghitung error beruntun
        await supabaseService.updateQueueStatus(pendingItem.id, 'sent');
        this.state.totalSent += 1;
        this.state.batchProcessedCount += 1;
        this.state.consecutiveFailures = 0;
        this.state.isAutoPaused = false;
        this.state.autoPauseReason = null;
        wasSentSuccess = true;
        this.addLog(
          'success',
          `[Berhasil] WhatsApp terkirim ke ${pendingItem.no_wa_tujuan} (Gelombang ${this.state.batchProcessedCount}/${this.state.nextCooldownTarget}). Gateway: ${result.data?.gateway || 'Sidobe'}`
        );
      } else if (result.isUnregisteredNumber) {
        // 6b. Nomor terkonfirmasi tidak terdaftar di WhatsApp -> tandai failed tanpa memicu Circuit Breaker gateway
        const invalidMsg = result.error || 'Nomor tidak terdaftar di WhatsApp';
        await supabaseService.updateQueueStatus(pendingItem.id, 'failed', invalidMsg);
        this.state.totalFailed += 1;
        this.addLog(
          'warning',
          `[Dilewati] ${pendingItem.no_wa_tujuan}: ${invalidMsg}. Lanjut ke antrean berikutnya.`
        );
      } else {
        // 6c. Kegagalan gateway/koneksi -> catat failed & hitung Circuit Breaker
        const errorMsg = result.error || 'Gagal mengirim pesan via Sidobe';
        await supabaseService.updateQueueStatus(pendingItem.id, 'failed', errorMsg);
        this.state.totalFailed += 1;
        this.state.consecutiveFailures += 1;
        this.addLog(
          'error',
          `[Gagal ${this.state.consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES}] WhatsApp ke ${pendingItem.no_wa_tujuan}: ${errorMsg}`
        );

        if (this.state.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          triggeredAutoPause = true;
          this.state.currentProcessingId = null;
          this.isProcessingStep = false;
          this.triggerAutoPause(errorMsg);
        }
      }

      this.state.currentProcessingId = null;
      this.isProcessingStep = false;

      if (triggeredAutoPause || !this.state.isRunning || this.state.isPaused) {
        return;
      }

      // Jika gagal karena nomor tidak terdaftar saat sendMessage, langsung lanjut tanpa menunggu jitter panjang
      if (result.isUnregisteredNumber) {
        this.scheduleNextStep(250);
        return;
      }

      // 7. ATURAN ANTI-SPAM: Batch Cooldown (2–3 menit setiap 20–25 pesan berhasil) atau Random Jitter (15–35 detik)
      const antiSpam = settingsService.getSettings().waAntiSpam;

      if (wasSentSuccess && this.state.batchProcessedCount >= this.state.nextCooldownTarget) {
        const cooldownSeconds = randomIntInclusive(
          antiSpam.cooldownMinSeconds,
          antiSpam.cooldownMaxSeconds
        );
        this.state.cooldownCount += 1;
        this.addLog(
          'warning',
          `[Batch Cooldown #${this.state.cooldownCount}] ${this.state.batchProcessedCount} pesan berhasil terkirim pada gelombang ini. Istirahat otomatis ${formatDurationHuman(cooldownSeconds)} (${cooldownSeconds}d) untuk menjaga reputasi nomor...`
        );

        const completedCooldown = await this.runCountdown(
          cooldownSeconds,
          'cooldown',
          cooldownSeconds
        );
        if (!completedCooldown || this.state.isPaused || !this.state.isRunning) {
          return;
        }
        this.completeCooldownCycle();
      } else {
        const jitterSeconds = randomIntInclusive(
          antiSpam.jitterMinSeconds,
          antiSpam.jitterMaxSeconds
        );
        this.addLog(
          'info',
          `[Random Jitter] Menunggu jeda acak ${jitterSeconds} detik (rentang ${antiSpam.jitterMinSeconds}–${antiSpam.jitterMaxSeconds}d) sebelum antrean berikutnya...`
        );

        const completedJitter = await this.runCountdown(
          jitterSeconds,
          'jitter',
          jitterSeconds
        );
        if (!completedJitter || this.state.isPaused || !this.state.isRunning) {
          return;
        }
      }

      // Lanjut ke antrean berikutnya
      this.scheduleNextStep(150);
    } catch (err: unknown) {
      this.isProcessingStep = false;
      this.state.currentProcessingId = null;
      this.state.currentTypingTarget = null;
      this.state.delayMode = 'idle';
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      const msg = err instanceof Error ? err.message : String(err);
      this.state.consecutiveFailures += 1;
      this.addLog(
        'error',
        `[Worker Error ${this.state.consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES}] ${msg}`
      );
      if (this.state.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        this.triggerAutoPause(msg);
      } else {
        this.scheduleNextStep(5000);
      }
    }
  }

  /**
   * Menjalankan hitung mundur simulasi mengetik (typing), jeda acak (jitter), maupun istirahat berkala (cooldown).
   * Mengembalikan true jika selesai normal, atau false jika dijeda/dibatalkan.
   */
  private runCountdown(
    seconds: number,
    mode: Exclude<WorkerDelayMode, 'idle'>,
    totalSeconds: number = seconds
  ): Promise<boolean> {
    if (seconds <= 0) {
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      this.state.delayMode = 'idle';
      this.notify();
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      if (this.countdownIntervalId) {
        clearInterval(this.countdownIntervalId);
        this.countdownIntervalId = null;
      }
      if (this.activeDelayCancel) {
        this.activeDelayCancel();
        this.activeDelayCancel = null;
      }

      let settled = false;
      this.state.countdownSeconds = seconds;
      this.state.currentDelayTotalSeconds = Math.max(seconds, totalSeconds);
      this.state.delayMode = mode;
      this.notify();

      this.activeDelayCancel = () => {
        if (settled) return;
        settled = true;
        if (this.countdownIntervalId) {
          clearInterval(this.countdownIntervalId);
          this.countdownIntervalId = null;
        }
        resolve(false);
      };

      this.countdownIntervalId = setInterval(() => {
        if (settled || this.state.isPaused || !this.state.isRunning) {
          return;
        }

        this.state.countdownSeconds = Math.max(0, this.state.countdownSeconds - 1);
        this.notify();

        if (this.state.countdownSeconds <= 0) {
          settled = true;
          if (this.countdownIntervalId) {
            clearInterval(this.countdownIntervalId);
            this.countdownIntervalId = null;
          }
          this.activeDelayCancel = null;
          this.state.countdownSeconds = 0;
          this.state.currentDelayTotalSeconds = 0;
          this.state.delayMode = 'idle';
          this.notify();
          resolve(true);
        }
      }, 1000);
    });
  }

  public resetStats() {
    const antiSpam = settingsService.getSettings().waAntiSpam;
    this.state.totalSent = 0;
    this.state.totalFailed = 0;
    this.state.consecutiveFailures = 0;
    this.state.isAutoPaused = false;
    this.state.autoPauseReason = null;
    this.state.cooldownCount = 0;
    this.state.batchProcessedCount = 0;
    this.state.nextCooldownTarget = randomIntInclusive(
      antiSpam.cooldownBatchMin,
      antiSpam.cooldownBatchMax
    );
    this.notify();
  }
}

export const queueWorker = new QueueWorkerService();
