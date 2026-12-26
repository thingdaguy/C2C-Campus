import crypto from 'node:crypto';

export interface SepayWebhookPayload {
  id: number;
  gateway: string | null;
  transactionDate: Date | null;
  accountNumber: string | null;
  subAccount: string | null;
  code: string | null;
  transferType: string;
  transferAmount: number;
  referenceCode: string | null;
  rawObject: Record<string, unknown>;
}

export interface SepayAuthResult {
  valid: boolean;
  method: 'hmac' | 'apikey' | 'none';
  reason?: string;
}

const MAX_TIMESTAMP_DRIFT_SECONDS = 300;

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies SePay webhook authenticity using HMAC-SHA256 (`X-SePay-Signature` +
 * `X-SePay-Timestamp` over `{timestamp}.{rawBody}`) or API Key (`Authorization: Apikey <token>`).
 * Fails closed whenever configured secrets are empty.
 */
export function verifySepayRequest(
  headers: Headers,
  rawBody: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): SepayAuthResult {
  const hmacSecret = process.env.SEPAY_WEBHOOK_SECRET?.trim() ?? '';
  const apiKeyToken = process.env.SEPAY_WEBHOOK_TOKEN?.trim() ?? '';

  if (!hmacSecret && !apiKeyToken) {
    return { valid: false, method: 'none', reason: 'WEBHOOK_SECRET_UNCONFIGURED' };
  }

  const signatureHeader = headers.get('x-sepay-signature')?.trim() ?? '';
  const timestampHeader = headers.get('x-sepay-timestamp')?.trim() ?? '';

  if (signatureHeader || timestampHeader) {
    if (!hmacSecret) {
      return { valid: false, method: 'hmac', reason: 'HMAC_NOT_CONFIGURED' };
    }
    const timestamp = Number(timestampHeader);
    if (
      !Number.isFinite(timestamp) ||
      !Number.isInteger(timestamp) ||
      Math.abs(nowSeconds - timestamp) > MAX_TIMESTAMP_DRIFT_SECONDS
    ) {
      return { valid: false, method: 'hmac', reason: 'TIMESTAMP_EXPIRED' };
    }

    const expected = `sha256=${crypto
      .createHmac('sha256', hmacSecret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex')}`;

    const normalizedProvided = signatureHeader.toLowerCase();
    if (!timingSafeStringEqual(expected, normalizedProvided)) {
      return { valid: false, method: 'hmac', reason: 'INVALID_HMAC_SIGNATURE' };
    }
    return { valid: true, method: 'hmac' };
  }

  const authHeader = headers.get('authorization')?.trim() ?? '';
  if (authHeader) {
    if (!apiKeyToken) {
      return { valid: false, method: 'apikey', reason: 'APIKEY_NOT_CONFIGURED' };
    }
    const match = /^Apikey\s+(.+)$/i.exec(authHeader);
    const providedToken = match?.[1]?.trim() ?? '';
    if (!providedToken || !timingSafeStringEqual(apiKeyToken, providedToken)) {
      return { valid: false, method: 'apikey', reason: 'INVALID_API_KEY' };
    }
    return { valid: true, method: 'apikey' };
  }

  return { valid: false, method: 'none', reason: 'MISSING_AUTH_HEADERS' };
}

function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Parses `YYYY-MM-DD HH:mm:ss` as Vietnam local time (UTC+7).
 */
export function parseVietnamDateTime(value: unknown): Date | null {
  const text = cleanOptionalText(value);
  if (!text) return null;
  const isoCandidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)
    ? `${text.replace(' ', 'T')}+07:00`
    : text;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseSepayPayload(rawBody: string): SepayWebhookPayload | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const obj = parsed as Record<string, unknown>;
  const id = Number(obj.id);
  const transferAmount = Number(obj.transferAmount);
  const transferType = cleanOptionalText(obj.transferType)?.toLowerCase() ?? '';

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !Number.isFinite(transferAmount) ||
    transferAmount < 0 ||
    !transferType
  ) {
    return null;
  }

  const rawCode = cleanOptionalText(obj.code);

  return {
    id,
    gateway: cleanOptionalText(obj.gateway),
    transactionDate: parseVietnamDateTime(obj.transactionDate),
    accountNumber: cleanOptionalText(obj.accountNumber),
    subAccount: cleanOptionalText(obj.subAccount),
    code: rawCode ? rawCode.toUpperCase() : null,
    transferType,
    transferAmount: Math.round(transferAmount),
    referenceCode: cleanOptionalText(obj.referenceCode),
    rawObject: obj,
  };
}

export function isAllowedReceivingAccount(
  accountNumber: string | null,
  subAccount: string | null,
): boolean {
  const rawList = process.env.SEPAY_ALLOWED_ACCOUNTS?.trim() ?? '';
  if (!rawList) return true;
  const allowed = new Set(
    rawList
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );
  if (allowed.size === 0) return true;
  return Boolean(
    (subAccount && allowed.has(subAccount)) ||
      (accountNumber && allowed.has(accountNumber)),
  );
}

export function maskAccountLast4(account: string | null): string {
  if (!account) return '****';
  const tail = account.slice(-4);
  return `****${tail}`;
}
