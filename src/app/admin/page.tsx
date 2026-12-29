import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  Wallet,
  Sparkles,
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
    (d.orders.find((x) => x.status === 'CANCELLED')?._count ?? 0) +
    (d.orders.find((x) => x.status === 'REFUNDED')?._count ?? 0);
  const disputedCount =
    d.orders.find((x) => x.status === 'DISPUTED')?._count ?? 0;
  const paidOrdersCount =
    d.orders.find((x) => x.status === 'PAID')?._count ?? 0;
  const completionRate = totalOrders
    ? Math.round((completedCount / totalOrders) * 100)
    : 0;

  const settledGmv = d.orders
    .filter((x) =>
      ['PAID', 'DISPUTED', 'COMPLETED'].includes(x.status),
    )
    .reduce((n, x) => n + (x._sum.totalAmount ?? 0), 0);

  const cf = d.cashflow;
  const sellerLiabilityTotal =
    cf.sellerWalletTotal + cf.withdrawalPendingAmount;

  const deltaLabel =
    d.momDelta >= 0 ? `+${d.momDelta}%` : `${d.momDelta}%`;
  const deltaTone =
    d.momDelta >= 0
      ? 'border-success-border bg-success-soft text-success'
      : 'border-danger-border bg-danger-soft text-danger';

  const kpis = [
    {
      label: 'Doanh thu sàn',
      value: money(cf.platformRevenueTotal),
      badge: `${cf.quotaSlotsSold} lượt đăng đã bán`,
      badgeTone: 'border-[#ddd8fe] bg-[#f3f1ff] text-[#5b46f6]',
      sub: `VietQR ${money(cf.platformRevenueVietQr)} · Ví ${money(cf.platformRevenueWallet)}`,
      href: '/admin/bi',
      icon: Sparkles,
    },
    {
      label: 'Đang giữ Escrow',
      value: money(cf.escrowHeldVietqr),
      badge: `${paidOrdersCount} chờ nhận · ${disputedCount} khiếu nại`,
      badgeTone:
        disputedCount > 0
          ? 'border-danger-border bg-danger-soft text-danger'
          : 'border-warning-border bg-warning-soft text-warning',
      sub: `GMV hợp lệ ${money(settledGmv)} (${deltaLabel} tháng cuối)`,
      href: disputedCount > 0 ? '/admin/orders?status=DISPUTED' : '/admin/orders?status=PAID',
      icon: Wallet,
    },
    {
      label: 'Nghĩa vụ người bán',
      value: money(sellerLiabilityTotal),
      badge: `${d.pending._count} lệnh chờ duyệt`,
      badgeTone:
        d.pending._count > 0
          ? 'border-warning-border bg-warning-soft text-warning'
          : 'border-success-border bg-success-soft text-success',
      sub: `Ví ${money(cf.sellerWalletTotal)} · Đã chi ${money(cf.withdrawalPaidAmount)}`,
      href: '/admin/withdrawals',
      icon: Users,
    },
    {
      label: 'Số dư đối soát VietQR',
      value: money(cf.bankNetCash),
      badge:
        cf.reconciliationDiff === 0
          ? 'Khớp sổ 100%'
          : `Lệch ${money(cf.reconciliationDiff)}`,
      badgeTone:
        cf.reconciliationDiff === 0
          ? 'border-success-border bg-success-soft text-success'
          : 'border-danger-border bg-danger-soft text-danger',
      sub: `Thu ${money(cf.vietqrTotalGrossIn)} · Chi ${money(cf.vietqrTotalOut)}`,
      href: '/admin/orders',
      icon: ShoppingBag,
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
              <span className="inline-flex min-w-0 items-center gap-2 text-[12.5px] font-medium text-ink-secondary">
                <k.icon size={15} className="shrink-0 text-brand-muted" />
                <span className="truncate">{k.label}</span>
              </span>
              <Link
                href={k.href}
                aria-label={`Xem chi tiết ${k.label}`}
                className="flex size-7 shrink-0 items-center justify-center rounded-full border border-brand-border bg-surface text-ink-secondary transition-colors hover:border-foreground hover:text-foreground"
              >
                <ArrowUpRight size={13} />
              </Link>
            </div>

            <div className="mt-4 space-y-2">
              <p className="metric-num whitespace-nowrap text-[25px] leading-tight text-foreground">
                {k.value}
              </p>
              <div>
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${k.badgeTone}`}
                >
                  {k.badge}
                </span>
              </div>
            </div>

            <p className="mt-3 truncate text-xs text-brand-muted">{k.sub}</p>
          </section>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="panel p-6">
          <div className="flex items-start justify-between gap-4 border-b border-brand-border pb-4">
            <div className="min-w-0">
              <h2 className="text-[15px] font-medium text-foreground">
                Phân tách 2 dòng tiền
              </h2>
              <p className="mt-1 text-xs text-brand-muted">
                Tách doanh thu bán lượt đăng (5.000 ₫) và tiền giữ hộ người bán.
              </p>
            </div>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                cf.reconciliationDiff === 0
                  ? 'border-success-border bg-success-soft text-success'
                  : 'border-danger-border bg-danger-soft text-danger'
              }`}
            >
              {cf.reconciliationDiff === 0
                ? 'Khớp sổ 0 ₫'
                : `Lệch ${money(cf.reconciliationDiff)}`}
            </span>
          </div>

          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <div className="text-xs sm:border-r sm:border-brand-border sm:pr-6">
              <p className="font-medium text-[#5b46f6]">1. Tiền của Sàn</p>
              <dl className="mt-3 space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-secondary">Bán lượt VietQR</dt>
                  <dd className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                    {money(cf.platformRevenueVietQr)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-secondary">Bán lượt trừ ví</dt>
                  <dd className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                    {money(cf.platformRevenueWallet)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-brand-border pt-2.5">
                  <dt className="font-medium text-foreground">Tổng doanh thu</dt>
                  <dd className="shrink-0 whitespace-nowrap font-semibold text-foreground tabular-nums">
                    {money(cf.platformRevenueTotal)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="text-xs">
              <p className="font-medium text-brand">2. Tiền giữ hộ Người dùng</p>
              <dl className="mt-3 space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-secondary">Escrow (PAID + DISPUTED)</dt>
                  <dd className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                    {money(cf.escrowHeldVietqr)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-secondary">Ví khả dụng người bán</dt>
                  <dd className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                    {money(cf.sellerWalletTotal)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-secondary">Chờ duyệt rút tiền</dt>
                  <dd className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                    {money(cf.withdrawalPendingAmount)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-brand-border pt-2.5">
                  <dt className="font-medium text-foreground">Tổng giữ tại NH</dt>
                  <dd className="shrink-0 whitespace-nowrap font-semibold text-foreground tabular-nums">
                    {money(cf.expectedBankObligations)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section className="panel p-6">
          <div className="flex items-start justify-between gap-4 border-b border-brand-border pb-4">
            <div className="min-w-0">
              <h2 className="text-[15px] font-medium text-foreground">
                Sổ quỹ VietQR (SePay thực tế)
              </h2>
              <p className="mt-1 text-xs text-brand-muted">
                Dòng tiền ngân hàng thực tế (không gồm điểm tín nhiệm &amp; MoMo demo).
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-brand-border bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
              {d.active} tin mở · {d.users} SV
            </span>
          </div>

          <dl className="mt-5 space-y-2.5 text-xs">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-secondary">Khách thanh toán đơn hàng VietQR</dt>
              <dd className="shrink-0 whitespace-nowrap font-medium text-success tabular-nums">
                +{money(cf.vietqrOrderGrossIn)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-secondary">Người bán mua lượt đăng VietQR</dt>
              <dd className="shrink-0 whitespace-nowrap font-medium text-success tabular-nums">
                +{money(cf.platformRevenueVietQr)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-secondary">Đã chi trả người bán</dt>
              <dd className="shrink-0 whitespace-nowrap font-medium text-danger tabular-nums">
                -{money(cf.withdrawalPaidAmount)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-secondary">Đã hoàn tiền người mua</dt>
              <dd className="shrink-0 whitespace-nowrap font-medium text-danger tabular-nums">
                -{money(cf.vietqrOrderRefunded)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-brand-border pt-3 text-[13px]">
              <dt className="font-medium text-foreground">
                Số dư thực tế tại tài khoản ngân hàng
              </dt>
              <dd className="shrink-0 whitespace-nowrap font-semibold text-brand tabular-nums">
                {money(cf.bankNetCash)}
              </dd>
            </div>
          </dl>
        </section>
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
              <p className="metric-num text-lg text-warning">
                {paidOrdersCount + disputedCount}
              </p>
              <p className="text-[11px] text-brand-muted">Đang giữ</p>
            </div>
            <div className="panel-well py-2">
              <p className="metric-num text-lg text-danger">{cancelledCount}</p>
              <p className="text-[11px] text-brand-muted">Hủy / Hoàn</p>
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
