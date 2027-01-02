import Link from 'next/link';
import type { Listing } from '@/types';
import ListingCard from './ListingCard';

export interface ListingGridProps {
  listings: Listing[];
  courseMap: Record<string, string>;
}

export default function ListingGrid({ listings, courseMap }: ListingGridProps) {
  if (listings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-border bg-surface px-6 py-16 text-center">
        <h3 className="font-display text-xl font-semibold text-foreground">
          Không tìm thấy tin đăng phù hợp
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
          Thử thay đổi từ khóa tìm kiếm hoặc xóa bớt bộ lọc để xem toàn bộ giáo
          trình và thiết bị đang mở trong trường.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-xl bg-nocturne px-5 py-2.5 text-xs font-semibold tracking-wide text-surface transition-colors duration-150 hover:bg-brand"
        >
          Xem tất cả tin đăng
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
      {listings.map((listing) => (
        <ListingCard
          key={listing.id}
          listing={listing}
          courseName={courseMap[listing.courseCode]}
        />
      ))}
    </div>
  );
}
