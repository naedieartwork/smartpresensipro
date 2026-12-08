import { SidobeConfig } from '../types';

const STORAGE_KEY = 'school_presence_sidobe_config';

const DEFAULT_SIDOBE_API_URL = 'https://api.sidobe.com/wa/v1';

class SidobeService {
  private config: SidobeConfig = {
    apiUrl: DEFAULT_SIDOBE_API_URL,
    apiToken: (import.meta.env.VITE_SIDOBE_SECRET_KEY || '').trim(),
    senderPhone: '',
    simulateHttp: false,
  };

  constructor() {
    this.loadConfig();
  }

  private loadConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.config = {
          ...this.config,
          ...parsed,
          apiUrl: DEFAULT_SIDOBE_API_URL,
          apiToken:
            typeof parsed.apiToken === 'string'
              ? parsed.apiToken.trim()
              : (this.config.apiToken || '').trim(),
          simulateHttp: false,
        };
      }
    } catch {
      // Ignore
    }
  }

  public getConfig(): SidobeConfig {
    this.loadConfig();
    return { ...this.config };
  }

  public setConfig(newConfig: Partial<SidobeConfig>) {
    const cleanedToken =
      newConfig.apiToken !== undefined
        ? newConfig.apiToken.trim()
        : (this.config.apiToken || '').trim();

    this.config = {
      ...this.config,
      ...newConfig,
      apiUrl: DEFAULT_SIDOBE_API_URL,
      apiToken: cleanedToken,
      simulateHttp: false,
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
    } catch {
      // Ignore
    }
  }

  /**
   * Format nomor telepon ke format internasional E.164 standar WhatsApp Indonesia (+628xxx)
   */
  public sanitizePhoneNumber(phone: string): string {
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) {
      clean = '62' + clean.slice(1);
    } else if (!clean.startsWith('62')) {
      clean = '62' + clean;
    }
    if (!clean.startsWith('+')) {
      clean = '+' + clean;
    }
    return clean;
  }

  private isExplicitUnregisteredMessage(rawText: string): boolean {
    if (!rawText) return false;
    return /not\s*registered|not\s*on\s*whatsapp|tidak\s*terdaftar|unregistered|jid.*not\s*found|no\s*whatsapp\s*account/i.test(
      rawText
    );
  }

  /**
   * Pengecekan validitas nomor WhatsApp sebelum mengirim pesan.
   * Menggabungkan validasi struktur nomor lokal dan pengecekan endpoint gateway (dengan fallback aman
   * apabila gateway/proxy belum menyediakan endpoint check-number).
   */
  public async checkWhatsAppNumber(targetPhone: string): Promise<{
    isValid: boolean;
    checked: boolean;
    unsupported?: boolean;
    reason?: string;
  }> {
    this.loadConfig();
    const rawDigits = String(targetPhone || '').replace(/[^0-9]/g, '');

    if (!rawDigits || rawDigits.length < 9 || rawDigits.length > 16) {
      return {
        isValid: false,
        checked: true,
        reason: 'Nomor tidak terdaftar di WhatsApp',
      };
    }

    const formattedPhone = this.sanitizePhoneNumber(targetPhone);
    const normalizedDigits = formattedPhone.replace(/[^0-9]/g, '');
    if (normalizedDigits.length < 10 || normalizedDigits.length > 16 || /^620+$/.test(normalizedDigits)) {
      return {
        isValid: false,
        checked: true,
        reason: 'Nomor tidak terdaftar di WhatsApp',
      };
    }

    if (this.config.simulateHttp) {
      return { isValid: true, checked: false, unsupported: true };
    }

    const gasUrl =
      'https://script.google.com/macros/s/AKfycbz9BE-kIObeevV50IUF7RrrCsXBYNrqhnvB1TJm6JHmUzfOGhwwOYa3dNgTYHDjWgm1/exec';
    const checkEndpoint = `${DEFAULT_SIDOBE_API_URL}/check-number`;
    const secretKey = (this.config.apiToken || import.meta.env.VITE_SIDOBE_SECRET_KEY || '').trim();

    if (!secretKey) {
      return { isValid: true, checked: false, unsupported: true };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    try {
      const response = await fetch(gasUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        signal: controller.signal,
        body: JSON.stringify({
          endpoint: checkEndpoint,
          action: 'check_number',
          apiToken: secretKey,
          phone: formattedPhone,
        }),
      });

      const responseText = await response.text();
      if (!response.ok) {
        return { isValid: true, checked: false, unsupported: true };
      }

      const data = JSON.parse(responseText);
      const bodyObj =
        typeof data?.body === 'string'
          ? (() => {
              try {
                return JSON.parse(data.body);
              } catch {
                return { message: data.body };
              }
            })()
          : data?.body || data;

      // Jika endpoint tidak ditemukan (404/405) atau proxy menolak tanpa message registrasi, gunakan fallback aman
      if (data?.code === 404 || data?.code === 405 || data?.code === 501) {
        return { isValid: true, checked: false, unsupported: true };
      }

      const explicitFalse =
        bodyObj?.registered === false ||
        bodyObj?.isRegistered === false ||
        bodyObj?.onWhatsApp === false ||
        bodyObj?.exists === false ||
        bodyObj?.valid === false ||
        data?.registered === false ||
        data?.onWhatsApp === false;

      if (explicitFalse) {
        return {
          isValid: false,
          checked: true,
          reason: 'Nomor tidak terdaftar di WhatsApp',
        };
      }

      const explicitTrue =
        bodyObj?.registered === true ||
        bodyObj?.isRegistered === true ||
        bodyObj?.onWhatsApp === true ||
        bodyObj?.exists === true ||
        bodyObj?.valid === true ||
        data?.registered === true ||
        data?.onWhatsApp === true;

      if (explicitTrue) {
        return { isValid: true, checked: true };
      }

      const rawCombined =
        typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj || data || '');
      if (this.isExplicitUnregisteredMessage(rawCombined)) {
        return {
          isValid: false,
          checked: true,
          reason: 'Nomor tidak terdaftar di WhatsApp',
        };
      }

      return { isValid: true, checked: false, unsupported: true };
    } catch {
      // Fallback aman apabila gateway/proxy belum mendukung check-number atau timeout
      return { isValid: true, checked: false, unsupported: true };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Simulasi status mengetik (composing / typing indicator) sebelum mengirim pesan.
   * Dibungkus try-catch aman agar tidak menggagalkan pengiriman apabila gateway belum mendukung endpoint ini.
   */
  public async sendTypingIndicator(
    targetPhone: string,
    durationMs: number = 3000
  ): Promise<{ supported: boolean }> {
    this.loadConfig();
    if (this.config.simulateHttp) {
      return { supported: true };
    }

    const formattedPhone = this.sanitizePhoneNumber(targetPhone);
    const gasUrl =
      'https://script.google.com/macros/s/AKfycbz9BE-kIObeevV50IUF7RrrCsXBYNrqhnvB1TJm6JHmUzfOGhwwOYa3dNgTYHDjWgm1/exec';
    const typingEndpoint = `${DEFAULT_SIDOBE_API_URL}/send-presence`;
    const secretKey = (this.config.apiToken || import.meta.env.VITE_SIDOBE_SECRET_KEY || '').trim();

    if (!secretKey) {
      return { supported: false };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    try {
      const response = await fetch(gasUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        signal: controller.signal,
        body: JSON.stringify({
          endpoint: typingEndpoint,
          action: 'typing',
          presence: 'composing',
          duration: durationMs,
          apiToken: secretKey,
          phone: formattedPhone,
        }),
      });

      if (!response.ok) {
        return { supported: false };
      }

      const text = await response.text();
      const parsed = JSON.parse(text);
      const ok =
        parsed?.code === 200 ||
        (parsed?.code >= 200 && parsed?.code < 300) ||
        parsed?.success === true;
      return { supported: Boolean(ok) };
    } catch {
      return { supported: false };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Kirim pesan melalui API Sidobe WA Gateway menggunakan kredensial asli dari environment variables & konfigurasi
   */
  public async sendMessage(
    targetPhone: string,
    message: string
  ): Promise<{ success: boolean; data?: any; error?: string; isUnregisteredNumber?: boolean }> {
    this.loadConfig();
    const formattedPhone = this.sanitizePhoneNumber(targetPhone);

    if (this.config.simulateHttp) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({ success: true, data: { gateway: 'Simulated' } });
        }, 800);
      });
    }

    const gasUrl =
      'https://script.google.com/macros/s/AKfycbz9BE-kIObeevV50IUF7RrrCsXBYNrqhnvB1TJm6JHmUzfOGhwwOYa3dNgTYHDjWgm1/exec';
    const apiUrl = DEFAULT_SIDOBE_API_URL;
    const secretKey = (this.config.apiToken || import.meta.env.VITE_SIDOBE_SECRET_KEY || '').trim();

    try {
      const response = await fetch(gasUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          endpoint: apiUrl,
          apiToken: secretKey,
          phone: formattedPhone,
          message: message,
        }),
      });

      const responseText = await response.text();

      if (!response.ok) {
        if (this.isExplicitUnregisteredMessage(responseText)) {
          return {
            success: false,
            error: 'Nomor tidak terdaftar di WhatsApp',
            isUnregisteredNumber: true,
          };
        }
        return {
          success: false,
          error: `HTTP ${response.status}: ${responseText.substring(0, 100) || response.statusText}`,
        };
      }

      try {
        const data = JSON.parse(responseText);
        if (data.code === 200 || (data.code >= 200 && data.code < 300) || data.success === true) {
          return { success: true, data: data.body !== undefined ? data.body : data };
        } else {
          const rawBody =
            typeof data.body === 'string' ? data.body : JSON.stringify(data.body || data);
          if (this.isExplicitUnregisteredMessage(rawBody)) {
            return {
              success: false,
              error: 'Nomor tidak terdaftar di WhatsApp',
              isUnregisteredNumber: true,
            };
          }
          return {
            success: false,
            error: 'HTTP ' + data.code + ': ' + (data.body || JSON.stringify(data)),
          };
        }
      } catch {
        if (this.isExplicitUnregisteredMessage(responseText)) {
          return {
            success: false,
            error: 'Nomor tidak terdaftar di WhatsApp',
            isUnregisteredNumber: true,
          };
        }
        return {
          success: false,
          error: `Proxy Error/Bukan JSON: ${responseText.substring(0, 100)}`,
        };
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  }
}

export const sidobeService = new SidobeService();
