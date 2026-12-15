import Image from 'next/image';
import type { ListingCategory } from '@/types/enums';

export interface ListingArtworkProps {
  listingId?: string;
  imageUrl?: string;
  title?: string;
  category: ListingCategory;
  courseCode: string;
  hasNotes?: boolean;
  variant?: 'card' | 'detail' | 'mini';
}

const LOCAL_PHOTO_IDS = new Set([
  'lst-01',
  'lst-02',
  'lst-03',
  'lst-04',
  'lst-05',
  'lst-06',
  'lst-07',
  'lst-08',
  'lst-09',
  'lst-10',
  'lst-11',
  'lst-12',
]);

export function ListingArtwork({
  listingId,
  imageUrl,
  title,
  category,
  courseCode,
  hasNotes = false,
  variant = 'card',
}: ListingArtworkProps) {
  const fallbackLocalSrc =
    listingId && LOCAL_PHOTO_IDS.has(listingId)
      ? `/images/listings/${listingId}.jpg`
      : null;
  const resolvedSrc =
    imageUrl &&
    (imageUrl.startsWith('/') ||
      imageUrl.startsWith('http://') ||
      imageUrl.startsWith('https://'))
      ? imageUrl
      : fallbackLocalSrc;

  if (resolvedSrc) {
    const isExternal =
      resolvedSrc.startsWith('http://') || resolvedSrc.startsWith('https://');
    const sizes =
      variant === 'detail'
        ? '(max-width: 1024px) 100vw, 58vw'
        : variant === 'mini'
          ? '96px'
          : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw';

    return (
      <div className="relative h-full w-full overflow-hidden bg-surface-subtle">
        {isExternal ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedSrc}
            alt={
              title
                ? `Ảnh sản phẩm ${title}`
                : `Ảnh sản phẩm học phần ${courseCode}`
            }
            loading="eager"
            className="h-full w-full object-cover transition-transform transition-editorial group-hover:scale-[1.03]"
          />
        ) : (
          <Image
            src={resolvedSrc}
            alt={
              title
                ? `Ảnh sản phẩm ${title}`
                : `Ảnh sản phẩm học phần ${courseCode}`
            }
            fill
            sizes={sizes}
            loading="eager"
            className="object-cover transition-transform transition-editorial group-hover:scale-[1.03]"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-nocturne/25 via-transparent to-transparent"
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-surface-subtle p-4">
      <div className="flex h-full w-full flex-col justify-between border border-brand-border bg-surface p-3">
        <span
          className="font-mono text-[10px] font-semibold text-brand"
          translate="no"
        >
          {courseCode}
        </span>
        <span className="font-display text-xs italic text-ink-secondary">
          {category === 'TEXTBOOK'
            ? 'Giáo trình'
            : category === 'STUDY_DEVICE'
              ? 'Thiết bị'
              : 'Lab Kit'}
          {hasNotes ? ' · Có note' : ''}
        </span>
      </div>
    </div>
  );
}
