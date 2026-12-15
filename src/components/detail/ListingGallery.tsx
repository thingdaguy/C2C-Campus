'use client';
import { useState } from 'react';
import { ListingArtwork } from '@/components/catalog/ListingArtwork';
import type { Listing } from '@/types';
export function ListingGallery({ listing }: { listing: Listing }) {
  const [index, setIndex] = useState(0);
  return (
    <div>
      <div className="relative aspect-[5/4] overflow-hidden rounded-3xl bg-surface-subtle">
        <ListingArtwork
          listingId={listing.id}
          imageUrl={listing.images[index]?.imageUrl}
          title={listing.title}
          category={listing.category}
          courseCode={listing.courseCode}
          variant="detail"
        />
        {listing.images.length > 0 && (
          <span className="absolute bottom-4 right-4 rounded-full bg-surface px-3 py-1 text-xs">
            {index + 1} / {listing.images.length}
          </span>
        )}
      </div>
      {listing.images.length > 1 && (
        <div className="mt-3 flex gap-3 overflow-x-auto">
          {listing.images.map((img, i) => (
            <button
              key={img.id}
              aria-label={`Xem ảnh ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`relative size-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === index ? 'border-brand' : 'border-transparent'}`}
            >
              <img
                src={img.imageUrl}
                alt=""
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
