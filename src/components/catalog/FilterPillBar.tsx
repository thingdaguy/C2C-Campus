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
  overrides: Partial<Record<keyof ListingFilter, string | undefined>>,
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

export default function FilterPillBar({
  faculties,
  activeFilter,
}: FilterPillBarProps) {
  const hasAnyFilter = Boolean(
    activeFilter.q ||
    activeFilter.courseCode ||
    activeFilter.faculty ||
    activeFilter.category ||
    activeFilter.listingType ||
    activeFilter.campusZone,
  );

  return (
    <section aria-label="Danh mục và bộ lọc" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border">
        <div className="flex items-center gap-7 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => {
            const isActive =
              tab.value === undefined
                ? !activeFilter.category
                : activeFilter.category === tab.value;

            return (
              <Link
                key={tab.label}
                href={buildFilterHref(activeFilter, { category: tab.value })}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[42px] shrink-0 items-center border-b-2 pb-2.5 text-sm transition-colors duration-150 ${
                  isActive
                    ? 'border-nocturne font-semibold text-foreground'
                    : 'border-transparent font-medium text-brand-muted hover:border-brand-border hover:text-foreground'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 pb-2.5 text-[13px]">
          {LISTING_TYPE_OPTIONS.map((typeOpt) => {
            const isActive = activeFilter.listingType === typeOpt.value;
            return (
              <Link
                key={typeOpt.value}
                href={buildFilterHref(activeFilter, {
                  listingType: isActive ? undefined : typeOpt.value,
                })}
                className={`border-b py-0.5 transition-colors duration-150 ${
                  isActive
                    ? 'border-brand font-semibold text-brand'
                    : 'border-transparent font-medium text-ink-secondary hover:text-foreground'
                }`}
              >
                {typeOpt.label}
              </Link>
            );
          })}

          {hasAnyFilter && (
            <Link
              href="/"
              className="rounded-sm border border-danger-border bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger transition-colors duration-150 hover:bg-danger/10"
            >
              Xóa lọc
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
        <span className="font-medium text-brand-muted">Khoa:</span>
        <Link
          href={buildFilterHref(activeFilter, { faculty: undefined })}
          className={`transition-colors duration-150 ${
            !activeFilter.faculty
              ? 'font-semibold text-foreground underline decoration-nocturne underline-offset-4'
              : 'text-ink-secondary hover:text-foreground'
          }`}
        >
          Tất cả
        </Link>
        {faculties.map((faculty) => {
          const isActive = activeFilter.faculty === faculty;
          return (
            <Link
              key={faculty}
              href={buildFilterHref(activeFilter, {
                faculty: isActive ? undefined : faculty,
              })}
              className={`transition-colors duration-150 ${
                isActive
                  ? 'font-semibold text-foreground underline decoration-nocturne underline-offset-4'
                  : 'text-ink-secondary hover:text-foreground'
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
