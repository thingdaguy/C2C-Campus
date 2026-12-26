'use client';

import { useRouter } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { BI_LIGHT, BI_TOOLTIP } from './biTheme';

export function DemandHeatmapCard({
  demand,
  ready,
}: {
  demand: AnalyticsData['demand'];
  ready: boolean;
}) {
  const router = useRouter();
  const courses = [...new Set(demand.map((d) => d.course))];
  const weeks = [...new Set(demand.map((d) => d.week))].sort();
  const maxVal = Math.max(1, ...demand.map((d) => d.count));

  const option: EChartsOption = {
    animation: false,
    grid: { left: 10, right: 16, top: 12, bottom: 56, containLabel: true },
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'item',
      formatter: (p: unknown) => {
        const d = p as { value?: [number, number, number] };
        const [wi, ci, cnt] = d.value ?? [0, 0, 0];
        return `<b>${courses[ci] ?? ''}</b><br/>Tuần ${weeks[wi] ?? ''}<br/>Sự kiện: <b>${cnt}</b>`;
      },
    },
    xAxis: {
      type: 'category',
      data: weeks,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: BI_LIGHT.muted,
        fontSize: 11,
        formatter: (v: string) => v.slice(5),
      },
    },
    yAxis: {
      type: 'category',
      data: courses,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_LIGHT.secondary, fontSize: 11, fontFamily: 'monospace' },
    },
    visualMap: {
      min: 0,
      max: maxVal,
      orient: 'horizontal',
      left: 'center',
      bottom: 4,
      itemWidth: 12,
      itemHeight: 110,
      text: ['Cao', 'Thấp'],
      textStyle: { color: BI_LIGHT.muted, fontSize: 11 },
      inRange: {
        color: ['#f1f2f8', '#cfc7fe', '#8b79ff', '#5b46f6'],
      },
    },
    series: [
      {
        type: 'heatmap',
        data: demand.map((d) => [
          weeks.indexOf(d.week),
          courses.indexOf(d.course),
          d.count,
        ]),
        itemStyle: {
          borderRadius: 6,
          borderColor: '#ffffff',
          borderWidth: 2.5,
        },
        label: {
          show: true,
          color: '#111318',
          fontSize: 10.5,
          fontWeight: 500,
        },
      },
    ],
  };

  function handleSelect(event: unknown) {
    const e = event as { data?: number[] };
    if (!e.data) return;
    const course = courses[e.data[1]];
    if (!course) return;
    const q = new URLSearchParams(window.location.search);
    q.set('courseCode', course);
    router.push(`?${q}`);
  }

  return (
    <section className="panel min-w-0 p-6 xl:col-span-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15.5px] font-medium text-foreground">
          Nhu cầu theo học phần
        </h2>
        <span className="rounded-full border border-brand-border bg-[#fafbfc] px-3 py-1 text-[11px] text-ink-secondary">
          {courses.length} học phần · {weeks.length} tuần · bấm ô để lọc
        </span>
      </div>

      {!demand.length ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : ready ? (
        <EChartBox option={option} height={330} onChartClick={handleSelect} />
      ) : (
        <div className="h-80" />
      )}
    </section>
  );
}
