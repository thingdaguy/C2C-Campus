'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Wallet, Award, Plus, LogOut, Pencil, EyeOff, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface AccountData {
  user: {
    id: string;
    studentCode: string;
    eduEmail: string;
    fullName: string;
    faculty: string;
    creditPoints: number;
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
  }>;
  buyOrders: Array<{
    id: string;
    orderCode: string;
    totalAmount: number;
    status: string;
  }>;
  sellOrders: Array<{
    id: string;
    orderCode: string;
    totalAmount: number;
    status: string;
  }>;
  withdrawals: Array<{
    id: string;
    withdrawalCode: string;
    amount: number;
    status: string;
    rejectionReason?: string;
  }>;
}

export default function AccountPage({ tab = 'profile' }: { tab?: string }) {
  const router = useRouter();
  const [data, setData] = useState<AccountData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bankId, setBankId] = useState('MB');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState(50000);
  const [notice, setNotice] = useState<string | null>(null);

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
      `Đã tạo lệnh rút ${json.data.withdrawal.withdrawalCode} (Chờ Admin chuyển khoản).`,
    );
    void loadAccount();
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
          <Card className="p-6 space-y-4">
            <p className="text-sm text-danger">{error}</p>
            <Link
              href="/login"
              className="inline-block bg-nocturne px-4 py-2 text-xs font-semibold text-surface"
            >
              Đăng nhập ngay
            </Link>
          </Card>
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

  const refLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${data.user.studentCode}`
      : `/register?ref=${data.user.studentCode}`;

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
              Hồ sơ sinh viên · MSSV {data.user.studentCode}
            </p>
            <h1 className="mt-1 font-sans text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
              {data.user.fullName}
            </h1>
            <p className="mt-1.5 font-sans text-xs text-ink-secondary">
              {data.user.eduEmail} · {data.user.faculty}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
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

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card className="p-5">
            <p className="flex items-center gap-1.5 font-sans text-[11px] text-brand-muted">
              <Wallet className="h-3.5 w-3.5 text-brand" />
              Số dư ví
            </p>
            <p className="mt-2 font-sans text-2xl font-semibold text-foreground tabular-nums">
              {data.user.walletBalance.toLocaleString('vi-VN')} ₫
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-sans text-[11px] text-brand-muted">
              Điểm tín nhiệm
            </p>
            <p className="mt-2 font-sans text-2xl font-semibold text-brand tabular-nums">
              {data.user.creditPoints}
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-sans text-[11px] text-brand-muted">
              Lượt đăng miễn phí
            </p>
            <p className="mt-2 font-sans text-2xl font-semibold text-foreground tabular-nums">
              {data.user.freeListingQuota}
            </p>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-1.5 font-sans text-[11px] text-brand-muted">
              <Award className="h-3.5 w-3.5 text-brass-hover" />
              Đánh giá
            </p>
            <p className="mt-2 font-sans text-2xl font-semibold text-success tabular-nums">
              {data.user.trustScore.toFixed(1)}{' '}
              <span className="text-base text-ink-secondary">/ 5.0</span>
            </p>
          </Card>
        </div>

        <Card className="p-4 text-xs text-ink-secondary flex flex-wrap items-center justify-between gap-2">
          <span>
            Link mời bạn cùng khoa (+1 lượt đăng miễn phí khi xác thực):
          </span>
          <code className="break-all bg-canvas px-2.5 py-1 font-sans text-foreground border border-brand-border">
            {refLink}
          </code>
        </Card>

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-brand bg-brand-soft/60 px-4 py-3 text-xs font-medium text-brand"
          >
            {notice}
          </div>
        )}

        <nav
          aria-label="Tài khoản"
          className="flex gap-2 overflow-x-auto border-b border-brand-border pb-3"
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
              className={`shrink-0 rounded-xl px-5 py-3 text-sm font-semibold ${tab === key ? 'bg-brand text-surface' : 'text-ink-secondary hover:bg-surface'}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        {tab === 'orders' && (
          <Card>
            <CardHeader>
              <CardTitle>Giao dịch của bạn</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {[
                  ['Đơn mua', data.buyOrders],
                  ['Đơn bán', data.sellOrders],
                ].map(([label, orders]) => (
                  <section key={String(label)}>
                    <h2 className="mb-3 font-semibold">{String(label)}</h2>
                    {(orders as AccountData['buyOrders']).length ? (
                      (orders as AccountData['buyOrders']).map((o) => (
                        <div
                          key={o.id}
                          className="flex flex-wrap justify-between gap-3 border-t border-brand-border py-4 text-sm"
                        >
                          <span>{o.orderCode}</span>
                          <span>{o.totalAmount.toLocaleString('vi-VN')} ₫</span>
                          <span>
                            {(
                              {
                                PENDING: 'Chờ xử lý',
                                PAID: 'Đã thanh toán',
                                COMPLETED: 'Hoàn tất',
                                CANCELLED: 'Đã hủy',
                                MEETUP_SET: 'Đã hẹn',
                              } as Record<string, string>
                            )[o.status] ?? o.status}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-brand-muted">
                        Chưa có giao dịch.
                      </p>
                    )}
                  </section>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        <div
          className={`${tab === 'profile' ? 'grid' : 'hidden'} grid-cols-1 gap-6 md:grid-cols-2`}
        >
          <Card>
            <CardHeader>
              <CardTitle>Ngân hàng nhận tiền</CardTitle>
            </CardHeader>
            <CardContent>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rút tiền về ngân hàng</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={requestWithdrawal} className="space-y-3">
                <Input
                  type="number"
                  aria-label="Số tiền rút"
                  min={10000}
                  step={1000}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                />
                <Button type="submit" variant="primary">
                  Gửi lệnh rút tiền
                </Button>
              </form>
              {data.withdrawals.length > 0 && (
                <div className="space-y-2 border-t border-brand-border/60 pt-3 text-xs">
                  {data.withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between font-sans"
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
                        <span>{w.amount.toLocaleString('vi-VN')} ₫</span>
                        <Badge
                          variant={w.status === 'PAID' ? 'success' : 'warning'}
                        >
                          {(
                            {
                              PENDING: 'Chờ xử lý',
                              PAID: 'Đã chi',
                              REJECTED: 'Từ chối',
                            } as Record<string, string>
                          )[w.status] ?? w.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className={tab === 'listings' ? '' : 'hidden'}>
          <CardHeader>
            <CardTitle>Tin đăng của bạn ({data.listings.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.listings.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                Bạn chưa đăng tin nào.
              </p>
            ) : (
              <div className="divide-y divide-brand-border/50 text-xs">
                {data.listings.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <Link
                      href={`/listings/${item.slug}`}
                      className="font-semibold text-foreground hover:text-brand"
                    >
                      {item.title}
                    </Link>
                    <div className="flex items-center gap-3 font-sans">
                      <span>{item.courseCode}</span>
                      <span>{item.price.toLocaleString('vi-VN')} ₫</span>
                      <Badge
                        variant={
                          item.status === 'ACTIVE' ? 'success' : 'default'
                        }
                      >
                        {item.status}
                      </Badge>
                      <Link
                        href={`/listings/${item.slug}/edit`}
                        className="inline-flex items-center gap-1 rounded-xl border border-brand-border px-2.5 py-1 font-sans text-[11px] font-semibold text-foreground transition-colors hover:border-brand hover:text-brand"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Sửa
                      </Link>
                      {item.status !== 'SOLD' && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleListingStatus(item.id, item.status)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-brand-border px-2.5 py-1 font-sans text-[11px] font-semibold text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
                        >
                          {item.status === 'ACTIVE' ? (
                            <>
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                              Ẩn tin
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              Mở lại
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
