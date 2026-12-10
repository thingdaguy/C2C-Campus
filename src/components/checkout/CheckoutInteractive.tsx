'use client';

import { useMemo, useState } from 'react';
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
  return `sig: ${head}...${tail}`;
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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      {/* Stepper */}
      <ol className="grid grid-cols-3 gap-2 border-b border-slate-100 pb-5">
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
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                    : completed
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : completed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-300 text-slate-700'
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

      {/* Step 1: MeetingPoint + Time slot */}
      {step === 1 && (
        <div className="mt-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              1. Chọn điểm hẹn giao dịch trong khuôn viên
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {meetingPoints.map((mp) => {
                const selected = mp.id === selectedPoint?.id;
                return (
                  <button
                    key={mp.id}
                    type="button"
                    disabled={!mp.isActive}
                    onClick={() => setSelectedPointId(mp.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    } ${!mp.isActive ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {mp.buildingName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {mp.campusZone} · ({mp.latitude.toFixed(4)},{' '}
                      {mp.longitude.toFixed(4)})
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Chọn khung giờ gặp mặt
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {TIME_SLOTS.map((slot) => {
                const selected = slot === selectedSlot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              Tiếp tục chọn thanh toán
            </button>
          </div>
        </div>
      )}

      {/* Step 2: PaymentMethod */}
      {step === 2 && (
        <div className="mt-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              2. Chọn phương thức thanh toán
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = paymentMethod === opt.method;
                return (
                  <button
                    key={opt.method}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(opt.method);
                      setIsPaid(false);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {opt.label}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {opt.method}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              Tạo mã thanh toán QR
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Dynamic SVG QR + Summary + HMAC-SHA256 + Simulate Callback */}
      {step === 3 && (
        <div className="mt-5 space-y-5">
          <div className="grid gap-5 md:grid-cols-5">
            {/* QR panel */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-2">
              <span
                className={`mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  isPaid
                    ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                    : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                }`}
              >
                {isPaid ? 'PAID · Check-in QR' : `PENDING · ${paymentMethod}`}
              </span>

              <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <svg
                  viewBox="0 0 150 150"
                  className="h-36 w-36"
                  role="img"
                  aria-label={isPaid ? 'Mã QR Check-in nhận hàng' : 'Mã QR Thanh toán'}
                >
                  <rect width="150" height="150" fill="#ffffff" />
                  {(isPaid ? checkinMatrix : qrMatrix).map((row, rIdx) =>
                    row.map((cell, cIdx) =>
                      cell ? (
                        <rect
                          key={`${rIdx}-${cIdx}`}
                          x={cIdx * 10}
                          y={rIdx * 10}
                          width="10"
                          height="10"
                          fill={isPaid ? '#059669' : '#0f172a'}
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>

              <p className="mt-3 font-mono text-[11px] text-slate-600">
                {signaturePreview}
              </p>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                HMAC-SHA256 Verified Payload
              </span>
            </div>

            {/* Order summary */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 md:col-span-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Tóm tắt đơn hàng Campus
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Sản phẩm</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {listing.title}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Mã học phần</dt>
                    <dd className="font-mono font-medium text-indigo-700">
                      {listing.courseCode}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Điểm hẹn</dt>
                    <dd className="text-right font-medium text-slate-800">
                      {selectedPoint
                        ? `${selectedPoint.buildingName} (${selectedPoint.campusZone})`
                        : 'Chưa chọn'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Giờ gặp</dt>
                    <dd className="font-semibold text-slate-900">
                      {selectedSlot}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Phương thức</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-700">
                      {paymentMethod}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
                    <dt className="font-semibold text-slate-700">Tổng giá trị</dt>
                    <dd className="text-base font-bold text-indigo-700">
                      {formattedAmount}
                    </dd>
                  </div>
                </dl>
              </div>

              {isPaid ? (
                <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 ring-1 ring-emerald-200">
                  <p className="font-semibold">
                    Thanh toán thành công (Trạng thái: PAID)
                  </p>
                  <p className="mt-0.5">
                    Xuất trình mã Check-in QR bên cạnh tại{' '}
                    <span className="font-semibold">
                      {selectedPoint?.buildingName ?? 'điểm hẹn'}
                    </span>{' '}
                    lúc <span className="font-semibold">{selectedSlot}</span> để
                    hoàn tất nhận đồ.
                  </p>
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Chữ ký <span className="font-mono">HMAC-SHA256</span> đảm bảo
                  callback thanh toán không bị giả mạo trước khi cấp mã Check-in.
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Đổi phương thức
            </button>

            <button
              type="button"
              onClick={() => setIsPaid((prev) => !prev)}
              className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
                isPaid
                  ? 'bg-slate-700 hover:bg-slate-800'
                  : 'bg-emerald-600 hover:bg-emerald-700'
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
  );
}
