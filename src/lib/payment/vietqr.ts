import crypto from 'node:crypto';

export interface VietQrParams {
  bankId: string;
  accountNo: string;
  accountName: string;
  amount: number;
  addInfo: string;
  template?: string;
}

export function buildVietQrUrl({
  bankId,
  accountNo,
  accountName,
  amount,
  addInfo,
  template = process.env.VIETQR_TEMPLATE || 'compact2',
}: VietQrParams): string {
  const safeAmount = Math.max(0, Math.round(amount));
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo,
    accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-${encodeURIComponent(template)}.png?${params.toString()}`;
}

export function getPlatformVietQrUrl(
  orderCode: string,
  amount: number,
): string {
  return buildVietQrUrl({
    bankId: process.env.VIETQR_BANK_ID || 'BIDV',
    accountNo: process.env.VIETQR_ACCOUNT_NO || '962471010202678',
    accountName: process.env.VIETQR_ACCOUNT_NAME || 'AOTK1010',
    amount,
    addInfo: `CAMPUS ${orderCode}`,
  });
}

function getHmacSecret(): string {
  const secret = process.env.PAYMENT_HMAC_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'PAYMENT_HMAC_SECRET environment variable must be configured.',
      );
    }
    return 'campus-c2c-hmac-dev-secret-2026-hcmute';
  }
  return secret;
}

export function signOrderPayload(
  orderCode: string,
  amount: number,
  method: string,
): string {
  const payload = `${orderCode}|${amount}|${method}`;
  return crypto
    .createHmac('sha256', getHmacSecret())
    .update(payload)
    .digest('hex');
}

export function verifyHmacSignature(
  orderCode: string,
  amount: number,
  method: string,
  providedSignature: string,
): boolean {
  const expected = signOrderPayload(orderCode, amount, method);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSignature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
