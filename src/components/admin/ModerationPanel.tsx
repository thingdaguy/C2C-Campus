'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, EyeOff, RotateCcw, Search, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export interface ModerationListingRow {
  id: string;
  slug: string;
  title: string;
  courseCode: string;
  category: string;
  price: number;
  status: 'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN';
  createdAt: string;
  seller: {
    studentCode: string;
    fullName: string;
    faculty: string;
  };
}

export function ModerationPanel({
  initialListings,
  actorRole,
}: {
  initialListings: ModerationListingRow[];
  actorRole: 'MODERATOR' | 'ADMIN';
}) {
  const [listings, setListings] = useState<ModerationListingRow[]>(initialListings);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'HIDDEN' | 'SOLD'>('ALL');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleToggleStatus(id: string, nextStatus: 'ACTIVE' | 'HIDDEN') {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/listings/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotice(json.error?.message ?? 'Không thể cập nhật trạng thái tin.');
        return;
      }
      setListings((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
      );
      setNotice(
        nextStatus === 'HIDDEN'
          ? 'Đã ẩn tin vi phạm khỏi sàn công khai.'
          : 'Đã khôi phục tin đăng lên sàn.',
      );
    } catch {
      setNotice('Lỗi kết nối máy chủ.');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = listings.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.seller.studentCode.toLowerCase().includes(q) ||
        item.seller.fullName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = listings.filter((l) => l.status === 'ACTIVE').length;
  const hiddenCount = listings.filter((l) => l.status === 'HIDDEN').length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border pb-6">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            RBAC MODERATION · VAI TRÒ {actorRole}
          </p>
          <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
            Kiểm duyệt tin đăng nội bộ
          </h1>
          <p className="text-sm text-ink-secondary">
            Ẩn nhanh các tin sai học phần, giá bất thường hoặc vi phạm quy chế trao đổi của HCMUTE.
          </p>
        </div>

        <div className="flex items-center gap-5 border border-foreground/15 bg-surface px-5 py-3">
          <div>
            <div className="font-mono text-[11px] uppercase text-brand-muted">Đang mở</div>
            <div className="font-display text-2xl font-semibold text-success tabular-nums">
              {activeCount}
            </div>
          </div>
          <div className="h-8 w-px bg-brand-border" aria-hidden="true" />
          <div>
            <div className="font-mono text-[11px] uppercase text-brand-muted">Đã ẩn</div>
            <div className="font-display text-2xl font-semibold text-danger tabular-nums">
              {hiddenCount}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'ACTIVE', 'HIDDEN', 'SOLD'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`cursor-pointer border px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'border-nocturne bg-nocturne text-surface'
                  : 'border-foreground/15 bg-surface text-ink-secondary hover:border-foreground/35'
              }`}
            >
              {st === 'ALL' ? `Tất cả (${listings.length})` : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-brand-muted" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên tin, mã môn, MSSV..."
            className="pl-8 text-xs"
          />
        </div>
      </div>

      {notice && (
        <div className="border border-brand bg-brand-soft/60 px-4 py-2.5 text-xs font-medium text-brand">
          {notice}
        </div>
      )}

      <div className="overflow-x-auto border border-foreground/20 bg-surface">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-brand-border bg-mineral font-mono text-[11px] uppercase tracking-wider text-brand-muted">
              <th className="px-4 py-3">Tin đăng &amp; Môn học</th>
              <th className="px-4 py-3">Người bán</th>
              <th className="px-4 py-3">Giá</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác kiểm duyệt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border/60">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-canvas/60">
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/listings/${item.slug}`}
                      className="font-semibold text-foreground hover:text-brand"
                    >
                      {item.title}
                    </Link>
                    <ExternalLink className="h-3 w-3 text-brand-muted" aria-hidden="true" />
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-brand-muted">
                    {item.courseCode} · {item.category}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <Link
                    href={`/sellers/${item.seller.studentCode}`}
                    className="font-medium text-foreground hover:text-brand"
                  >
                    {item.seller.fullName}
                  </Link>
                  <div className="font-mono text-[11px] text-brand-muted">
                    {item.seller.studentCode}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono font-semibold text-foreground tabular-nums">
                  {item.price === 0 ? 'Miễn phí' : `${item.price.toLocaleString('vi-VN')} ₫`}
                </td>
                <td className="px-4 py-3.5">
                  <Badge
                    variant={
                      item.status === 'ACTIVE'
                        ? 'success'
                        : item.status === 'HIDDEN'
                          ? 'danger'
                          : 'default'
                    }
                  >
                    {item.status}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 text-right">
                  {item.status === 'ACTIVE' ? (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleToggleStatus(item.id, 'HIDDEN')}
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-danger/40 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-surface disabled:opacity-50"
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Ẩn tin vi phạm
                    </button>
                  ) : item.status === 'HIDDEN' ? (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleToggleStatus(item.id, 'ACTIVE')}
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-success-border bg-success-soft px-3 py-1.5 text-xs font-semibold text-success transition-colors hover:bg-success hover:text-surface disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Khôi phục
                    </button>
                  ) : (
                    <span className="font-mono text-[11px] text-brand-muted">Không khả dụng</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
