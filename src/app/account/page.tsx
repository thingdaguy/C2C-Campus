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
  buyOrders: Array<{ id: string; orderCode: string; totalAmount: number; status: string }>;
  sellOrders: Array<{ id: string; orderCode: string; totalAmount: number; status: string }>;
  withdrawals: Array<{ id: string; withdrawalCode: string; amount: number; status: string }>;
}

export default function AccountPage() {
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
    if (json.data.user.bankAccountNo) setBankAccountNo(json.data.user.bankAccountNo);
    if (json.data.user.bankAccountName) setBankAccountName(json.data.user.bankAccountName);
  }

  useEffect(() => {
    let active = true;
    fetch('/api/account')
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok || !json.ok) {
          setError(json.error?.message ?? 'Vui lòng đăng nhập để xem tài khoản.');
          return;
        }
        setData(json.data);
        if (json.data.user.bankId) setBankId(json.data.user.bankId);
        if (json.data.user.bankAccountNo) setBankAccountNo(json.data.user.bankAccountNo);
        if (json.data.user.bankAccountName) setBankAccountName(json.data.user.bankAccountName);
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
    setNotice(nextStatus === 'HIDDEN' ? 'Đã ẩn tin đăng khỏi sàn.' : 'Đã mở lại tin đăng.');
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
    setNotice(`Đã tạo lệnh rút ${json.data.withdrawal.withdrawalCode} (Chờ Admin chuyển khoản).`);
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
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border/80 pb-6">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
              Hồ sơ sinh viên · MSSV {data.user.studentCode}
            </p>
            <h1 className="mt-1 font-display text-4xl font-normal tracking-[-0.035em] text-foreground sm:text-5xl">
              {data.user.fullName}
            </h1>
            <p className="mt-1.5 font-mono text-xs text-ink-secondary">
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
            <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-brand-muted">
              <Wallet className="h-3.5 w-3.5 text-brand" />
              Số dư ví Seller
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
              {data.user.walletBalance.toLocaleString('vi-VN')} ₫
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-mono text-[11px] uppercase text-brand-muted">Điểm tín nhiệm</p>
            <p className="mt-2 font-display text-3xl font-semibold text-brand tabular-nums">
              {data.user.creditPoints}
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-mono text-[11px] uppercase text-brand-muted">Lượt đăng miễn phí</p>
            <p className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
              {data.user.freeListingQuota}
            </p>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-brand-muted">
              <Award className="h-3.5 w-3.5 text-brass-hover" />
              TrustScore
            </p>
            <p className="mt-2 font-display text-3xl font-semibold text-success tabular-nums">
              {data.user.trustScore.toFixed(1)} <span className="text-base text-ink-secondary">/ 5.0</span>
            </p>
          </Card>
        </div>

        <Card className="p-4 text-xs text-ink-secondary flex flex-wrap items-center justify-between gap-2">
          <span>Link mời bạn cùng khoa (+1 lượt đăng miễn phí khi xác thực):</span>
          <code className="bg-canvas px-2.5 py-1 font-mono text-foreground border border-brand-border">
            {refLink}
          </code>
        </Card>

        {notice && (
          <div className="border border-brand bg-brand-soft/60 px-4 py-3 text-xs font-medium text-brand">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Ngân hàng nhận tiền (Seller)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveBank} className="space-y-3">
                <Input
                  type="text"
                  placeholder="Mã ngân hàng (VD: MB, BIDV, VCB)"
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                />
                <Input
                  type="text"
                  placeholder="Số tài khoản"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                />
                <Input
                  type="text"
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
              <CardTitle>Yêu cầu rút tiền về STK</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={requestWithdrawal} className="space-y-3">
                <Input
                  type="number"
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
                    <div key={w.id} className="flex items-center justify-between font-mono">
                      <span>{w.withdrawalCode}</span>
                      <div className="flex items-center gap-2">
                        <span>{w.amount.toLocaleString('vi-VN')} ₫</span>
                        <Badge variant={w.status === 'PAID' ? 'success' : 'warning'}>
                          {w.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Tin đăng của bạn ({data.listings.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.listings.length === 0 ? (
              <p className="text-xs text-ink-secondary">Bạn chưa đăng tin nào.</p>
            ) : (
              <div className="divide-y divide-brand-border/50 text-xs">
                {data.listings.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <Link href={`/listings/${item.slug}`} className="font-semibold text-foreground hover:text-brand">
                      {item.title}
                    </Link>
                    <div className="flex items-center gap-3 font-mono">
                      <span>{item.courseCode}</span>
                      <span>{item.price.toLocaleString('vi-VN')} ₫</span>
                      <Badge variant={item.status === 'ACTIVE' ? 'success' : 'default'}>
                        {item.status}
                      </Badge>
                      <Link
                        href={`/listings/${item.slug}/edit`}
                        className="inline-flex items-center gap-1 border border-foreground/20 px-2.5 py-1 font-sans text-[11px] font-semibold text-foreground transition-colors hover:border-brand hover:text-brand"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Sửa
                      </Link>
                      {item.status !== 'SOLD' && (
                        <button
                          type="button"
                          onClick={() => toggleListingStatus(item.id, item.status)}
                          className="inline-flex cursor-pointer items-center gap-1 border border-foreground/20 px-2.5 py-1 font-sans text-[11px] font-semibold text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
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
