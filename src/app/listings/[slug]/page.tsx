import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { ListingArtwork } from '@/components/catalog/ListingArtwork';
import { AddToCartButton } from '@/components/cart/AddToCartButton';
import { SellerTrustCard } from '@/components/detail/SellerTrustCard';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';
import { getSessionUser } from '@/lib/auth/session';
import type { ItemCondition, ListingType } from '@/types/enums';

type Params = Promise<{ slug: string }>;

const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  SELL: 'Mua bán trực tiếp',
  SWAP: 'Đổi chéo ngang giá',
  FREE_SHARE: 'Chia sẻ miễn phí',
};

const CONDITION_LABELS: Record<ItemCondition, string> = {
  NEW: 'Mới 100%',
  LIKE_NEW: 'Như mới',
  GOOD: 'Tốt',
  FAIR: 'Khá',
};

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

  const [course, seller, allMeetingPoints, session] = await Promise.all([
    courseService.findByCode(listing.courseCode),
    listingService.getSellerById(listing.sellerId),
    listingService.getMeetingPoints(),
    getSessionUser(),
  ]);
  const isOwner = session?.userId === listing.sellerId;
  const isModeratorOrAdmin = session?.role === 'ADMIN' || session?.role === 'MODERATOR';

  const listingPoints = allMeetingPoints.filter((mp) =>
    listing.meetingPointIds.includes(mp.id)
  );
  const isFree = listing.listingType === 'FREE_SHARE' || listing.price === 0;
  const hasNotes = listing.category === 'TEXTBOOK' ? listing.hasNotes : false;

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="detail" />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-5 py-8 sm:px-8 lg:px-10"
      >
        <nav aria-label="Đường dẫn điều hướng" className="flex items-center gap-2 text-[13px] text-brand-muted">
          <Link href="/" className="transition-colors hover:text-brand">
            Trang chủ
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/courses/${listing.courseCode}`}
            translate="no"
            className="font-mono text-xs font-semibold transition-colors hover:text-brand"
          >
            {listing.courseCode}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate font-medium text-foreground">{listing.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="group relative aspect-[4/3] overflow-hidden border border-foreground/20 bg-surface-subtle">
              <ListingArtwork
                listingId={listing.id}
                imageUrl={listing.images?.[0]?.imageUrl}
                title={listing.title}
                category={listing.category}
                courseCode={listing.courseCode}
                hasNotes={hasNotes}
                variant="detail"
              />
              <span className="absolute top-3.5 left-3.5 bg-surface/95 px-2.5 py-1 text-xs font-semibold text-foreground backdrop-blur-xs">
                {CONDITION_LABELS[listing.condition]}
              </span>
              <span className="absolute right-3.5 bottom-3.5 bg-nocturne/90 px-2.5 py-1 font-mono text-xs font-medium text-surface/90 backdrop-blur-xs tabular-nums">
                {listing.images.length} ảnh xác thực
              </span>
            </div>

            <section className="space-y-5 border border-foreground/20 bg-surface p-6">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Mô tả &amp; Thông số học phần
              </h2>
              <p className="max-w-2xl text-[15px] leading-relaxed text-ink-secondary">
                {listing.description}
              </p>

              <dl className="grid grid-cols-1 gap-x-8 gap-y-4 border-t border-brand-border/50 pt-5 text-[13px] sm:grid-cols-2">
                <div>
                  <dt className="text-brand-muted">Học phần</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    <span className="font-mono text-brand" translate="no">
                      {listing.courseCode}
                    </span>
                    {course ? ` — ${course.courseName}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Hình thức giao dịch</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {LISTING_TYPE_LABELS[listing.listingType]}
                  </dd>
                </div>
                {listing.category === 'TEXTBOOK' && (
                  <>
                    <div>
                      <dt className="text-brand-muted">ISBN &amp; Năm xuất bản</dt>
                      <dd className="mt-1 font-mono text-xs font-semibold text-foreground">
                        {listing.isbn} ({listing.publishYear})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-brand-muted">Ghi chú ôn thi</dt>
                      <dd className="mt-1 font-semibold text-foreground">
                        {listing.hasNotes ? 'Có ghi chú kèm theo' : 'Sách sạch'}
                      </dd>
                    </div>
                  </>
                )}
                {listing.category === 'STUDY_DEVICE' && (
                  <>
                    <div>
                      <dt className="text-brand-muted">Thương hiệu &amp; Model</dt>
                      <dd className="mt-1 font-semibold text-foreground">
                        {listing.brand} {listing.model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-brand-muted">Phụ kiện đi kèm</dt>
                      <dd className="mt-1 font-semibold text-foreground">
                        {listing.accessoriesIncluded.join(', ')}
                      </dd>
                    </div>
                  </>
                )}
                {listing.category === 'LAB_KIT' && (
                  <>
                    <div>
                      <dt className="text-brand-muted">Lĩnh vực thực hành</dt>
                      <dd className="mt-1 font-semibold text-foreground">{listing.subjectArea}</dd>
                    </div>
                    <div>
                      <dt className="text-brand-muted">Thành phần bộ kit</dt>
                      <dd className="mt-1 font-semibold text-foreground">
                        {listing.componentList.join(', ')}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </section>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-5 border border-foreground/20 bg-surface p-6">
              <div className="flex items-center justify-between gap-2 text-xs">
                <Link
                  href={`/courses/${listing.courseCode}`}
                  translate="no"
                  className="bg-brand-soft px-2.5 py-1 font-mono font-semibold text-brand transition-colors hover:bg-brand hover:text-surface"
                >
                  {listing.courseCode}
                </Link>
                <span className="font-mono text-brand-muted tabular-nums">
                  {listing.viewCount.toLocaleString('vi-VN')} lượt xem
                </span>
              </div>

              <h1 className="font-display text-3xl font-normal leading-[1.1] tracking-[-0.03em] text-foreground [text-wrap:balance]">
                {listing.title}
              </h1>

              <div className="flex flex-wrap items-baseline gap-3 border-t border-brand-border/50 pt-4">
                {isFree ? (
                  <span className="font-display text-3xl font-semibold italic text-success">Miễn phí</span>
                ) : (
                  <span className="font-display text-3xl font-semibold text-foreground tabular-nums">
                    {listing.price.toLocaleString('vi-VN')} ₫
                  </span>
                )}
                <span className="text-sm font-medium text-brand-muted tabular-nums">
                  hoặc đổi {listing.pointValue} điểm tín nhiệm
                </span>
              </div>

              <div className="space-y-2.5 pt-1">
                {isOwner ? (
                  <>
                    <div className="border border-brand/30 bg-brand-soft px-4 py-3 text-xs font-medium text-brand">
                      Đây là tin đăng của bạn. Bạn không thể tự mua sản phẩm do chính mình đăng.
                    </div>
                    <Link
                      href={`/listings/${listing.slug}/edit`}
                      className="block w-full bg-nocturne px-4 py-3 text-center text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand"
                    >
                      Chỉnh sửa tin đăng
                    </Link>
                    <Link
                      href="/account"
                      className="block w-full border border-brand-border bg-surface px-4 py-2.5 text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground"
                    >
                      Quản lý tin tại Trang cá nhân
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/checkout/${listing.id}`}
                      className="block w-full bg-nocturne px-4 py-3 text-center text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand"
                    >
                      Đặt hẹn và thanh toán
                    </Link>
                    <AddToCartButton
                      item={{
                        listingId: listing.id,
                        slug: listing.slug,
                        title: listing.title,
                        courseCode: listing.courseCode,
                        price: listing.price,
                        pointValue: listing.pointValue,
                      }}
                    />
                    <Link
                      href="/?referral=1"
                      className="block w-full border border-brand-border bg-surface px-4 py-2.5 text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground"
                    >
                      Chia sẻ cho bạn cùng khoa
                    </Link>
                    {isModeratorOrAdmin && (
                      <Link
                        href="/admin/moderation"
                        className="block w-full border border-warning/40 bg-warning/10 px-4 py-2 text-center text-xs font-semibold text-foreground transition-colors hover:bg-warning/20"
                      >
                        Mở bảng Kiểm duyệt (Mod/Admin)
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>

            <SellerTrustCard seller={seller} />
            <MeetupMapBox
              meetingPoints={listingPoints.length > 0 ? listingPoints : allMeetingPoints}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
