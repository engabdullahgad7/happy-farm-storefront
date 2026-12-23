import { checkRateLimitShared, getClientIp, isPayloadTooLarge } from './rateLimit';

export interface OrderGuardInput {
  headers: Headers;
  /** Serialized order size, excluding the optional invoice image sent by notify. */
  payloadSizeBytes?: number;
  phone?: string | null;
  honeypot?: string | null;
  formStartedAt?: number | string | null;
  turnstileToken?: string | null;
}

export interface OrderGuardResult {
  ok: boolean;
  status: number;
  code?:
    | 'PAYLOAD_TOO_LARGE'
    | 'BOT_HONEYPOT'
    | 'BOT_TOO_FAST'
    | 'INVALID_PHONE'
    | 'RATE_LIMIT_IP'
    | 'RATE_LIMIT_PHONE'
    | 'TURNSTILE_FAILED';
  message?: string;
  normalizedPhone?: string;
  retryAfterSec?: number;
}

const MAX_ORDER_BYTES = 16 * 1024; // 16 KB
const MIN_FORM_FILL_MS = 3_000; // 3 seconds
const MAX_FORM_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

// Egyptian mobile prefixes: 010 (Vodafone), 011 (e&), 012 (Orange), 015 (WE)
const EGYPT_MOBILE_RE = /^(010|011|012|015)\d{8}$/;

/**
 * Normalizes Arabic-Indic digits and +20 / 0020 prefixes into 11-digit Egyptian mobile format.
 */
export function normalizeEgyptPhone(raw: string): string | null {
  const arabicDigitsConverted = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  let digits = arabicDigitsConverted.replace(/\D/g, '');

  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length === 12) digits = digits.slice(2);

  if (digits.length === 10 && /^(10|11|12|15)\d{8}$/.test(digits)) {
    digits = `0${digits}`;
  }

  return EGYPT_MOBILE_RE.test(digits) ? digits : null;
}

/**
 * Optional Cloudflare Turnstile verification.
 * Fails open when TURNSTILE_SECRET_KEY is not configured so existing checkout keeps working.
 */
async function verifyTurnstile(token: string | null | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.trim().length === 0) return false;

  try {
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
      remoteip: ip,
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/**
 * Security & anti-bot guard for POST /api/orders/notify.
 * Runs unconditionally without requiring marketing/analytics consent (security legitimate interest).
 */
export async function guardOrderSubmission(input: OrderGuardInput): Promise<OrderGuardResult> {
  const { headers, phone, honeypot, formStartedAt, turnstileToken } = input;

  // 1. Payload size cap. The notify endpoint sends a separate invoice image,
  // so it passes the serialized order size; other callers use Content-Length.
  const payloadTooLarge =
    input.payloadSizeBytes === undefined
      ? isPayloadTooLarge(headers, MAX_ORDER_BYTES)
      : input.payloadSizeBytes > MAX_ORDER_BYTES;
  if (payloadTooLarge) {
    return {
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'حجم الطلب أكبر من المسموح به.',
    };
  }

  // 2. Honeypot trap (hidden input that only bots populate)
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    return {
      ok: false,
      status: 400,
      code: 'BOT_HONEYPOT',
      message: 'تعذّر إتمام الطلب. حاول مرة أخرى.',
    };
  }

  // 3. Minimum fill time check (optional field; enforced when provided)
  if (formStartedAt !== undefined && formStartedAt !== null && formStartedAt !== '') {
    const started = typeof formStartedAt === 'string' ? Number(formStartedAt) : formStartedAt;
    if (Number.isFinite(started)) {
      const elapsed = Date.now() - started;
      if (elapsed >= 0 && elapsed < MIN_FORM_FILL_MS) {
        return {
          ok: false,
          status: 400,
          code: 'BOT_TOO_FAST',
          message: 'تم إرسال الطلب بسرعة غير معتادة. يُرجى المراجعة والمحاولة مجدداً.',
        };
      }
      if (elapsed > MAX_FORM_AGE_MS) {
        return {
          ok: false,
          status: 400,
          code: 'BOT_TOO_FAST',
          message: 'انتهت صلاحية الجلسة. يُرجى إعادة تحميل الصفحة.',
        };
      }
    }
  }

  // 4. Egyptian mobile phone normalization & validation
  const normalizedPhone = typeof phone === 'string' ? normalizeEgyptPhone(phone) : null;
  if (!normalizedPhone) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PHONE',
      message: 'يُرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).',
    };
  }

  // 5. Dual hashed rate limits: per IP & per phone number
  const ip = getClientIp(headers);
  const ipLimit = await checkRateLimitShared(ip, {
    limit: 5,
    windowMs: 10 * 60 * 1000, // 5 orders / 10 min / IP
    namespace: 'order-ip',
  });
  if (!ipLimit.allowed) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMIT_IP',
      message: 'تم إرسال عدة طلبات في وقت قصير. يُرجى المحاولة لاحقاً.',
      retryAfterSec: ipLimit.retryAfterSec,
    };
  }

  const phoneLimit = await checkRateLimitShared(normalizedPhone, {
    limit: 3,
    windowMs: 15 * 60 * 1000, // 3 orders / 15 min / phone
    namespace: 'order-phone',
  });
  if (!phoneLimit.allowed) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMIT_PHONE',
      message: 'تم استلام طلبات متكررة لهذا الرقم مؤخراً. يُرجى الانتظار قليلاً أو التواصل عبر واتساب.',
      retryAfterSec: phoneLimit.retryAfterSec,
    };
  }

  // 6. Optional Cloudflare Turnstile verification (active when TURNSTILE_SECRET_KEY is set)
  const turnstileOk = await verifyTurnstile(turnstileToken, ip);
  if (!turnstileOk) {
    return {
      ok: false,
      status: 403,
      code: 'TURNSTILE_FAILED',
      message: 'فشل التحقق الأمني. يُرجى تحديث الصفحة والمحاولة مرة أخرى.',
    };
  }

  return {
    ok: true,
    status: 200,
    normalizedPhone,
  };
}
