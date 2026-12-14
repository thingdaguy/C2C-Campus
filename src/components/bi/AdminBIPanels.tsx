import type { DashboardSummary } from '@/modules/telemetry/telemetry.schema';
import type { MeetingPoint, RiskLevel } from '@/types';

interface AdminBIPanelsProps {
  summary: DashboardSummary;
  meetingPoints: MeetingPoint[];
}

const WEEKS = Array.from({ length: 15 }, (_, idx) => idx + 1);

function getHeatColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return 'bg-surface-subtle text-brand-muted/70';
  const ratio = count / maxCount;
  if (ratio >= 0.75) return 'bg-brand text-surface font-semibold';
  if (ratio >= 0.5) return 'bg-brand-secondary text-surface font-medium';
  if (ratio >= 0.25) return 'bg-brand-border text-foreground font-medium';
  return 'bg-brand-soft text-brand';
}

function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

function getRiskBadgeClass(risk: RiskLevel): string {
  switch (risk) {
    case 'HIGH':
      return 'border border-danger-border bg-danger-soft text-danger';
    case 'MEDIUM':
      return 'border border-warning-border bg-warning-soft text-warning';
    case 'LOW':
    default:
      return 'border border-success-border bg-success-soft text-success';
  }
}

export function AdminBIPanels({ summary, meetingPoints }: AdminBIPanelsProps) {
  const {
    kpis,
    weeklyCourseDemand,
    facultyExchangeLinks,
    meetingPointSuccessRates,
    securityAuditLogs,
  } = summary;

  const courseCodes = Array.from(
    new Set(weeklyCourseDemand.map((cell) => cell.courseCode))
  );
  const demandMap = new Map<string, number>();
  let maxDemand = 0;
  for (const cell of weeklyCourseDemand) {
    const key = `${cell.courseCode}:${cell.week}`;
    demandMap.set(key, (demandMap.get(key) ?? 0) + cell.eventCount);
    if (cell.eventCount > maxDemand) maxDemand = cell.eventCount;
  }

  const faculties = Array.from(
    new Set(
      facultyExchangeLinks.flatMap((l) => [l.sourceFaculty, l.targetFaculty])
    )
  );
  const cx = 230;
  const cy = 145;
  const radius = 96;
  const facultyCoords = new Map<string, { x: number; y: number }>();
  faculties.forEach((fac, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(faculties.length, 1) - Math.PI / 2;
    facultyCoords.set(fac, {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  });
  const maxLinkOrders = Math.max(
    1,
    ...facultyExchangeLinks.map((l) => l.orderCount)
  );

  const mpMap = new Map(meetingPoints.map((mp) => [mp.id, mp]));

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-foreground/20 bg-surface p-5">
          <p className="text-xs font-medium text-brand-muted">Tổng giao dịch</p>
          <p className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
            {kpis.totalOrders.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1.5 text-xs font-medium text-success tabular-nums">
            {kpis.completedOrders.toLocaleString('vi-VN')} đơn hoàn tất, {kpis.activeListings} tin đang mở
          </p>
        </div>

        <div className="border border-foreground/20 bg-surface p-5">
          <p className="text-xs font-medium text-brand-muted">Tổng giá trị (GMV)</p>
          <p className="mt-2 font-display text-3xl font-semibold text-brand tabular-nums">
            {kpis.totalGmv.toLocaleString('vi-VN')} ₫
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary tabular-nums">
            +{kpis.totalPointsExchanged.toLocaleString('vi-VN')} điểm tín nhiệm lưu thông
          </p>
        </div>

        <div className="border border-foreground/20 bg-surface p-5">
          <p className="text-xs font-medium text-brand-muted">Tài khoản .edu.vn</p>
          <p className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
            {kpis.activeUsers.toLocaleString('vi-VN')}{' '}
            <span className="font-sans text-sm font-normal text-brand-muted">
              / {kpis.totalUsers.toLocaleString('vi-VN')}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary tabular-nums">
            {kpis.totalEvents.toLocaleString('vi-VN')} sự kiện hành vi ghi nhận
          </p>
        </div>

        <div className="border border-danger-border bg-danger-soft/75 p-5">
          <p className="text-xs font-semibold text-danger">
            Cảnh báo an toàn
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-danger tabular-nums">
            {kpis.highRiskAlerts}
          </p>
          <p className="mt-1.5 text-xs text-danger/90">
            Cảnh báo mức độ cao cần rà soát
          </p>
        </div>
      </div>

      {/* Panel 1: Weekly Course Demand Heatmap */}
      <section className="border border-foreground/20 bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Nhu cầu học phần theo tuần (W1 – W15)
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Mật độ tương tác tìm kiếm và giao dịch theo mã môn học
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-brand-muted">
            <span>Thấp</span>
            <span className="h-3 w-3 rounded-xs bg-surface-subtle" />
            <span className="h-3 w-3 rounded-xs bg-brand-soft" />
            <span className="h-3 w-3 rounded-xs bg-brand-border" />
            <span className="h-3 w-3 rounded-xs bg-brand-secondary" />
            <span className="h-3 w-3 rounded-xs bg-brand" />
            <span>Cao</span>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[110px_repeat(15,minmax(0,1fr))] gap-1.5 text-center text-[11px] font-semibold text-brand-muted">
              <div className="text-left">Học phần</div>
              {WEEKS.map((w) => (
                <div key={w} className="tabular-nums">W{w}</div>
              ))}
            </div>

            <div className="mt-2 space-y-1.5">
              {courseCodes.map((code) => (
                <div
                  key={code}
                  className="grid grid-cols-[110px_repeat(15,minmax(0,1fr))] items-center gap-1.5"
                >
                  <div translate="no" className="truncate font-mono text-xs font-semibold text-foreground">
                    {code}
                  </div>
                  {WEEKS.map((w) => {
                    const count = demandMap.get(`${code}:${w}`) ?? 0;
                    return (
                      <div
                        key={w}
                        title={`${code} · Tuần ${w}: ${count} lượt`}
                        className={`flex h-7 items-center justify-center rounded-md text-[11px] tabular-nums transition-transform duration-150 hover:scale-105 ${getHeatColor(
                          count,
                          maxDemand
                        )}`}
                      >
                        {count > 0 ? count : '·'}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Panel 2 & Panel 3 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Panel 2: Faculty Exchange Network SVG */}
        <section className="border border-foreground/20 bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Mạng lưới trao đổi liên Khoa
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            Đồ thị luồng đơn hàng giữa các khoa ({facultyExchangeLinks.length} tuyến)
          </p>

          <div className="mt-4 rounded-xl border border-brand-border/60 bg-surface-subtle p-3">
            <svg
              viewBox="0 0 460 290"
              className="h-64 w-full"
              role="img"
              aria-label="Biểu đồ mạng lưới trao đổi giữa các khoa"
            >
              <defs>
                <marker
                  id="arrow-link"
                  viewBox="0 0 10 10"
                  refX="18"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--brand)" />
                </marker>
              </defs>

              {facultyExchangeLinks.map((link, idx) => {
                const src = facultyCoords.get(link.sourceFaculty);
                const dst = facultyCoords.get(link.targetFaculty);
                if (!src || !dst) return null;
                const strokeW = 1.5 + (link.orderCount / maxLinkOrders) * 3.5;
                const mx = (src.x + dst.x) / 2;
                const my = (src.y + dst.y) / 2;
                return (
                  <g key={`${link.sourceFaculty}-${link.targetFaculty}-${idx}`}>
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke="var(--brand-secondary)"
                      strokeOpacity="0.45"
                      strokeWidth={strokeW}
                      markerEnd="url(#arrow-link)"
                    />
                    <circle
                      cx={mx}
                      cy={my}
                      r="9.5"
                      fill="var(--surface)"
                      stroke="var(--brand-border)"
                      strokeWidth="1.25"
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="var(--brand)"
                    >
                      {link.orderCount}
                    </text>
                  </g>
                );
              })}

              {faculties.map((fac) => {
                const pos = facultyCoords.get(fac);
                if (!pos) return null;
                const shortName =
                  fac.length > 16 ? `${fac.slice(0, 15)}…` : fac;
                const dx = pos.x - cx;
                const dy = pos.y - cy;
                const dist = Math.hypot(dx, dy) || 1;
                const labelX = (dx / dist) * 32;
                const labelY = (dy / dist) * 32 + (dy > 10 ? 4 : dy < -10 ? -2 : 3);
                const anchor =
                  Math.abs(dx) < 18 ? 'middle' : dx > 0 ? 'start' : 'end';

                return (
                  <g key={fac} transform={`translate(${pos.x}, ${pos.y})`}>
                    <circle
                      r="17"
                      fill="var(--brand)"
                      stroke="var(--surface)"
                      strokeWidth="2.5"
                    />
                    <text
                      textAnchor="middle"
                      dy="3.5"
                      fontSize="9"
                      fontWeight="700"
                      fill="var(--surface)"
                    >
                      {fac
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 3)
                        .toUpperCase()}
                    </text>
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor={anchor}
                      fontSize="10"
                      fontWeight="600"
                      fill="var(--foreground)"
                    >
                      {shortName}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Panel 3: Meeting Point Success Rate */}
        <section className="border border-foreground/20 bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Tỷ lệ giao dịch thành công theo Điểm hẹn
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Hiệu suất bàn giao trực tiếp tại các khu vực trong trường
          </p>

          <div className="mt-5 space-y-4">
            {meetingPointSuccessRates.map((item) => {
              const mp = mpMap.get(item.meetingPointId);
              const pct =
                item.successRate <= 1
                  ? Math.round(item.successRate * 100)
                  : Math.round(item.successRate);

              return (
                <div key={item.meetingPointId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {mp?.buildingName ?? item.meetingPointId}
                      </p>
                      <p className="text-xs text-ink-secondary tabular-nums">
                        {mp?.campusZone ?? 'CAMPUS'} — {item.completedOrders}/{item.totalOrders} thành công (hủy{' '}
                        {item.cancelledOrders})
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold text-brand tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-brand transition-[width] transition-editorial"
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Panel 4: Security Operations Audit Log */}
      <section className="border border-foreground/20 bg-surface p-6">
        <div className="space-y-0.5">
          <h2 id="audit-log-heading" className="font-display text-lg font-semibold text-foreground">
            Nhật ký vận hành &amp; bảo mật (Security Audit Log)
          </h2>
          <p className="text-xs text-ink-secondary">
            Theo dõi truy cập bất thường, xác thực HMAC và trạng thái tài khoản
          </p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-log-heading"
          className="mt-4 overflow-x-auto rounded-xl border border-brand-border/50"
        >
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Nhật ký kiểm tra bảo mật và mức độ rủi ro hệ thống CampusC2C
            </caption>
            <thead>
              <tr className="border-b border-brand-border/70 bg-surface-subtle text-xs font-semibold text-ink-secondary">
                <th scope="col" className="px-4 py-3">Hành động</th>
                <th scope="col" className="px-4 py-3">Mã sinh viên / User ID</th>
                <th scope="col" className="px-4 py-3">Địa chỉ IP</th>
                <th scope="col" className="px-4 py-3">Mức độ rủi ro</th>
                <th scope="col" className="px-4 py-3 text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/45">
              {securityAuditLogs.map((log) => (
                <tr key={log.id} className="transition-colors duration-150 hover:bg-surface-subtle/70">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {log.action}
                  </td>
                  <td translate="no" className="px-4 py-3 font-mono text-xs text-ink-secondary">
                    {log.userId}
                  </td>
                  <td translate="no" className="px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                    {log.ipAddress}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getRiskBadgeClass(
                        log.riskLevel
                      )}`}
                    >
                      {log.riskLevel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-brand-muted tabular-nums">
                    {formatAuditTime(log.createdAt)}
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
