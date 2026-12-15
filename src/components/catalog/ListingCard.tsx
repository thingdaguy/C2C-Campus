import Link from 'next/link';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import type { Listing } from '@/types';
import type { ItemCondition, ListingType } from '@/types/enums';
import { ListingArtwork } from './ListingArtwork';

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

function getOverlayBadge(listingType: ListingType, condition: ItemCondition) {
  if (listingType === 'FREE_SHARE') {
    return { label: 'Miễn phí', cls: 'bg-success text-surface' };
  }
  if (listingType === 'SWAP') {
    return { label: 'Đổi chéo', cls: 'bg-nocturne text-brass' };
  }
  return {
    label: CONDITION_LABELS[condition],
    cls: 'bg-surface/95 text-foreground',
  };
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}

export default function ListingCard({ listing, courseName }: ListingCardProps) {
  const badge = getOverlayBadge(listing.listingType, listing.condition);
  const isFree = listing.listingType === 'FREE_SHARE' || listing.price === 0;
  const hasNotes = listing.category === 'TEXTBOOK' ? listing.hasNotes : false;

  return (
    <article className="group flex flex-col">
      <Link
        href={`/listings/${listing.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden border border-brand-border bg-surface-subtle transition-colors duration-200 group-hover:border-foreground"
      >
        <ListingArtwork
          listingId={listing.id}
          imageUrl={listing.images?.[0]?.imageUrl}
          title={listing.title}
          category={listing.category}
          courseCode={listing.courseCode}
          hasNotes={hasNotes}
          variant="card"
        />

        <span
          className={`absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
        >
          {badge.label}
        </span>
      </Link>

      <div className="mt-3.5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="line-clamp-1 min-w-0 font-display text-[17px] font-semibold leading-snug text-foreground transition-colors duration-150 group-hover:text-brand">
            <Link href={`/listings/${listing.slug}`}>{listing.title}</Link>
          </h3>
          <Link
            href={`/courses/${listing.courseCode}`}
            translate="no"
            className="shrink-0 font-mono text-[11px] font-medium text-brand hover:underline"
          >
            {listing.courseCode}
          </Link>
        </div>

        <p className="line-clamp-1 text-[13px] text-ink-secondary">
          {courseName ? `${courseName}, ` : ''}
          {CAMPUS_ZONE_LABELS[listing.campusZone]}
        </p>

        <div className="flex items-baseline justify-between gap-2 border-t border-brand-border/80 pt-2 text-[14px]">
          {isFree ? (
            <span className="font-semibold text-success">Miễn phí</span>
          ) : (
            <span className="font-semibold text-foreground tabular-nums">
              {formatVnd(listing.price)}
            </span>
          )}
          <span className="font-mono text-xs text-brand-muted tabular-nums">
            {listing.pointValue} điểm
          </span>
        </div>
      </div>
    </article>
  );
}
