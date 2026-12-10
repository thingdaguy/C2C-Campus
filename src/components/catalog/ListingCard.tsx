import Link from 'next/link';
import type { Listing } from '@/types';
import type { CampusZone, ItemCondition, ListingCategory, ListingType } from '@/types/enums';

export interface ListingCardProps {
  listing: Listing;
  courseName?: string;
}

const CONDITION_LABELS: Record<ItemCondition, string> = {
  NEW: 'Mới 100%',
  LIKE_NEW: 'Như mới',
  GOOD: 'Tốt',
  FAIR: 'Khá',
};

const CAMPUS_ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Cơ sở chính',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu Lab',
};

function getOverlayBadge(listingType: ListingType, condition: ItemCondition) {
  if (listingType === 'FREE_SHARE') {
    return { label: 'Miễn phí', cls: 'bg-emerald-600 text-white' };
  }
  if (listingType === 'SWAP') {
    return { label: 'Đổi chéo', cls: 'bg-brand text-white' };
  }
  return { label: CONDITION_LABELS[condition], cls: 'bg-white/95 text-foreground' };
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}

function CoverArtwork({
  category,
  courseCode,
}: {
  category: ListingCategory;
  courseCode: string;
}) {
  if (category === 'TEXTBOOK') {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-[#EAF2F5] p-5">
        <div className="flex h-full w-32 flex-col justify-between rounded-r-lg rounded-l-xs border-l-4 border-brand bg-white p-3 shadow-xs transition duration-300 group-hover:scale-[1.03]">
          <span className="text-[11px] font-bold tracking-tight text-brand">
            {courseCode}
          </span>
          <div className="space-y-1.5">
            <div className="h-1.5 w-16 rounded-full bg-brand/80" />
            <div className="h-1.5 w-11 rounded-full bg-brand-border" />
          </div>
          <span className="text-[10px] font-medium text-brand-muted">
            Giáo trình
          </span>
        </div>
      </div>
    );
  }

  if (category === 'STUDY_DEVICE') {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-[#EEF3F6] p-5">
        <div className="flex h-24 w-36 flex-col justify-between rounded-xl border border-brand-border/70 bg-white p-3 shadow-xs transition duration-300 group-hover:scale-[1.03]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand-secondary">{courseCode}</span>
            <span className="h-2 w-2 rounded-full bg-brand-secondary" />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-brand-secondary/35" />
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-slate-200" />
            <span className="h-2.5 rounded-xs bg-brand/80" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[#E4EFF3] p-5">
      <div className="flex h-24 w-36 flex-col justify-between rounded-xl bg-brand p-3 text-white shadow-xs transition duration-300 group-hover:scale-[1.03]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-brand-soft">{courseCode}</span>
          <span className="text-[10px] font-medium text-brand-border">Lab Kit</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-5 w-5 rounded border border-white/30 bg-white/10" />
          <span className="h-2 flex-1 rounded-full bg-white/25" />
          <span className="h-3 w-3 rounded-full bg-emerald-400" />
        </div>
      </div>
    </div>
  );
}

export default function ListingCard({ listing, courseName }: ListingCardProps) {
  const badge = getOverlayBadge(listing.listingType, listing.condition);
  const isFree = listing.listingType === 'FREE_SHARE' || listing.price === 0;

  return (
    <article className="group flex flex-col">
      <Link
        href={`/tin/${listing.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-brand-border/40 bg-white shadow-2xs"
      >
        <CoverArtwork category={listing.category} courseCode={listing.courseCode} />

        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-xs ${badge.cls}`}
        >
          {badge.label}
        </span>
      </Link>

      <div className="mt-3.5 space-y-1.5 px-0.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-1 text-[15px] font-semibold text-foreground group-hover:text-brand">
            <Link href={`/tin/${listing.slug}`}>{listing.title}</Link>
          </h2>
          <Link
            href={`/mon/${listing.courseCode}`}
            className="shrink-0 text-xs font-semibold text-brand-muted hover:text-brand"
          >
            {listing.courseCode}
          </Link>
        </div>

        <p className="line-clamp-1 text-[13px] text-slate-500">
          {courseName ? `${courseName} — ` : ''}
          {CAMPUS_ZONE_LABELS[listing.campusZone]}
        </p>

        <div className="flex items-baseline gap-2 pt-0.5 text-[14px]">
          {isFree ? (
            <span className="font-semibold text-emerald-700">Miễn phí</span>
          ) : (
            <span className="font-semibold text-foreground tabular-nums">
              {formatVnd(listing.price)}
            </span>
          )}
          <span className="text-xs text-slate-400">({listing.pointValue} điểm)</span>
        </div>
      </div>
    </article>
  );
}
