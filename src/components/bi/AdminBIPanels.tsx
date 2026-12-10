import type { DashboardSummary } from '@/modules/telemetry/telemetry.schema';
import type { MeetingPoint, RiskLevel } from '@/types';

interface AdminBIPanelsProps {
  summary: DashboardSummary;
  meetingPoints: MeetingPoint[];
}

const WEEKS = Array.from({ length: 15 }, (_, idx) => idx + 1);

function getHeatColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return 'bg-slate-100 text-slate-400';
  const ratio = count / maxCount;
  if (ratio >= 0.75) return 'bg-brand text-white font-semibold';
  if (ratio >= 0.5) return 'bg-brand-secondary text-white font-medium';
  if (ratio >= 0.25) return 'bg-brand-border text-foreground';
  return 'bg-brand-soft text-brand';
}

function getRiskBadgeClass(risk: RiskLevel): string {
  switch (risk) {
    case 'HIGH':
      return 'bg-rose-100 text-rose-800 ring-1 ring-rose-300';
    case 'MEDIUM':
      return 'bg-amber-100 text-amber-800 ring-1 ring-amber-300';
    case 'LOW':
    default:
      return 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300';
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

  // Build Heatmap lookup: courseCode -> week -> eventCount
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

  // Build Faculty Exchange SVG layout
  const faculties = Array.from(
    new Set(
      facultyExchangeLinks.flatMap((l) => [l.sourceFaculty, l.targetFaculty])
    )
  );
  const cx = 230;
  const cy = 145;
  const radius = 98;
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

  // Join MeetingPoint metadata
  const mpMap = new Map(meetingPoints.map((mp) => [mp.id, mp]));

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Tổng giao dịch</p>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">
            {kpis.totalOrders.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            {kpis.completedOrders.toLocaleString('vi-VN')} đơn hoàn tất, {kpis.activeListings} tin đang mở
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Tổng GMV và Điểm</p>
          <p className="mt-2 text-2xl font-bold text-brand tabular-nums">
            {kpis.totalGmv.toLocaleString('vi-VN')} ₫
          </p>
          <p className="mt-1 text-xs text-slate-500">
            +{kpis.totalPointsExchanged.toLocaleString('vi-VN')} điểm tín nhiệm
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Tài khoản .edu.vn</p>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">
            {kpis.activeUsers.toLocaleString('vi-VN')}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {kpis.totalUsers.toLocaleString('vi-VN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.totalEvents.toLocaleString('vi-VN')} sự kiện hành vi
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Cảnh báo an toàn
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            {kpis.highRiskAlerts}
          </p>
          <p className="mt-1 text-xs text-rose-600">
            Cảnh báo mức độ cao cần xử lý
          </p>
        </div>
      </div>

      {/* Panel 1: Weekly Course Demand Heatmap */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Nhu cầu học phần theo tuần (W1 – W15)
            </h3>
            <p className="text-xs text-slate-500">
              Mật độ tương tác tìm kiếm và giao dịch theo mã môn học
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span>Thấp</span>
            <span className="h-3 w-3 rounded bg-slate-100" />
            <span className="h-3 w-3 rounded bg-brand-soft" />
            <span className="h-3 w-3 rounded bg-brand-border" />
            <span className="h-3 w-3 rounded bg-brand-secondary" />
            <span className="h-3 w-3 rounded bg-brand" />
            <span>Cao</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[100px_repeat(15,minmax(0,1fr))] gap-1 text-center text-[11px] font-semibold text-slate-500">
              <div className="text-left">Học phần</div>
              {WEEKS.map((w) => (
                <div key={w}>W{w}</div>
              ))}
            </div>

            <div className="mt-1.5 space-y-1">
              {courseCodes.map((code) => (
                <div
                  key={code}
                  className="grid grid-cols-[100px_repeat(15,minmax(0,1fr))] items-center gap-1"
                >
                  <div className="truncate font-mono text-xs font-semibold text-slate-800">
                    {code}
                  </div>
                  {WEEKS.map((w) => {
                    const count = demandMap.get(`${code}:${w}`) ?? 0;
                    return (
                      <div
                        key={w}
                        title={`${code} · Tuần ${w}: ${count} lượt`}
                        className={`flex h-7 items-center justify-center rounded text-[11px] ${getHeatColor(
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
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">
            Mạng lưới trao đổi liên Khoa
          </h3>
          <p className="text-xs text-slate-500">
            Đồ thị luồng đơn hàng giữa các khoa ({facultyExchangeLinks.length} tuyến)
          </p>

          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-2">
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
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                </marker>
              </defs>

              {facultyExchangeLinks.map((link, idx) => {
                const src = facultyCoords.get(link.sourceFaculty);
                const dst = facultyCoords.get(link.targetFaculty);
                if (!src || !dst) return null;
                const strokeW = 1.5 + (link.orderCount / maxLinkOrders) * 4;
                const mx = (src.x + dst.x) / 2;
                const my = (src.y + dst.y) / 2;
                return (
                  <g key={`${link.sourceFaculty}-${link.targetFaculty}-${idx}`}>
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke="#6366f1"
                      strokeOpacity="0.45"
                      strokeWidth={strokeW}
                      markerEnd="url(#arrow-link)"
                    />
                    <circle cx={mx} cy={my} r="9" fill="#ffffff" stroke="#c7d2fe" />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#4338ca"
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
                return (
                  <g key={fac} transform={`translate(${pos.x}, ${pos.y})`}>
                    <circle
                      r="16"
                      fill="#4f46e5"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text
                      textAnchor="middle"
                      dy="3.5"
                      fontSize="9"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      {fac
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 3)
                        .toUpperCase()}
                    </text>
                    <text
                      y="28"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill="#1e293b"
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
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <h3 className="text-base font-semibold text-foreground">
            Tỷ lệ giao dịch thành công theo Điểm hẹn
          </h3>
          <p className="text-xs text-slate-500">
            Hiệu suất bàn giao trực tiếp tại các khu vực trong trường
          </p>

          <div className="mt-4 space-y-4">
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
                      <p className="text-xs text-slate-500">
                        {mp?.campusZone ?? 'CAMPUS'} — {item.completedOrders}/{item.totalOrders} thành công (hủy{' '}
                        {item.cancelledOrders})
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-brand tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand transition-all"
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
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">
          Nhật ký vận hành &amp; bảo mật (Security Audit Log)
        </h3>
        <p className="text-xs text-slate-500">
          Theo dõi truy cập bất thường, xác thực HMAC và trạng thái tài khoản
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Hành động</th>
                <th className="py-2.5 pr-4">User ID</th>
                <th className="py-2.5 pr-4">Địa chỉ IP</th>
                <th className="py-2.5 pr-4">Mức độ rủi ro</th>
                <th className="py-2.5 text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {securityAuditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {log.action}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                    {log.userId}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                    {log.ipAddress}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getRiskBadgeClass(
                        log.riskLevel
                      )}`}
                    >
                      {log.riskLevel}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-slate-500">
                    {log.createdAt}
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
