import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ courseCode: string }>;

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { courseCode } = await params;
  const course = await courseService.findByCode(courseCode);
  if (!course) return { title: `Học phần ${courseCode}` };
  return {
    title: `${course.courseCode} - ${course.courseName}`,
    description: `Mua bán, trao đổi giáo trình và thiết bị học tập môn ${course.courseName} (${course.courseCode}) - Khoa ${course.faculty}.`,
  };
}

export default async function CourseCatalogPage({
  params,
}: {
  params: Params;
}) {
  const { courseCode } = await params;
  const [course, courses, listings] = await Promise.all([
    courseService.findByCode(courseCode),
    courseService.findAll(),
    listingService.findAll({ courseCode }),
  ]);

  const courseMap = Object.fromEntries(
    courses.map((c) => [c.courseCode, c.courseName]),
  );

  const jsonLd = course
    ? {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${course.courseCode} - ${course.courseName}`,
        description: `Giáo trình & thiết bị môn ${course.courseName}`,
      }
    : null;

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="course" />
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-5 py-8 sm:px-8 lg:px-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-brand-border/70 pb-6">
          <div className="space-y-2">
            <nav
              aria-label="Đường dẫn môn học"
              className="flex items-center gap-2 text-[13px] text-brand-muted"
            >
              <Link href="/" className="transition-colors hover:text-brand">
                Trang chủ
              </Link>
              <span aria-hidden="true">/</span>
              <span>Môn học</span>
              <span aria-hidden="true">/</span>
              <span
                className="font-sans text-xs font-semibold text-foreground"
                translate="no"
              >
                {courseCode.toUpperCase()}
              </span>
            </nav>
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground [text-wrap:balance]">
              {course
                ? `${course.courseCode} — ${course.courseName}`
                : `Học phần ${courseCode}`}
            </h1>
            {course && (
              <p className="text-sm text-ink-secondary tabular-nums">
                Khoa {course.faculty}, cao điểm tuần {course.semesterWeek} (
                {listings.length} tin đăng)
              </p>
            )}
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="navigation"
            aria-label="Danh sách mã học phần"
          >
            {courses.map((c) => {
              const active =
                c.courseCode.toUpperCase() === courseCode.toUpperCase();
              return (
                <Link
                  key={c.id}
                  href={`/courses/${c.courseCode}`}
                  translate="no"
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[34px] items-center rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors duration-150 ${
                    active
                      ? 'bg-brand text-surface'
                      : 'border border-brand-border/80 bg-surface text-ink-secondary hover:border-brand hover:text-foreground'
                  }`}
                >
                  {c.courseCode}
                </Link>
              );
            })}
          </div>
        </div>

        <ListingGrid listings={listings} courseMap={courseMap} />
      </main>
    </div>
  );
}
