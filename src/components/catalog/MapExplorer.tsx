'use client';
import { useState } from 'react';
import Link from 'next/link';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import type { MeetingPoint } from '@/types';
export function MapExplorer({
  points,
  counts,
}: {
  points: MeetingPoint[];
  counts: Record<string, number>;
}) {
  const [selected, setSelected] = useState(points[0]?.id ?? '');
  const [mode, setMode] = useState('list');
  return (
    <>
      <div className="mb-4 flex gap-2 lg:hidden">
        {[
          ['list', 'Danh sách'],
          ['map', 'Bản đồ'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            aria-pressed={mode === key}
            className={`rounded-xl px-5 py-3 text-sm ${mode === key ? 'bg-brand text-surface' : 'bg-surface text-brand'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <div
          className={`${mode === 'map' ? 'hidden' : 'block'} space-y-3 lg:block`}
        >
          {points.map((p) => (
            <article
              key={p.id}
              className={`rounded-2xl border p-5 ${selected === p.id ? 'border-brand bg-brand-soft' : 'border-brand-border bg-surface'}`}
            >
              <button
                onClick={() => setSelected(p.id)}
                aria-pressed={selected === p.id}
                className="flex w-full items-start gap-3 text-left"
              >
                <MapPin size={20} className="mt-1 shrink-0 text-brand" />
                <div>
                  <h2 className="font-semibold">{p.buildingName}</h2>
                  <p className="mt-2 text-sm text-ink-secondary">
                    {counts[p.id] ?? 0} tin đăng có thể giao tại đây
                  </p>
                </div>
              </button>
              <Link
                href={`/?meetingPointId=${p.id}`}
                className="mt-4 flex items-center justify-between text-sm font-semibold text-brand"
              >
                Xem tin đăng
                <ArrowUpRight size={16} />
              </Link>
            </article>
          ))}
        </div>
        <div
          className={`${mode === 'list' ? 'hidden' : 'block'} overflow-hidden rounded-2xl lg:sticky lg:top-24 lg:block`}
        >
          <MeetupMapBox
            meetingPoints={points}
            selectedId={selected}
            onSelectPoint={setSelected}
            heightClass="h-[520px]"
            hidePointGrid
          />
        </div>
      </div>
    </>
  );
}
