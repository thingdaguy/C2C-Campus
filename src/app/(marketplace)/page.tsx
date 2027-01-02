import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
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

export const dynamic = 'force-dynamic';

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
      <main id="main-content" tabIndex={-1} className="w-full flex-1 pb-16">
        {showHero && (
          <section className="w-full border-b border-brand-border bg-brand-soft/70">
            <div className="relative grid md:grid-cols-[2fr_3fr]">
              <div className="relative flex flex-col justify-center px-5 py-10 sm:px-8 md:border-r md:border-nocturne/15 md:py-10 md:pr-6 lg:py-14 lg:pl-[max(2.5rem,calc((100vw-1440px)/2+2.5rem))] lg:pr-7">
                {/* Double margin hairline echoing a classic printed textbook page */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-1.5 hidden w-px bg-brand/25 md:block"
                />
                {/* Library bookmark ribbon anchored along the 40/60 spine seam */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 z-20 hidden translate-x-1/2 flex-col items-center md:flex"
                >
                  <span
                    className="flex h-12 w-7 items-center justify-center bg-brand text-surface shadow-sm"
                    style={{
                      clipPath:
                        'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                    }}
                  >
                    <BookOpen size={13} className="-mt-1" />
                  </span>
                </span>
                <h1 className="font-display text-3xl font-semibold leading-[1.1] tracking-[-0.025em] text-nocturne sm:text-4xl md:text-[length:clamp(1.85rem,3.05vw,2.9rem)] md:whitespace-nowrap">
                  Chốt kèo ngay tại sân,
                  <br />
                  <span className="font-normal italic text-brand">
                    khỏi rời Võ Văn Ngân.
                  </span>
                </h1>
                <p className="mt-5 max-w-md text-base leading-relaxed text-ink-secondary">
                  Giáo trình &amp; thiết bị truyền tay theo đúng mã học phần. Sàn
                  nội bộ dành riêng cho sinh viên HCMUTE — xác thực{' '}
                  <span className="font-mono text-[13px]">.edu.vn</span>, hẹn nhận
                  trực tiếp ngay tại trường.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-5">
                  <Link
                    href="#catalog"
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-brand px-6 text-sm font-semibold text-surface transition-colors hover:bg-brand-hover"
                  >
                    Khám phá {paged.total} tin đăng
                    <ArrowUpRight size={17} />
                  </Link>
                  <Link
                    href="/listings/new"
                    className="inline-flex min-h-11 items-center text-sm font-medium text-nocturne underline decoration-nocturne/35 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
                  >
                    Đăng tin nhượng lại
                  </Link>
                </div>
              </div>
              <div className="relative min-h-[260px] overflow-hidden bg-nocturne md:min-h-[420px] lg:min-h-[455px]">
                <img
                  src="/images/hero-library.jpg"
                  alt="Không gian học tập và giáo trình tại Thư viện Trung tâm HCMUTE"
                  width={960}
                  height={640}
                  fetchPriority="high"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                {/* Subtle book-spine gutter shadow along the 40/60 seam */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 hidden w-8 bg-gradient-to-r from-nocturne/40 via-nocturne/15 to-transparent md:block"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-nocturne/75 via-nocturne/25 to-transparent"
                />
                <p className="pointer-events-none absolute right-5 bottom-4 left-5 text-right text-[11px] font-medium tracking-[0.14em] text-surface/90 uppercase">
                  Thư viện Trung tâm HCMUTE
                </p>
              </div>
            </div>
          </section>
        )}
        <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <section
            id="catalog"
            aria-labelledby="catalog-heading"
            className="scroll-mt-40 pt-8"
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
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-center gap-3">
                <BookOpen className="text-brand" size={20} />
                <h2 className="text-xl font-semibold text-foreground">
                  Tìm theo học phần
                </h2>
              </div>
              <p className="text-xs text-ink-secondary">
                Chọn mã môn học để lọc nhanh giáo trình và học cụ tương ứng.
              </p>
            </div>
            <div className="grid gap-x-8 md:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 15).map((c) => (
                <Link
                  key={c.id}
                  href={`/courses/${c.courseCode}`}
                  className="group flex items-center justify-between gap-3 border-b border-brand-border py-3.5 transition-colors hover:border-brand/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-brand">
                      {c.courseName}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-brand-muted">
                      {c.courseCode}
                    </p>
                  </div>
                  <ArrowUpRight
                    size={16}
                    className="shrink-0 text-brand-muted transition-colors group-hover:text-brand"
                  />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
