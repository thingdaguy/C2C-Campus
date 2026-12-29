'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, History, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { money, dateTime, actionLabels } from './shared';
type Props = {
  id: string;
  kind: 'listing' | 'withdrawal';
  status: string;
  title: string;
  amount?: number;
  qrUrl?: string;
  bank?: string;
  disableApprove?: boolean;
  disableApproveReason?: string;
};
export function ActionDialog({
  id,
  kind,
  status,
  title,
  amount,
  qrUrl,
  bank,
  disableApprove = false,
  disableApproveReason,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [action, setAction] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  function open(a: string) {
    setAction(a);
    setNote('');
    setError('');
    dialog.current?.showModal();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const url =
        kind === 'listing'
          ? `/api/admin/listings/${id}/status`
          : `/api/admin/withdrawals/${id}/${action === 'PAID' ? 'mark-paid' : 'reject'}`;
      const body =
        kind === 'listing'
          ? { status: action, reason: note }
          : action === 'PAID'
            ? { bankRefCode: note }
            : { reason: note };
      const res = await fetch(url, {
        method: kind === 'listing' ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (!res.ok)
        throw new Error(j.error?.message || 'Không thể lưu thay đổi.');
      dialog.current?.close();
      setNotice('Đã lưu thay đổi.');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối. Thử lại.');
    } finally {
      setBusy(false);
    }
  }
  const label =
    action === 'HIDDEN'
      ? 'Ẩn tin đăng'
      : action === 'ACTIVE'
        ? 'Khôi phục tin'
        : action === 'PAID'
          ? 'Xác nhận đã chi'
          : 'Từ chối và hoàn tiền';
  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        {kind === 'listing' ? (
          status === 'ACTIVE' ? (
            <Button size="sm" variant="outline" onClick={() => open('HIDDEN')}>
              Ẩn tin
            </Button>
          ) : status === 'HIDDEN' ? (
            <Button size="sm" variant="outline" onClick={() => open('ACTIVE')}>
              Khôi phục
            </Button>
          ) : null
        ) : status === 'PENDING' ? (
          <>
            <Button
              size="sm"
              disabled={disableApprove}
              title={disableApprove ? disableApproveReason : undefined}
              onClick={() => open('PAID')}
            >
              {disableApprove ? 'Tạm khóa chi' : 'Xử lý'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => open('REJECTED')}>
              Từ chối
            </Button>
          </>
        ) : null}
      </div>
      {notice && (
        <p role="status" className="mt-2 text-xs text-success">
          {notice}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={`action-${id}`}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-brand-border bg-surface p-0 text-foreground shadow-2xl"
      >
        <form onSubmit={submit} className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={`action-${id}`} className="text-xl font-semibold">
                {label}
              </h2>
              <p className="mt-2 text-sm text-ink-secondary">{title}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              aria-label="Đóng"
              onClick={() => dialog.current?.close()}
              className="rounded-lg p-2"
            >
              <X size={20} />
            </button>
          </div>
          {kind === 'withdrawal' && (
            <div className="my-5 rounded-xl border border-brand-border bg-[#f7f8fa] p-4">
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {money(amount ?? 0)}
              </p>
              <p className="mt-2 break-words text-sm text-ink-secondary">
                {bank}
              </p>
              {action === 'PAID' && qrUrl && (
                <div className="mx-auto mt-4 w-fit rounded-xl bg-white p-2">
                  <img
                    src={qrUrl}
                    alt={`QR của yêu cầu ${title}`}
                    width={240}
                    height={280}
                    className="max-h-60 object-contain"
                  />
                </div>
              )}
              <p className="mt-3 text-xs leading-5 text-brand-muted">
                {action === 'PAID'
                  ? 'Chỉ xác nhận sau khi bạn đã chuyển khoản thành công. Thao tác này không tự động chuyển tiền.'
                  : 'Số tiền sẽ được hoàn lại ví sinh viên khi xác nhận từ chối.'}
              </p>
            </div>
          )}
          <label
            className="mt-5 block text-sm font-medium"
            htmlFor={`note-${id}`}
          >
            {action === 'PAID'
              ? 'Mã tham chiếu ngân hàng (nếu có)'
              : 'Lý do xử lý'}
          </label>
          <textarea
            autoFocus
            id={`note-${id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            required={action !== 'PAID'}
            minLength={action === 'PAID' ? undefined : 3}
            maxLength={action === 'PAID' ? 80 : 500}
            rows={3}
            className="mt-2 w-full rounded-xl border border-brand-border bg-surface p-3 text-sm text-foreground"
            placeholder={
              action === 'PAID'
                ? 'Nhập mã giao dịch…'
                : 'Ghi rõ lý do để lưu vào lịch sử…'
            }
          />
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={busy}
              variant={
                action === 'REJECTED' || action === 'HIDDEN'
                  ? 'danger'
                  : 'primary'
              }
            >
              {busy ? 'Đang lưu…' : label}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
type HistoryRow = {
  id: string;
  action: string;
  reason: string | null;
  createdAt: string;
  user: { fullName: string };
};
export function ListingHistory({ id, slug }: { id: string; slug: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  async function load(p = 1) {
    ref.current?.showModal();
    setLoading(true);
    setError('');
    try {
      const r = await fetch(`/api/admin/listings/${id}/history?page=${p}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'Không thể tải lịch sử.');
      setRows(j.data.rows);
      setTotal(j.data.total);
      setPage(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="mt-2 flex justify-end gap-3">
      <a
        href={`/listings/${slug}`}
        className="inline-flex items-center gap-1 text-xs text-brand"
      >
        <ExternalLink size={14} />
        Xem tin
      </a>
      <button
        onClick={() => void load()}
        className="inline-flex items-center gap-1 text-xs text-brand"
      >
        <History size={14} />
        Lịch sử
      </button>
      <dialog
        ref={ref}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-brand-border bg-surface p-6 text-left text-foreground shadow-2xl"
        aria-label="Lịch sử kiểm duyệt"
      >
        <div className="mb-5 flex justify-between">
          <h2 className="text-xl font-semibold">Lịch sử kiểm duyệt</h2>
          <button
            aria-label="Đóng lịch sử"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        {loading ? (
          <p role="status">Đang tải…</p>
        ) : error ? (
          <p role="alert" className="text-danger">
            {error}
            <button className="ml-3 underline" onClick={() => void load(page)}>
              Thử lại
            </button>
          </p>
        ) : rows.length ? (
          rows.map((r) => (
            <div key={r.id} className="border-b border-brand-border py-4">
              <p className="font-semibold">
                {actionLabels[r.action] ?? r.action}
              </p>
              <p className="mt-2 text-sm">{r.reason}</p>
              <p className="mt-2 text-xs text-brand-muted">
                {r.user.fullName} · {dateTime(r.createdAt)}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-brand-muted">
            Chưa có thao tác kiểm duyệt.
          </p>
        )}
        <div className="mt-4 flex justify-between">
          {page > 1 && (
            <button onClick={() => void load(page - 1)}>Trang trước</button>
          )}
          {page * 15 < total && (
            <button onClick={() => void load(page + 1)}>Trang sau</button>
          )}
        </div>
      </dialog>
    </div>
  );
}
