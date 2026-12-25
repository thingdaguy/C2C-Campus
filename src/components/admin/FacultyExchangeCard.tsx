'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Search } from 'lucide-react';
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

const FACULTY_PALETTE = [
  '#0f4c81',
  '#15803d',
  '#b45309',
  '#0369a1',
  '#7c3aed',
  '#be123c',
  '#0d9488',
  '#4f46e5',
];

export function FacultyExchangeCard({
  network,
  ink,
  ready,
}: {
  network: AnalyticsData['network'];
  ink: string;
  ready: boolean;
}) {
  const [query, setQuery] = useState('');

  const filteredLinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...network].sort((a, b) => b.value - a.value);
    if (!q) return sorted.slice(0, 18);
    return sorted.filter(
      (l) =>
        l.source.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q),
    );
  }, [network, query]);

  const option: EChartsOption = useMemo(() => {
    const buyerNames = [...new Set(filteredLinks.map((l) => l.source))];
    const sellerNames = [...new Set(filteredLinks.map((l) => l.target))];
    const allFaculties = [...new Set([...buyerNames, ...sellerNames])];
    const colorOf = (faculty: string) => {
      const idx = allFaculties.indexOf(faculty);
      return FACULTY_PALETTE[(idx >= 0 ? idx : 0) % FACULTY_PALETTE.length];
    };

    const nodes = [
      ...buyerNames.map((f) => ({
        name: `${f} (Mua)`,
        depth: 0,
        itemStyle: { color: colorOf(f) },
      })),
      ...sellerNames.map((f) => ({
        name: `${f} (Bán)`,
        depth: 1,
        itemStyle: { color: colorOf(f) },
      })),
    ];

    const links = filteredLinks.map((l) => ({
      source: `${l.source} (Mua)`,
      target: `${l.target} (Bán)`,
      value: l.value,
      amount: l.amount,
      rawSource: l.source,
      rawTarget: l.target,
    }));

    return {
      textStyle: { fontFamily: 'sans-serif', color: ink },
      animation: false,
      aria: { enabled: true },
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string;
            name?: string;
            value?: number;
            data?: {
              rawSource?: string;
              rawTarget?: string;
              value?: number;
              amount?: number;
            };
          };
          if (p.dataType === 'edge' && p.data) {
            return `<b>${p.data.rawSource} → ${p.data.rawTarget}</b><br/>Số đơn: <b>${p.data.value ?? 0}</b><br/>Giá trị: <b>${money(p.data.amount ?? 0)}</b>`;
          }
          return `<b>${p.name ?? ''}</b><br/>Tổng đơn: <b>${p.value ?? 0}</b>`;
        },
      },
      series: [
        {
          type: 'sankey',
          left: 10,
          right: 115,
          top: 12,
          bottom: 12,
          nodeWidth: 14,
          nodeGap: 12,
          draggable: false,
          emphasis: { focus: 'adjacency' },
          lineStyle: { color: 'source', curveness: 0.5, opacity: 0.38 },
          label: {
            color: ink,
            fontSize: 11,
            formatter: (p: unknown) => {
              const name = (p as { name?: string }).name ?? '';
              return name.replace(' (Mua)', '').replace(' (Bán)', '');
            },
          },
          data: nodes,
          links,
        },
      ],
    };
  }, [filteredLinks, ink]);

  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Trao đổi giữa các khoa</h2>
          <p className="mt-1 text-xs leading-5 text-brand-muted">
            Trái: Khoa người mua · Phải: Khoa người bán. Rê chuột vào dải nối để
            xem số đơn &amp; giá trị.
          </p>
        </div>
        <label className="relative flex items-center">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 text-brand-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm khoa (VD: CNTT)…"
            aria-label="Tìm khoa trong biểu đồ trao đổi"
            className="h-9 w-44 rounded-lg border border-brand-border bg-canvas pl-8 pr-3 text-xs"
          />
        </label>
      </div>

      {!filteredLinks.length ? (
        <div className="flex h-64 items-center justify-center text-sm text-brand-muted">
          {query
            ? `Không có luồng giao dịch nào khớp "${query}".`
            : 'Chưa có dữ liệu trong phạm vi này.'}
        </div>
      ) : ready ? (
        <Chart option={option} height={320} />
      ) : (
        <div className="h-72" />
      )}
    </section>
  );
}
