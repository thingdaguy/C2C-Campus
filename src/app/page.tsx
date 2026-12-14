import Navbar from '@/components/layout/Navbar';
import ReferralBanner from '@/components/catalog/ReferralBanner';
import FilterPillBar from '@/components/catalog/FilterPillBar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { ProcessTrustBand } from '@/components/catalog/ProcessTrustBand';
import { CourseLedger } from '@/components/catalog/CourseLedger';
import { CampusTrustBand } from '@/components/catalog/CampusTrustBand';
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

  const [listings, courses, faculties, meetingPoints] = await Promise.all([
    listingService.findAll(activeFilter),
    courseService.findAll(),
    courseService.getFaculties(),
    listingService.getMeetingPoints(),
  ]);

  const courseMap = Object.fromEntries(
    courses.map((c) => [c.courseCode, c.courseName])
  );

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar
        initialQuery={activeFilter.q}
        initialZone={activeFilter.campusZone}
        activeRoute="home"
      />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <ReferralBanner
          showBonusToast={showBonusToast}
          totalListings={listings.length}
          initialQuery={activeFilter.q}
          initialZone={activeFilter.campusZone}
        />

        <section
          id="catalog"
          aria-labelledby="catalog-heading"
          className="mx-auto w-full max-w-7xl space-y-7 px-5 py-14 sm:px-8 lg:px-10"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2
              id="catalog-heading"
              className="font-display text-3xl font-normal tracking-[-0.03em] text-foreground [text-wrap:balance] sm:text-4xl"
            >
              Kệ trao đổi học kỳ này.
            </h2>
            <p className="font-mono text-xs text-ink-secondary tabular-nums">
              {listings.length} TIN ĐĂNG ĐANG MỞ
            </p>
          </div>

          <FilterPillBar faculties={faculties} activeFilter={activeFilter} />
          <ListingGrid listings={listings} courseMap={courseMap} />
        </section>

        <ProcessTrustBand />
        <CourseLedger courses={courses} />
        <CampusTrustBand meetingPoints={meetingPoints} />
      </main>
    </div>
  );
}
