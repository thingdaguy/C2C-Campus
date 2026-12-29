import Link from 'next/link';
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
export const dynamic = 'force-dynamic';

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');
  const query = adminQuerySchema.parse(await searchParams);
  const { rows, total } = await adminService.orders(query);
  return (
    <>
      <PageHeading
        title="Đơn hàng"
        description="Theo dõi giao dịch từ lúc đặt hẹn đến khi hoàn tất."
      />
      <TableFilters
        query={query}
        statuses={[
          'PENDING',
          'MEETUP_SET',
          'PAID',
          'DISPUTED',
          'COMPLETED',
          'REFUNDED',
          'CANCELLED',
        ]}
        placeholder="Tìm mã đơn, người mua hoặc người bán…"
      />
      <div className="panel overflow-x-auto">
        <table className="data-table min-w-[740px]">
          <thead>
            <tr>
              <th>Đơn hàng</th>
              <th>Người mua / người bán</th>
              <th>Giá trị</th>
              <th>Điểm hẹn</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link
                      className="font-mono text-xs font-semibold text-brand hover:underline"
                      href={`/admin/orders/${r.id}`}
                    >
                      {r.orderCode}
                    </Link>
                    <p className="mt-1 text-xs text-brand-muted">
                      {dateTime(r.createdAt)}
                    </p>
                  </td>
                  <td>
                    <p>{r.buyer?.fullName ?? r.guestName ?? 'Khách chưa đăng nhập'}</p>
                    <p className="mt-1 text-xs text-brand-muted">
                      Bán: {r.seller.fullName}
                    </p>
                  </td>
                  <td className="font-semibold tabular-nums">
                    {money(r.totalAmount)}
                    <p className="mt-1 text-xs font-normal text-brand-muted">
                      {r.totalPoints} điểm
                    </p>
                  </td>
                  <td>
                    {r.meetingPoint?.buildingName ??
                      r.customLocationLabel ??
                      'Ngoài trường'}
                  </td>
                  <td>
                    <Status value={r.status} />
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
