'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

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
    void loadAccount();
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

  if (error) {
    return (
      <main className="mx-auto max-w-3xl flex-1 px-5 py-12">
        <div className="border border-foreground/20 bg-surface p-6">
          <p className="text-sm text-danger">{error}</p>
          <Link href="/login" className="mt-3 inline-block bg-nocturne px-4 py-2 text-xs font-semibold text-surface">
            Đăng nhập ngay
          </Link>
        </div>
      </main>
    );
  }

  if (!data) {
    return <main className="mx-auto max-w-4xl flex-1 px-5 py-12 text-sm text-ink-secondary">Đang tải tài khoản...</main>;
  }

  const refLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${data.user.studentCode}`
      : `/register?ref=${data.user.studentCode}`;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-5 py-10">
      <div className="border border-foreground/20 bg-surface p-6">
        <h1 className="font-display text-2xl font-semibold text-foreground">{data.user.fullName}</h1>
        <p className="mt-1 font-mono text-xs text-ink-secondary">
          {data.user.eduEmail} · MSSV {data.user.studentCode} · {data.user.faculty}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="border border-foreground/15 bg-canvas p-3">
            <p className="text-xs text-ink-secondary">Số dư ví</p>
            <p className="font-mono text-lg font-semibold text-foreground">
              {data.user.walletBalance.toLocaleString('vi-VN')}đ
            </p>
          </div>
          <div className="border border-foreground/15 bg-canvas p-3">
            <p className="text-xs text-ink-secondary">Điểm tín nhiệm</p>
            <p className="font-mono text-lg font-semibold text-foreground">{data.user.creditPoints}</p>
          </div>
          <div className="border border-foreground/15 bg-canvas p-3">
            <p className="text-xs text-ink-secondary">Lượt đăng miễn phí</p>
            <p className="font-mono text-lg font-semibold text-foreground">{data.user.freeListingQuota}</p>
          </div>
          <div className="border border-foreground/15 bg-canvas p-3">
            <p className="text-xs text-ink-secondary">TrustScore</p>
            <p className="font-mono text-lg font-semibold text-foreground">{data.user.trustScore.toFixed(1)} / 5.0</p>
          </div>
        </div>
        <div className="mt-4 border-t border-foreground/15 pt-3 text-xs text-ink-secondary">
          Link mời bạn cùng khoa (+1 lượt đăng miễn phí): <code className="bg-canvas px-2 py-0.5 text-foreground">{refLink}</code>
        </div>
      </div>

      {notice && <div className="border border-brand bg-surface px-4 py-2 text-xs font-medium text-brand">{notice}</div>}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <form onSubmit={saveBank} className="border border-foreground/20 bg-surface p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-foreground">Ngân hàng nhận tiền (Seller)</h2>
          <input
            type="text"
            placeholder="Mã ngân hàng (VD: MB, BIDV, VCB)"
            value={bankId}
            onChange={(e) => setBankId(e.target.value)}
            className="w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Số tài khoản"
            value={bankAccountNo}
            onChange={(e) => setBankAccountNo(e.target.value)}
            className="w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Tên chủ tài khoản (không dấu)"
            value={bankAccountName}
            onChange={(e) => setBankAccountName(e.target.value)}
            className="w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm"
          />
          <button type="submit" className="bg-nocturne px-4 py-2 text-xs font-semibold text-surface">
            Lưu tài khoản ngân hàng
          </button>
        </form>

        <form onSubmit={requestWithdrawal} className="border border-foreground/20 bg-surface p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-foreground">Yêu cầu rút tiền về STK</h2>
          <input
            type="number"
            min={10000}
            step={1000}
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(Number(e.target.value))}
            className="w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm"
          />
          <button type="submit" className="bg-brand px-4 py-2 text-xs font-semibold text-surface">
            Gửi lệnh rút tiền
          </button>
          {data.withdrawals.length > 0 && (
            <div className="mt-3 space-y-1 border-t border-foreground/15 pt-2 text-xs">
              {data.withdrawals.map((w) => (
                <div key={w.id} className="flex justify-between font-mono">
                  <span>{w.withdrawalCode}</span>
                  <span>{w.amount.toLocaleString('vi-VN')}đ · {w.status}</span>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
