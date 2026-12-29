'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Building2,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import type { PlaceSuggestion } from '@/app/api/places/suggest/route';
import type { MeetingPoint } from '@/types';

type LocationScope = 'campus' | 'outside';

const HCMUTE_ADDRESS =
  'Trường Đại học Sư phạm Kỹ thuật TP.HCM, Số 1 Võ Văn Ngân, Linh Chiểu, Thủ Đức';

export function MapExplorer({ points }: { points: MeetingPoint[] }) {
  const [scope, setScope] = useState<LocationScope>('campus');
  const [selectedPointId, setSelectedPointId] = useState(points[0]?.id ?? '');
  const [campusNote, setCampusNote] = useState('');

  const [outsideInput, setOutsideInput] = useState('');
  const [confirmedOutsideQuery, setConfirmedOutsideQuery] = useState('');
  const [confirmedOutsideCoords, setConfirmedOutsideCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (scope !== 'outside') return;
    const q = outsideInput.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/places/suggest?q=${encodeURIComponent(q)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as {
            suggestions?: PlaceSuggestion[];
          };
          setSuggestions(data.suggestions ?? []);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [outsideInput, scope]);

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    setOutsideInput(item.label);
    setConfirmedOutsideQuery(item.label);
    setConfirmedOutsideCoords({ lat: item.lat, lng: item.lng });
    setSuggestions([]);
  };

  const handleSearchOutsideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = outsideInput.trim();
    if (!q) return;
    setConfirmedOutsideCoords(null);
    setConfirmedOutsideQuery(q);
    setSuggestions([]);
  };

  const selectedCampusPoint = points.find((p) => p.id === selectedPointId);
  const mapTitle =
    scope === 'campus'
      ? selectedCampusPoint?.buildingName ?? 'Khuôn viên HCMUTE'
      : confirmedOutsideQuery || 'Tìm địa điểm ngoài trường';

  const mapSubtitle =
    scope === 'campus'
      ? campusNote.trim()
        ? `HCMUTE · Ghi chú: ${campusNote.trim()}`
        : HCMUTE_ADDRESS
      : confirmedOutsideQuery
        ? 'Địa điểm hẹn ngoài trường do bạn chọn'
        : 'Nhập tên đường, quán cà phê hoặc địa điểm để hiển thị trên Google Maps';

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
      {/* Control Panel */}
      <div className="space-y-4 rounded-2xl border border-brand-border bg-surface p-5">
        <div
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-canvas p-1"
          role="tablist"
          aria-label="Phạm vi điểm hẹn"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'campus'}
            onClick={() => setScope('campus')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              scope === 'campus'
                ? 'bg-brand text-surface shadow-xs'
                : 'text-ink-secondary hover:text-foreground'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Trong trường UTE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'outside'}
            onClick={() => setScope('outside')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              scope === 'outside'
                ? 'bg-brand text-surface shadow-xs'
                : 'text-ink-secondary hover:text-foreground'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Ngoài trường
          </button>
        </div>

        {scope === 'campus' ? (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">
                Điểm hẹn gợi ý trong khuôn viên
              </p>
              <div className="flex flex-wrap gap-2">
                {points.map((p) => {
                  const active = selectedPointId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPointId(p.id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-brand bg-brand-soft font-semibold text-foreground'
                          : 'border-brand-border bg-canvas text-ink-secondary hover:border-foreground/30 hover:text-foreground'
                      }`}
                    >
                      <MapPin
                        className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-brand' : 'text-brand-muted'}`}
                        aria-hidden="true"
                      />
                      {p.buildingName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="campus-note"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Vị trí cụ thể trong trường (tùy chọn)
              </label>
              <input
                id="campus-note"
                type="text"
                value={campusNote}
                onChange={(e) => setCampusNote(e.target.value)}
                placeholder="VD: Căng tin khu B, ghế đá trước tòa A1..."
                className="w-full rounded-xl border border-brand-border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-brand-muted focus:border-brand focus:outline-none"
              />
            </div>

            {selectedPointId && (
              <Link
                href={`/?meetingPointId=${encodeURIComponent(selectedPointId)}`}
                className="flex w-full items-center justify-between rounded-xl border border-brand/30 bg-brand-soft px-4 py-2.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-surface"
              >
                <span>Xem tin đăng tại điểm hẹn này</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <form onSubmit={handleSearchOutsideSubmit} className="space-y-2">
              <label
                htmlFor="outside-address"
                className="block text-xs font-semibold text-foreground"
              >
                Nhập địa chỉ hẹn ngoài trường
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted"
                  aria-hidden="true"
                />
                <input
                  id="outside-address"
                  type="text"
                  value={outsideInput}
                  onChange={(e) => {
                    setOutsideInput(e.target.value);
                    setConfirmedOutsideCoords(null);
                  }}
                  placeholder="VD: Vincom Thủ Đức, Highlands Võ Văn Ngân..."
                  className="w-full rounded-xl border border-brand-border bg-canvas py-2.5 pl-9 pr-9 text-sm text-foreground placeholder:text-brand-muted focus:border-brand focus:outline-none"
                />
                {isSearching && (
                  <Loader2
                    className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-muted"
                    aria-hidden="true"
                  />
                )}
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-surface transition-opacity hover:opacity-90"
              >
                Hiển thị địa chỉ này trên bản đồ
              </button>
            </form>

            {suggestions.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-brand-border bg-canvas">
                <div className="border-b border-brand-border px-3 py-1.5 text-[11px] font-semibold text-brand-muted">
                  Gợi ý địa chỉ thật
                </div>
                <ul className="divide-y divide-brand-border">
                  {suggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-xs text-foreground transition-colors hover:bg-brand-soft"
                      >
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-2">{item.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Google Map */}
      <div className="lg:sticky lg:top-24">
        <MeetupMapBox
          meetingPoints={points}
          selectedId={selectedPointId}
          onSelectPoint={setSelectedPointId}
          heightClass="h-[520px]"
          hidePointGrid
          title={mapTitle}
          subtitle={mapSubtitle}
          customQuery={
            scope === 'campus'
              ? HCMUTE_ADDRESS
              : confirmedOutsideQuery || HCMUTE_ADDRESS
          }
          customCoords={scope === 'outside' ? confirmedOutsideCoords : null}
        />
      </div>
    </div>
  );
}
