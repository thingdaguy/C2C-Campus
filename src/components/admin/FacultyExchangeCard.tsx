'use client';

import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Search } from 'lucide-react';
import { EChartBox } from '@/components/bi/EChartBox';
import type { AnalyticsData } from '@/modules/admin/analytics.service';
import { money } from './shared';
import { BI_DARK, BI_PALETTE, BI_TOOLTIP } from './bi/biTheme';

export function FacultyExchangeCard({
  network,
  ready,
}: {
  network: AnalyticsData['network'];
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
      return BI_PALETTE[(idx >= 0 ? idx : 0) % BI_PALETTE.length];
    };

    const nodes = [
      ...buyerNames.map((f) => ({
        name: `${f} (Mua)`,
        depth: 0,
        itemStyle: { color: colorOf(f), borderColor: '#12151e', borderWidth: 1 },
      })),
      ...sellerNames.map((f) => ({
        name: `${f} (Bán)`,
        depth: 1,
        itemStyle: { color: colorOf(f), borderColor: '#12151e', borderWidth: 1 },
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
      animation: false,
      aria: { enabled: true },
      tooltip: {
        ...BI_TOOLTIP,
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
          right: 120,
          top: 12,
          bottom: 12,
          nodeWidth: 12,
          nodeGap: 12,
          draggable: false,
          emphasis: {
            focus: 'adjacency',
            lineStyle: { opacity: 0.78 },
          },
          lineStyle: { color: 'source', curveness: 0.5, opacity: 0.36 },
          label: {
            color: BI_DARK.ink,
            fontSize: 11.5,
            fontWeight: 500,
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
  }, [filteredLinks]);

  return (
    <section className="panel flex min-w-0 flex-col justify-between p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">
            Trao đổi giữa các khoa
          </h2>
          <p className="mt-1 text-xs leading-5 text-brand-muted">
            Trái: Khoa mua · Phải: Khoa bán. Rê vào dải nối để xem số đơn &amp; giá trị.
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
            className="min-h-9 h-9 w-44 rounded-lg border border-brand-border bg-[#0e1118] pl-8 pr-3 text-xs text-foreground"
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
        <EChartBox option={option} height={310} />
      ) : (
        <div className="h-72" />
      )}
    </section>
  );
}
