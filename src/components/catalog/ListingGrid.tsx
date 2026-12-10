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
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Không tìm thấy tin đăng phù hợp
        </h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Thử thay đổi từ khóa tìm kiếm hoặc xóa bớt bộ lọc để xem toàn bộ giáo trình và thiết bị đang có sẵn.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-secondary"
        >
          Xóa bộ lọc
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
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
