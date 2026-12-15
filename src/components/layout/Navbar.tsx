import Link from 'next/link';
import type { CampusZone } from '@/types/enums';

export interface NavbarProps {
  initialQuery?: string;
  initialZone?: string;
  activeRoute?: 'home' | 'course' | 'bi' | 'detail' | 'checkout';
}

const CAMPUS_ZONE_OPTIONS: { value: CampusZone; label: string }[] = [
  { value: 'MAIN_CAMPUS', label: 'Cơ sở chính' },
  { value: 'DORM_A', label: 'KTX Khu A' },
  { value: 'DORM_B', label: 'KTX Khu B' },
  { value: 'LIBRARY', label: 'Thư viện' },
  { value: 'LAB_AREA', label: 'Khu Lab' },
];

export default function Navbar({
  initialQuery,
  initialZone,
  activeRoute = 'home',
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-surface/15 bg-nocturne text-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 transition-opacity duration-150 hover:opacity-85"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center border border-surface/40 font-display text-sm font-semibold italic text-brass"
            >
              C
            </span>
            <span translate="no" className="font-display text-xl font-semibold tracking-tight text-surface">
              campus.
            </span>
          </Link>
          <span className="hidden h-4 w-px bg-surface/20 sm:block" aria-hidden="true" />
          <span className="hidden text-xs text-surface/65 sm:inline">
            Sàn giáo trình &amp; thiết bị HCMUTE
          </span>
        </div>

        <div className="flex items-center gap-6">
          <nav className="hidden items-center gap-6 md:flex" aria-label="Điều hướng chính">
            <Link
              href="/"
              aria-current={activeRoute === 'home' ? 'page' : undefined}
              className={`border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'home'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              Sàn giao dịch
            </Link>
            <Link
              href="/courses/ECOM430984"
              aria-current={activeRoute === 'course' ? 'page' : undefined}
              className={`border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'course'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              Môn học
            </Link>
            <Link
              href="/admin/bi"
              aria-current={activeRoute === 'bi' ? 'page' : undefined}
              className={`border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'bi'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              Admin BI
            </Link>
          </nav>

          <div
            className="flex items-center gap-2 border border-surface/25 px-3 py-1.5 text-xs text-surface/90"
            title="Tài khoản sinh viên đã xác thực .edu.vn"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
            <span className="font-mono text-[11px] font-medium tabular-nums" translate="no">
              24110339
            </span>
            <span className="text-surface/25" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-[11px] font-semibold text-brass tabular-nums">
              120 điểm
            </span>
          </div>
        </div>

        {/* Subpage compact search bar when not on Home */}
        {activeRoute !== 'home' && (
          <form
            method="GET"
            action="/"
            role="search"
            aria-label="Tìm kiếm nhanh"
            className="flex w-full items-center border border-surface/20 bg-nocturne-soft md:w-auto md:min-w-[360px]"
          >
            <label htmlFor="nav-sub-q" className="sr-only">
              Từ khóa tìm kiếm
            </label>
            <input
              id="nav-sub-q"
              type="search"
              name="q"
              defaultValue={initialQuery ?? ''}
              placeholder="Tìm giáo trình, mã môn…"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-xs text-surface placeholder:text-surface/45 focus:outline-none"
            />
            <label htmlFor="nav-sub-zone" className="sr-only">
              Khu vực
            </label>
            <select
              id="nav-sub-zone"
              name="campusZone"
              defaultValue={initialZone ?? ''}
              className="border-l border-surface/15 bg-nocturne-soft px-2.5 py-1.5 text-xs text-surface/85 focus:outline-none"
            >
              <option value="">Mọi khu vực</option>
              {CAMPUS_ZONE_OPTIONS.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="cursor-pointer bg-brass px-3 py-1.5 text-xs font-semibold text-nocturne transition-colors hover:bg-brass-hover"
            >
              Tìm
            </button>
          </form>
        )}

        <nav
          className="flex w-full items-center gap-5 border-t border-surface/12 pt-2.5 md:hidden"
          aria-label="Điều hướng nhanh"
        >
          <Link
            href="/"
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className={`text-xs font-medium ${
              activeRoute === 'home' ? 'text-brass underline underline-offset-4' : 'text-surface/80'
            }`}
          >
            Sàn giao dịch
          </Link>
          <Link
            href="/courses/ECOM430984"
            aria-current={activeRoute === 'course' ? 'page' : undefined}
            className={`text-xs font-medium ${
              activeRoute === 'course' ? 'text-brass underline underline-offset-4' : 'text-surface/80'
            }`}
          >
            Môn học
          </Link>
          <Link
            href="/admin/bi"
            aria-current={activeRoute === 'bi' ? 'page' : undefined}
            className={`text-xs font-medium ${
              activeRoute === 'bi' ? 'text-brass underline underline-offset-4' : 'text-surface/80'
            }`}
          >
            Admin BI
          </Link>
        </nav>
      </div>
    </header>
  );
}
