import Link from 'next/link';
import { Search, ArrowLeft, ArrowRight } from 'lucide-react';
import { PAGE_SIZE, type AdminQuery } from '@/modules/admin/admin.schema';
export const statusLabels: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  MEETUP_SET: 'Đã hẹn',
  PAID: 'Đã thanh toán',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  ACTIVE: 'Đang đăng',
  HIDDEN: 'Đã ẩn',
  SOLD: 'Đã bán',
  RESERVED: 'Đã giữ chỗ',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
};
export const actionLabels: Record<string, string> = {
  LISTING_HIDDEN: 'Ẩn tin đăng',
  LISTING_RESTORED: 'Khôi phục tin',
  WITHDRAWAL_PAID: 'Xác nhận đã chi',
  WITHDRAWAL_REJECTED: 'Từ chối rút tiền',
};
export const money = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    n,
  );
export const dateTime = (value: string | Date) =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
export function Status({ value }: { value: string }) {
  const color = ['COMPLETED', 'PAID', 'ACTIVE', 'LOW'].includes(value)
    ? 'bg-success-soft text-success'
    : ['REJECTED', 'CANCELLED', 'HIDDEN', 'HIGH'].includes(value)
      ? 'bg-danger-soft text-danger'
      : 'bg-warning-soft text-warning';
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${color}`}
    >
      {statusLabels[value] ?? value}
    </span>
  );
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="page-heading">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-secondary">
          {description}
        </p>
      </div>
      {children}
    </header>
  );
}
export function TableFilters({
  query,
  statuses,
  placeholder = 'Tìm kiếm…',
}: {
  query: AdminQuery;
  statuses?: string[];
  placeholder?: string;
}) {
  return (
    <form method="GET" className="mb-5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-48 flex-1">
        <Search
          size={17}
          className="absolute left-3.5 top-3.5 text-brand-muted"
        />
        <input
          aria-label="Từ khóa"
          name="q"
          defaultValue={query.q}
          placeholder={placeholder}
          className="w-full rounded-xl border border-brand-border bg-surface py-3 pl-10 pr-3 text-sm"
        />
      </div>
      {statuses && (
        <select
          aria-label="Trạng thái"
          name="status"
          defaultValue={query.status}
          className="rounded-xl border border-brand-border bg-surface px-3"
        >
          <option value="">Tất cả trạng thái</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      )}
      <button className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-surface">
        Áp dụng
      </button>
    </form>
  );
}
export function Pagination({
  query,
  total,
}: {
  query: AdminQuery;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  function href(page: number) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(query))
      if (v && k !== 'page') p.set(k, String(v));
    p.set('page', String(page));
    return `?${p}`;
  }
  return (
    <div className="mt-5 flex items-center justify-between gap-3 text-xs text-brand-muted">
      <span>
        {total} kết quả · Trang {query.page}/{pages}
      </span>
      <div className="flex gap-2">
        {query.page > 1 && (
          <Link
            aria-label="Trang trước"
            href={href(query.page - 1)}
            className="rounded-lg border border-brand-border bg-surface p-3"
          >
            <ArrowLeft size={16} />
          </Link>
        )}
        {query.page < pages && (
          <Link
            aria-label="Trang sau"
            href={href(query.page + 1)}
            className="rounded-lg border border-brand-border bg-surface p-3"
          >
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </div>
  );
}
export function EmptyRow({ cols = 5 }: { cols?: number }) {
  return (
    <tr>
      <td colSpan={cols} className="py-12 text-center text-brand-muted">
        Không có kết quả phù hợp. Thử đổi từ khóa hoặc bộ lọc.
      </td>
    </tr>
  );
}
