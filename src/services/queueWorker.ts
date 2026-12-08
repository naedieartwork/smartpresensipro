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
      currentProcessingId: null,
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
      `Sistem Antrean Anti-Spam diinisialisasi (Random Jitter ${antiSpam.jitterMinSeconds}–${antiSpam.jitterMaxSeconds}d, Batch Cooldown 2–3m / ${initialTarget} pesan).`
    );
    this.start();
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
      this.addLog('info', 'Worker diaktifkan.');
    }
    this.scheduleNextStep(500);
  }

  public pause() {
    this.state.isPaused = true;
    this.isResumingDelay = false;
    this.clearTimers();
    this.addLog('warning', 'Worker dijeda (Paused) oleh administrator.');
    this.notify();
  }

  public resume() {
    if (!this.state.isPaused && this.state.isRunning) {
      return;
    }
    this.state.isPaused = false;
    this.state.isRunning = true;
    this.addLog('info', 'Worker dilanjutkan (Resumed).');

    if (
      this.state.countdownSeconds > 0 &&
      this.state.delayMode !== 'idle' &&
      !this.isProcessingStep &&
      !this.isResumingDelay
    ) {
      void this.resumeRemainingCountdown();
    } else {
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

  private async resumeRemainingCountdown() {
    const mode = this.state.delayMode;
    if (mode === 'idle') {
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
    if (this.loopTimeoutId) clearTimeout(this.loopTimeoutId);
    if (!this.state.isRunning || this.state.isPaused) return;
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
   * Logika Utama Worker Anti-Spam:
   * 1. Ambil 1 baris antrean status 'pending' tertua dari Supabase
   * 2. Ubah status menjadi 'processing' agar tidak diambil ulang
   * 3. Kirim pesan via Sidobe WA Gateway
   * 4. Ubah status menjadi 'sent' atau 'failed' (pesan gagal tetap aman di DB untuk retry)
   * 5. Terapkan Random Jitter (15–35 detik) atau Batch Cooldown (2–3 menit setiap 20–25 pesan terkirim)
   */
  private async processNextItem() {
    if (!this.state.isRunning || this.state.isPaused || this.isProcessingStep || this.isResumingDelay) {
      return;
    }

    this.isProcessingStep = true;
    try {
      // 1. Cari 1 baris antrean tertua dengan status 'pending'
      const pendingItem: WaQueueItem | null = await supabaseService.getNextPendingQueueItem();

      if (!pendingItem) {
        // Antrean sedang kosong, jadwalkan polling ulang setelah 4 detik
        this.state.currentProcessingId = null;
        this.state.countdownSeconds = 0;
        this.state.currentDelayTotalSeconds = 0;
        this.state.delayMode = 'idle';
        this.notify();
        this.isProcessingStep = false;
        this.scheduleNextStep(4000);
        return;
      }

      // 2. Baris pending ditemukan -> tandai 'processing'
      this.state.currentProcessingId = pendingItem.id;
      this.state.delayMode = 'idle';
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      this.state.lastRunTimestamp = new Date().toISOString();
      await supabaseService.updateQueueStatus(pendingItem.id, 'processing');
      this.addLog(
        'info',
        `[Memproses] Mengirim pesan ke ${pendingItem.no_wa_tujuan} (${pendingItem.student_name || 'Wali Siswa'})...`
      );

      // 3. Eksekusi pengiriman via Sidobe WA Gateway
      const result = await sidobeService.sendMessage(
        pendingItem.no_wa_tujuan,
        pendingItem.isi_pesan
      );

      let wasSentSuccess = false;
      if (result.success) {
        // 4a. Update status ke 'sent' sebelum masuk jeda agar tidak tergandakan
        await supabaseService.updateQueueStatus(pendingItem.id, 'sent');
        this.state.totalSent += 1;
        this.state.batchProcessedCount += 1;
        wasSentSuccess = true;
        this.addLog(
          'success',
          `[Berhasil] WhatsApp terkirim ke ${pendingItem.no_wa_tujuan} (Gelombang ${this.state.batchProcessedCount}/${this.state.nextCooldownTarget}). Gateway: ${result.data?.gateway || 'Sidobe'}`
        );
      } else {
        // 4b. Update status ke 'failed' agar aman tercatat untuk mekanisme retry
        const errorMsg = result.error || 'Gagal mengirim pesan via Sidobe';
        await supabaseService.updateQueueStatus(pendingItem.id, 'failed', errorMsg);
        this.state.totalFailed += 1;
        this.addLog('error', `[Gagal] WhatsApp ke ${pendingItem.no_wa_tujuan}: ${errorMsg}`);
      }

      this.state.currentProcessingId = null;
      this.isProcessingStep = false;

      if (!this.state.isRunning || this.state.isPaused) {
        return;
      }

      // 5. ATURAN ANTI-SPAM: Batch Cooldown (2–3 menit setiap 20–25 pesan berhasil) atau Random Jitter (15–35 detik)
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
      this.state.delayMode = 'idle';
      this.state.countdownSeconds = 0;
      this.state.currentDelayTotalSeconds = 0;
      const msg = err instanceof Error ? err.message : String(err);
      this.addLog('error', `[Worker Error] ${msg}`);
      this.scheduleNextStep(5000);
    }
  }

  /**
   * Menjalankan hitung mundur jeda acak (jitter) maupun istirahat berkala (cooldown)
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
