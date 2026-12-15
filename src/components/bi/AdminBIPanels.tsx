'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type * as echarts from 'echarts';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Filter,
  QrCode,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { EChartBox } from '@/components/bi/EChartBox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import type { DashboardSummary } from '@/modules/telemetry/telemetry.schema';
import type { MeetingPoint, RiskLevel } from '@/types';

interface WithdrawalItem {
  id: string;
  withdrawalCode: string;
  amount: number;
  bankId: string;
  bankAccountNo: string;
  bankAccountName: string;
  status: 'PENDING' | 'PAID' | 'REJECTED';
  createdAt: string;
  seller?: { fullName: string; studentCode: string };
}

interface RecentOrderItem {
  id: string;
  orderCode: string;
  totalAmount: number;
  totalPoints: number;
  status: string;
  createdAt: string;
  buyerName: string;
}

interface FinMetrics {
  escrowHeldAmount: number;
  releasedAmount: number;
  pendingWithdrawalsAmount: number;
  conversionRate: number;
}

interface AdminBIPanelsProps {
  adminName?: string;
  summary: DashboardSummary;
  meetingPoints: MeetingPoint[];
  initialFinMetrics: FinMetrics;
  initialWithdrawals?: WithdrawalItem[];
  recentOrders?: RecentOrderItem[];
}

function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

function getRiskBadgeVariant(risk: RiskLevel): 'danger' | 'warning' | 'success' {
  switch (risk) {
    case 'HIGH':
      return 'danger';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
    default:
      return 'success';
  }
}

export function AdminBIPanels({
  adminName = 'Quản trị viên',
  summary,
  meetingPoints,
  initialFinMetrics,
  initialWithdrawals = [],
  recentOrders = [],
}: AdminBIPanelsProps) {
  const [facultyFilter, setFacultyFilter] = useState('');
  const [utmFilter, setUtmFilter] = useState('');
  const [meetingPointFilter, setMeetingPointFilter] = useState('');
  const [courseCrossFilter, setCourseCrossFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [chartMode, setChartMode] = useState<'network' | 'points'>('points');
  const [tableTab, setTableTab] = useState<'withdrawals' | 'orders'>('withdrawals');

  const [liveKpis, setLiveKpis] = useState(summary.kpis);
  const [finMetrics, setFinMetrics] = useState(initialFinMetrics);
  const [liveAuditLogs, setLiveAuditLogs] = useState(summary.securityAuditLogs);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>(initialWithdrawals);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadingFilter, setLoadingFilter] = useState(false);

  const faculties = useMemo(
    () =>
      Array.from(
        new Set(
          summary.facultyExchangeLinks.flatMap((l) => [l.sourceFaculty, l.targetFaculty])
        )
      ),
    [summary.facultyExchangeLinks]
  );

  async function applyFilters(next: {
    faculty?: string;
    utm?: string;
    meetingPointId?: string;
  }) {
    const f = next.faculty ?? facultyFilter;
    const u = next.utm ?? utmFilter;
    const m = next.meetingPointId ?? meetingPointFilter;
    setLoadingFilter(true);
    try {
      const qs = new URLSearchParams();
      if (f) qs.set('faculty', f);
      if (u) qs.set('utmSource', u);
      if (m) qs.set('meetingPointId', m);
      const res = await fetch(`/api/admin/bi?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (json?.ok && json.data) {
        setLiveKpis((prev) => ({ ...prev, ...json.data.kpis }));
        if (json.data.finMetrics) setFinMetrics(json.data.finMetrics);
        if (Array.isArray(json.data.securityAuditLogs)) {
          setLiveAuditLogs(json.data.securityAuditLogs);
        }
        if (Array.isArray(json.data.withdrawals)) {
          setWithdrawals(json.data.withdrawals);
        }
      }
    } finally {
      setLoadingFilter(false);
    }
  }

  function resetAllFilters() {
    setFacultyFilter('');
    setUtmFilter('');
    setMeetingPointFilter('');
    setCourseCrossFilter('');
    setRiskFilter('ALL');
    void applyFilters({ faculty: '', utm: '', meetingPointId: '' });
  }

  async function handleMarkPaid(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/withdrawals/${id}/mark-paid`, {
        method: 'POST',
      });
      if (res.ok) {
        setWithdrawals((prev) =>
          prev.map((w) => (w.id === id ? { ...w, status: 'PAID' } : w))
        );
        if (selectedWithdrawal?.id === id) {
          setSelectedWithdrawal((prev) => (prev ? { ...prev, status: 'PAID' } : null));
        }
      }
    } finally {
      setBusyId(null);
    }
  }

  function exportCsv() {
    const rows = [
      ['OrderCode', 'Buyer', 'Amount', 'Points', 'Status', 'CreatedAt'],
      ...recentOrders.map((o) => [
        o.orderCode,
        o.buyerName,
        String(o.totalAmount),
        String(o.totalPoints),
        o.status,
        o.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CampusC2C-BI-Report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Finexy-inspired Dual-Bar Pill-Top ECharts (Demand vs Conversion proxy)
  const courseDemandOption = useMemo<echarts.EChartsOption>(() => {
    const totals = new Map<string, number>();
    for (const cell of summary.weeklyCourseDemand) {
      totals.set(cell.courseCode, (totals.get(cell.courseCode) ?? 0) + cell.eventCount);
    }
    const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#152530',
        borderWidth: 0,
        textStyle: { color: '#faf7ef', fontSize: 12 },
      },
      grid: { left: 8, right: 8, top: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: entries.map(([code]) => code),
        axisLabel: {
          interval: 0,
          rotate: 18,
          color: '#616d75',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
        },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#e7e1d1', type: 'dashed' } },
        axisLabel: { color: '#616d75', fontSize: 11 },
      },
      series: [
        {
          name: 'Lượt quan tâm',
          type: 'bar',
          barMaxWidth: 18,
          data: entries.map(([code, val]) => ({
            value: val,
            itemStyle: {
              color: !courseCrossFilter || courseCrossFilter === code ? '#166088' : '#c9c2b0',
              borderRadius: [8, 8, 2, 2],
            },
          })),
        },
        {
          name: 'Ước tính nhu cầu kỳ tới',
          type: 'bar',
          barMaxWidth: 18,
          data: entries.map(([, val]) => ({
            value: Math.max(1, Math.round(val * 0.72)),
            itemStyle: {
              color: '#d7dfd8',
              borderRadius: [8, 8, 2, 2],
            },
          })),
        },
      ],
    };
  }, [summary.weeklyCourseDemand, courseCrossFilter]);

  const mpMap = useMemo(
    () => new Map(meetingPoints.map((mp) => [mp.id, mp])),
    [meetingPoints]
  );

  const meetingPointOption = useMemo<echarts.EChartsOption>(() => {
    const rows = summary.meetingPointSuccessRates;
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: { color: '#48545c', fontSize: 11 } },
      grid: { left: 8, right: 16, top: 12, bottom: 32, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#e7e1d1', type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => mpMap.get(r.meetingPointId)?.buildingName ?? r.meetingPointId),
        axisLabel: { color: '#182329', fontSize: 11 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          name: 'Hoàn tất',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 18,
          itemStyle: { color: '#166649', borderRadius: [0, 6, 6, 0] },
          data: rows.map((r) => r.completedOrders),
        },
        {
          name: 'Hủy',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 18,
          itemStyle: { color: '#a43428', borderRadius: [0, 6, 6, 0] },
          data: rows.map((r) => r.cancelledOrders),
        },
      ],
    };
  }, [summary.meetingPointSuccessRates, mpMap]);

  const facultyGraphOption = useMemo<echarts.EChartsOption>(() => {
    const links = facultyFilter
      ? summary.facultyExchangeLinks.filter(
          (l) => l.sourceFaculty === facultyFilter || l.targetFaculty === facultyFilter
        )
      : summary.facultyExchangeLinks;

    return {
      tooltip: {},
      series: [
        {
          type: 'graph',
          layout: 'circular',
          roam: false,
          label: { show: true, position: 'right', color: '#182329', fontSize: 11 },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: [4, 8],
          data: faculties.map((name) => ({
            name,
            symbolSize: !facultyFilter || facultyFilter === name ? 24 : 16,
            itemStyle: {
              color: facultyFilter === name ? '#e6c973' : '#152530',
              borderColor: '#166088',
              borderWidth: 2,
            },
          })),
          links: links.map((l) => ({
            source: l.sourceFaculty,
            target: l.targetFaculty,
            value: l.orderCount,
            lineStyle: {
              width: Math.max(1.5, Math.min(5, l.orderCount)),
              curveness: 0.18,
              color: '#3b6d8c',
              opacity: 0.7,
            },
          })),
        },
      ],
    };
  }, [summary.facultyExchangeLinks, faculties, facultyFilter]);

  const filteredLogs = useMemo(() => {
    return liveAuditLogs.filter((log) => {
      if (riskFilter !== 'ALL' && log.riskLevel !== riskFilter) return false;
      if (
        courseCrossFilter &&
        !log.action.includes(courseCrossFilter) &&
        !log.userId.includes(courseCrossFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [liveAuditLogs, riskFilter, courseCrossFilter]);

  const completionPct = Math.round(
    (liveKpis.completedOrders / Math.max(liveKpis.totalOrders, 1)) * 100
  );

  return (
    <div className="space-y-6">
      {/* Finexy-Style Top Greeting + Inline KPI Callouts + Pill CTA */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            CampusC2C Operations · {loadingFilter ? 'Đang đồng bộ…' : 'Thời gian thực'}
          </p>
          <h1 className="mt-1 font-display text-4xl font-normal tracking-[-0.04em] text-foreground sm:text-5xl">
            Xin chào, <span className="italic text-brand">{adminName}!</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Toàn cảnh dòng tiền Escrow, nhu cầu học phần và giải ngân Reverse-QR hôm nay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs font-medium text-brand-muted">Tổng đơn sàn</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-display text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {liveKpis.totalOrders}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-success-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-success">
                <ArrowUpRight className="h-3 w-3" />
                {completionPct}%
              </span>
            </div>
          </div>

          <div className="h-9 w-px bg-brand-border/70 hidden sm:block" aria-hidden="true" />

          <div>
            <p className="text-xs font-medium text-brand-muted">Cảnh báo rủi ro</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-display text-3xl font-semibold tracking-tight text-danger tabular-nums">
                {liveKpis.highRiskAlerts}
              </span>
              <span className="rounded-full bg-danger-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-danger">
                HIGH
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-nocturne px-5 py-3 text-xs font-semibold text-surface shadow-sm transition-colors hover:bg-brand"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Xuất CSV báo cáo
          </button>
        </div>
      </div>

      {/* Compact Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(21,37,48,0.03)]">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Filter className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>Bộ lọc BI</span>
          {courseCrossFilter && (
            <Badge variant="brand" className="rounded-full">
              Đang lọc: {courseCrossFilter}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Lọc theo Khoa"
            value={facultyFilter}
            onChange={(e) => {
              const val = e.target.value;
              setFacultyFilter(val);
              void applyFilters({ faculty: val });
            }}
            className="h-8 w-40 rounded-full text-xs"
          >
            <option value="">Tất cả các Khoa</option>
            {faculties.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo Điểm hẹn"
            value={meetingPointFilter}
            onChange={(e) => {
              const val = e.target.value;
              setMeetingPointFilter(val);
              void applyFilters({ meetingPointId: val });
            }}
            className="h-8 w-44 rounded-full text-xs"
          >
            <option value="">Tất cả Điểm hẹn</option>
            {meetingPoints.map((mp) => (
              <option key={mp.id} value={mp.id}>
                {mp.buildingName}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo UTM Source"
            value={utmFilter}
            onChange={(e) => {
              const val = e.target.value;
              setUtmFilter(val);
              void applyFilters({ utm: val });
            }}
            className="h-8 w-36 rounded-full text-xs"
          >
            <option value="">Tất cả UTM</option>
            <option value="direct">direct</option>
            <option value="qr_poster">qr_poster</option>
            <option value="facebook_group">facebook_group</option>
            <option value="zalo_share">zalo_share</option>
          </Select>

          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-brand-border bg-canvas px-3 text-xs font-semibold text-ink-secondary hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* ROW 1: Finexy 5-col Balance/Escrow Card + 7-col Profit&Loss/Demand Chart Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 5 cols: Total GMV & 3 Mini Wallets */}
        <section className="flex flex-col justify-between rounded-2xl border border-foreground/10 bg-surface p-6 shadow-[0_2px_10px_rgba(21,37,48,0.04)] lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">Tổng giá trị giao dịch (GMV)</h2>
                <p className="text-xs text-brand-muted">
                  Tính trên {liveKpis.activeListings} tin đang mở toàn sàn
                </p>
              </div>
              <span className="rounded-full border border-brand-border bg-canvas px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground">
                VND
              </span>
            </div>

            <div className="mt-5">
              <p className="font-display text-4xl font-semibold tracking-tight text-foreground tabular-nums sm:text-[2.75rem]">
                {liveKpis.totalGmv.toLocaleString('vi-VN')} ₫
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-success">
                  ↗ {liveKpis.completedOrders} hoàn tất
                </span>
                <span className="text-ink-secondary">trong tổng {liveKpis.totalOrders} đơn</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTableTab('withdrawals')}
                className="cursor-pointer rounded-full bg-nocturne px-4 py-2.5 text-xs font-semibold text-surface transition-colors hover:bg-brand"
              >
                ⇄ Giải ngân QR
              </button>
              <Link
                href="/"
                className="flex items-center justify-center rounded-full border border-brand-border bg-canvas px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
              >
                ↗ Xem sàn C2C
              </Link>
            </div>
          </div>

          {/* Finexy 3-column mini-wallet cards */}
          <div className="mt-6 border-t border-brand-border/50 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">Phân bổ dòng tiền</span>
              <span className="font-mono text-[11px] text-brand-muted">3 nguồn</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-brand-border/70 bg-canvas p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                  Escrow giữ
                </div>
                <p className="mt-1.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {(finMetrics.escrowHeldAmount / 1000).toLocaleString('vi-VN')}k
                </p>
                <p className="mt-0.5 text-[10px] text-brand-muted">Chờ bàn giao</p>
              </div>

              <div className="rounded-xl border border-brand-border/70 bg-canvas p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  Đã giải ngân
                </div>
                <p className="mt-1.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {(finMetrics.releasedAmount / 1000).toLocaleString('vi-VN')}k
                </p>
                <p className="mt-0.5 text-[10px] text-brand-muted">Về ví Seller</p>
              </div>

              <div className="rounded-xl border border-brand-border/70 bg-canvas p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                  Điểm đổi
                </div>
                <p className="mt-1.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {liveKpis.totalPointsExchanged}
                </p>
                <p className="mt-0.5 text-[10px] text-brand-muted">Tín nhiệm</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right 7 cols: Finexy Profit & Loss style -> Course Demand & Conversion */}
        <section className="rounded-2xl border border-foreground/10 bg-surface p-6 shadow-[0_2px_10px_rgba(21,37,48,0.04)] lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Nhu cầu &amp; Chuyển đổi Học phần
              </h2>
              <p className="text-xs text-brand-muted">
                Nhấp vào cột mã môn để cross-filter dữ liệu toàn trang
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-brand-border bg-canvas p-1 text-[11px] font-semibold">
              <span className="rounded-full bg-nocturne px-2.5 py-0.5 text-surface">Học kỳ 2026</span>
              <span className="px-2 py-0.5 text-ink-secondary">ECharts</span>
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-12">
            {/* Inner Left 4 cols: 2 stacked Finexy callouts */}
            <div className="flex flex-col justify-center gap-5 border-b border-brand-border/50 pb-4 sm:col-span-4 sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0">
              <div>
                <p className="text-xs text-brand-muted">Sự kiện hành vi</p>
                <p className="mt-1 font-display text-3xl font-semibold text-foreground tabular-nums">
                  {liveKpis.totalEvents.toLocaleString('vi-VN')}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-brand">
                  <TrendingUp className="h-3 w-3" /> LIVE tracking
                </span>
              </div>

              <div className="border-t border-brand-border/50 pt-4">
                <p className="text-xs text-brand-muted">Tỷ lệ chuyển đổi đơn</p>
                <p className="mt-1 font-display text-3xl font-semibold text-foreground tabular-nums">
                  {finMetrics.conversionRate}%
                </p>
                <span className="mt-1 inline-flex items-center rounded-full bg-success-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-success">
                  {liveKpis.totalOrders} đơn / {liveKpis.totalEvents} sự kiện
                </span>
              </div>
            </div>

            {/* Inner Right 8 cols: Pill-top Bar Chart */}
            <div className="sm:col-span-8">
              <EChartBox
                option={courseDemandOption}
                height={250}
                onChartClick={(p) => {
                  const name = (p as { name?: string })?.name;
                  if (name) {
                    setCourseCrossFilter((prev) => (prev === name ? '' : name));
                  }
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* ROW 2: 5-col Campus Graph/Points + 7-col Reverse-QR & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-foreground/10 bg-surface p-6 shadow-[0_2px_10px_rgba(21,37,48,0.04)] lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {chartMode === 'points' ? 'Hiệu suất Điểm hẹn' : 'Mạng lưới liên Khoa'}
              </h2>
              <p className="text-xs text-brand-muted">
                {chartMode === 'points'
                  ? 'Đơn hoàn tất & hủy tại 5 điểm trường'
                  : 'Luồng trao đổi giáo trình giữa các khoa'}
              </p>
            </div>
            <div className="flex rounded-full border border-brand-border bg-canvas p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setChartMode('points')}
                className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                  chartMode === 'points' ? 'bg-nocturne text-surface' : 'text-ink-secondary'
                }`}
              >
                Điểm hẹn
              </button>
              <button
                type="button"
                onClick={() => setChartMode('network')}
                className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                  chartMode === 'network' ? 'bg-nocturne text-surface' : 'text-ink-secondary'
                }`}
              >
                Liên khoa
              </button>
            </div>
          </div>

          <div className="mt-4">
            <EChartBox
              option={chartMode === 'points' ? meetingPointOption : facultyGraphOption}
              height={260}
            />
          </div>
        </section>

        {/* Right 7 cols: Reverse-QR Payouts & Recent Orders */}
        <section className="rounded-2xl border border-foreground/10 bg-surface p-6 shadow-[0_2px_10px_rgba(21,37,48,0.04)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Giải ngân Reverse-QR &amp; Giao dịch gần đây
              </h2>
              <p className="text-xs text-brand-muted">
                Quét QR chuyển khoản về STK người bán rồi xác nhận hoàn tất
              </p>
            </div>

            <div className="flex rounded-full border border-brand-border bg-canvas p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTableTab('withdrawals')}
                className={`cursor-pointer rounded-full px-3 py-1 transition-colors ${
                  tableTab === 'withdrawals' ? 'bg-nocturne text-surface' : 'text-ink-secondary'
                }`}
              >
                Rút tiền ({withdrawals.length})
              </button>
              <button
                type="button"
                onClick={() => setTableTab('orders')}
                className={`cursor-pointer rounded-full px-3 py-1 transition-colors ${
                  tableTab === 'orders' ? 'bg-nocturne text-surface' : 'text-ink-secondary'
                }`}
              >
                Đơn hàng ({recentOrders.length})
              </button>
            </div>
          </div>

          {selectedWithdrawal && tableTab === 'withdrawals' && (
            <div className="mt-4 flex flex-col gap-4 rounded-xl border border-brand bg-brand-soft/40 p-4 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://img.vietqr.io/image/${selectedWithdrawal.bankId}-${selectedWithdrawal.bankAccountNo}-compact2.png?amount=${selectedWithdrawal.amount}&addInfo=${encodeURIComponent(selectedWithdrawal.withdrawalCode)}&accountName=${encodeURIComponent(selectedWithdrawal.bankAccountName)}`}
                alt={`VietQR giải ngân ${selectedWithdrawal.withdrawalCode}`}
                className="h-32 w-32 shrink-0 rounded-lg border border-foreground/15 bg-surface object-contain p-1"
              />
              <div className="flex-1 space-y-1 text-xs">
                <p className="font-mono font-semibold text-brand">
                  {selectedWithdrawal.withdrawalCode}
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {selectedWithdrawal.bankAccountName} ({selectedWithdrawal.bankId} ·{' '}
                  <span className="font-mono">{selectedWithdrawal.bankAccountNo}</span>)
                </p>
                <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
                  {selectedWithdrawal.amount.toLocaleString('vi-VN')} ₫
                </p>
                <div className="flex flex-wrap gap-2 pt-1.5">
                  {selectedWithdrawal.status === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busyId === selectedWithdrawal.id}
                      onClick={() => handleMarkPaid(selectedWithdrawal.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Xác nhận đã chuyển khoản
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedWithdrawal(null)}
                  >
                    Đóng
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            {tableTab === 'withdrawals' ? (
              withdrawals.length === 0 ? (
                <p className="py-10 text-center text-xs text-ink-secondary">
                  Chưa có yêu cầu rút tiền nào từ người bán. Chuyển sang tab &ldquo;Đơn hàng&rdquo; để xem giao dịch mới nhất.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-border/70 text-[11px] uppercase tracking-wider text-brand-muted">
                      <th className="py-2 pr-3">Mã lệnh</th>
                      <th className="py-2 pr-3">Người bán</th>
                      <th className="py-2 pr-3">Số tiền</th>
                      <th className="py-2 pr-3">Trạng thái</th>
                      <th className="py-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/40">
                    {withdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-canvas/70">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-foreground">
                          {w.withdrawalCode}
                        </td>
                        <td className="py-2.5 pr-3 text-ink-secondary">
                          {w.seller?.fullName ?? w.bankAccountName}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-foreground">
                          {w.amount.toLocaleString('vi-VN')} ₫
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge
                            variant={w.status === 'PAID' ? 'success' : 'warning'}
                            className="rounded-full"
                          >
                            {w.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedWithdrawal(w)}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR Trả tiền
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-border/70 text-[11px] uppercase tracking-wider text-brand-muted">
                    <th className="py-2 pr-3">Mã đơn</th>
                    <th className="py-2 pr-3">Người mua</th>
                    <th className="py-2 pr-3">Giá trị</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/40">
                  {recentOrders.slice(0, 6).map((o) => (
                    <tr key={o.id} className="hover:bg-canvas/70">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-foreground">
                        {o.orderCode}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-secondary">{o.buyerName}</td>
                      <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-foreground">
                        {o.totalAmount > 0
                          ? `${o.totalAmount.toLocaleString('vi-VN')} ₫`
                          : `${o.totalPoints} điểm`}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={o.status === 'COMPLETED' ? 'success' : o.status === 'CANCELLED' ? 'danger' : 'brand'}
                          className="rounded-full"
                        >
                          {o.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right font-mono text-[11px] text-brand-muted tabular-nums">
                        {formatAuditTime(o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* ROW 3: Security Audit Logs */}
      <section className="rounded-2xl border border-foreground/10 bg-surface p-6 shadow-[0_2px_10px_rgba(21,37,48,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border/60 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 text-danger" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Nhật ký giám sát an toàn (Security Audit Logs)
              </h2>
              <p className="text-xs text-brand-muted">
                Theo dõi xác thực OTP, chữ ký HMAC-SHA256, webhook SePay và phân quyền RBAC
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  riskFilter === level
                    ? 'border-nocturne bg-nocturne text-surface'
                    : 'border-brand-border bg-canvas text-ink-secondary hover:border-foreground'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-brand-border/70 text-[11px] uppercase tracking-wider text-brand-muted">
                <th className="py-2.5 pr-4">Thời gian</th>
                <th className="py-2.5 pr-4">Hành động</th>
                <th className="py-2.5 pr-4">User ID</th>
                <th className="py-2.5 pr-4">IP</th>
                <th className="py-2.5 text-right">Mức rủi ro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/40">
              {filteredLogs.slice(0, 12).map((log) => (
                <tr key={log.id} className="hover:bg-canvas/70">
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-ink-secondary tabular-nums whitespace-nowrap">
                    {formatAuditTime(log.createdAt)}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-foreground whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-ink-secondary">
                    {log.userId}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-brand-muted">
                    {log.ipAddress}
                  </td>
                  <td className="py-2.5 text-right">
                    <Badge variant={getRiskBadgeVariant(log.riskLevel)} className="rounded-full">
                      {log.riskLevel}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
