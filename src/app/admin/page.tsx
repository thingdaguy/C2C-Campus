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
    d.momDelta >= 0 ? `+${d.momDelta}% tháng cuối` : `${d.momDelta}% tháng cuối`;
  const deltaTone =
    d.momDelta >= 0
      ? 'border-success-border bg-success-soft text-success'
      : 'border-danger-border bg-danger-soft text-danger';

  const kpis = [
    {
      label: 'Giá trị giao dịch',
      value: money(gmv),
      badge: deltaLabel,
      badgeTone: deltaTone,
      sub: `${totalOrders} đơn trong 6 tháng`,
      href: '/admin/bi',
      icon: ShoppingBag,
    },
    {
      label: 'Tiền đang giữ (Escrow)',
      value: money(held),
      badge: `${paidOrdersCount} đơn đã TT`,
      badgeTone: 'border-warning-border bg-warning-soft text-warning',
      sub: 'Chờ người mua quét QR nhận đồ',
      href: '/admin/orders?status=PAID',
      icon: Wallet,
    },
    {
      label: 'Tin đăng hoạt động',
      value: String(d.active),
      badge: `${d.hidden} đã ẩn`,
      badgeTone: 'border-[#333c57] bg-[#1a1f30] text-brand',
      sub: `${d.users} sinh viên đang hoạt động`,
      href: '/admin/moderation',
      icon: ShieldCheck,
    },
    {
      label: 'Yêu cầu giải ngân',
      value: money(d.pending._sum.amount ?? 0),
      badge: `${d.pending._count} chờ xử lý`,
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
        description={`Chào ${user?.fullName.split(' ').at(-1)}, theo dõi dòng tiền, nhịp độ giao dịch và sức khỏe cộng đồng Campus C2C.`}
      >
        <Link
          href="/admin/bi"
          className="admin-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
        >
          Mở Studio BI
          <ArrowUpRight size={16} />
        </Link>
      </PageHeading>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <section key={k.label} className="panel flex flex-col justify-between p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                <k.icon size={15} className="text-brand-muted" />
                {k.label}
              </span>
              <Link
                href={k.href}
                aria-label={`Xem chi tiết ${k.label}`}
                className="flex size-8 items-center justify-center rounded-full border border-brand-border bg-[#161b28] text-ink-secondary transition-colors hover:border-brand hover:text-foreground"
              >
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                {k.value}
              </p>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${k.badgeTone}`}
              >
                {k.badge}
              </span>
            </div>

            <p className="mt-3 text-xs text-brand-muted">{k.sub}</p>
          </section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel min-w-0 p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Lưu lượng giao dịch 6 tháng
              </h2>
              <p className="mt-1 text-xs text-brand-muted">
                Số đơn tạo theo tháng · cột sáng đánh dấu tháng cao điểm
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold tabular-nums ${deltaTone}`}
            >
              {deltaLabel}
            </span>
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
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">
              Cơ cấu danh mục tin mở
            </h2>
            <p className="mt-1 mb-5 text-xs text-brand-muted">
              Phân bổ giáo trình, thiết bị và bộ kit đang đăng
            </p>
          </div>
          <CategoryDonutWidget categories={d.categories} />
        </section>

        <section className="panel flex flex-col justify-between p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Chất lượng hoàn tất đơn
              </h2>
              <p className="mt-1 text-xs text-brand-muted">
                Tỷ lệ giao dịch thành công trên toàn sàn
              </p>
            </div>
            <Link
              href="/admin/orders"
              aria-label="Xem danh sách đơn hàng"
              className="flex size-8 items-center justify-center rounded-full border border-brand-border bg-[#161b28] text-ink-secondary hover:border-brand hover:text-foreground"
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
            <div className="rounded-xl border border-brand-border bg-[#0e1118] py-2">
              <p className="font-semibold tabular-nums text-success">
                {completedCount}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-muted">Hoàn tất</p>
            </div>
            <div className="rounded-xl border border-brand-border bg-[#0e1118] py-2">
              <p className="font-semibold tabular-nums text-warning">
                {paidOrdersCount}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-muted">Đang giữ</p>
            </div>
            <div className="rounded-xl border border-brand-border bg-[#0e1118] py-2">
              <p className="font-semibold tabular-nums text-danger">
                {cancelledCount}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-muted">Đã hủy</p>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className="panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-brand-border px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Giao dịch mới nhất
              </h2>
              <p className="mt-0.5 text-xs text-brand-muted">
                Cập nhật trực tiếp từ sổ cái đơn hàng
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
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
                        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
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
                        {r.buyer.fullName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-brand-muted">
                        {r.buyer.faculty}
                      </p>
                    </td>
                    <td className="max-w-44 truncate text-xs text-ink-secondary">
                      {r.meetingPoint.buildingName}
                    </td>
                    <td className="whitespace-nowrap font-semibold tabular-nums text-foreground">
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
                <h2 className="text-[15px] font-semibold text-foreground">
                  Hàng chờ giải ngân
                </h2>
                <Link
                  href="/admin/withdrawals"
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  Xử lý ngay
                </Link>
              </div>
              <p className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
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
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-danger-border bg-danger-soft text-danger">
                  <ShieldAlert size={19} />
                </span>
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">
                    Giám sát an toàn
                  </h2>
                  <p className="mt-0.5 text-xs text-brand-muted">
                    {d.alerts} sự kiện rủi ro cao cần rà soát
                  </p>
                </div>
              </div>
              <Link
                href="/admin/audit?risk=HIGH"
                className="rounded-lg border border-brand-border bg-[#161b28] px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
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
