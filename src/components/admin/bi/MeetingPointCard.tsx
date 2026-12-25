'use client';

import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { BI_DARK, BI_TOOLTIP } from './biTheme';

export function MeetingPointCard({
  points,
  ready,
}: {
  points: AnalyticsData['points'];
  ready: boolean;
}) {
  const hasData = points.some((p) => p.total > 0);
  const option: EChartsOption = {
    animation: false,
    grid: { left: 10, right: 44, top: 12, bottom: 16, containLabel: true },
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'axis',
      formatter: (params: unknown) => {
        const arr = params as Array<{ dataIndex: number }>;
        const p = points[arr[0]?.dataIndex ?? 0];
        if (!p) return '';
        return `<b>${p.name}</b><br/>Hoàn tất: <b>${p.completed}/${p.total}</b> (${p.rate}%)`;
      },
    },
    xAxis: {
      type: 'value',
      max: 100,
      splitLine: { lineStyle: { color: '#1e2332', type: 'dashed' } },
      axisLabel: { color: BI_DARK.muted, fontSize: 11, formatter: '{value}%' },
    },
    yAxis: {
      type: 'category',
      data: points.map((p) => p.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_DARK.secondary, width: 130, overflow: 'truncate', fontSize: 11.5 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 16,
        showBackground: true,
        backgroundStyle: { color: '#1a1f2d', borderRadius: 8 },
        label: {
          show: true,
          position: 'right',
          color: BI_DARK.ink,
          fontSize: 11,
          fontWeight: 600,
          formatter: '{c}%',
        },
        data: points.map((p) => ({
          name: p.name,
          value: p.rate,
          itemStyle: {
            borderRadius: [0, 8, 8, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: '#0ea5e9' },
                { offset: 1, color: '#34d399' },
              ],
            },
          },
        })),
      },
    ],
  };

  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-foreground">
        Tỷ lệ hoàn tất theo điểm hẹn
      </h2>
      <p className="mb-4 mt-1 text-xs leading-5 text-brand-muted">
        Đơn hoàn tất / tổng đơn tại từng điểm (bộ lọc UTM không áp dụng)
      </p>
      {!hasData ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          Chưa có dữ liệu trong phạm vi này.
        </div>
      ) : ready ? (
        <EChartBox option={option} height={290} />
      ) : (
        <div className="h-72" />
      )}
    </section>
  );
}
