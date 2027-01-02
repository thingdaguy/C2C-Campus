import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { ListingGallery } from '@/components/detail/ListingGallery';
import { AddToCartButton } from '@/components/cart/AddToCartButton';
import { ListingChatDrawer } from '@/components/chat/ListingChatDrawer';
import { SellerTrustCard } from '@/components/detail/SellerTrustCard';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';
import {
  HCMUTE_CAMPUS_ADDRESS,
  HCMUTE_CAMPUS_COORDS,
} from '@/config/campus.config';
import {
  LISTING_STATUS_LABELS,
  ORDER_STATUS_LABELS,
} from '@/config/order-status.config';
import {
  canModerateListings,
  canTradeOnMarketplace,
} from '@/lib/auth/rbac';
import type { ItemCondition, ListingType, OrderStatus } from '@/types/enums';

type Params = Promise<{ slug: string }>;

export const dynamic = 'force-dynamic';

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

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const listing = await listingService.findBySlug(slug);
  if (!listing) return { title: 'Không tìm thấy tin đăng' };
  const primaryImage = listing.images[0]?.imageUrl;
  return {
    title: listing.title,
    description: listing.description,
    openGraph: {
      title: listing.title,
      description: listing.description,
      ...(primaryImage ? { images: [{ url: primaryImage }] } : {}),
    },
  };
}

export default async function ListingDetailPage({
  params,
}: {
  params: Params;
}) {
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
  const isModeratorOrAdmin = canModerateListings(session?.role);
  const canTrade = canTradeOnMarketplace(session?.role);
  const ownerOrders = isOwner
    ? await prisma.order.findMany({
        where: {
          items: { some: { listingId: listing.id } },
          status: { not: 'CANCELLED' },
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderCode: true,
          status: true,
          totalAmount: true,
          meetupTime: true,
          meetupNote: true,
          customLocationLabel: true,
          buyerId: true,
          guestName: true,
          guestPhone: true,
          guestEmail: true,
          buyer: { select: { fullName: true, studentCode: true } },
          meetingPoint: { select: { buildingName: true } },
          payment: { select: { status: true, method: true } },
        },
      })
    : [];

  const listingPoints = allMeetingPoints.filter((mp) =>
    listing.meetingPointIds.includes(mp.id),
  );
  const isFree = listing.listingType === 'FREE_SHARE' || listing.price === 0;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description,
    image: listing.images.map((img) =>
      img.imageUrl.startsWith('http')
        ? img.imageUrl
        : `${baseUrl}${img.imageUrl}`,
    ),
    category: course?.courseName ?? listing.courseCode,
    offers: {
      '@type': 'Offer',
      price: isFree ? 0 : listing.price,
      priceCurrency: 'VND',
      availability:
        listing.status === 'ACTIVE'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      url: `${baseUrl}/listings/${listing.slug}`,
    },
  };

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="detail" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-5 py-8 sm:px-8 lg:px-10"
      >
        <nav
          aria-label="Đường dẫn điều hướng"
          className="flex items-center gap-2 text-[13px] text-brand-muted"
        >
          <Link href="/" className="transition-colors hover:text-brand">
            Trang chủ
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/courses/${listing.courseCode}`}
            translate="no"
            className="font-sans text-xs font-semibold transition-colors hover:text-brand"
          >
            {listing.courseCode}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate font-medium text-foreground">
            {listing.title}
          </span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <ListingGallery listing={listing} />

            <section className="space-y-5 rounded-xl border border-brand-border bg-surface p-6">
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
                    <span className="font-sans text-brand" translate="no">
                      {listing.courseCode}
                    </span>
                    {course ? ` — ${course.courseName}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Hình thức giao dịch</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {listing.listingType === 'SELL'
                      ? listing.allowVietqr && listing.allowDirectPay
                        ? 'Tiền mặt trực tiếp hoặc VietQR qua sàn'
                        : listing.allowVietqr
                          ? 'Chuyển khoản VietQR qua sàn'
                          : 'Thanh toán trực tiếp khi gặp mặt'
                      : LISTING_TYPE_LABELS[listing.listingType]}
                  </dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Tình trạng</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {CONDITION_LABELS[listing.condition]}
                  </dd>
                </div>
                {listing.category === 'TEXTBOOK' && (
                  <>
                    {listing.isbn && (
                      <div>
                        <dt className="text-brand-muted">
                          ISBN &amp; Năm xuất bản
                        </dt>
                        <dd className="mt-1 font-sans text-xs font-semibold text-foreground">
                          {listing.isbn} ({listing.publishYear})
                        </dd>
                      </div>
                    )}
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
                    {(listing.brand || listing.model) && (
                      <div>
                        <dt className="text-brand-muted">
                          Thương hiệu &amp; Model
                        </dt>
                        <dd className="mt-1 font-semibold text-foreground">
                          {[listing.brand, listing.model].filter(Boolean).join(' ')}
                        </dd>
                      </div>
                    )}
                    {listing.accessoriesIncluded.length > 0 && (
                      <div>
                        <dt className="text-brand-muted">Phụ kiện đi kèm</dt>
                        <dd className="mt-1 font-semibold text-foreground">
                          {listing.accessoriesIncluded.join(', ')}
                        </dd>
                      </div>
                    )}
                  </>
                )}
                {listing.category === 'LAB_KIT' && (
                  <>
                    {listing.subjectArea && (
                      <div>
                        <dt className="text-brand-muted">Lĩnh vực thực hành</dt>
                        <dd className="mt-1 font-semibold text-foreground">
                          {listing.subjectArea}
                        </dd>
                      </div>
                    )}
                    {listing.componentList.length > 0 && (
                      <div>
                        <dt className="text-brand-muted">Thành phần bộ kit</dt>
                        <dd className="mt-1 font-semibold text-foreground">
                          {listing.componentList.join(', ')}
                        </dd>
                      </div>
                    )}
                  </>
                )}
              </dl>
            </section>
          </div>

          <div className="space-y-5 self-start lg:sticky lg:top-24 lg:col-span-5">
            <div className="space-y-5 rounded-xl border border-brand-border bg-surface p-6">
              <div className="flex items-center justify-between gap-2 text-xs">
                <Link
                  href={`/courses/${listing.courseCode}`}
                  translate="no"
                  className="bg-brand-soft px-2.5 py-1 font-sans font-semibold text-brand transition-colors hover:bg-brand hover:text-surface"
                >
                  {listing.courseCode}
                </Link>
                <span className="font-sans text-brand-muted tabular-nums">
                  {listing.viewCount.toLocaleString('vi-VN')} lượt xem
                </span>
              </div>

              <h1 className="font-sans text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-foreground [text-wrap:balance]">
                {listing.title}
              </h1>

              <div className="flex flex-wrap items-baseline gap-3 border-t border-brand-border/50 pt-4">
                {isFree ? (
                  <span className="font-sans text-3xl font-semibold text-success">
                    Miễn phí
                  </span>
                ) : (
                  <span className="font-sans text-3xl font-semibold text-foreground tabular-nums">
                    {listing.price.toLocaleString('vi-VN')} ₫
                  </span>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                {isOwner ? (
                  <>
                    <div className="border border-brand/30 bg-brand-soft px-4 py-3 text-xs font-medium text-brand">
                      Đây là tin đăng của bạn. Bạn không thể tự mua sản phẩm do
                      chính mình đăng.
                    </div>
                    <Link
                      href={`/listings/${listing.slug}/edit`}
                      className="block w-full rounded-xl bg-nocturne px-4 py-3 text-center text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand"
                    >
                      Chỉnh sửa tin đăng
                    </Link>
                    <Link
                      href="/account?tab=listings"
                      className="block w-full rounded-xl border border-brand-border bg-surface px-4 py-2.5 text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground"
                    >
                      Quản lý tin tại Trang cá nhân
                    </Link>
                    <Link
                      href="/messages"
                      className="block w-full rounded-xl border border-brand-border bg-surface px-4 py-2.5 text-center text-sm font-medium text-brand transition-colors duration-150 hover:bg-brand-soft"
                    >
                      Xem tin nhắn người mua
                    </Link>
                    <div className="space-y-2 border-t border-brand-border/60 pt-3">
                      <p className="text-xs font-semibold text-foreground">
                        Đơn đặt &amp; Lịch hẹn trên tin này ({ownerOrders.length})
                      </p>
                      {ownerOrders.length === 0 ? (
                        <p className="text-xs text-ink-secondary">
                          Chưa có người mua nào gửi đơn đặt hẹn trên tin này.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {ownerOrders.map((ord) => (
                            <div
                              key={ord.id}
                              className="space-y-1 rounded-xl border border-brand-border bg-surface-subtle/70 p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-foreground">
                                  {ord.orderCode}
                                </span>
                                <span className="rounded-full border border-brand-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground">
                                  {ORDER_STATUS_LABELS[
                                    ord.status as OrderStatus
                                  ] ?? ord.status}
                                </span>
                              </div>
                              <p className="text-ink-secondary">
                                Người đặt:{' '}
                                <strong className="font-medium text-foreground">
                                  {ord.buyer
                                    ? `${ord.buyer.fullName} (${ord.buyer.studentCode})`
                                    : `${ord.guestName ?? 'Khách'}${ord.guestPhone ? ` · ${ord.guestPhone}` : ''}`}
                                </strong>
                              </p>
                              <p className="text-ink-secondary">
                                Điểm hẹn:{' '}
                                {ord.customLocationLabel ??
                                  ord.meetingPoint?.buildingName ??
                                  'HCMUTE'}{' '}
                                ·{' '}
                                {new Date(ord.meetupTime).toLocaleString(
                                  'vi-VN',
                                )}
                              </p>
                              {ord.meetupNote && (
                                <p className="text-[11px] text-ink-secondary">
                                  Ghi chú: {ord.meetupNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {!canTrade ? (
                      <div className="rounded-xl border border-brand-border bg-surface-subtle p-4 text-xs leading-relaxed text-ink-secondary">
                        Bạn đang đăng nhập bằng tài khoản{' '}
                        <strong className="text-foreground">
                          Quản trị viên
                        </strong>{' '}
                        (chỉ điều hành sàn, không tham gia mua/bán).
                      </div>
                    ) : (
                      <>
                        {listing.status === 'ACTIVE' ? (
                          <Link
                            href={`/checkout/${listing.id}`}
                            className="block w-full rounded-xl bg-nocturne px-4 py-3 text-center text-sm font-semibold text-surface transition-colors duration-150 hover:bg-brand"
                          >
                            Đặt hẹn và thanh toán
                          </Link>
                        ) : (
                          <div className="rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-center text-xs font-semibold text-warning">
                            Sản phẩm hiện ở trạng thái:{' '}
                            {LISTING_STATUS_LABELS[listing.status] ??
                              listing.status}
                          </div>
                        )}
                        <AddToCartButton
                          item={{
                            listingId: listing.id,
                            slug: listing.slug,
                            title: listing.title,
                            courseCode: listing.courseCode,
                            price: listing.price,
                          }}
                        />
                        <ListingChatDrawer
                          listingId={listing.id}
                          listingSlug={listing.slug}
                          currentUserId={session?.userId ?? null}
                        />
                      </>
                    )}
                    {isModeratorOrAdmin && (
                      <Link
                        href="/admin/moderation"
                        className="block w-full rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-center text-xs font-semibold text-foreground transition-colors hover:bg-warning/20"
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
              meetingPoints={listingPoints}
              hidePointGrid={
                listing.locationScope === 'OUTSIDE_CAMPUS' ||
                listingPoints.length === 0
              }
              title={
                listing.locationScope === 'OUTSIDE_CAMPUS'
                  ? listing.customLocationLabel || 'Địa điểm hẹn ngoài trường'
                  : listing.locationScope === 'CAMPUS_CUSTOM'
                    ? `Trong trường UTE · ${listing.customLocationLabel || ''}`
                    : 'Điểm hẹn trong trường UTE'
              }
              subtitle={
                listing.locationScope === 'OUTSIDE_CAMPUS'
                  ? 'Địa điểm giao nhận ngoài trường do người bán chỉ định'
                  : HCMUTE_CAMPUS_ADDRESS
              }
              customQuery={
                listing.locationScope === 'OUTSIDE_CAMPUS'
                  ? listing.customLocationLabel || HCMUTE_CAMPUS_ADDRESS
                  : undefined
              }
              customCoords={
                listing.locationScope === 'OUTSIDE_CAMPUS'
                  ? listing.customLocationLat != null &&
                    listing.customLocationLng != null
                    ? {
                        lat: listing.customLocationLat,
                        lng: listing.customLocationLng,
                      }
                    : null
                  : HCMUTE_CAMPUS_COORDS
              }
            />
          </div>
        </div>
      </main>
    </div>
  );
}
