import Link from 'next/link';
import { Search, ArrowLeft, ArrowRight } from 'lucide-react';
import { PAGE_SIZE, type AdminQuery } from '@/modules/admin/admin.schema';

export const statusLabels: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  MEETUP_SET: 'Đã hẹn',
  PAID: 'Đã thanh toán',
  DISPUTED: 'Đang khiếu nại',
  COMPLETED: 'Hoàn tất',
  REFUNDED: 'Đã hoàn tiền',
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
  ORDER_DISPUTED: 'Người mua khiếu nại đơn',
  ORDER_REFUNDED: 'Admin hoàn tiền đơn hàng',
  ORDER_COMPLETED: 'Admin giải ngân hoàn tất đơn',
  ORDER_CANCELLED: 'Hủy đơn hàng',
  'UNAUTHORIZED_ROLE_ACCESS:MODERATOR': 'Truy cập vượt quyền (Kiểm duyệt viên)',
  'UNAUTHORIZED_ROLE_ACCESS:STUDENT': 'Truy cập trái phép khu quản trị (Sinh viên)',
  VIETQR_SIGNATURE_MISMATCH_RETRY: 'Sai chữ ký xác thực VietQR',
  RAPID_ORDER_CANCELLATION_DETECTED: 'Hủy nhiều đơn liên tiếp bất thường',
  MULTIPLE_OTP_FAILURES_EDU_EMAIL: 'Nhập sai mã OTP nhiều lần',
  NEW_DEVICE_LOGIN_CAMPUS_WIFI: 'Đăng nhập từ thiết bị mới',
  ADMIN_ROLE_AUDIT_EXPORT: 'Truy xuất nhật ký quản trị',
  ADMIN_AI_SQL_QUERY: 'Trợ lý BI truy vấn SQL chỉ-đọc',
};

export const money = (n: number) =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;

export const dateTime = (value: string | Date) =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));

export function Status({ value }: { value: string }) {
  const isSuccess = ['COMPLETED', 'PAID', 'ACTIVE', 'LOW'].includes(value);
  const isDanger = [
    'REJECTED',
    'CANCELLED',
    'HIDDEN',
    'HIGH',
    'DISPUTED',
    'REFUNDED',
  ].includes(value);
  const pillClass = isSuccess
    ? 'border-success-border bg-success-soft text-success'
    : isDanger
      ? 'border-danger-border bg-danger-soft text-danger'
      : 'border-warning-border bg-warning-soft text-warning';
  const dotClass = isSuccess
    ? 'bg-success'
    : isDanger
      ? 'bg-danger'
      : 'bg-warning';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-medium ${pillClass}`}
    >
      <span className={`size-1.5 rounded-full ${dotClass}`} />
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
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="page-heading text-foreground">{title}</h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-ink-secondary">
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
      <div className="relative min-w-52 flex-1">
        <Search
          size={16}
          className="pointer-events-none absolute left-3.5 top-3.5 text-brand-muted"
        />
        <input
          aria-label="Từ khóa"
          name="q"
          defaultValue={query.q}
          placeholder={placeholder}
          className="w-full rounded-xl border border-brand-border bg-surface py-2.5 pl-10 pr-3 text-sm text-foreground"
        />
      </div>
      {statuses && (
        <select
          aria-label="Trạng thái"
          name="status"
          defaultValue={query.status}
          className="rounded-xl border border-brand-border bg-surface px-3.5 text-sm text-foreground"
        >
          <option value="">Tất cả trạng thái</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      )}
      <button className="admin-cta min-h-11 rounded-xl px-5 text-sm font-medium">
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
      <span className="tabular-nums">
        {total} kết quả · Trang {query.page}/{pages}
      </span>
      <div className="flex gap-2">
        {query.page > 1 && (
          <Link
            aria-label="Trang trước"
            href={href(query.page - 1)}
            className="rounded-lg border border-brand-border bg-surface p-2.5 text-ink-secondary hover:border-[#343c54] hover:text-foreground"
          >
            <ArrowLeft size={16} />
          </Link>
        )}
        {query.page < pages && (
          <Link
            aria-label="Trang sau"
            href={href(query.page + 1)}
            className="rounded-lg border border-brand-border bg-surface p-2.5 text-ink-secondary hover:border-[#343c54] hover:text-foreground"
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
