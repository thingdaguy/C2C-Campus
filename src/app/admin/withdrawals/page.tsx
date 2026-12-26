import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { adminService } from '@/modules/admin/admin.service';
import { adminQuerySchema } from '@/modules/admin/admin.schema';
import {
  PageHeading,
  TableFilters,
  Pagination,
  Status,
  EmptyRow,
  money,
  dateTime,
} from '@/components/admin/shared';
import { ActionDialog } from '@/components/admin/ActionDialog';
export const dynamic = 'force-dynamic';

export default async function Withdrawals({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');
  const sp = await searchParams;
  const query = adminQuerySchema.parse({ status: 'PENDING', ...sp });
  const { rows, total } = await adminService.withdrawals(query);
  return (
    <>
      <PageHeading
        title="Giải ngân"
        description="Kiểm tra thông tin nhận tiền trước khi xác nhận đã chi. Yêu cầu bị từ chối được hoàn lại ví."
      />
      <TableFilters
        query={query}
        statuses={['PENDING', 'PAID', 'REJECTED']}
        placeholder="Tìm mã yêu cầu hoặc sinh viên…"
      />
      <div className="panel overflow-x-auto">
        <table className="data-table min-w-[800px]">
          <thead>
            <tr>
              <th>Yêu cầu</th>
              <th>Người nhận</th>
              <th>Số tiền</th>
              <th>Trạng thái</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {r.withdrawalCode}
                    </p>
                    <p className="mt-1 text-xs text-brand-muted">
                      {dateTime(r.createdAt)}
                    </p>
                  </td>
                  <td>
                    <p className="font-medium text-foreground">{r.seller.fullName}</p>
                    <p className="mt-1 font-mono text-[11px] text-brand-muted">
                      {r.bankId} · {r.bankAccountNo}
                    </p>
                  </td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    {money(r.amount)}
                  </td>
                  <td>
                    <Status value={r.status} />
                    {r.rejectionReason && (
                      <p className="mt-2 max-w-52 text-xs text-ink-secondary">
                        {r.rejectionReason}
                      </p>
                    )}
                    {r.bankRefCode && (
                      <p className="mt-2 text-xs text-brand-muted">
                        Mã: {r.bankRefCode}
                      </p>
                    )}
                  </td>
                  <td>
                    <ActionDialog
                      id={r.id}
                      kind="withdrawal"
                      title={r.withdrawalCode}
                      status={r.status}
                      amount={r.amount}
                      qrUrl={r.qrUrl}
                      bank={`${r.bankId} · ${r.bankAccountNo} · ${r.bankAccountName}`}
                    />
                    {r.processedAt && (
                      <p className="mt-2 text-right text-xs text-brand-muted">
                        {dateTime(r.processedAt)}
                      </p>
                    )}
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
