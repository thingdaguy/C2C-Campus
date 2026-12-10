import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ courseCode: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { courseCode } = await params;
  const course = await courseService.findByCode(courseCode);
  if (!course) return { title: `Học phần ${courseCode}` };
  return {
    title: `${course.courseCode} - ${course.courseName}`,
    description: `Mua bán, trao đổi giáo trình và thiết bị học tập môn ${course.courseName} (${course.courseCode}) - Khoa ${course.faculty}.`,
  };
}

export default async function CourseCatalogPage({ params }: { params: Params }) {
  const { courseCode } = await params;
  const [course, courses, listings] = await Promise.all([
    courseService.findByCode(courseCode),
    courseService.findAll(),
    listingService.findAll({ courseCode }),
  ]);

  const courseMap = Object.fromEntries(courses.map((c) => [c.courseCode, c.courseName]));

  const jsonLd = course
    ? {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${course.courseCode} - ${course.courseName}`,
        description: `Giáo trình & thiết bị môn ${course.courseName}`,
      }
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-9 sm:px-8 lg:px-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <div className="flex items-center gap-2 text-[13px] text-slate-500">
              <Link href="/" className="hover:text-brand">Trang chủ</Link>
              <span>/</span>
              <span>Môn học</span>
              <span>/</span>
              <span className="font-semibold text-foreground">{courseCode.toUpperCase()}</span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground">
              {course ? `${course.courseCode} — ${course.courseName}` : `Học phần ${courseCode}`}
            </h1>
            {course && (
              <p className="mt-1 text-sm text-slate-500">
                Khoa {course.faculty}, cao điểm tuần {course.semesterWeek} ({listings.length} tin đăng)
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {courses.map((c) => {
              const active = c.courseCode.toUpperCase() === courseCode.toUpperCase();
              return (
                <Link
                  key={c.id}
                  href={`/mon/${c.courseCode}`}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-brand text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-foreground'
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
