import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { SellerTrustCard } from '@/components/detail/SellerTrustCard';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const listing = await listingService.findBySlug(slug);
  if (!listing) return { title: 'Không tìm thấy tin đăng' };
  return {
    title: listing.title,
    description: listing.description,
  };
}

export default async function ListingDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const listing = await listingService.findBySlug(slug);
  if (!listing) notFound();

  const [course, seller, allMeetingPoints] = await Promise.all([
    courseService.findByCode(listing.courseCode),
    listingService.getSellerById(listing.sellerId),
    listingService.getMeetingPoints(),
  ]);

  const listingPoints = allMeetingPoints.filter((mp) =>
    listing.meetingPointIds.includes(mp.id)
  );
  const isFree = listing.listingType === 'FREE_SHARE' || listing.price === 0;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-9 sm:px-8 lg:px-10 space-y-8">
        <nav className="flex items-center gap-2 text-[13px] text-slate-500">
          <Link href="/" className="hover:text-brand">Trang chủ</Link>
          <span>/</span>
          <Link href={`/mon/${listing.courseCode}`} className="hover:text-brand">
            {listing.courseCode}
          </Link>
          <span>/</span>
          <span className="truncate font-medium text-foreground">{listing.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-[#EAF2F5] p-8">
              <div className="flex w-56 flex-col justify-between rounded-r-xl rounded-l-xs border-l-[6px] border-brand bg-white p-6 shadow-sm">
                <span className="text-xs font-bold text-brand">{listing.courseCode}</span>
                <div className="my-6 space-y-2">
                  <div className="h-2 w-28 rounded-full bg-brand/80" />
                  <div className="h-2 w-20 rounded-full bg-brand-border" />
                </div>
                <span className="text-xs font-medium text-brand-muted">
                  {listing.images.length} ảnh đính kèm
                </span>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200/80 pt-6">
              <h2 className="text-base font-semibold text-foreground">Mô tả & Thông số</h2>
              <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">
                {listing.description}
              </p>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-100 pt-4 text-[13px]">
                <div>
                  <dt className="text-slate-400">Học phần</dt>
                  <dd className="mt-0.5 font-semibold text-foreground">
                    {listing.courseCode} {course ? `— ${course.courseName}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Hình thức giao dịch</dt>
                  <dd className="mt-0.5 font-semibold text-foreground">{listing.listingType}</dd>
                </div>
                {listing.category === 'TEXTBOOK' && (
                  <>
                    <div>
                      <dt className="text-slate-400">ISBN & Năm xuất bản</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {listing.isbn} ({listing.publishYear})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Ghi chú ôn thi</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {listing.hasNotes ? 'Có ghi chú kèm theo' : 'Sách sạch'}
                      </dd>
                    </div>
                  </>
                )}
                {listing.category === 'STUDY_DEVICE' && (
                  <>
                    <div>
                      <dt className="text-slate-400">Thương hiệu & Model</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {listing.brand} {listing.model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Phụ kiện đi kèm</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">{listing.accessoriesIncluded}</dd>
                    </div>
                  </>
                )}
                {listing.category === 'LAB_KIT' && (
                  <>
                    <div>
                      <dt className="text-slate-400">Lĩnh vực thực hành</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">{listing.subjectArea}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Thành phần bộ kit</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">{listing.componentList}</dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand">
                  {listing.courseCode}
                </span>
                <span className="text-slate-400">{listing.viewCount} lượt xem</span>
              </div>

              <h1 className="font-display text-2xl font-bold leading-snug text-foreground">
                {listing.title}
              </h1>

              <div className="flex items-baseline gap-3 border-t border-slate-100 pt-4">
                {isFree ? (
                  <span className="text-2xl font-bold text-emerald-700">Miễn phí</span>
                ) : (
                  <span className="text-2xl font-bold text-foreground tabular-nums">
                    {listing.price.toLocaleString('vi-VN')} ₫
                  </span>
                )}
                <span className="text-sm font-medium text-brand-muted">
                  hoặc đổi {listing.pointValue} điểm tín nhiệm
                </span>
              </div>

              <div className="space-y-2.5 pt-2">
                <Link
                  href={`/checkout/${listing.id}`}
                  className="block w-full rounded-xl bg-brand px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-secondary"
                >
                  Đặt hẹn và thanh toán
                </Link>
                <Link
                  href="/?referral=1"
                  className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-700 transition hover:bg-surface-subtle"
                >
                  Chia sẻ cho bạn cùng khoa
                </Link>
              </div>
            </div>

            <SellerTrustCard seller={seller} />
            <MeetupMapBox meetingPoints={listingPoints.length > 0 ? listingPoints : allMeetingPoints} />
          </div>
        </div>
      </main>
    </div>
  );
}
