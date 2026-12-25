'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { BI_DARK, BI_PALETTE, BI_TOOLTIP, createHatchPattern } from './bi/biTheme';
import { money } from './shared';

const Chart = dynamic(
  () => import('@/components/bi/EChartBox').then((m) => m.EChartBox),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-60 items-center justify-center text-xs text-brand-muted">
        Đang tải biểu đồ…
      </div>
    ),
  },
);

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

  const hatch = mounted ? createHatchPattern('#1b202e', 'rgba(255,255,255,0.08)') : '#1b202e';

  const option: EChartsOption = {
    animation: false,
    grid: { left: 10, right: 10, top: 34, bottom: 26, containLabel: true },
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
      axisLabel: { color: BI_DARK.muted, fontSize: 11.5 },
    },
    yAxis: {
      type: 'value',
      minInterval: 10,
      splitLine: { lineStyle: { color: '#1e2332', type: 'dashed' } },
      axisLabel: { color: BI_DARK.muted, fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 34,
        data: monthly.map((m) => {
          const isPeak = m.month === peakMonth;
          return {
            value: m.orders,
            itemStyle: isPeak
              ? {
                  borderRadius: [10, 10, 6, 6],
                  color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: '#8b5cf6' },
                      { offset: 1, color: '#4f46e5' },
                    ],
                  },
                  borderColor: 'rgba(255,255,255,0.28)',
                  borderWidth: 1,
                }
              : {
                  borderRadius: [10, 10, 6, 6],
                  color: typeof hatch === 'string' ? hatch : { image: hatch, repeat: 'repeat' },
                  borderColor: '#2b3248',
                  borderWidth: 1,
                },
            label: isPeak
              ? {
                  show: true,
                  position: 'top',
                  distance: 8,
                  formatter: `${m.orders} đơn`,
                  backgroundColor: '#261f47',
                  borderColor: '#6d5df6',
                  borderWidth: 1,
                  borderRadius: 99,
                  padding: [4, 9],
                  color: '#e0d7ff',
                  fontSize: 11,
                  fontWeight: 600,
                }
              : { show: false },
          };
        }),
      },
    ],
  };

  if (!mounted) return <div className="h-60" />;
  return <Chart option={option} height={240} />;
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
      top: '36%',
      textStyle: { color: BI_DARK.ink, fontSize: 24, fontWeight: 700 },
      subtextStyle: { color: BI_DARK.muted, fontSize: 11 },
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
    <div className="grid items-center gap-4 sm:grid-cols-[150px_1fr]">
      <div className="mx-auto w-[150px]">
        {mounted ? <Chart option={option} height={150} /> : <div className="h-[150px]" />}
      </div>
      <ul className="space-y-3 text-xs">
        {items.map((item) => (
          <li key={item.name} className="flex items-center gap-2.5">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="truncate text-ink-secondary">{item.name}</span>
            <span className="flex-1 border-b border-dashed border-[#262c3e]" />
            <span className="font-semibold tabular-nums text-foreground">
              {item.pct}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
