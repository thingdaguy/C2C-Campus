'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { ListingImagesInput } from '@/components/listings/ListingImagesInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import {
  LISTING_QUOTA_PRICE_VND,
  MIN_WITHDRAWAL_AMOUNT,
} from '@/config/campus.config';
import {
  LISTING_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  WITHDRAWAL_STATUS_LABELS,
} from '@/config/order-status.config';
import { getRoleLabel, isAdminRole } from '@/lib/auth/rbac';
import type { OrderStatus, UserRole } from '@/types';

interface AccountOrder {
  id: string;
  orderCode: string;
  totalAmount: number;
  status: OrderStatus;
  meetupTime: string;
  meetupNote?: string | null;
  customLocationLabel?: string | null;
  sellerId?: string;
  buyerId?: string | null;
  guestName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  meetingPoint?: { buildingName: string } | null;
  items: Array<{
    id: string;
    listing: { id: string; title: string; slug: string };
  }>;
  payment?: { method: string; status: string; qrPayload?: string } | null;
  dispute?: { id: string; reason: string; status: string } | null;
  reviews?: Array<{ id: string; rating: number }>;
  buyer?: { id?: string; fullName: string; studentCode: string } | null;
  seller?: { id: string; fullName: string; studentCode: string } | null;
}

interface ListingOrderSummary {
  id: string;
  orderCode: string;
  status: OrderStatus;
  totalAmount: number;
  meetupTime: string;
  meetupNote?: string | null;
  customLocationLabel?: string | null;
  buyerId?: string | null;
  guestName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  buyer?: { fullName: string; studentCode: string } | null;
  meetingPoint?: { buildingName: string } | null;
  payment?: { method: string; status: string } | null;
}

interface AccountData {
  user: {
    id: string;
    studentCode: string;
    eduEmail: string;
    fullName: string;
    faculty: string;
    role: UserRole;
    trustScore: number;
    freeListingQuota: number;
    walletBalance: number;
    bankId?: string | null;
    bankAccountNo?: string | null;
    bankAccountName?: string | null;
  };
  listings: Array<{
    id: string;
    slug: string;
    title: string;
    courseCode: string;
    price: number;
    status: string;
    orderItems?: Array<{ order: ListingOrderSummary }>;
  }>;
  buyOrders: AccountOrder[];
  sellOrders: AccountOrder[];
  withdrawals: Array<{
    id: string;
    withdrawalCode: string;
    amount: number;
    status: string;
    rejectionReason?: string | null;
  }>;
  walletTransactions: Array<{
    id: string;
    type: string;
    amount: number;
    balanceAfter: number;
    note?: string | null;
    createdAt: string;
  }>;
}

export default function AccountPage({ tab = 'profile' }: { tab?: string }) {
  const router = useRouter();
  const [data, setData] = useState<AccountData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bankId, setBankId] = useState('MB');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState(MIN_WITHDRAWAL_AMOUNT);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [listingFilter, setListingFilter] = useState<
    'ALL' | 'ACTIVE' | 'HAS_ORDER' | 'SOLD' | 'HIDDEN'
  >('ALL');

  // Quota purchase state
  const [quotaSlots, setQuotaSlots] = useState(1);
  const [quotaQr, setQuotaQr] = useState<{
    vietqrUrl: string;
    transferContent: string;
  } | null>(null);

  // Dispute inline form state
  const [disputingOrderId, setDisputingOrderId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState(
    'Người bán không ra điểm hẹn',
  );
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState<string[]>([]);

  // Review inline form state
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState(
    'Giao dịch đúng hẹn, sản phẩm đúng mô tả.',
  );

  async function loadAccount() {
    const res = await fetch('/api/account');
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setError(json.error?.message ?? 'Vui lòng đăng nhập để xem tài khoản.');
      return;
    }
    setData(json.data);
    if (json.data.user.bankId) setBankId(json.data.user.bankId);
    if (json.data.user.bankAccountNo)
      setBankAccountNo(json.data.user.bankAccountNo);
    if (json.data.user.bankAccountName)
      setBankAccountName(json.data.user.bankAccountName);
  }

  useEffect(() => {
    let active = true;
    fetch('/api/account')
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok || !json.ok) {
          setError(
            json.error?.message ?? 'Vui lòng đăng nhập để xem tài khoản.',
          );
          return;
        }
        setData(json.data);
        if (json.data.user.bankId) setBankId(json.data.user.bankId);
        if (json.data.user.bankAccountNo)
          setBankAccountNo(json.data.user.bankAccountNo);
        if (json.data.user.bankAccountName)
          setBankAccountName(json.data.user.bankAccountName);
      })
      .catch(() => {
        if (active) setError('Không thể tải thông tin tài khoản.');
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveBank(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankId, bankAccountNo, bankAccountName }),
    });
    if (res.ok) setNotice('Đã lưu thông tin ngân hàng nhận tiền.');
  }

  async function toggleListingStatus(listingId: string, currentStatus: string) {
    setNotice(null);
    const nextStatus = currentStatus === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE';
    const res = await fetch(`/api/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setNotice(json.error?.message ?? 'Không thể cập nhật trạng thái tin.');
      return;
    }
    setNotice(
      nextStatus === 'HIDDEN'
        ? 'Đã ẩn tin đăng khỏi sàn.'
        : 'Đã mở lại tin đăng.',
    );
    await loadAccount();
  }

  async function requestWithdrawal(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch('/api/withdrawals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(withdrawAmount),
        bankId,
        bankAccountNo,
        bankAccountName,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setNotice(json.error?.message ?? 'Không thể tạo lệnh rút tiền.');
      return;
    }
    setNotice(
      `Đã tạo lệnh rút ${json.data.withdrawal.withdrawalCode} (Chờ Admin kiểm tra và chuyển khoản).`,
    );
    await loadAccount();
  }

  async function handleBuyQuota(method: 'WALLET' | 'VIETQR') {
    setNotice(null);
    setBusyId('quota');
    try {
      const res = await fetch('/api/listings/quota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slots: quotaSlots, paymentMethod: method }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể mua thêm lượt đăng.');
        return;
      }
      if (method === 'WALLET') {
        setQuotaQr(null);
        setNotice(`Đã mua thành công ${quotaSlots} lượt đăng từ ví.`);
        await loadAccount();
      } else {
        setQuotaQr({
          vietqrUrl: json.data.vietqrUrl,
          transferContent: json.data.transferContent,
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleOrderAction(
    orderId: string,
    action: 'complete' | 'cancel',
  ) {
    setNotice(null);
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/${action}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Thao tác thất bại.');
        return;
      }
      setNotice(
        action === 'complete'
          ? 'Đã xác nhận nhận hàng! Tiền đã cộng vào ví người bán.'
          : 'Đã hủy đơn hàng và mở lại tin đăng.',
      );
      await loadAccount();
    } finally {
      setBusyId(null);
    }
  }

  async function submitDispute(e: React.FormEvent, orderId: string) {
    e.preventDefault();
    setNotice(null);
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/dispute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: disputeReason,
          description: disputeDesc,
          evidenceUrl: disputeEvidence[0] ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể gửi khiếu nại.');
        return;
      }
      setDisputingOrderId(null);
      setDisputeDesc('');
      setDisputeEvidence([]);
      setNotice('Đã gửi khiếu nại. Tiền đang tạm khóa chờ Admin xử lý.');
      await loadAccount();
    } finally {
      setBusyId(null);
    }
  }

  async function submitReview(e: React.FormEvent, orderId: string) {
    e.preventDefault();
    setNotice(null);
    setBusyId(orderId);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể gửi đánh giá.');
        return;
      }
      setReviewingOrderId(null);
      setNotice('Đã gửi đánh giá thành công!');
      await loadAccount();
    } finally {
      setBusyId(null);
    }
  }

  async function openAdminSupportChat(orderId?: string) {
    setNotice(null);
    setBusyId(orderId ?? 'support');
    try {
      const res = await fetch('/api/chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'SUPPORT',
          ...(orderId ? { orderId } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể mở chat hỗ trợ.');
        return;
      }
      router.push(`/messages?threadId=${encodeURIComponent(json.data.thread.id)}`);
    } finally {
      setBusyId(null);
    }
  }

  async function openDirectPartnerChat(
    partnerId: string,
    listingId?: string,
    busyKey?: string,
  ) {
    setNotice(null);
    setBusyId(busyKey ?? partnerId);
    try {
      const res = await fetch('/api/chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'DIRECT',
          partnerId,
          ...(listingId ? { listingId } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể mở cuộc trò chuyện.');
        return;
      }
      router.push(`/messages?threadId=${encodeURIComponent(json.data.thread.id)}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col bg-canvas">
        <Navbar activeRoute="account" />
        <main className="mx-auto max-w-3xl flex-1 px-5 py-12">
          <div className="space-y-4 rounded-2xl border border-brand-border p-6">
            <p className="text-sm text-danger">{error}</p>
            <Link
              href="/login"
              className="inline-block rounded-full bg-nocturne px-5 py-2.5 text-xs font-semibold text-surface"
            >
              Đăng nhập ngay
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-1 flex-col bg-canvas">
        <Navbar activeRoute="account" />
        <main className="mx-auto max-w-4xl flex-1 px-5 py-12 text-sm text-ink-secondary">
          Đang tải tài khoản…
        </main>
      </div>
    );
  }

  if (isAdminRole(data.user.role)) {
    return (
      <div className="flex flex-1 flex-col bg-canvas">
        <Navbar activeRoute="account" />
        <main
          id="main-content"
          className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-5 py-10 sm:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border/80 pb-6">
            <div>
              <p className="font-sans text-[11px] font-semibold tracking-normal text-brand">
                {getRoleLabel(data.user.role)} · MSSV {data.user.studentCode}
              </p>
              <h1 className="mt-1 font-sans text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
                {data.user.fullName}
              </h1>
              <p className="mt-1.5 font-sans text-xs text-ink-secondary">
                {data.user.eduEmail} · {data.user.faculty}
              </p>
            </div>
            <Button variant="outline" size="md" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </Button>
          </div>

          <section className="space-y-4 rounded-2xl border border-brand-border bg-surface p-6">
            <h2 className="text-base font-semibold text-foreground">
              Tài khoản điều hành hệ thống
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Vai trò <strong>Quản trị viên</strong> chuyên trách kiểm duyệt
              tin đăng, đối soát VietQR, xử lý khiếu nại đơn hàng, giải ngân cho
              người bán và hỗ trợ qua hộp thư quản trị — không tham gia đăng
              bán, mua hàng hay rút tiền cá nhân.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-xl bg-nocturne px-4 py-2.5 text-xs font-semibold text-surface hover:bg-brand"
              >
                Mở trang Quản trị
              </Link>
              <Link
                href="/admin/messages"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-surface px-4 py-2.5 text-xs font-semibold text-foreground hover:border-foreground"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Tin nhắn hỗ trợ
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="account" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-5 py-10 sm:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border/80 pb-6">
          <div>
            <p className="font-sans text-[11px] font-semibold tracking-normal text-brand">
              {getRoleLabel(data.user.role)} · MSSV {data.user.studentCode}
            </p>
            <h1 className="mt-1 font-sans text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
              {data.user.fullName}
            </h1>
            <p className="mt-1.5 font-sans text-xs text-ink-secondary">
              {data.user.eduEmail} · {data.user.faculty}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="md"
              disabled={busyId === 'support'}
              onClick={() => void openAdminSupportChat()}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat với Admin
            </Button>
            <Link
              href="/listings/new"
              className="inline-flex items-center gap-1.5 bg-nocturne px-4 py-2.5 text-xs font-semibold text-surface hover:bg-brand"
            >
              <Plus className="h-3.5 w-3.5" />
              Đăng tin mới
            </Link>
            <Button variant="outline" size="md" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-brand-border border-y border-brand-border py-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="pb-4 sm:pr-6 sm:pb-0">
            <p className="flex items-center gap-1.5 text-xs text-brand-muted">
              <Wallet className="h-3.5 w-3.5 text-brand" />
              Số dư ví
            </p>
            <p className="mt-1.5 font-sans text-2xl font-semibold text-foreground tabular-nums">
              {data.user.walletBalance.toLocaleString('vi-VN')} ₫
            </p>
          </div>
          <div className="py-4 sm:px-6 sm:py-0">
            <p className="text-xs text-brand-muted">Lượt đăng còn lại</p>
            <p className="mt-1.5 font-sans text-2xl font-semibold text-foreground tabular-nums">
              {data.user.freeListingQuota}
            </p>
          </div>
          <div className="pt-4 sm:pl-6 sm:pt-0">
            <p className="flex items-center gap-1.5 text-xs text-brand-muted">
              <Award className="h-3.5 w-3.5 text-brass-hover" />
              Đánh giá
            </p>
            <p className="mt-1.5 font-sans text-2xl font-semibold text-success tabular-nums">
              {data.user.trustScore.toFixed(1)}{' '}
              <span className="text-sm font-normal text-ink-secondary">/ 5.0</span>
            </p>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-brand-border bg-brand-soft/60 px-4 py-3 text-xs font-medium text-brand"
          >
            {notice}
          </div>
        )}

        <nav
          aria-label="Tài khoản"
          className="flex gap-6 overflow-x-auto border-b border-brand-border"
        >
          {[
            ['profile', 'Hồ sơ & ví'],
            ['listings', 'Tin đăng'],
            ['orders', 'Giao dịch'],
          ].map(([key, label]) => (
            <Link
              key={key}
              href={`/account?tab=${key}`}
              scroll={false}
              aria-current={tab === key ? 'page' : undefined}
              className={`shrink-0 border-b-2 pb-3 text-sm transition-colors ${
                tab === key
                  ? 'border-foreground font-semibold text-foreground'
                  : 'border-transparent text-ink-secondary hover:text-foreground'
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>

        {tab === 'orders' && (
          <div className="space-y-10">
            {/* Buy Orders */}
            <section>
              <h2 className="mb-3 text-lg font-semibold text-foreground">
                Đơn mua của bạn ({data.buyOrders.length})
              </h2>
              {data.buyOrders.length === 0 ? (
                <p className="text-sm text-brand-muted">
                  Bạn chưa có đơn mua nào.
                </p>
              ) : (
                <div className="divide-y divide-brand-border border-y border-brand-border">
                  {data.buyOrders.map((o) => {
                    const item = o.items[0]?.listing;
                    const alreadyReviewed = (o.reviews?.length ?? 0) > 0;
                    const locationText =
                      o.customLocationLabel ??
                      o.meetingPoint?.buildingName ??
                      'HCMUTE';
                    return (
                      <div key={o.id} className="space-y-3 py-4 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-medium text-foreground">
                                {o.orderCode}
                              </span>
                              <Badge
                                variant={
                                  o.status === 'COMPLETED' || o.status === 'PAID'
                                    ? 'success'
                                    : o.status === 'DISPUTED' ||
                                        o.status === 'CANCELLED' ||
                                        o.status === 'REFUNDED'
                                      ? 'danger'
                                      : 'warning'
                                }
                              >
                                {ORDER_STATUS_LABELS[o.status] ?? o.status}
                              </Badge>
                            </div>
                            {item && (
                              <Link
                                href={`/listings/${item.slug}`}
                                className="mt-1 inline-block text-sm font-medium text-foreground hover:text-brand hover:underline"
                              >
                                {item.title}
                              </Link>
                            )}
                            <p className="mt-0.5 text-ink-secondary">
                              {locationText} ·{' '}
                              {new Date(o.meetupTime).toLocaleString('vi-VN')}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
                              {o.totalAmount.toLocaleString('vi-VN')} ₫
                            </span>
                          </div>
                        </div>

                        {o.status === 'MEETUP_SET' &&
                          o.payment?.method === 'VIETQR' &&
                          o.payment.qrPayload && (
                            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-surface-subtle p-3.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={o.payment.qrPayload}
                                alt={`QR ${o.orderCode}`}
                                className="h-24 w-24 rounded-lg bg-surface object-contain"
                              />
                              <div className="space-y-1 text-xs text-ink-secondary">
                                <p className="font-semibold text-foreground">
                                  Chưa thanh toán VietQR
                                </p>
                                <p>
                                  Nội dung CK:{' '}
                                  <code className="font-medium text-foreground">
                                    CAMPUS {o.orderCode}
                                  </code>
                                </p>
                              </div>
                            </div>
                          )}

                        {(o.status === 'MEETUP_SET' ||
                          o.status === 'PAID' ||
                          o.status === 'DISPUTED' ||
                          (o.status === 'COMPLETED' && !alreadyReviewed)) && (
                          <div className="flex flex-wrap gap-2">
                            {o.status === 'MEETUP_SET' && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === o.id}
                                onClick={() =>
                                  void handleOrderAction(o.id, 'cancel')
                                }
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Hủy đơn
                              </Button>
                            )}

                            {o.status === 'PAID' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={busyId === o.id}
                                  onClick={() =>
                                    void handleOrderAction(o.id, 'complete')
                                  }
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Đã nhận hàng
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === o.id}
                                  onClick={() =>
                                    setDisputingOrderId((prev) =>
                                      prev === o.id ? null : o.id,
                                    )
                                  }
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 text-danger" />
                                  Khiếu nại (3 ngày)
                                </Button>
                              </>
                            )}

                            {(o.status === 'MEETUP_SET' ||
                              o.status === 'PAID' ||
                              o.status === 'DISPUTED') &&
                              o.sellerId && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === `seller-${o.id}`}
                                  onClick={() =>
                                    void openDirectPartnerChat(
                                      o.sellerId!,
                                      o.items[0]?.listing.id,
                                      `seller-${o.id}`,
                                    )
                                  }
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  Nhắn người bán
                                </Button>
                              )}

                            {(o.status === 'PAID' || o.status === 'DISPUTED') && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busyId === o.id}
                                onClick={() => void openAdminSupportChat(o.id)}
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                Chat Admin
                              </Button>
                            )}

                            {o.status === 'COMPLETED' && !alreadyReviewed && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setReviewingOrderId((prev) =>
                                    prev === o.id ? null : o.id,
                                  )
                                }
                              >
                                <Star className="h-3.5 w-3.5" />
                                Đánh giá người bán
                              </Button>
                            )}
                          </div>
                        )}

                        {disputingOrderId === o.id && (
                          <form
                            onSubmit={(e) => void submitDispute(e, o.id)}
                            className="space-y-3 rounded-xl border border-danger-border bg-danger-soft/30 p-4"
                          >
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
                              rows={2}
                              value={disputeDesc}
                              onChange={(e) => setDisputeDesc(e.target.value)}
                              placeholder="Mô tả chi tiết lý do..."
                            />
                            <ListingImagesInput
                              id={`dispute-img-${o.id}`}
                              imageUrls={disputeEvidence}
                              onChange={setDisputeEvidence}
                              onError={(msg) => setNotice(msg)}
                            />
                            <Button
                              type="submit"
                              size="sm"
                              variant="danger"
                              disabled={busyId === o.id}
                            >
                              Gửi khiếu nại
                            </Button>
                          </form>
                        )}

                        {reviewingOrderId === o.id && (
                          <form
                            onSubmit={(e) => void submitReview(e, o.id)}
                            className="space-y-3 rounded-xl bg-surface-subtle p-4"
                          >
                            <div className="flex gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setReviewRating(star)}
                                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                    reviewRating >= star
                                      ? 'border-foreground bg-surface text-foreground'
                                      : 'border-brand-border text-ink-secondary'
                                  }`}
                                >
                                  ★ {star}
                                </button>
                              ))}
                            </div>
                            <Textarea
                              required
                              minLength={2}
                              rows={2}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                            />
                            <Button
                              type="submit"
                              size="sm"
                              variant="nocturne"
                              disabled={busyId === o.id}
                            >
                              Gửi đánh giá
                            </Button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Sell Orders */}
            <section>
              <h2 className="mb-3 text-lg font-semibold text-foreground">
                Đơn bán của bạn ({data.sellOrders.length})
              </h2>
              {data.sellOrders.length === 0 ? (
                <p className="text-sm text-brand-muted">
                  Chưa có đơn bán nào.
                </p>
              ) : (
                <div className="divide-y divide-brand-border border-y border-brand-border">
                  {data.sellOrders.map((o) => {
                    const item = o.items[0]?.listing;
                    return (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-medium text-foreground">
                              {o.orderCode}
                            </span>
                            <Badge
                              variant={
                                o.status === 'COMPLETED' || o.status === 'PAID'
                                  ? 'success'
                                  : o.status === 'DISPUTED' ||
                                      o.status === 'REFUNDED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {ORDER_STATUS_LABELS[o.status] ?? o.status}
                            </Badge>
                          </div>
                          {item && (
                            <p className="mt-1 text-sm font-medium text-foreground">
                              {item.title}
                            </p>
                          )}
                          <p className="mt-0.5 text-ink-secondary">
                            Người mua:{' '}
                            {o.buyer
                              ? `${o.buyer.fullName} (MSSV ${o.buyer.studentCode})`
                              : `${o.guestName ?? 'Khách vãng lai'}${o.guestPhone ? ` · ${o.guestPhone}` : ''}${o.guestEmail ? ` · ${o.guestEmail}` : ''}`}{' '}
                            ·{' '}
                            {o.customLocationLabel ??
                              o.meetingPoint?.buildingName ??
                              'HCMUTE'}{' '}
                            · {new Date(o.meetupTime).toLocaleString('vi-VN')}
                          </p>
                          {o.meetupNote && (
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              Ghi chú hẹn: {o.meetupNote}
                            </p>
                          )}
                          {o.status === 'DISPUTED' && o.dispute?.reason && (
                            <p className="mt-1 text-[11px] font-medium text-danger">
                              Khiếu nại: {o.dispute.reason}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
                            {o.totalAmount.toLocaleString('vi-VN')} ₫
                          </span>
                          {o.buyerId &&
                            (o.status === 'MEETUP_SET' ||
                              o.status === 'PAID' ||
                              o.status === 'DISPUTED') && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === `buyer-${o.id}`}
                                onClick={() =>
                                  void openDirectPartnerChat(
                                    o.buyerId!,
                                    item?.id,
                                    `buyer-${o.id}`,
                                  )
                                }
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                Nhắn người mua
                              </Button>
                            )}
                          {(o.status === 'PAID' || o.status === 'DISPUTED') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busyId === o.id}
                              onClick={() => void openAdminSupportChat(o.id)}
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Chat Admin
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        <div
          className={`${tab === 'profile' ? 'grid' : 'hidden'} grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2`}
        >
          <section className="space-y-4 border-t border-brand-border pt-6">
            <h2 className="text-base font-semibold text-foreground">
              Ngân hàng nhận tiền
            </h2>
            <form onSubmit={saveBank} className="space-y-3">
              <Input
                type="text"
                aria-label="Mã ngân hàng"
                placeholder="Mã ngân hàng (VD: MB, BIDV, VCB)"
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
              />
              <Input
                type="text"
                aria-label="Số tài khoản"
                placeholder="Số tài khoản"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
              />
              <Input
                type="text"
                aria-label="Tên chủ tài khoản"
                placeholder="Tên chủ tài khoản (không dấu)"
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
              />
              <Button type="submit" variant="nocturne">
                Lưu tài khoản ngân hàng
              </Button>
            </form>
          </section>

          <section className="space-y-4 border-t border-brand-border pt-6">
            <h2 className="text-base font-semibold text-foreground">
              Rút tiền về ngân hàng (Tối thiểu{' '}
              {MIN_WITHDRAWAL_AMOUNT.toLocaleString('vi-VN')} ₫)
            </h2>
            <form onSubmit={requestWithdrawal} className="space-y-3">
              <Input
                type="number"
                aria-label="Số tiền rút"
                min={MIN_WITHDRAWAL_AMOUNT}
                step={1000}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(Number(e.target.value))}
              />
              <Button type="submit" variant="primary">
                Gửi lệnh rút tiền
              </Button>
            </form>
            {data.withdrawals.length > 0 && (
              <div className="divide-y divide-brand-border border-t border-brand-border pt-2 text-xs">
                {data.withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between py-2.5 font-sans"
                  >
                    <span>
                      {w.withdrawalCode}
                      {w.rejectionReason && (
                        <span className="mt-1 block max-w-64 text-xs text-danger">
                          {w.rejectionReason}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-medium tabular-nums">
                        {w.amount.toLocaleString('vi-VN')} ₫
                      </span>
                      <Badge
                        variant={w.status === 'PAID' ? 'success' : 'warning'}
                      >
                        {WITHDRAWAL_STATUS_LABELS[
                          w.status as keyof typeof WITHDRAWAL_STATUS_LABELS
                        ] ?? w.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-brand-border pt-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-brand" />
              Mua thêm lượt đăng tin (
              {LISTING_QUOTA_PRICE_VND.toLocaleString('vi-VN')} ₫ / 1 lượt)
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={quotaSlots}
                onChange={(e) => setQuotaSlots(Number(e.target.value))}
                className="w-40"
              >
                <option value={1}>1 lượt (5.000đ)</option>
                <option value={3}>3 lượt (15.000đ)</option>
                <option value={5}>5 lượt (25.000đ)</option>
              </Select>
              <Button
                type="button"
                variant="nocturne"
                disabled={
                  busyId === 'quota' ||
                  data.user.walletBalance <
                    quotaSlots * LISTING_QUOTA_PRICE_VND
                }
                onClick={() => void handleBuyQuota('WALLET')}
              >
                Trừ ví
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busyId === 'quota'}
                onClick={() => void handleBuyQuota('VIETQR')}
              >
                Chuyển VietQR
              </Button>
            </div>
            {quotaQr && (
              <div className="flex items-center gap-3 rounded-xl bg-surface-subtle p-3.5 text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={quotaQr.vietqrUrl}
                  alt="QR mua lượt đăng"
                  className="h-28 w-28 rounded-lg bg-surface object-contain"
                />
                <div>
                  <p className="font-semibold text-foreground">
                    Quét QR để cộng lượt tự động
                  </p>
                  <p className="mt-1">
                    Nội dung:{' '}
                    <code className="font-semibold">
                      {quotaQr.transferContent}
                    </code>
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-brand-border pt-6">
            <h2 className="text-base font-semibold text-foreground">
              Lịch sử biến động ví
            </h2>
            {data.walletTransactions.length === 0 ? (
              <p className="text-xs text-brand-muted">
                Chưa có biến động ví nào.
              </p>
            ) : (
              <div className="divide-y divide-brand-border border-y border-brand-border text-xs">
                {data.walletTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {tx.note || tx.type}
                      </p>
                      <p className="text-[11px] text-brand-muted">
                        {new Date(tx.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        tx.amount >= 0 ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {tx.amount.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className={tab === 'listings' ? 'space-y-4' : 'hidden'}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              Tin đăng của bạn ({data.listings.length})
            </h2>
            {data.listings.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'ACTIVE', label: 'Đang mở' },
                    { key: 'HAS_ORDER', label: 'Có người đặt' },
                    { key: 'SOLD', label: 'Đã bán' },
                    { key: 'HIDDEN', label: 'Đang ẩn' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setListingFilter(pill.key)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      listingFilter === pill.key
                        ? 'border-nocturne bg-nocturne text-surface'
                        : 'border-brand-border bg-surface text-ink-secondary hover:border-foreground hover:text-foreground'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {data.listings.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              Bạn chưa đăng tin nào.
            </p>
          ) : (
            (() => {
              const filteredListings = data.listings.filter((item) => {
                const activeOrders = (item.orderItems ?? [])
                  .map((oi) => oi.order)
                  .filter((o) => o.status !== 'CANCELLED');
                if (listingFilter === 'ACTIVE') return item.status === 'ACTIVE';
                if (listingFilter === 'HAS_ORDER')
                  return activeOrders.length > 0;
                if (listingFilter === 'SOLD') return item.status === 'SOLD';
                if (listingFilter === 'HIDDEN') return item.status === 'HIDDEN';
                return true;
              });

              if (filteredListings.length === 0) {
                return (
                  <p className="text-sm text-ink-secondary">
                    Không có tin đăng nào phù hợp bộ lọc này.
                  </p>
                );
              }

              return (
                <div className="divide-y divide-brand-border border-y border-brand-border text-xs">
                  {filteredListings.map((item) => {
                    const locked =
                      item.status === 'RESERVED' || item.status === 'SOLD';
                    const activeOrders = (item.orderItems ?? [])
                      .map((oi) => oi.order)
                      .filter((o) => o.status !== 'CANCELLED');

                    return (
                      <div key={item.id} className="space-y-2.5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/listings/${item.slug}`}
                              className="text-sm font-medium text-foreground hover:text-brand hover:underline"
                            >
                              {item.title}
                            </Link>
                            {activeOrders.length > 0 ? (
                              <Badge variant="warning">
                                {activeOrders.length} đơn đặt
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-brand-muted">
                                Chưa có người đặt hẹn
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 font-sans">
                            <span className="text-ink-secondary">
                              {item.courseCode}
                            </span>
                            <span className="font-semibold tabular-nums">
                              {item.price.toLocaleString('vi-VN')} ₫
                            </span>
                            <Badge
                              variant={
                                item.status === 'ACTIVE' ? 'success' : 'default'
                              }
                            >
                              {LISTING_STATUS_LABELS[
                                item.status as keyof typeof LISTING_STATUS_LABELS
                              ] ?? item.status}
                            </Badge>
                            {!locked && (
                              <>
                                <Link
                                  href={`/listings/${item.slug}/edit`}
                                  className="inline-flex items-center gap-1 rounded-full border border-brand-border px-3 py-1 font-sans text-[11px] font-medium text-foreground transition-colors hover:border-foreground"
                                >
                                  <Pencil
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Sửa
                                </Link>
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleListingStatus(item.id, item.status)
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-brand-border px-3 py-1 font-sans text-[11px] font-medium text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
                                >
                                  {item.status === 'ACTIVE' ? (
                                    <>
                                      <EyeOff
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Ẩn tin
                                    </>
                                  ) : (
                                    <>
                                      <Eye
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Mở lại
                                    </>
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {activeOrders.length > 0 && (
                          <div className="space-y-2 rounded-xl border border-brand-border/80 bg-surface-subtle/60 p-3">
                            {activeOrders.map((ord) => (
                              <div
                                key={ord.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono font-semibold text-foreground">
                                      {ord.orderCode}
                                    </span>
                                    <Badge
                                      variant={
                                        ord.status === 'COMPLETED' ||
                                        ord.status === 'PAID'
                                          ? 'success'
                                          : ord.status === 'DISPUTED' ||
                                              ord.status === 'REFUNDED'
                                            ? 'danger'
                                            : 'warning'
                                      }
                                    >
                                      {ORDER_STATUS_LABELS[ord.status] ??
                                        ord.status}
                                    </Badge>
                                    {ord.payment && (
                                      <span className="text-[11px] text-ink-secondary">
                                        · TT: {ord.payment.status}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-ink-secondary">
                                    Người đặt:{' '}
                                    <strong className="font-medium text-foreground">
                                      {ord.buyer
                                        ? `${ord.buyer.fullName} (MSSV ${ord.buyer.studentCode})`
                                        : `${ord.guestName ?? 'Khách vãng lai'}${ord.guestPhone ? ` · ${ord.guestPhone}` : ''}${ord.guestEmail ? ` · ${ord.guestEmail}` : ''}`}
                                    </strong>{' '}
                                    ·{' '}
                                    {ord.customLocationLabel ??
                                      ord.meetingPoint?.buildingName ??
                                      'HCMUTE'}{' '}
                                    ·{' '}
                                    {new Date(ord.meetupTime).toLocaleString(
                                      'vi-VN',
                                    )}
                                  </p>
                                  {ord.meetupNote && (
                                    <p className="text-[11px] text-ink-secondary">
                                      Ghi chú: {ord.meetupNote}
                                    </p>
                                  )}
                                </div>
                                {ord.buyerId && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busyId === `ord-${ord.id}`}
                                    onClick={() =>
                                      void openDirectPartnerChat(
                                        ord.buyerId!,
                                        item.id,
                                        `ord-${ord.id}`,
                                      )
                                    }
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    Nhắn người mua
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()
          )}
        </section>
      </main>
    </div>
  );
}
