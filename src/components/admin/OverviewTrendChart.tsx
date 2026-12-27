'use client';

import { useEffect, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox } from '@/components/bi/EChartBox';
import { BI_LIGHT, BI_PALETTE, BI_TOOLTIP, createHatchPattern } from './bi/biTheme';
import { money } from './shared';

export function OverviewTrendChart({
  monthly,
}: {
  monthly: Array<{ month: string; orders: number; amount: number }>;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const maxOrders = Math.max(1, ...monthly.map((m) => m.orders));
  const peakMonth =
    monthly.find((m) => m.orders === maxOrders)?.month ?? monthly.at(-1)?.month;

  const hatch = mounted
    ? createHatchPattern('#f2f4f8', 'rgba(17, 19, 24, 0.075)')
    : '#f2f4f8';

  const option: EChartsOption = {
    animation: false,
    grid: { left: 8, right: 8, top: 34, bottom: 24, containLabel: true },
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'axis',
      formatter: (params: unknown) => {
        const arr = params as Array<{ dataIndex: number }>;
        const item = monthly[arr[0]?.dataIndex ?? 0];
        if (!item) return '';
        return `<b>Tháng ${item.month}</b><br/>Số đơn: <b>${item.orders}</b><br/>Giá trị: <b>${money(item.amount)}</b>`;
      },
    },
    xAxis: {
      type: 'category',
      data: monthly.map((m) => `T${Number(m.month.slice(5))}`),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: BI_LIGHT.muted, fontSize: 11.5 },
    },
    yAxis: {
      type: 'value',
      minInterval: 10,
      splitLine: { lineStyle: { color: BI_LIGHT.gridLine, type: 'dashed' } },
      axisLabel: { color: BI_LIGHT.muted, fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 36,
        data: monthly.map((m) => {
          const isPeak = m.month === peakMonth;
          return {
            value: m.orders,
            itemStyle: isPeak
              ? {
                  borderRadius: [12, 12, 6, 6],
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: '#6d5df6' },
                      { offset: 1, color: '#4f46e5' },
                    ],
                  },
                }
              : {
                  borderRadius: [12, 12, 6, 6],
                  color:
                    typeof hatch === 'string'
                      ? hatch
                      : { image: hatch, repeat: 'repeat' },
                  borderColor: '#e2e5ef',
                  borderWidth: 1,
                },
            label: isPeak
              ? {
                  show: true,
                  position: 'top',
                  distance: 8,
                  formatter: `${m.orders} đơn`,
                  backgroundColor: '#111318',
                  borderRadius: 99,
                  padding: [4, 10],
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 500,
                }
              : { show: false },
          };
        }),
      },
    ],
  };

  if (!mounted) return <div className="h-60" />;
  return <EChartBox option={option} height={240} />;
}

const CATEGORY_LABELS: Record<string, string> = {
  TEXTBOOK: 'Giáo trình',
  STUDY_DEVICE: 'Thiết bị học tập',
  LAB_KIT: 'Bộ kit thực hành',
};

export function CategoryDonutWidget({
  categories,
}: {
  categories: Array<{ category: string; _count: number }>;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = categories.reduce((n, c) => n + c._count, 0);
  const items = categories.map((c, idx) => ({
    name: CATEGORY_LABELS[c.category] ?? c.category,
    value: c._count,
    pct: total ? Math.round((c._count / total) * 100) : 0,
    color: BI_PALETTE[idx % BI_PALETTE.length],
  }));

  const option: EChartsOption = {
    animation: false,
    tooltip: {
      ...BI_TOOLTIP,
      trigger: 'item',
      formatter: (p: unknown) => {
        const d = p as { name?: string; value?: number; percent?: number };
        return `<b>${d.name}</b><br/>${d.value ?? 0} tin (${d.percent ?? 0}%)`;
      },
    },
    title: {
      text: `${total}`,
      subtext: 'Tin mở',
      left: 'center',
      top: '34%',
      textStyle: { color: BI_LIGHT.ink, fontSize: 26, fontWeight: 400 },
      subtextStyle: { color: BI_LIGHT.muted, fontSize: 11 },
      itemGap: 2,
    },
    series: [
      {
        type: 'pie',
        radius: ['64%', '86%'],
        center: ['50%', '50%'],
        padAngle: 3,
        itemStyle: { borderRadius: 6 },
        label: { show: false },
        data: items.map((i) => ({
          name: i.name,
          value: i.value,
          itemStyle: { color: i.color },
        })),
      },
    ],
  };

  return (
    <div className="grid items-center gap-4 sm:grid-cols-[148px_1fr]">
      <div className="mx-auto w-[148px]">
        {mounted ? (
          <EChartBox option={option} height={148} />
        ) : (
          <div className="h-[148px]" />
        )}
      </div>
      <ul className="space-y-3 text-xs">
        {items.map((item) => (
          <li key={item.name} className="flex items-center gap-2.5">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="truncate text-ink-secondary">{item.name}</span>
            <span className="flex-1 border-b border-dashed border-[#e1e4ec]" />
            <span className="font-medium tabular-nums text-foreground">
              {item.pct}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
