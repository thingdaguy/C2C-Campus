import Navbar from '@/components/layout/Navbar';
import ReferralBanner from '@/components/catalog/ReferralBanner';
import FilterPillBar from '@/components/catalog/FilterPillBar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { courseService } from '@/modules/courses/course.service';
import { parseListingFilter } from '@/modules/listings/listing.schema';
import { listingService } from '@/modules/listings/listing.service';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickStr(val: string | string[] | undefined): string | undefined {
  return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const activeFilter = parseListingFilter(sp);
  const showBonusToast = pickStr(sp.referral) === '1';

  const [listings, courses, faculties] = await Promise.all([
    listingService.findAll(activeFilter),
    courseService.findAll(),
    courseService.getFaculties(),
  ]);

  const courseMap = Object.fromEntries(
    courses.map((c) => [c.courseCode, c.courseName])
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar initialQuery={activeFilter.q} initialZone={activeFilter.campusZone} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-9 sm:px-8 lg:px-10 space-y-8">
        <ReferralBanner showBonusToast={showBonusToast} />
        <FilterPillBar faculties={faculties} activeFilter={activeFilter} />
        <div className="flex items-center justify-between pt-1 text-[13px] text-brand-muted">
          <span>
            <strong className="font-semibold text-foreground">{listings.length}</strong> tin đăng phù hợp
          </span>
          <span className="text-xs text-slate-400">HCMUTE Campus C2C</span>
        </div>
        <ListingGrid listings={listings} courseMap={courseMap} />
      </main>
    </div>
  );
}
