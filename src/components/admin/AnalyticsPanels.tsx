'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { EChartsOption } from 'echarts';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { money } from './shared';
const Chart = dynamic(
  () => import('@/components/bi/EChartBox').then((m) => m.EChartBox),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-72 items-center justify-center text-sm text-brand-muted"
        role="status"
      >
        Đang tải biểu đồ…
      </div>
    ),
  },
);
export function AnalyticsPanels({ data }: { data: AnalyticsData }) {
  const router = useRouter();
  const [colors, setColors] = useState<string[]>([]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const s = getComputedStyle(document.documentElement);
      setColors(
        [
          '--brand',
          '--brand-secondary',
          '--success',
          '--brand-soft',
          '--brand-border',
          '--foreground',
        ].map((k) => s.getPropertyValue(k).trim()),
      );
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const [brand, secondary, success, soft, border, ink] = colors;
  const courses = [...new Set(data.demand.map((d) => d.course))],
    weeks = [...new Set(data.demand.map((d) => d.week))].sort();
  const nodes = [...new Set(data.network.flatMap((n) => [n.source, n.target]))];
  const base: EChartsOption = {
    color: [brand, secondary, success],
    textStyle: { fontFamily: 'sans-serif', color: ink },
    tooltip: { trigger: 'item' },
    animation: false,
    aria: { enabled: true },
  };
  const grid = { left: 15, right: 20, top: 20, bottom: 25, containLabel: true };
  const heat: EChartsOption = {
    ...base,
    grid: { ...grid, bottom: 65 },
    xAxis: {
      type: 'category',
      data: weeks,
      axisLabel: { formatter: (v: string) => v.slice(5) },
    },
    yAxis: { type: 'category', data: courses },
    visualMap: {
      min: 0,
      max: Math.max(1, ...data.demand.map((x) => x.count)),
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      inRange: { color: [soft, brand] },
    },
    series: [
      {
        type: 'heatmap',
        data: data.demand.map((d) => [
          weeks.indexOf(d.week),
          courses.indexOf(d.course),
          d.count,
        ]),
        label: { show: true },
      },
    ],
  };
  const network: EChartsOption = {
    ...base,
    series: [
      {
        type: 'graph',
        layout: 'circular',
        roam: false,
        label: {
          show: true,
          position: 'bottom',
          width: 100,
          overflow: 'break',
          fontSize: 10,
        },
        symbolSize: 32,
        data: nodes.map((name) => ({ name })),
        links: data.network,
        lineStyle: { color: border, width: 3, curveness: 0.2 },
        emphasis: { focus: 'adjacency' },
      },
    ],
  };
  const point: EChartsOption = {
    ...base,
    grid,
    xAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
    yAxis: {
      type: 'category',
      data: data.points.map((p) => p.name),
      axisLabel: { width: 125, overflow: 'truncate' },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 18,
        data: data.points.map((p) => ({
          name: p.name,
          value: p.rate,
          itemStyle: { color: brand, borderRadius: [0, 5, 5, 0] },
        })),
      },
    ],
  };
  const trend: EChartsOption = {
    ...base,
    grid,
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: data.monthly.map((m) => m.month) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: 'Đơn hàng',
        type: 'line',
        smooth: false,
        symbolSize: 7,
        data: data.monthly.map((m) => m.orders),
        lineStyle: { width: 3 },
      },
    ],
  };
  const sources: EChartsOption = {
    ...base,
    legend: { bottom: 0, type: 'scroll' },
    series: [
      {
        name: 'Sự kiện',
        type: 'pie',
        radius: ['42%', '65%'],
        center: ['50%', '42%'],
        label: { show: false },
        data: data.sources,
      },
    ],
  };
  function selectCourse(event: unknown) {
    const e = event as { data?: number[] };
    if (!e.data) return;
    const q = new URLSearchParams(window.location.search);
    q.set('courseCode', courses[e.data[1]]);
    router.push(`?${q}`);
  }
  const panels = [
    {
      title: 'Nhu cầu theo học phần',
      note: 'Số sự kiện theo tuần bắt đầu thứ Hai. Chọn một ô để lọc học phần.',
      option: heat,
      empty: !data.demand.length,
      wide: true,
      click: selectCourse,
    },
    {
      title: 'Giao dịch theo thời gian',
      note: 'Số đơn tạo theo tháng, gồm cả đơn đã hủy.',
      option: trend,
      empty: !data.monthly.length,
    },
    {
      title: 'Trao đổi giữa các khoa',
      note: 'Liên kết người mua và người bán trong các đơn phù hợp.',
      option: network,
      empty: !data.network.length,
    },
    {
      title: 'Tỷ lệ hoàn tất theo điểm hẹn',
      note: 'Đơn hoàn tất / tổng đơn tại từng điểm. Bộ lọc UTM không áp dụng.',
      option: point,
      empty: !data.points.some((p) => p.total),
    },
    {
      title: 'Nguồn truy cập',
      note: 'Số sự kiện ghi nhận theo UTM; không phải số người dùng duy nhất.',
      option: sources,
      empty: !data.sources.length,
    },
  ];
  return (
    <>
      <div className="mb-7 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          ['Giá trị giao dịch', money(data.kpis.amount)],
          ['Đơn hàng', data.kpis.orders],
          ['Đã hoàn tất', data.kpis.completed],
          ['Sự kiện ghi nhận', data.kpis.events],
        ].map(([label, value]) => (
          <div key={label} className="panel p-5">
            <p className="text-xs text-brand-muted">{label}</p>
            <p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {panels.map((p) => (
          <section
            key={p.title}
            className={`panel min-w-0 p-5 sm:p-6 ${p.wide ? 'xl:col-span-2' : ''}`}
          >
            <h2 className="font-semibold">{p.title}</h2>
            <p className="mb-5 mt-2 text-xs leading-5 text-brand-muted">
              {p.note}
            </p>
            {p.empty ? (
              <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
                Chưa có dữ liệu trong phạm vi này.
              </div>
            ) : colors.length > 0 ? (
              <Chart
                option={p.option}
                height={p.wide ? 320 : 280}
                onChartClick={p.click}
              />
            ) : (
              <div className="h-72" />
            )}
          </section>
        ))}
      </div>
      <section className="panel mt-6 overflow-x-auto">
        <table className="data-table">
          <caption className="p-5 text-left font-semibold">
            Chi tiết điểm hẹn
          </caption>
          <thead>
            <tr>
              <th>Điểm hẹn</th>
              <th>Tổng đơn</th>
              <th>Hoàn tất</th>
              <th>Tỷ lệ</th>
            </tr>
          </thead>
          <tbody>
            {data.points.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.total}</td>
                <td>{p.completed}</td>
                <td>{p.rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
