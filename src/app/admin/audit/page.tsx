import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { adminService } from '@/modules/admin/admin.service';
import { adminQuerySchema } from '@/modules/admin/admin.schema';
import {
  PageHeading,
  Pagination,
  Status,
  EmptyRow,
  dateTime,
  actionLabels,
} from '@/components/admin/shared';
export const dynamic = 'force-dynamic';

export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');
  const query = adminQuerySchema.parse(await searchParams);
  const { rows, total } = await adminService.audit(query);
  return (
    <>
      <PageHeading
        title="Nhật ký hoạt động"
        description="Tra cứu người thực hiện, lý do xử lý và các cảnh báo truy cập."
      />
      <form className="mb-5 flex flex-wrap gap-3">
        <input
          name="q"
          aria-label="Tìm hành động hoặc người thực hiện"
          defaultValue={query.q}
          placeholder="Tìm hành động, lý do hoặc người thực hiện…"
          className="min-w-48 flex-1 rounded-xl border border-brand-border bg-surface px-4 text-sm text-foreground"
        />
        <select
          name="risk"
          aria-label="Mức rủi ro"
          defaultValue={query.risk}
          className="rounded-xl border border-brand-border bg-surface px-3.5 text-sm text-foreground"
        >
          <option value="">Mọi mức rủi ro</option>
          <option value="HIGH">Cao</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="LOW">Thấp</option>
        </select>
        <button className="admin-cta min-h-11 rounded-xl px-5 text-sm font-medium">
          Áp dụng
        </button>
      </form>
      <div className="panel overflow-x-auto">
        <table className="data-table min-w-[740px]">
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Người thực hiện</th>
              <th>Hoạt động</th>
              <th>Lý do / thay đổi</th>
              <th>Rủi ro</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs">
                    {dateTime(r.createdAt)}
                  </td>
                  <td>{r.user?.fullName ?? 'Hệ thống / Khách'}</td>
                  <td className="max-w-72">
                    <p className="font-medium text-foreground">
                      {actionLabels[r.action] ?? r.action}
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] text-brand-muted">
                      {r.action}
                    </p>
                  </td>
                  <td className="max-w-sm">
                    <p>{r.reason || '—'}</p>
                    {r.beforeStatus && (
                      <div className="mt-2 flex items-center gap-2">
                        <Status value={r.beforeStatus} />
                        <span>→</span>
                        <Status value={r.afterStatus || ''} />
                      </div>
                    )}
                  </td>
                  <td>
                    <Status value={r.riskLevel} />
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow />
            )}
          </tbody>
        </table>
      </div>
      <Pagination query={query} total={total} />
    </>
  );
}
