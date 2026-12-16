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

import {
  ArrowUpRight,
  Wallet,
  ShieldCheck,
  Users,
  ShoppingBag,
} from 'lucide-react';
export default async function Overview() {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');
  const d = await adminService.overview();
  const completed = d.orders.find((x) => x.status === 'COMPLETED');
  const gmv = d.orders
    .filter((x) => x.status !== 'CANCELLED')
    .reduce((n, x) => n + (x._sum.totalAmount ?? 0), 0);
  const held = d.orders.find((x) => x.status === 'PAID')?._sum.totalAmount ?? 0;
  const cards = [
    {
      label: 'Giá trị giao dịch',
      value: money(gmv),
      note: 'Không bao gồm đơn hủy',
      icon: ShoppingBag,
    },
    {
      label: 'Tiền đang giữ',
      value: money(held),
      note: 'Đơn đã thanh toán, chưa hoàn tất',
      icon: Wallet,
    },
    {
      label: 'Tin đang mở',
      value: d.active,
      note: `${d.hidden} tin đã ẩn`,
      icon: ShieldCheck,
    },
    {
      label: 'Sinh viên hoạt động',
      value: d.users,
      note: `${completed?._count ?? 0} giao dịch hoàn tất`,
      icon: Users,
    },
  ];
  return (
    <>
      <PageHeading
        title="Tổng quan"
        description={`Chào ${user?.fullName.split(' ').at(-1)}, đây là tình hình sàn giao dịch hôm nay.`}
      >
        <Link
          href="/admin/bi"
          className="inline-flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-sm font-semibold text-brand"
        >
          Xem phân tích
          <ArrowUpRight size={17} />
        </Link>
      </PageHeading>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <section key={c.label} className="panel p-5">
            <div className="mb-5 flex items-center justify-between text-sm text-ink-secondary">
              <h2>{c.label}</h2>
              <c.icon size={18} className="text-brand" />
            </div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {c.value}
            </p>
            <p className="mt-2 text-xs text-brand-muted">{c.note}</p>
          </section>
        ))}
      </div>
      <div className="mt-7 grid gap-6 xl:grid-cols-[1fr_330px]">
        <section className="panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between p-5">
            <h2 className="font-semibold">Giao dịch gần đây</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-brand"
            >
              Tất cả đơn hàng
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[520px]">
              <thead>
                <tr>
                  <th>Đơn hàng</th>
                  <th>Người mua</th>
                  <th>Giá trị</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link
                        className="font-semibold text-brand"
                        href={`/admin/orders/${r.id}`}
                      >
                        {r.orderCode}
                      </Link>
                      <p className="mt-1 text-xs text-brand-muted">
                        {dateTime(r.createdAt)}
                      </p>
                    </td>
                    <td>{r.buyer.fullName}</td>
                    <td className="whitespace-nowrap tabular-nums">
                      {money(r.totalAmount)}
                    </td>
                    <td>
                      <Status value={r.status} />
                    </td>
                  </tr>
                ))}
                {!d.recent.length && <EmptyRow cols={4} />}
              </tbody>
            </table>
          </div>
        </section>
        <section className="space-y-4">
          <div className="rounded-2xl bg-brand p-6 text-surface">
            <Wallet size={24} />
            <h2 className="mt-5 text-lg font-semibold">Yêu cầu đang chờ</h2>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {money(d.pending._sum.amount ?? 0)}
            </p>
            <p className="mt-2 text-sm text-surface/80">
              {d.pending._count} yêu cầu rút tiền cần xử lý
            </p>
            <Link
              href="/admin/withdrawals"
              className="mt-6 flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm font-semibold text-brand"
            >
              Mở hàng chờ
              <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="panel p-6">
            <ShieldCheck size={22} className="text-brand" />
            <h2 className="mt-4 font-semibold">Giám sát vận hành</h2>
            <p className="mt-2 text-sm leading-6 text-ink-secondary">
              {d.alerts} cảnh báo rủi ro cao được ghi nhận. Xem nhật ký để kiểm
              tra từng sự kiện.
            </p>
            <Link
              href="/admin/audit?risk=HIGH"
              className="mt-4 inline-block text-sm font-semibold text-brand"
            >
              Xem cảnh báo
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
