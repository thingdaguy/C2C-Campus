import Link from 'next/link';
import type { CampusZone } from '@/types/enums';

export interface NavbarProps {
  initialQuery?: string;
  initialZone?: string;
}

const CAMPUS_ZONE_OPTIONS: { value: CampusZone; label: string }[] = [
  { value: 'MAIN_CAMPUS', label: 'Cơ sở chính' },
  { value: 'DORM_A', label: 'KTX Khu A' },
  { value: 'DORM_B', label: 'KTX Khu B' },
  { value: 'LIBRARY', label: 'Thư viện' },
  { value: 'LAB_AREA', label: 'Khu Lab' },
];

export default function Navbar({ initialQuery, initialZone }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-brand-border/50 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10">
        <Link
          href="/"
          className="font-display text-2xl font-bold italic tracking-tight text-brand transition hover:text-brand-secondary"
        >
          campus.
        </Link>

        <form
          method="GET"
          action="/"
          className="order-3 flex w-full items-center rounded-full border border-slate-200 bg-white p-1.5 shadow-xs transition focus-within:border-brand focus-within:shadow-sm lg:order-2 lg:w-auto lg:min-w-[460px]"
        >
          <input
            type="search"
            name="q"
            defaultValue={initialQuery ?? ''}
            placeholder="Tìm giáo trình, mã môn học..."
            aria-label="Từ khóa tìm kiếm"
            className="min-w-0 flex-1 bg-transparent px-4 py-1 text-[13px] font-medium text-foreground placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
          />

          <span className="h-5 w-px bg-slate-200" aria-hidden="true" />

          <select
            name="campusZone"
            defaultValue={initialZone ?? ''}
            aria-label="Khu vực trong trường"
            className="bg-transparent px-3 py-1 text-[13px] font-medium text-slate-700 focus:outline-none"
          >
            <option value="">Mọi khu vực</option>
            {CAMPUS_ZONE_OPTIONS.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            aria-label="Tìm kiếm"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-secondary"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>
        </form>

        <div className="order-2 flex items-center gap-2 lg:order-3">
          <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
            <Link
              href="/mon/ECOM430984"
              className="rounded-full px-3.5 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-surface-subtle hover:text-foreground"
            >
              Môn học
            </Link>
            <Link
              href="/admin/bi"
              className="rounded-full px-3.5 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-surface-subtle hover:text-foreground"
            >
              Admin BI
            </Link>
          </nav>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span className="whitespace-nowrap">24110339</span>
            <span className="text-slate-300">|</span>
            <span className="font-semibold text-brand whitespace-nowrap">120 điểm</span>
          </div>
        </div>
      </div>
    </header>
  );
}
