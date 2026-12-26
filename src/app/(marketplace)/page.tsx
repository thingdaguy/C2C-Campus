import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import FilterPillBar from '@/components/catalog/FilterPillBar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { courseService } from '@/modules/courses/course.service';
import {
  CATALOG_PAGE_SIZE,
  parseListingFilter,
  parsePositiveInt,
  type ListingFilter,
} from '@/modules/listings/listing.schema';
import { listingService } from '@/modules/listings/listing.service';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function buildPageHref(filter: ListingFilter, targetPage: number): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filter)) {
    if (v) params.set(k, String(v));
  }
  if (targetPage > 1) params.set('page', String(targetPage));
  const qs = params.toString();
  return qs ? `/?${qs}#catalog` : '/#catalog';
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const filter = parseListingFilter(sp);
  const currentPage = parsePositiveInt(sp.page, 1);

  const [paged, courses, faculties] = await Promise.all([
    listingService.findPaginated(filter, currentPage, CATALOG_PAGE_SIZE),
    courseService.findAll(),
    courseService.getFaculties(),
  ]);

  const courseMap = Object.fromEntries(
    courses.map((c) => [c.courseCode, c.courseName]),
  );
  const filtered = Object.values(filter).some(Boolean);
  const showHero = !filtered && paged.page === 1;

  return (
    <>
      <Navbar
        activeRoute="home"
        initialQuery={filter.q}
        initialZone={filter.campusZone}
      />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] flex-1 px-5 pb-16 sm:px-8 lg:px-12"
      >
        {sp.referral === '1' && (
          <p
            role="status"
            className="mt-5 rounded-xl bg-success-soft p-4 text-sm text-success"
          >
            Đã ghi nhận lời mời của bạn. Cùng khám phá sàn nhé!
          </p>
        )}
        {showHero && (
          <section className="my-7 grid overflow-hidden rounded-3xl bg-brand-soft md:grid-cols-[1.3fr_1fr]">
            <div className="flex flex-col justify-center p-7 sm:p-10">
              <h1 className="max-w-lg font-display text-3xl font-medium leading-tight tracking-tight sm:text-[42px]">
                Đồ bạn cần.
                <br />
                Ngay trong trường.
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-ink-secondary">
                Giáo trình, thiết bị và những món đồ còn cả một học kỳ phía
                trước. Mua lại, trao đổi, hoặc gửi tặng bạn cùng trường.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="#catalog"
                  className="inline-flex min-h-11 items-center gap-3 rounded-xl bg-brand px-5 text-sm font-semibold text-surface"
                >
                  Khám phá tin đăng
                  <ArrowUpRight size={17} />
                </Link>
                <Link
                  href="/map"
                  className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-brand"
                >
                  <MapPin size={17} />
                  Tìm điểm hẹn
                </Link>
              </div>
            </div>
            <div className="relative hidden min-h-64 md:block">
              <img
                src="/images/hero-library.jpg"
                alt="Không gian học tập và giáo trình trong thư viện"
                width={700}
                height={400}
                fetchPriority="high"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
          </section>
        )}
        <section
          id="catalog"
          aria-labelledby="catalog-heading"
          className="scroll-mt-40 pt-5"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="catalog-heading"
                className="text-2xl font-semibold tracking-tight"
              >
                {filtered ? 'Kết quả tìm kiếm' : 'Khám phá quanh bạn'}
              </h2>
              <p className="mt-2 text-sm text-ink-secondary tabular-nums">
                {paged.total} tin đăng phù hợp · Trang {paged.page}/
                {paged.totalPages} · Gặp trực tiếp tại trường
              </p>
            </div>
            <Link
              href="/listings/new"
              className="text-sm font-semibold text-brand"
            >
              Bạn có đồ muốn nhượng lại?
            </Link>
          </div>
          <FilterPillBar faculties={faculties} activeFilter={filter} />
          <div className="mt-7">
            <ListingGrid listings={paged.items} courseMap={courseMap} />
          </div>

          {paged.totalPages > 1 && (
            <nav
              aria-label="Phân trang tin đăng"
              className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-brand-border pt-6 text-sm"
            >
              <span className="text-xs text-brand-muted tabular-nums">
                Hiển thị {paged.items.length} / {paged.total} tin · Trang{' '}
                {paged.page}/{paged.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                {paged.page > 1 && (
                  <Link
                    href={buildPageHref(filter, paged.page - 1)}
                    aria-label="Trang trước"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-border bg-surface px-3.5 text-xs font-medium text-ink-secondary hover:border-foreground hover:text-foreground"
                  >
                    <ArrowLeft size={14} />
                    Trước
                  </Link>
                )}
                {Array.from({ length: paged.totalPages }, (_, i) => i + 1).map(
                  (p) => (
                    <Link
                      key={p}
                      href={buildPageHref(filter, p)}
                      aria-current={p === paged.page ? 'page' : undefined}
                      className={`inline-flex size-10 items-center justify-center rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        p === paged.page
                          ? 'bg-nocturne text-surface'
                          : 'border border-brand-border bg-surface text-ink-secondary hover:border-foreground hover:text-foreground'
                      }`}
                    >
                      {p}
                    </Link>
                  ),
                )}
                {paged.page < paged.totalPages && (
                  <Link
                    href={buildPageHref(filter, paged.page + 1)}
                    aria-label="Trang sau"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-border bg-surface px-3.5 text-xs font-medium text-ink-secondary hover:border-foreground hover:text-foreground"
                  >
                    Sau
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            </nav>
          )}
        </section>
        <section className="mt-16 border-t border-brand-border pt-10">
          <div className="mb-6 flex items-center gap-3">
            <BookOpen className="text-brand" size={22} />
            <h2 className="text-xl font-semibold">Tìm theo học phần</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {courses.slice(0, 16).map((c) => (
              <Link
                key={c.id}
                href={`/courses/${c.courseCode}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface p-4 hover:bg-brand-soft"
              >
                <div>
                  <p className="text-sm font-semibold">{c.courseName}</p>
                  <p className="mt-1 text-xs text-brand-muted">
                    {c.courseCode}
                  </p>
                </div>
                <ArrowUpRight size={17} className="shrink-0 text-brand" />
              </Link>
            ))}
          </div>
        </section>
        <section className="mt-12 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-brand-soft p-6">
          <div className="flex items-center gap-4">
            <ShieldCheck size={26} className="shrink-0 text-brand" />
            <div>
              <h2 className="font-semibold">Một cộng đồng, cùng trường.</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Xác thực email sinh viên, chọn điểm hẹn thuận tiện và kiểm tra
                đồ trước khi nhận.
              </p>
            </div>
          </div>
          <Link
            href="/register"
            className="rounded-xl bg-surface px-5 py-3 text-sm font-semibold text-brand"
          >
            Tham gia campus.
          </Link>
        </section>
      </main>
    </>
  );
}
