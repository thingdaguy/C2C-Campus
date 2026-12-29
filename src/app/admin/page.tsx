import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  Wallet,
  ShieldCheck,
  Users,
  ShoppingBag,
  ShieldAlert,
} from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { adminService } from '@/modules/admin/admin.service';
import {
  PageHeading,
  Status,
  EmptyRow,
  money,
  dateTime,
} from '@/components/admin/shared';
import {
  OverviewTrendChart,
  CategoryDonutWidget,
} from '@/components/admin/OverviewTrendChart';
import {
  SegmentedArcGauge,
  ActivityCalendarCard,
  InsightSpotlightCard,
  PayoutMeterBar,
} from '@/components/admin/OverviewWidgets';

export const dynamic = 'force-dynamic';

export default async function Overview() {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');

  const d = await adminService.overview();
  const totalOrders = d.orders.reduce((n, x) => n + x._count, 0);
  const completedCount =
    d.orders.find((x) => x.status === 'COMPLETED')?._count ?? 0;
  const cancelledCount =
    d.orders.find((x) => x.status === 'CANCELLED')?._count ?? 0;
  const completionRate = totalOrders
    ? Math.round((completedCount / totalOrders) * 100)
    : 0;
  const gmv = d.orders
    .filter((x) => x.status !== 'CANCELLED')
    .reduce((n, x) => n + (x._sum.totalAmount ?? 0), 0);
  const held =
    d.orders.find((x) => x.status === 'PAID')?._sum.totalAmount ?? 0;
  const paidOrdersCount =
    d.orders.find((x) => x.status === 'PAID')?._count ?? 0;

  const deltaLabel =
    d.momDelta >= 0 ? `+${d.momDelta}%` : `${d.momDelta}%`;
  const deltaTone =
    d.momDelta >= 0
      ? 'border-success-border bg-success-soft text-success'
      : 'border-danger-border bg-danger-soft text-danger';

  const kpis = [
    {
      label: 'Giá trị giao dịch',
      value: money(gmv),
      badge: `${deltaLabel} tháng cuối`,
      badgeTone: deltaTone,
      sub: `${totalOrders} đơn trong 6 tháng`,
      href: '/admin/bi',
      icon: ShoppingBag,
    },
    {
      label: 'Tiền đang giữ',
      value: money(held),
      badge: `${paidOrdersCount} đơn đã TT`,
      badgeTone: 'border-warning-border bg-warning-soft text-warning',
      sub: 'Chờ người mua quét QR nhận đồ',
      href: '/admin/orders?status=PAID',
      icon: Wallet,
    },
    {
      label: 'Tin đang mở',
      value: String(d.active),
      badge: `${d.hidden} đã ẩn`,
      badgeTone: 'border-[#ddd8fe] bg-[#f3f1ff] text-[#5b46f6]',
      sub: `${d.users} sinh viên hoạt động`,
      href: '/admin/moderation',
      icon: ShieldCheck,
    },
    {
      label: 'Chờ giải ngân',
      value: money(d.pending._sum.amount ?? 0),
      badge: `${d.pending._count} yêu cầu`,
      badgeTone:
        d.pending._count > 0
          ? 'border-warning-border bg-warning-soft text-warning'
          : 'border-success-border bg-success-soft text-success',
      sub: `Đã chi ${money(d.paidWithdrawals._sum.amount ?? 0)}`,
      href: '/admin/withdrawals',
      icon: Users,
    },
  ];

  return (
    <>
      <PageHeading
        title="Tổng quan điều hành"
        description={`Chào ${user?.fullName.split(' ').at(-1)}, theo dõi dòng tiền, nhịp độ giao dịch và sức khỏe sàn Campus C2C.`}
      >
        <Link
          href="/admin/bi"
          className="admin-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium"
        >
          Mở Studio BI
          <ArrowUpRight size={15} />
        </Link>
      </PageHeading>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <section key={k.label} className="panel flex flex-col justify-between p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-ink-secondary">
                <k.icon size={15} className="text-brand-muted" />
                {k.label}
              </span>
              <Link
                href={k.href}
                aria-label={`Xem chi tiết ${k.label}`}
                className="flex size-8 items-center justify-center rounded-full border border-brand-border bg-[#fafbfc] text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
              >
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <p className="metric-num text-[30px] leading-none text-foreground">
                {k.value}
              </p>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${k.badgeTone}`}
              >
                {k.badge}
              </span>
            </div>

            <p className="mt-3 text-xs text-brand-muted">{k.sub}</p>
          </section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel min-w-0 p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-medium text-foreground">
                Lưu lượng giao dịch 6 tháng
              </h2>
              <div className="mt-2 flex items-center gap-3">
                <span className="metric-num text-[34px] leading-none text-foreground">
                  {totalOrders}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${deltaTone}`}
                >
                  {deltaLabel} so với tháng trước
                </span>
              </div>
            </div>
            <div className="inline-flex rounded-full border border-brand-border bg-[#f6f7fa] p-1 text-xs">
              <span className="rounded-full bg-[#111318] px-3 py-1 font-medium text-white">
                6 tháng
              </span>
              <Link
                href="/admin/bi"
                className="rounded-full px-3 py-1 text-ink-secondary hover:text-foreground"
              >
                Chi tiết BI
              </Link>
            </div>
          </div>
          <OverviewTrendChart monthly={d.monthly} />
        </section>

        <ActivityCalendarCard
          monthKey={d.latestMonthKey}
          dayCounts={d.dayCounts}
          topCourse={d.topCourse}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <InsightSpotlightCard
          crossFacultyPct={d.crossFacultyPct}
          topCourse={d.topCourse}
        />

        <section className="panel flex flex-col justify-between p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-medium text-foreground">
              Cơ cấu danh mục
            </h2>
            <span className="rounded-full border border-brand-border bg-[#fafbfc] px-2.5 py-1 text-[11px] text-ink-secondary">
              Tin đang mở
            </span>
          </div>
          <CategoryDonutWidget categories={d.categories} />
          <p className="panel-well mt-4 px-3.5 py-2.5 text-xs text-ink-secondary">
            Danh mục cân bằng đều giữa giáo trình, thiết bị và bộ kit.
          </p>
        </section>

        <section className="panel flex flex-col justify-between p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-medium text-foreground">
              Chất lượng hoàn tất
            </h2>
            <Link
              href="/admin/orders"
              aria-label="Xem danh sách đơn hàng"
              className="flex size-8 items-center justify-center rounded-full border border-brand-border bg-[#fafbfc] text-ink-secondary hover:border-foreground hover:text-foreground"
            >
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="my-2">
            <SegmentedArcGauge
              rate={completionRate}
              completed={completedCount}
              total={totalOrders}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="panel-well py-2">
              <p className="metric-num text-lg text-success">{completedCount}</p>
              <p className="text-[11px] text-brand-muted">Hoàn tất</p>
            </div>
            <div className="panel-well py-2">
              <p className="metric-num text-lg text-warning">{paidOrdersCount}</p>
              <p className="text-[11px] text-brand-muted">Đang giữ</p>
            </div>
            <div className="panel-well py-2">
              <p className="metric-num text-lg text-danger">{cancelledCount}</p>
              <p className="text-[11px] text-brand-muted">Đã hủy</p>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#eef0f4] px-6 py-4">
            <h2 className="text-[15.5px] font-medium text-foreground">
              Giao dịch mới nhất
            </h2>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              Tất cả đơn hàng
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[560px]">
              <thead>
                <tr>
                  <th>Đơn hàng</th>
                  <th>Người mua</th>
                  <th>Điểm hẹn</th>
                  <th>Giá trị</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link
                        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
                        href={`/admin/orders/${r.id}`}
                      >
                        {r.orderCode}
                      </Link>
                      <p className="mt-1 text-[11px] text-brand-muted">
                        {dateTime(r.createdAt)}
                      </p>
                    </td>
                    <td>
                      <p className="font-medium text-foreground">
                        {r.buyer?.fullName ?? r.guestName ?? 'Khách'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-brand-muted">
                        {r.buyer?.faculty ?? 'Chưa gộp phiên'}
                      </p>
                    </td>
                    <td className="max-w-44 truncate text-xs text-ink-secondary">
                      {r.meetingPoint?.buildingName ??
                        r.customLocationLabel ??
                        'Ngoài trường'}
                    </td>
                    <td className="whitespace-nowrap font-medium tabular-nums text-foreground">
                      {money(r.totalAmount)}
                    </td>
                    <td>
                      <Status value={r.status} />
                    </td>
                  </tr>
                ))}
                {!d.recent.length && <EmptyRow cols={5} />}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <div className="panel flex flex-1 flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15.5px] font-medium text-foreground">
                  Hàng chờ giải ngân
                </h2>
                <Link
                  href="/admin/withdrawals"
                  className="text-xs font-medium text-brand hover:underline"
                >
                  Xử lý ngay
                </Link>
              </div>
              <p className="metric-num mt-4 text-[34px] leading-none text-foreground">
                {money(d.pending._sum.amount ?? 0)}
              </p>
              <p className="mt-2 text-xs text-brand-muted">
                {d.pending._count} yêu cầu đang chờ chuyển khoản VietQR thủ công
              </p>
            </div>

            <div className="mt-5">
              <PayoutMeterBar
                paidCount={d.paidWithdrawals._count}
                totalCount={d.totalWithdrawals}
              />
            </div>
          </div>

          <div className="panel p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-danger-border bg-danger-soft text-danger">
                  <ShieldAlert size={19} />
                </span>
                <div>
                  <h2 className="text-[15px] font-medium text-foreground">
                    Giám sát an toàn
                  </h2>
                  <p className="mt-0.5 text-xs text-brand-muted">
                    {d.alerts} sự kiện rủi ro cao cần rà soát
                  </p>
                </div>
              </div>
              <Link
                href="/admin/audit?risk=HIGH"
                className="rounded-full border border-brand-border bg-[#fafbfc] px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-foreground"
              >
                Mở nhật ký
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
