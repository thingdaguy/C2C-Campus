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
  actionLabels,
} from '@/components/admin/shared';
import { ActionDialog, ListingHistory } from '@/components/admin/ActionDialog';
export const dynamic = 'force-dynamic';

export default async function Moderation({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const query = adminQuerySchema.parse(await searchParams);
  const { rows, total } = await adminService.listings(query);
  return (
    <>
      <PageHeading
        title="Kiểm duyệt tin đăng"
        description="Kiểm tra nội dung, xử lý tin không phù hợp và ghi rõ lý do cho mỗi thay đổi."
      />
      <TableFilters
        query={query}
        statuses={['ACTIVE', 'HIDDEN', 'RESERVED', 'SOLD']}
        placeholder="Tìm tiêu đề, mã học phần hoặc người bán…"
      />
      <div className="panel overflow-x-auto">
        <table className="data-table min-w-[780px]">
          <thead>
            <tr>
              <th>Tin đăng</th>
              <th>Người bán</th>
              <th>Giá</th>
              <th>Trạng thái</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="flex max-w-sm items-center gap-3">
                      {r.images[0] && (
                        <img
                          src={r.images[0].imageUrl}
                          alt=""
                          width={48}
                          height={56}
                          className="h-14 w-12 rounded-lg object-cover"
                        />
                      )}
                      <div>
                        <Link
                          href={`/listings/${r.slug}`}
                          className="font-semibold hover:text-brand"
                        >
                          {r.title}
                        </Link>
                        <p className="mt-1 text-xs text-brand-muted">
                          {r.courseCode}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {r.seller.fullName}
                    <p className="mt-1 text-xs text-brand-muted">
                      {r.seller.studentCode}
                    </p>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">
                    {money(r.price)}
                  </td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td>
                    <ActionDialog
                      id={r.id}
                      kind="listing"
                      title={r.title}
                      status={r.status}
                    />
                    <ListingHistory id={r.id} slug={r.slug} />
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
