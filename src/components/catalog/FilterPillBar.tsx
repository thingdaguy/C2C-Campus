import Link from 'next/link';
import type { ListingFilter } from '@/modules/listings/listing.schema';
import type { ListingCategory, ListingType } from '@/types/enums';

export interface FilterPillBarProps {
  faculties: string[];
  activeFilter: ListingFilter;
}

const CATEGORY_TABS: { value?: ListingCategory; label: string }[] = [
  { value: undefined, label: 'Tất cả' },
  { value: 'TEXTBOOK', label: 'Giáo trình' },
  { value: 'STUDY_DEVICE', label: 'Thiết bị' },
  { value: 'LAB_KIT', label: 'Lab Kit' },
];

const LISTING_TYPE_OPTIONS: { value: ListingType; label: string }[] = [
  { value: 'SELL', label: 'Mua bán' },
  { value: 'SWAP', label: 'Đổi chéo' },
  { value: 'FREE_SHARE', label: 'Tặng miễn phí' },
];

function buildFilterHref(
  activeFilter: ListingFilter,
  overrides: Partial<Record<keyof ListingFilter, string | undefined>>
): string {
  const merged: Record<string, string | undefined> = {
    q: activeFilter.q,
    courseCode: activeFilter.courseCode,
    faculty: activeFilter.faculty,
    category: activeFilter.category,
    listingType: activeFilter.listingType,
    campusZone: activeFilter.campusZone,
    ...overrides,
  };

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }

  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

function CategoryTabIcon({ category }: { category?: ListingCategory }) {
  if (!category) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (category === 'TEXTBOOK') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    );
  }
  if (category === 'STUDY_DEVICE') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
      <path d="M9 3h6M10 3v6l-4.5 8.2A2 2 0 0 0 7.25 20h9.5a2 2 0 0 0 1.75-2.8L14 9V3M7.5 15h9" />
    </svg>
  );
}

export default function FilterPillBar({ faculties, activeFilter }: FilterPillBarProps) {
  const hasAnyFilter = Boolean(
    activeFilter.q ||
      activeFilter.courseCode ||
      activeFilter.faculty ||
      activeFilter.category ||
      activeFilter.listingType ||
      activeFilter.campusZone
  );

  return (
    <section aria-label="Danh mục và bộ lọc" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border/50">
        <div className="flex items-center gap-8 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => {
            const isActive =
              tab.value === undefined
                ? !activeFilter.category
                : activeFilter.category === tab.value;

            return (
              <Link
                key={tab.label}
                href={buildFilterHref(activeFilter, { category: tab.value })}
                className={`flex shrink-0 flex-col items-center gap-2 border-b-2 pb-3.5 text-xs transition ${
                  isActive
                    ? 'border-brand font-semibold text-slate-900'
                    : 'border-transparent font-medium text-slate-500 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <CategoryTabIcon category={tab.value} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-3">
          {LISTING_TYPE_OPTIONS.map((typeOpt) => {
            const isActive = activeFilter.listingType === typeOpt.value;
            return (
              <Link
                key={typeOpt.value}
                href={buildFilterHref(activeFilter, {
                  listingType: isActive ? undefined : typeOpt.value,
                })}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'border-brand bg-brand text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                {typeOpt.label}
              </Link>
            );
          })}

          {hasAnyFilter && (
            <Link
              href="/"
              className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
            >
              Xóa lọc
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium text-slate-400">Khoa:</span>
        <Link
          href={buildFilterHref(activeFilter, { faculty: undefined })}
          className={`rounded-full px-2.5 py-1 font-medium transition ${
            !activeFilter.faculty
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Tất cả
        </Link>
        {faculties.map((faculty) => {
          const isActive = activeFilter.faculty === faculty;
          return (
            <Link
              key={faculty}
              href={buildFilterHref(activeFilter, { faculty: isActive ? undefined : faculty })}
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {faculty}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
