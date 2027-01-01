'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileDown,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { ListingArtwork } from '@/components/catalog/ListingArtwork';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { getStoredUtm } from '@/components/telemetry/UtmTracker';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import { ORDER_STATUS_LABELS } from '@/config/order-status.config';
import type { Listing, MeetingPoint, OrderStatus, PaymentMethod } from '@/types';

interface CheckoutInteractiveProps {
  listing: Listing;
  meetingPoints: MeetingPoint[];
  isLoggedIn: boolean;
}

interface CreatedOrderState {
  id: string;
  orderCode: string;
  status: OrderStatus;
  totalAmount: number;
  qrCheckinToken?: string | null;
  hmacSignature: string | null;
  vietqrUrl: string | null;
  transferContent: string;
  isGuestOrder: boolean;
}

const TIME_SLOTS = ['09:30', '14:30', '17:00'] as const;
type TimeSlot = (typeof TIME_SLOTS)[number];

function buildMeetupIso(slot: TimeSlot): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const [hh, mm] = slot.split(':').map(Number);
  tomorrow.setHours(hh, mm, 0, 0);
  return tomorrow.toISOString();
}

export function CheckoutInteractive({
  listing,
  meetingPoints,
  isLoggedIn,
}: CheckoutInteractiveProps) {
  const isOutsideCampus = listing.locationScope === 'OUTSIDE_CAMPUS';
  const isCustomCampusOnly =
    listing.locationScope === 'CAMPUS_CUSTOM' && meetingPoints.length === 0;
  const hasFixedCustomLocation = isOutsideCampus || isCustomCampusOnly;
  const noAvailableMeetingPoint =
    !hasFixedCustomLocation && meetingPoints.length === 0;
  const defaultPoint =
    meetingPoints.find((mp) => mp.isActive) ?? meetingPoints[0] ?? null;

  const paymentOptions = [
    {
      method: 'VIETQR' as PaymentMethod,
      label: 'Chuyển khoản VietQR',
      desc: 'Quét mã QR và giữ nguyên nội dung chuyển khoản (xác nhận tự động qua SePay).',
    },
    {
      method: 'DIRECT_SWAP' as PaymentMethod,
      label:
        listing.listingType === 'FREE_SHARE'
          ? 'Nhận tặng miễn phí tại điểm hẹn'
          : 'Đổi trực tiếp',
      desc:
        listing.listingType === 'FREE_SHARE'
          ? 'Xác nhận lịch hẹn nhận đồ miễn phí (0 ₫) và lấy mã QR Check-in.'
          : 'Trao đổi ngang giá tại điểm hẹn có kiểm tra QR.',
    },
  ];

  const allowedPaymentOptions = paymentOptions.filter((opt) => {
    if (!isLoggedIn && opt.method !== 'VIETQR') return false;
    if (listing.listingType === 'SELL') return opt.method !== 'DIRECT_SWAP';
    return opt.method === 'DIRECT_SWAP';
  });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPointId, setSelectedPointId] = useState<string>(
    defaultPoint?.id ?? '',
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>('09:30');
  const [meetupNote, setMeetupNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    allowedPaymentOptions[0]?.method ?? 'VIETQR',
  );

  // Guest contact inputs
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const [order, setOrder] = useState<CreatedOrderState | null>(null);
  const [checkinQrUrl, setCheckinQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Dispute state
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('Người bán không ra điểm hẹn');
  const [disputeDesc, setDisputeDesc] = useState('');

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState(
    'Giáo trình đúng mô tả, bàn giao đúng giờ tại điểm hẹn.',
  );
  const [reviewed, setReviewed] = useState(false);

  const selectedPoint =
    meetingPoints.find((mp) => mp.id === selectedPointId) ?? defaultPoint;

  const isPaid =
    order?.status === 'PAID' ||
    order?.status === 'DISPUTED' ||
    order?.status === 'COMPLETED';
  const isCompleted = order?.status === 'COMPLETED';
  const isDisputed = order?.status === 'DISPUTED';
  const isCancelled = order?.status === 'CANCELLED';

  useEffect(() => {
    if (!order || !isPaid || !isLoggedIn) return;
    const payload = JSON.stringify({
      orderCode: order.orderCode,
      token: order.qrCheckinToken ?? order.id,
      listingId: listing.id,
      meetingPoint:
        listing.customLocationLabel ??
        selectedPoint?.buildingName ??
        selectedPointId,
    });
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#152530', light: '#faf7ef' },
    })
      .then(setCheckinQrUrl)
      .catch(() => undefined);
  }, [
    order,
    isPaid,
    isLoggedIn,
    listing.id,
    listing.customLocationLabel,
    selectedPoint?.buildingName,
    selectedPointId,
  ]);

  // Poll order status every 3s while awaiting SePay payment
  useEffect(() => {
    if (!order || order.status !== 'MEETUP_SET') return;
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
          if (latest.status === 'PAID' || latest.status === 'DISPUTED') {
            setStep(3);
            setNotice(
              latest.status === 'DISPUTED'
                ? 'Đơn đã ghi nhận thanh toán nhưng có xung đột đặt trùng. Admin sẽ liên hệ hoàn tiền.'
                : 'Hệ thống đã nhận xác nhận thanh toán thật từ SePay!',
            );
          }
        }
      } catch {
        // Ignore transient polling error
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [order]);

  async function handleCreateOrder() {
    if (noAvailableMeetingPoint) {
      setError('Tin đăng này chưa có điểm hẹn khả dụng từ người bán.');
      return;
    }
    if (!hasFixedCustomLocation && !selectedPoint) return;
    if (!isLoggedIn) {
      if (guestName.trim().length < 2) {
        setError('Vui lòng nhập Họ tên của bạn.');
        return;
      }
      if (guestPhone.trim().length < 8 && !guestEmail.includes('@')) {
        setError(
          'Vui lòng nhập Số điện thoại hoặc Email để liên hệ khi có sự cố.',
        );
        return;
      }
    }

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
          meetingPointId: hasFixedCustomLocation ? undefined : selectedPoint?.id,
          meetupTime: buildMeetupIso(selectedSlot),
          meetupNote: meetupNote.trim() || undefined,
          paymentMethod,
          guestName: isLoggedIn ? undefined : guestName.trim(),
          guestPhone: isLoggedIn ? undefined : guestPhone.trim() || undefined,
          guestEmail: isLoggedIn ? undefined : guestEmail.trim() || undefined,
          utmSource: utm.utmSource,
          utmCampaign: utm.utmCampaign,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể tạo đơn hàng.');
        return;
      }
      const created = json.data.order;
      setOrder({
        id: created.id,
        orderCode: created.orderCode,
        status: created.status,
        totalAmount: created.totalAmount,
        qrCheckinToken: created.qrCheckinToken,
        hmacSignature: json.data.hmacSignature,
        vietqrUrl: json.data.vietqrUrl,
        transferContent: json.data.transferContent,
        isGuestOrder: Boolean(json.data.isGuestOrder),
      });
      setNotice(`Đã khởi tạo đơn ${created.orderCode}.`);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmNonVietQr() {
    if (!order || !order.hmacSignature) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          signatureHash: order.hmacSignature,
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
      setNotice('Xác nhận thành công! Đã cấp mã QR Check-in nhận hàng.');
    } catch {
      setError('Lỗi kết nối khi xác nhận.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelOrder() {
    if (!order) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Người mua hủy trước khi thanh toán' }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể hủy đơn hàng.');
        return;
      }
      setOrder((prev) => (prev ? { ...prev, status: 'CANCELLED' } : prev));
      setNotice('Đã hủy đơn hàng và mở lại tin đăng.');
    } catch {
      setError('Không thể kết nối máy chủ.');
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

  async function handleSubmitDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/dispute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: disputeReason,
          description: disputeDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể gửi khiếu nại.');
        return;
      }
      setOrder((prev) => (prev ? { ...prev, status: 'DISPUTED' } : prev));
      setShowDisputeForm(false);
      setNotice(
        'Đã ghi nhận khiếu nại! Tiền đang được đóng băng để Admin kiểm tra.',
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
      `So tien: ${order.totalAmount.toLocaleString('vi-VN')} VND`,
      18,
      64,
    );
    doc.text(`Phuong thuc: ${paymentMethod}`, 18, 72);
    doc.text(
      `Diem hen: ${listing.customLocationLabel ?? selectedPoint?.buildingName ?? selectedPointId} (${selectedSlot})`,
      18,
      80,
    );
    doc.text(`Trang thai: ${order.status}`, 18, 88);
    if (checkinQrUrl) {
      doc.addImage(checkinQrUrl, 'PNG', 18, 108, 48, 48);
    }
    doc.save(`CampusC2C-${order.orderCode}.pdf`);
  }

  const formattedAmount =
    listing.listingType === 'FREE_SHARE'
      ? 'Miễn phí (0 ₫)'
      : `${listing.price.toLocaleString('vi-VN')} ₫`;

  const selectedPaymentOption =
    allowedPaymentOptions.find((opt) => opt.method === paymentMethod) ??
    paymentOptions[0];
  const hasNotes = listing.category === 'TEXTBOOK' ? listing.hasNotes : false;

  const locationSummary = isOutsideCampus
    ? listing.customLocationLabel || 'Địa điểm ngoài trường'
    : listing.customLocationLabel
      ? `${selectedPoint?.buildingName ?? 'HCMUTE'} (${listing.customLocationLabel})`
      : selectedPoint?.buildingName ?? 'Chưa chọn';

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      {/* Left 7 columns: Clean Airbnb-style flat step flow */}
      <div className="space-y-6 lg:col-span-7">
        <ol className="grid grid-cols-1 gap-2 border-b border-brand-border pb-5 sm:grid-cols-3">
          {[
            { num: 1 as const, title: 'Điểm hẹn & Giờ' },
            {
              num: 2 as const,
              title:
                listing.listingType === 'SELL'
                  ? 'Thanh toán VietQR'
                  : 'Xác nhận giao nhận',
            },
            { num: 3 as const, title: 'QR Check-in & Nhận đồ' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num || (item.num === 3 && isPaid);
            return (
              <li key={item.num}>
                <button
                  type="button"
                  onClick={() => setStep(item.num)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors duration-150 ${
                    active
                      ? 'border-foreground bg-surface-subtle font-semibold text-foreground'
                      : completed
                        ? 'border-success-border bg-success-soft text-success'
                        : 'border-brand-border bg-surface text-ink-secondary hover:border-foreground/40'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'bg-foreground text-surface'
                        : completed
                          ? 'bg-success text-surface'
                          : 'bg-surface-muted text-foreground'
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

        {!isLoggedIn && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand-soft/60 px-4 py-3 text-xs text-foreground">
            <span>
              Bạn đang đặt mua ở chế độ <strong>Khách chưa đăng nhập</strong>{' '}
              (chỉ hỗ trợ VietQR trả trước). Đăng nhập sau khi thanh toán sẽ tự
              động gộp đơn vào tài khoản.
            </span>
            <Link href={`/login?next=/checkout/${listing.id}`} className="font-semibold text-brand underline">
              Đăng nhập ngay
            </Link>
          </div>
        )}

        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-danger-border bg-danger-soft px-4 py-3 text-xs font-medium text-danger">
            <span>{error}</span>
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
                1. Điểm hẹn giao nhận
              </h2>
              {hasFixedCustomLocation ? (
                <div className="mt-3 rounded-xl border border-brand-border bg-surface-subtle/50 p-4 text-xs">
                  <p className="font-semibold text-foreground">
                    {isOutsideCampus
                      ? 'Địa điểm ngoài trường do người bán chỉ định:'
                      : 'Vị trí trong trường do người bán chỉ định:'}
                  </p>
                  <p className="mt-1 text-ink-secondary">
                    {listing.customLocationLabel}
                  </p>
                </div>
              ) : noAvailableMeetingPoint ? (
                <div className="mt-3 rounded-xl border border-danger-border bg-danger-soft/40 p-4 text-xs text-danger">
                  Tin đăng này chưa có điểm hẹn khả dụng từ người bán. Vui lòng
                  nhắn người bán cập nhật lại điểm hẹn.
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {listing.locationScope === 'CAMPUS_CUSTOM' &&
                    listing.customLocationLabel && (
                      <div className="rounded-xl border border-brand-border bg-surface-subtle/50 p-3.5 text-xs">
                        <span className="font-semibold text-foreground">
                          Ghi chú vị trí cụ thể trong trường:{' '}
                        </span>
                        <span className="text-ink-secondary">
                          {listing.customLocationLabel}
                        </span>
                      </div>
                    )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {meetingPoints.map((mp) => {
                      const selected = mp.id === selectedPoint?.id;
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          disabled={!mp.isActive}
                          aria-pressed={selected}
                          onClick={() => setSelectedPointId(mp.id)}
                          className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors duration-150 ${
                            selected
                              ? 'border-foreground bg-surface-subtle ring-1 ring-foreground'
                              : 'border-brand-border bg-surface hover:border-foreground'
                          } ${!mp.isActive ? 'cursor-not-allowed opacity-50' : ''}`}
                        >
                          <p className="text-sm font-semibold text-foreground">
                            {mp.buildingName}
                          </p>
                          <p className="mt-1 font-sans text-[11px] text-ink-secondary tabular-nums">
                            {CAMPUS_ZONE_LABELS[mp.campusZone]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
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
                      className={`min-h-[40px] cursor-pointer rounded-full border px-4 py-2 font-sans text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-foreground bg-foreground text-surface'
                          : 'border-brand-border bg-surface text-foreground hover:border-foreground'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            {!isLoggedIn && (
              <div className="space-y-3 rounded-xl border border-brand-border bg-surface-subtle/50 p-4">
                <p className="text-xs font-semibold text-foreground">
                  Thông tin liên hệ của bạn (bắt buộc khi chưa đăng nhập)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-ink-secondary">
                      Họ và tên *
                    </label>
                    <Input
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-ink-secondary">
                      Số điện thoại *
                    </label>
                    <Input
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="090xxxxxxx"
                      className="mt-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink-secondary">
                    Email sinh viên .edu.vn (tùy chọn nếu đã có SĐT)
                  </label>
                  <Input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="mssv@student.hcmute.edu.vn"
                    className="mt-1"
                  />
                </div>
              </div>
            )}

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
              <Button
                variant="nocturne"
                size="lg"
                disabled={noAvailableMeetingPoint}
                onClick={() => setStep(2)}
              >
                Tiếp tục chọn thanh toán →
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Phương thức thanh toán
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {allowedPaymentOptions.map((opt) => {
                  const active = paymentMethod === opt.method;
                  return (
                    <button
                      key={opt.method}
                      type="button"
                      disabled={Boolean(order)}
                      aria-pressed={active}
                      onClick={() => setPaymentMethod(opt.method)}
                      className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-foreground bg-surface-subtle ring-1 ring-foreground'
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
              <div className="space-y-3 border-t border-brand-border pt-5">
                <p className="text-xs text-ink-secondary">
                  Hệ thống sẽ khởi tạo đơn hàng và tạo mã thanh toán tương ứng.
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
              <div className="space-y-4 rounded-2xl border border-brand-border p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border/60 pb-3">
                  <div>
                    <p className="font-sans text-[11px] tracking-normal text-brand">
                      Mã đơn hàng: {order.orderCode}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {selectedPaymentOption.label}
                    </p>
                  </div>
                  <Badge variant={isPaid ? 'success' : isCancelled ? 'danger' : 'warning'}>
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </Badge>
                </div>

                {paymentMethod === 'VIETQR' && order.vietqrUrl && !isCancelled && (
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
                        Quét mã VietQR bằng app ngân hàng để thanh toán thật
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
                      {!isPaid && (
                        <p className="flex items-center gap-1.5 text-[11px] text-brand">
                          <RefreshCw
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                          Đang chờ SePay xác nhận tiền thật (tự động cập nhật)…
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {isLoggedIn && order.status === 'MEETUP_SET' && (
                    <Button
                      variant="outline"
                      disabled={loading}
                      onClick={handleCancelOrder}
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Hủy đơn hàng
                    </Button>
                  )}

                  {!isPaid && !isCancelled && paymentMethod !== 'VIETQR' && (
                    <Button
                      variant="nocturne"
                      size="lg"
                      disabled={loading}
                      onClick={handleConfirmNonVietQr}
                    >
                      {loading ? 'Đang xác thực...' : 'Xác nhận đặt đơn'}
                    </Button>
                  )}

                  {isPaid && (
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => setStep(3)}
                    >
                      Xem trạng thái giao nhận →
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
              <div className="space-y-3 rounded-2xl border border-brand-border p-6 text-center">
                <p className="text-sm text-ink-secondary">
                  Đơn hàng cần được thanh toán thật qua SePay (hoặc xác nhận ở
                  Bước 2) trước khi nhận mã QR Check-in.
                </p>
                <Button variant="primary" onClick={() => setStep(2)}>
                  Quay lại Bước 2
                </Button>
              </div>
            ) : !isLoggedIn ? (
              <div className="space-y-4 rounded-xl border border-brand/30 bg-brand-soft/60 p-6">
                <div className="flex items-start gap-3">
                  <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                  <div className="space-y-2">
                    <h3 className="text-base font-semibold text-foreground">
                      Thanh toán đã được ghi nhận ({order.orderCode})
                    </h3>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Để lấy <strong>mã QR Check-in</strong>, theo dõi lịch hẹn
                      và sử dụng quyền <strong>Khiếu nại (3 ngày)</strong> hoặc{' '}
                      <strong>Đánh giá người bán</strong>, vui lòng đăng nhập hoặc
                      đăng ký tài khoản sinh viên ngay trên trình duyệt này — hệ
                      thống sẽ tự động gộp đơn hàng vào tài khoản của bạn.
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <Link
                        href="/login?next=/account?tab=orders"
                        className="rounded-xl bg-nocturne px-4 py-2.5 text-xs font-semibold text-surface hover:bg-brand"
                      >
                        Đăng nhập &amp; Gộp đơn
                      </Link>
                      <Link
                        href="/register?next=/account?tab=orders"
                        className="rounded-xl border border-brand-border bg-surface px-4 py-2.5 text-xs font-semibold text-foreground hover:border-brand"
                      >
                        Đăng ký tài khoản .edu.vn
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="grid items-center gap-6 rounded-2xl border border-brand-border p-5 sm:grid-cols-12">
                  <div className="flex flex-col items-center sm:col-span-5">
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

                  <div className="space-y-3 sm:col-span-7">
                    <Badge
                      variant={
                        isCompleted
                          ? 'success'
                          : isDisputed
                            ? 'danger'
                            : 'brand'
                      }
                    >
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </Badge>
                    <h3 className="font-sans text-2xl font-semibold text-foreground">
                      {isDisputed
                        ? 'Đơn hàng đang được Admin kiểm tra'
                        : 'Đưa mã QR này khi gặp người bán'}
                    </h3>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Địa điểm:{' '}
                      <strong className="text-foreground">
                        {locationSummary}
                      </strong>{' '}
                      lúc{' '}
                      <strong className="font-sans text-foreground">
                        {selectedSlot}
                      </strong>
                      . Trong vòng 3 ngày từ giờ hẹn, nếu không gặp người bán
                      hoặc hàng lỗi, bạn có thể gửi khiếu nại.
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
                      {order.status === 'PAID' && (
                        <>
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
                          <Button
                            variant="outline"
                            size="md"
                            disabled={loading}
                            onClick={() => setShowDisputeForm((v) => !v)}
                          >
                            <AlertTriangle
                              className="h-4 w-4 text-danger"
                              aria-hidden="true"
                            />
                            Báo sự cố (3 ngày)
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {showDisputeForm && order.status === 'PAID' && (
                  <form
                    onSubmit={handleSubmitDispute}
                    className="space-y-3 rounded-xl border border-danger-border bg-danger-soft/40 p-5"
                  >
                    <h4 className="text-sm font-semibold text-foreground">
                      Gửi khiếu nại cho Admin
                    </h4>
                    <Select
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                    >
                      <option value="Người bán không ra điểm hẹn">
                        Người bán không ra điểm hẹn
                      </option>
                      <option value="Sản phẩm không đúng mô tả / bị hư hỏng">
                        Sản phẩm không đúng mô tả / bị hư hỏng
                      </option>
                      <option value="Hai bên thỏa thuận hủy giao dịch">
                        Hai bên thỏa thuận hủy giao dịch
                      </option>
                    </Select>
                    <Textarea
                      required
                      minLength={10}
                      rows={3}
                      value={disputeDesc}
                      onChange={(e) => setDisputeDesc(e.target.value)}
                      placeholder="Mô tả chi tiết sự việc để Admin đối soát..."
                    />
                    <Button type="submit" variant="danger" disabled={loading}>
                      Gửi khiếu nại &amp; Tạm khóa giải ngân
                    </Button>
                  </form>
                )}

                {isCompleted && (
                  <div className="space-y-4 border-t border-brand-border pt-6">
                    <h3 className="text-lg font-semibold text-foreground">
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
                              className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                rating >= star
                                  ? 'border-foreground bg-surface-subtle text-foreground'
                                  : 'border-brand-border bg-surface text-ink-secondary'
                              }`}
                            >
                              <Star className="mr-1 inline h-3.5 w-3.5 fill-current" />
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
      </div>

      {/* Right 5 columns: Sticky Order Summary */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="space-y-5 rounded-2xl border border-brand-border bg-surface p-6 shadow-[0_6px_16px_rgba(0,0,0,0.06)]">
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
                {locationSummary}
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

          <div className="flex items-start gap-2.5 rounded-xl bg-surface-subtle p-3.5 text-xs text-ink-secondary">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Tiền được tạm giữ an toàn (Escrow 0% phí) đến khi bạn xác nhận
              nhận đúng sản phẩm hoặc hết thời hạn 3 ngày bảo vệ.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
