'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  MapPin,
  Clock,
  QrCode,
  ShieldCheck,
  FileDown,
  CheckCircle2,
  Star,
  RefreshCw,
} from 'lucide-react';
import { ListingArtwork } from '@/components/catalog/ListingArtwork';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { getStoredUtm } from '@/components/telemetry/UtmTracker';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import type { Listing, MeetingPoint, PaymentMethod } from '@/types';

interface CheckoutInteractiveProps {
  listing: Listing;
  meetingPoints: MeetingPoint[];
}

interface CreatedOrderState {
  id: string;
  orderCode: string;
  status: string;
  totalAmount: number;
  totalPoints: number;
  qrCheckinToken?: string | null;
  hmacSignature: string;
  vietqrUrl: string | null;
  transferContent: string;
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
    label: 'Chuyển khoản VietQR',
    desc: 'Quét mã QR và giữ nguyên nội dung chuyển khoản.',
  },
  {
    method: 'CREDIT_POINTS',
    label: 'Điểm tín nhiệm Campus',
    desc: 'Dùng điểm tích lũy từ chia sẻ & trao đổi tài liệu.',
  },
  {
    method: 'DIRECT_SWAP',
    label: 'Đổi trực tiếp',
    desc: 'Trao đổi ngang giá tại điểm hẹn có kiểm tra QR.',
  },
  {
    method: 'MOMO_SANDBOX',
    label: 'Ví MoMo (Demo)',
    desc: 'Thanh toán thử nghiệm, không sử dụng tiền thật.',
  },
];

function buildMeetupIso(slot: TimeSlot): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const [hh, mm] = slot.split(':').map(Number);
  tomorrow.setHours(hh, mm, 0, 0);
  return tomorrow.toISOString();
}

export function CheckoutInteractive({
  listing,
  meetingPoints,
}: CheckoutInteractiveProps) {
  const defaultPoint =
    meetingPoints.find((mp) => mp.isActive) ?? meetingPoints[0] ?? null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPointId, setSelectedPointId] = useState<string>(
    defaultPoint?.id ?? '',
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>('09:30');
  const [meetupNote, setMeetupNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VIETQR');

  const [order, setOrder] = useState<CreatedOrderState | null>(null);
  const [checkinQrUrl, setCheckinQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState(
    'Giáo trình đúng mô tả, bàn giao đúng giờ tại điểm hẹn.',
  );
  const [reviewed, setReviewed] = useState(false);

  const selectedPoint =
    meetingPoints.find((mp) => mp.id === selectedPointId) ?? defaultPoint;

  const isPaid = order?.status === 'PAID' || order?.status === 'COMPLETED';
  const isCompleted = order?.status === 'COMPLETED';

  // Generate QR Check-in data URL when order is paid/ready
  useEffect(() => {
    if (!order || !isPaid) return;
    const payload = JSON.stringify({
      orderCode: order.orderCode,
      token: order.qrCheckinToken ?? order.id,
      listingId: listing.id,
      meetingPoint: selectedPoint?.buildingName ?? selectedPointId,
    });
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#152530', light: '#faf7ef' },
    })
      .then(setCheckinQrUrl)
      .catch(() => undefined);
  }, [order, isPaid, listing.id, selectedPoint?.buildingName, selectedPointId]);

  // Poll order status every 3s while awaiting payment (for SePay webhook auto-confirm)
  useEffect(() => {
    if (!order || isPaid) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}`);
        if (!res.ok) return;
        const json = await res.json();
        const latest = json?.data?.order;
        if (latest && latest.status !== order.status) {
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: latest.status,
                  qrCheckinToken: latest.qrCheckinToken,
                }
              : prev,
          );
          if (latest.status === 'PAID' || latest.status === 'COMPLETED') {
            setStep(3);
            setNotice('Hệ thống đã nhận xác nhận thanh toán tự động!');
          }
        }
      } catch {
        // Ignore transient polling error
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [order, isPaid]);

  async function handleCreateOrder() {
    if (!selectedPoint) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const utm = getStoredUtm();
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          meetingPointId: selectedPoint.id,
          meetupTime: buildMeetupIso(selectedSlot),
          meetupNote: meetupNote.trim() || undefined,
          paymentMethod,
          utmSource: utm.utmSource,
          utmCampaign: utm.utmCampaign,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(
          res.status === 401
            ? 'Bạn cần đăng nhập tài khoản .edu.vn trước khi đặt hẹn.'
            : (json.error?.message ?? 'Không thể tạo đơn hàng.'),
        );
        return;
      }
      const created = json.data.order;
      setOrder({
        id: created.id,
        orderCode: created.orderCode,
        status: created.status,
        totalAmount: created.totalAmount,
        totalPoints: created.totalPoints,
        qrCheckinToken: created.qrCheckinToken,
        hmacSignature: json.data.hmacSignature,
        vietqrUrl: json.data.vietqrUrl,
        transferContent: json.data.transferContent,
      });
      setNotice(`Đã khởi tạo đơn ${created.orderCode} với chữ ký HMAC-SHA256.`);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmPayment() {
    if (!order) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          hmacSignature: order.hmacSignature,
          paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Xác thực thanh toán thất bại.');
        return;
      }
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: json.data.order.status,
              qrCheckinToken: json.data.order.qrCheckinToken,
            }
          : prev,
      );
      setStep(3);
      setNotice('Thanh toán thành công! Đã cấp mã QR Check-in nhận hàng.');
    } catch {
      setError('Lỗi kết nối khi xác nhận thanh toán.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteOrder() {
    if (!order) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/complete`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể hoàn tất đơn hàng.');
        return;
      }
      setOrder((prev) => (prev ? { ...prev, status: 'COMPLETED' } : prev));
      setNotice(
        'Đơn hàng đã hoàn tất! Tiền đã được giải ngân vào ví người bán.',
      );
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          rating,
          comment,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể gửi đánh giá.');
        return;
      }
      setReviewed(true);
      setNotice(
        `Đã ghi nhận đánh giá ${rating}★ và cập nhật TrustScore người bán.`,
      );
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadPdf() {
    if (!order) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('CAMPUSC2C - BIEN NHAN GIAO DICH', 18, 24);
    doc.setFontSize(11);
    doc.text(`Ma don hang: ${order.orderCode}`, 18, 40);
    doc.text(`San pham: ${listing.title}`, 18, 48);
    doc.text(`Ma hoc phan: ${listing.courseCode}`, 18, 56);
    doc.text(
      `So tien: ${order.totalAmount.toLocaleString('vi-VN')} VND (${order.totalPoints} diem)`,
      18,
      64,
    );
    doc.text(`Phuong thuc: ${paymentMethod}`, 18, 72);
    doc.text(
      `Diem hen: ${selectedPoint?.buildingName ?? selectedPointId} (${selectedSlot})`,
      18,
      80,
    );
    doc.text(`Trang thai: ${order.status}`, 18, 88);
    doc.text(`HMAC-SHA256: ${order.hmacSignature.slice(0, 32)}...`, 18, 96);
    if (checkinQrUrl) {
      doc.addImage(checkinQrUrl, 'PNG', 18, 108, 48, 48);
    }
    doc.save(`CampusC2C-${order.orderCode}.pdf`);
  }

  const formattedAmount =
    listing.listingType === 'FREE_SHARE'
      ? 'Miễn phí (0 ₫)'
      : paymentMethod === 'CREDIT_POINTS'
        ? `${listing.pointValue.toLocaleString('vi-VN')} điểm`
        : `${listing.price.toLocaleString('vi-VN')} ₫`;

  const selectedPaymentOption =
    PAYMENT_OPTIONS.find((opt) => opt.method === paymentMethod) ??
    PAYMENT_OPTIONS[0];
  const hasNotes = listing.category === 'TEXTBOOK' ? listing.hasNotes : false;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left 7 columns: Interactive 3-Step Flow */}
      <Card className="p-6 lg:col-span-7">
        <ol className="grid grid-cols-1 gap-2 border-b border-brand-border/60 pb-5 sm:grid-cols-3">
          {[
            { num: 1 as const, title: 'Điểm hẹn & Giờ' },
            { num: 2 as const, title: 'Thanh toán VietQR' },
            { num: 3 as const, title: 'QR Check-in & PDF' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num || (item.num === 3 && isPaid);
            return (
              <li key={item.num}>
                <button
                  type="button"
                  onClick={() => setStep(item.num)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 border px-3 py-2 text-left text-xs font-semibold transition-colors duration-150 ${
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

        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-danger-border bg-danger-soft px-4 py-3 text-xs font-medium text-danger">
            <span>{error}</span>
            {error.includes('đăng nhập') && (
              <Link href="/login" className="underline font-semibold">
                Đăng nhập ngay →
              </Link>
            )}
          </div>
        )}

        {notice && (
          <div className="mt-4 border border-success-border bg-success-soft px-4 py-3 text-xs font-medium text-success">
            {notice}
          </div>
        )}

        {step === 1 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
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
                      <p className="mt-1 font-sans text-[11px] text-ink-secondary tabular-nums">
                        {CAMPUS_ZONE_LABELS[mp.campusZone]} ·{' '}
                        {mp.latitude.toFixed(4)}, {mp.longitude.toFixed(4)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Clock className="h-4 w-4 text-brand" aria-hidden="true" />
                2. Chọn khung giờ bàn giao (ngày mai)
              </h2>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {TIME_SLOTS.map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedSlot(slot)}
                      className={`min-h-[40px] cursor-pointer border px-4 py-2 font-sans text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-nocturne bg-nocturne text-surface'
                          : 'border-brand-border bg-surface text-foreground hover:border-foreground'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="meetup-note"
                className="block text-xs font-semibold text-foreground"
              >
                Ghi chú hẹn gặp (tùy chọn)
              </label>
              <Input
                id="meetup-note"
                value={meetupNote}
                onChange={(e) => setMeetupNote(e.target.value)}
                placeholder="Ví dụ: Gặp trước bàn bảo vệ sảnh A, mặc áo xanh..."
                className="mt-1.5"
              />
            </div>

            <div className="flex justify-end border-t border-brand-border/60 pt-5">
              <Button variant="nocturne" size="lg" onClick={() => setStep(2)}>
                Tiếp tục chọn thanh toán →
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Chọn phương thức thanh toán
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = paymentMethod === opt.method;
                  return (
                    <button
                      key={opt.method}
                      type="button"
                      disabled={Boolean(order)}
                      aria-pressed={active}
                      onClick={() => setPaymentMethod(opt.method)}
                      className={`cursor-pointer border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-brand bg-brand-soft/60 ring-1 ring-brand'
                          : 'border-brand-border bg-surface hover:border-foreground'
                      } disabled:cursor-not-allowed disabled:opacity-75`}
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {opt.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {!order ? (
              <div className="border border-brand-border bg-canvas p-5 space-y-3">
                <p className="text-xs text-ink-secondary">
                  Hệ thống sẽ khởi tạo đơn hàng trong CSDL, ký xác thực{' '}
                  <span className="font-sans font-semibold text-foreground">
                    HMAC-SHA256
                  </span>{' '}
                  và tạo mã thanh toán tương ứng.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    ← Đổi điểm hẹn
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={loading}
                    onClick={handleCreateOrder}
                  >
                    {loading
                      ? 'Đang khởi tạo...'
                      : 'Tạo đơn hàng & Lấy mã thanh toán'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border border-brand/30 bg-canvas p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border/60 pb-3">
                  <div>
                    <p className="font-sans text-[11px] tracking-normal text-brand">
                      Mã đơn hàng: {order.orderCode}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {selectedPaymentOption.label}
                    </p>
                  </div>
                  <Badge variant={isPaid ? 'success' : 'warning'}>
                    {isPaid ? 'ĐÃ THANH TOÁN' : 'CHỜ THANH TOÁN'}
                  </Badge>
                </div>

                {paymentMethod === 'VIETQR' && order.vietqrUrl && (
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <div className="shrink-0 rounded-xl border border-brand-border bg-surface p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={order.vietqrUrl}
                        alt={`Mã VietQR cho đơn ${order.orderCode}`}
                        className="h-48 w-48 object-contain"
                      />
                    </div>
                    <div className="space-y-2 text-xs text-ink-secondary">
                      <p className="font-semibold text-foreground">
                        Quét mã BIDV VietQR bằng app ngân hàng bất kỳ
                      </p>
                      <p>
                        Nội dung CK:{' '}
                        <span className="bg-surface-subtle px-2 py-0.5 font-sans font-bold text-foreground">
                          {order.transferContent}
                        </span>
                      </p>
                      <p>
                        Số tiền:{' '}
                        <span className="font-sans font-bold text-foreground tabular-nums">
                          {order.totalAmount.toLocaleString('vi-VN')} ₫
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 text-[11px] text-brand">
                        <RefreshCw
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                        Đang lắng nghe Webhook SePay tự động (mỗi 3 giây)…
                      </p>
                    </div>
                  </div>
                )}

                <div className="border-t border-brand-border/60 pt-3">
                  <p className="font-sans text-[11px] text-ink-secondary break-all">
                    HMAC-SHA256: {order.hmacSignature}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    ← Quay lại
                  </Button>
                  {!isPaid ? (
                    <Button
                      variant="nocturne"
                      size="lg"
                      disabled={loading}
                      onClick={handleConfirmPayment}
                    >
                      {loading
                        ? 'Đang xác thực...'
                        : 'Xác nhận thanh toán (Demo / Fallback)'}
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => setStep(3)}
                    >
                      Xem mã QR Check-in →
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-6">
            {!order || !isPaid ? (
              <div className="border border-brand-border bg-canvas p-6 text-center space-y-3">
                <p className="text-sm text-ink-secondary">
                  Bạn cần hoàn tất tạo đơn và xác nhận thanh toán ở Bước 2 để
                  nhận QR Check-in.
                </p>
                <Button variant="primary" onClick={() => setStep(2)}>
                  Quay lại Bước 2
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-6 sm:grid-cols-12 items-center border border-brand-border bg-canvas p-5">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    {checkinQrUrl ? (
                      <div className="rounded-xl border border-brand-border bg-surface p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={checkinQrUrl}
                          alt="QR Check-in nhận tài liệu"
                          className="h-44 w-44"
                        />
                      </div>
                    ) : (
                      <div className="flex h-44 w-44 items-center justify-center border border-brand-border bg-surface">
                        <QrCode className="h-10 w-10 text-brand-muted" />
                      </div>
                    )}
                    <span className="mt-2 font-sans text-[11px] font-semibold text-foreground">
                      {order.orderCode}
                    </span>
                  </div>

                  <div className="sm:col-span-7 space-y-3">
                    <Badge variant={isCompleted ? 'success' : 'brand'}>
                      {isCompleted
                        ? 'GIAO DỊCH HOÀN TẤT'
                        : 'SẴN SÀNG BÀN GIAO TẠI ĐIỂM HẸN'}
                    </Badge>
                    <h3 className="font-sans text-2xl font-semibold text-foreground">
                      Đưa mã QR này khi gặp người bán
                    </h3>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Điểm hẹn:{' '}
                      <strong className="text-foreground">
                        {selectedPoint?.buildingName}
                      </strong>{' '}
                      lúc{' '}
                      <strong className="font-sans text-foreground">
                        {selectedSlot}
                      </strong>
                      . Sau khi kiểm tra đúng giáo trình, bấm nút xác nhận nhận
                      hàng để giải ngân cho người bán.
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <Button
                        variant="outline"
                        size="md"
                        onClick={handleDownloadPdf}
                      >
                        <FileDown className="h-4 w-4" aria-hidden="true" />
                        Tải biên nhận PDF
                      </Button>
                      {!isCompleted && (
                        <Button
                          variant="primary"
                          size="md"
                          disabled={loading}
                          onClick={handleCompleteOrder}
                        >
                          <CheckCircle2
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          {loading ? 'Đang xử lý...' : 'Xác nhận đã nhận hàng'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {isCompleted && (
                  <div className="rounded-xl border border-brand-border bg-surface p-5 space-y-4">
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      Đánh giá giao dịch &amp; Cập nhật TrustScore
                    </h3>
                    {reviewed ? (
                      <p className="text-sm font-medium text-success">
                        Cảm ơn bạn! Đánh giá đã được lưu và cộng điểm uy tín cho
                        người bán.
                      </p>
                    ) : (
                      <form onSubmit={handleSubmitReview} className="space-y-3">
                        <div className="flex items-center gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              className={`cursor-pointer border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                rating >= star
                                  ? 'border-brass bg-brass/20 text-foreground'
                                  : 'border-brand-border bg-canvas text-ink-secondary'
                              }`}
                            >
                              <Star className="inline h-3.5 w-3.5 mr-1 fill-current" />
                              {star}
                            </button>
                          ))}
                        </div>
                        <Textarea
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          rows={2}
                          required
                        />
                        <Button
                          type="submit"
                          variant="nocturne"
                          disabled={loading}
                        >
                          Gửi đánh giá 1 chạm
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Card>

      {/* Right 5 columns: Sticky Order Summary */}
      <aside className="space-y-4 lg:col-span-5">
        <Card className="p-6 space-y-5">
          <div className="flex items-start gap-4 border-b border-brand-border/60 pb-5">
            <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl border border-brand-border bg-surface-subtle">
              <ListingArtwork
                listingId={listing.id}
                imageUrl={listing.images?.[0]?.imageUrl}
                title={listing.title}
                category={listing.category}
                courseCode={listing.courseCode}
                hasNotes={hasNotes}
                variant="mini"
              />
            </div>
            <div className="min-w-0">
              <Badge variant="brand" translate="no">
                {listing.courseCode}
              </Badge>
              <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-foreground">
                {listing.title}
              </h2>
            </div>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-secondary">Điểm hẹn bàn giao</dt>
              <dd className="text-right font-semibold text-foreground">
                {selectedPoint?.buildingName ?? 'Chưa chọn'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-secondary">Khung giờ dự kiến</dt>
              <dd className="font-sans font-semibold text-foreground tabular-nums">
                {selectedSlot} (Ngày mai)
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-secondary">Phương thức</dt>
              <dd className="font-semibold text-foreground">
                {selectedPaymentOption.label}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-brand-border/60 pt-3 text-sm">
              <dt className="font-semibold text-foreground">Tổng thanh toán</dt>
              <dd className="font-sans text-2xl font-semibold text-brand tabular-nums">
                {formattedAmount}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-2.5 border border-success-border bg-success-soft/60 p-3.5 text-xs text-success">
            <ShieldCheck
              className="h-4 w-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Tiền được tạm giữ an toàn (Escrow) đến khi bạn xác nhận nhận đúng
              tài liệu tại điểm hẹn trường.
            </p>
          </div>
        </Card>
      </aside>
    </div>
  );
}
