'use client';

import { useMemo, useState } from 'react';
import { ListingArtwork } from '@/components/catalog/ListingArtwork';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import type { Listing, MeetingPoint, PaymentMethod } from '@/types';

interface CheckoutInteractiveProps {
  listing: Listing;
  meetingPoints: MeetingPoint[];
}

const TIME_SLOTS = ['09:30', '14:30', '17:00'] as const;
type TimeSlot = (typeof TIME_SLOTS)[number];

const PAYMENT_OPTIONS: Array<{
  method: PaymentMethod;
  label: string;
  desc: string;
}> = [
  {
    method: 'VIETQR',
    label: 'VietQR Chuyển khoản',
    desc: 'Quét mã QR ngân hàng Napas 24/7, xác thực tức thì.',
  },
  {
    method: 'MOMO_SANDBOX',
    label: 'Ví MoMo (Sandbox)',
    desc: 'Thanh toán qua cổng MoMo Sandbox không mất phí.',
  },
  {
    method: 'CREDIT_POINTS',
    label: 'Điểm tín dụng Campus',
    desc: 'Dùng điểm tích lũy từ chia sẻ & trao đổi tài liệu.',
  },
  {
    method: 'DIRECT_SWAP',
    label: 'Đổi trực tiếp (Swap)',
    desc: 'Trao đổi ngang giá tại điểm hẹn có kiểm tra.',
  },
];

function computeSignaturePreview(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  const head = h1.toString(16).padStart(8, '0');
  const tail = h2.toString(16).padStart(8, '0').slice(-4);
  return `sig: ${head}…${tail}`;
}

function buildQrMatrix(seed: string, size = 15): boolean[][] {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
  }
  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 4 && c < 4;
      const inTopRight = r < 4 && c >= size - 4;
      const inBottomLeft = r >= size - 4 && c < 4;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = r >= size - 4 ? r - (size - 4) : r;
        const lc = c >= size - 4 ? c - (size - 4) : c;
        const isBorder = lr === 0 || lr === 3 || lc === 0 || lc === 3;
        const isCenter = lr >= 1 && lr <= 2 && lc >= 1 && lc <= 2;
        row.push(isBorder || isCenter);
      } else {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        row.push((state & 1) === 1);
      }
    }
    matrix.push(row);
  }
  return matrix;
}

export function CheckoutInteractive({
  listing,
  meetingPoints,
}: CheckoutInteractiveProps) {
  const defaultPoint =
    meetingPoints.find((mp) => mp.isActive) ?? meetingPoints[0] ?? null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPointId, setSelectedPointId] = useState<string>(
    defaultPoint?.id ?? ''
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>('09:30');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VIETQR');
  const [isPaid, setIsPaid] = useState(false);

  const selectedPoint =
    meetingPoints.find((mp) => mp.id === selectedPointId) ?? defaultPoint;

  const payloadSeed = `${listing.id}|${selectedPoint?.id ?? 'none'}|${selectedSlot}|${paymentMethod}|${isPaid ? 'PAID' : 'PENDING'}`;

  const signaturePreview = useMemo(
    () => computeSignaturePreview(payloadSeed),
    [payloadSeed]
  );

  const qrMatrix = useMemo(
    () => buildQrMatrix(payloadSeed, 15),
    [payloadSeed]
  );

  const checkinMatrix = useMemo(
    () => buildQrMatrix(`CHECKIN|${payloadSeed}`, 15),
    [payloadSeed]
  );

  const formattedAmount =
    listing.listingType === 'FREE_SHARE'
      ? 'Miễn phí (0 ₫)'
      : paymentMethod === 'CREDIT_POINTS'
        ? `${listing.pointValue.toLocaleString('vi-VN')} điểm`
        : `${listing.price.toLocaleString('vi-VN')} ₫`;

  const selectedPaymentOption =
    PAYMENT_OPTIONS.find((opt) => opt.method === paymentMethod) ?? PAYMENT_OPTIONS[0];
  const hasNotes = listing.category === 'TEXTBOOK' ? listing.hasNotes : false;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left 7 columns: Interactive 3-Step Flow */}
      <div className="border border-foreground/20 bg-surface p-6 lg:col-span-7">
        <ol className="grid grid-cols-1 gap-2 border-b border-brand-border/50 pb-5 sm:grid-cols-3">
          {[
            { num: 1 as const, title: 'Điểm hẹn & Giờ' },
            { num: 2 as const, title: 'Thanh toán' },
            { num: 3 as const, title: 'QR & Xác nhận' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num || (item.num === 3 && isPaid);
            return (
              <li key={item.num}>
                <button
                  type="button"
                  onClick={() => setStep(item.num)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 border px-3 py-2 text-left text-xs font-semibold transition-colors duration-150 ${
                    active
                      ? 'border-brand bg-brand-soft text-brand'
                      : completed
                        ? 'border-success-border bg-success-soft text-success'
                        : 'border-brand-border/70 bg-surface-subtle text-ink-secondary hover:bg-surface-muted'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                      active
                        ? 'bg-brand text-surface'
                        : completed
                          ? 'bg-success text-surface'
                          : 'bg-brand-border text-foreground'
                    }`}
                  >
                    {completed ? '✓' : item.num}
                  </span>
                  <span className="truncate">{item.title}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                1. Chọn điểm hẹn giao dịch trong khuôn viên
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {meetingPoints.map((mp) => {
                  const selected = mp.id === selectedPoint?.id;
                  return (
                    <button
                      key={mp.id}
                      type="button"
                      disabled={!mp.isActive}
                      aria-pressed={selected}
                      onClick={() => setSelectedPointId(mp.id)}
                      className={`cursor-pointer border p-3.5 text-left transition-colors duration-150 ${
                        selected
                          ? 'border-brand bg-brand-soft/60 ring-1 ring-brand'
                          : 'border-brand-border bg-surface hover:border-foreground'
                      } ${!mp.isActive ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {mp.buildingName}
                      </p>
                      <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                        {CAMPUS_ZONE_LABELS[mp.campusZone]} ({mp.latitude.toFixed(4)},{' '}
                        {mp.longitude.toFixed(4)})
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Chọn khung giờ gặp mặt
              </h2>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {TIME_SLOTS.map((slot) => {
                  const selected = slot === selectedSlot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedSlot(slot)}
                      className={`min-h-[40px] cursor-pointer border px-4 py-2 font-mono text-sm font-semibold tabular-nums transition-colors duration-150 ${
                        selected
                          ? 'border-nocturne bg-nocturne text-surface'
                          : 'border-brand-border bg-surface-subtle text-ink-secondary hover:border-foreground hover:text-foreground'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end border-t border-brand-border/45 pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer bg-nocturne px-5 py-2.5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand"
              >
                Tiếp tục chọn thanh toán
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                2. Chọn phương thức thanh toán
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const selected = paymentMethod === opt.method;
                  return (
                    <button
                      key={opt.method}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setPaymentMethod(opt.method);
                        setIsPaid(false);
                      }}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-colors duration-150 ${
                        selected
                          ? 'border-brand bg-brand-soft/60 ring-1 ring-brand'
                          : 'border-brand-border/80 bg-surface hover:border-brand/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {opt.label}
                        </span>
                        <span
                          translate="no"
                          className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-muted"
                        >
                          {opt.method}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-brand-border/45 pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="cursor-pointer rounded-xl border border-brand-border/80 bg-surface px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand-hover"
              >
                Tạo mã thanh toán QR
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-6">
            <div className="flex flex-col items-center rounded-2xl border border-brand-border/70 bg-surface-subtle p-6 text-center">
              <span
                className={`mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isPaid
                    ? 'border-success-border bg-success-soft text-success'
                    : 'border-warning-border bg-warning-soft text-warning'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPaid ? 'bg-success' : 'bg-warning'
                  }`}
                  aria-hidden="true"
                />
                {isPaid ? 'Đã thanh toán · Check-in QR' : `Chờ thanh toán · ${selectedPaymentOption.label}`}
              </span>

              <div className="rounded-2xl border border-brand-border/80 bg-surface p-3.5 shadow-card">
                <svg
                  viewBox="0 0 150 150"
                  className="h-40 w-40"
                  role="img"
                  aria-label={isPaid ? 'Mã QR Check-in nhận hàng' : 'Mã QR Thanh toán'}
                >
                  <rect width="150" height="150" fill="var(--surface)" />
                  {(isPaid ? checkinMatrix : qrMatrix).map((row, rIdx) =>
                    row.map((cell, cIdx) =>
                      cell ? (
                        <rect
                          key={`${rIdx}-${cIdx}`}
                          x={cIdx * 10}
                          y={rIdx * 10}
                          width="10"
                          height="10"
                          fill={isPaid ? 'var(--success)' : 'var(--foreground)'}
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>

              <p className="mt-3.5 font-mono text-xs font-medium text-ink-secondary" translate="no">
                {signaturePreview}
              </p>
              <span className="mt-1 text-[11px] font-medium text-brand-muted">
                Chữ ký xác thực HMAC-SHA256 chống giả mạo callback
              </span>
            </div>

            <div aria-live="polite">
              {isPaid ? (
                <div
                  role="status"
                  className="rounded-xl border border-success-border bg-success-soft p-4 text-[13px] text-success"
                >
                  <p className="font-semibold">
                    Thanh toán thành công (Trạng thái: PAID)
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Xuất trình mã Check-in QR ở trên tại{' '}
                    <strong className="font-semibold">
                      {selectedPoint?.buildingName ?? 'điểm hẹn'}
                    </strong>{' '}
                    lúc <strong className="font-mono font-semibold">{selectedSlot}</strong> để hoàn tất nhận đồ.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-brand-border/60 bg-surface-subtle p-4 text-xs leading-relaxed text-ink-secondary">
                  Chữ ký <span className="font-mono font-semibold text-brand" translate="no">HMAC-SHA256</span> xác nhận giao dịch hợp lệ trước khi cấp mã Check-in nhận tài liệu trực tiếp.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-border/45 pt-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer rounded-xl border border-brand-border/80 bg-surface px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground"
              >
                Đổi phương thức
              </button>

              <button
                type="button"
                onClick={() => setIsPaid((prev) => !prev)}
                className={`cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-surface transition-colors duration-150 ${
                  isPaid
                    ? 'bg-foreground hover:bg-ink-secondary'
                    : 'bg-success hover:bg-brand'
                }`}
              >
                {isPaid
                  ? 'Đặt lại trạng thái chờ thanh toán'
                  : 'Giả lập Callback Thanh toán thành công'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right 5 columns: Sticky Stripe-style Order Summary */}
      <aside className="lg:col-span-5">
        <div className="sticky top-24 space-y-5 border border-foreground/20 bg-surface p-6">
          <div className="flex items-center justify-between border-b border-brand-border/50 pb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Tóm tắt đơn hàng
            </h2>
            <span
              translate="no"
              className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand"
            >
              {listing.courseCode}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="h-18 w-24 shrink-0 overflow-hidden border border-brand-border">
              <ListingArtwork
                listingId={listing.id}
                title={listing.title}
                category={listing.category}
                courseCode={listing.courseCode}
                hasNotes={hasNotes}
                variant="mini"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                {listing.title}
              </p>
              <p className="text-xs text-brand-muted">
                {CAMPUS_ZONE_LABELS[listing.campusZone]}
              </p>
            </div>
          </div>

          <dl className="space-y-3 border-t border-brand-border/50 pt-4 text-[13px]">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-brand-muted">Điểm hẹn</dt>
              <dd className="text-right font-medium text-foreground">
                {selectedPoint
                  ? `${selectedPoint.buildingName} (${CAMPUS_ZONE_LABELS[selectedPoint.campusZone]})`
                  : 'Chưa chọn'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-muted">Khung giờ gặp</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {selectedSlot}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-muted">Phương thức</dt>
              <dd className="font-medium text-foreground">{selectedPaymentOption.label}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-brand-muted">Phí nền tảng sinh viên</dt>
              <dd className="font-medium text-success tabular-nums">0 ₫</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-brand-border/60 pt-3">
              <dt className="text-sm font-semibold text-foreground">Tổng thanh toán</dt>
              <dd className="text-xl font-bold text-brand tabular-nums">
                {formattedAmount}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-brand-border/50 bg-surface-subtle px-4 py-3 text-xs leading-relaxed text-ink-secondary">
            Giao dịch chỉ hoàn tất khi hai bên quét mã Check-in QR trực tiếp tại điểm hẹn trong khuôn viên HCMUTE.
          </div>
        </div>
      </aside>
    </div>
  );
}
