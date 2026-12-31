import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ShieldCheck,
  Star,
  BookOpen,
  MessageSquareQuote,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import ListingGrid from '@/components/catalog/ListingGrid';
import { ListingChatDrawer } from '@/components/chat/ListingChatDrawer';
import { prisma } from '@/lib/prisma';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';
import { canTradeOnMarketplace, isAdminRole } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ studentCode: string }>;
}): Promise<Metadata> {
  const { studentCode } = await params;
  const seller = await prisma.studentUser.findUnique({
    where: { studentCode },
    select: { fullName: true, faculty: true, trustScore: true },
  });
  if (!seller) return { title: `Sinh viên ${studentCode}` };
  return {
    title: `${seller.fullName} (${studentCode})`,
    description: `Hồ sơ người bán ${seller.fullName} - Khoa ${seller.faculty}, độ tin cậy ${seller.trustScore}/5.0 trên CampusC2C HCMUTE.`,
  };
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default async function SellerProfilePage({
  params,
}: {
  params: Promise<{ studentCode: string }>;
}) {
  const { studentCode } = await params;

  const seller = await prisma.studentUser.findUnique({
    where: { studentCode },
    select: {
      id: true,
      studentCode: true,
      eduEmail: true,
      fullName: true,
      faculty: true,
      role: true,
      trustScore: true,
      isVerified: true,
      createdAt: true,
    },
  });

  if (!seller || isAdminRole(seller.role)) {
    notFound();
  }

  const [session, listings, reviews, courses, completedSellCount] =
    await Promise.all([
      getSessionUser(),
      listingService.findBySellerId(seller.id),
    prisma.transactionReview.findMany({
      where: { targetUserId: seller.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        reviewer: {
          select: {
            fullName: true,
            studentCode: true,
            faculty: true,
          },
        },
        order: {
          select: {
            items: {
              take: 1,
              include: {
                listing: {
                  select: { title: true, slug: true },
                },
              },
            },
          },
        },
      },
    }),
    courseService.findAll(),
    prisma.order.count({
      where: { sellerId: seller.id, status: 'COMPLETED' },
    }),
  ]);

  const courseMap: Record<string, string> = {};
  for (const c of courses) {
    courseMap[c.courseCode] = c.courseName;
  }

  const isVerifiedEdu =
    seller.isVerified && seller.eduEmail.toLowerCase().endsWith('.edu.vn');

  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <Navbar activeRoute="seller" />

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="mb-6 flex items-center gap-2 text-xs text-ink-secondary">
          <Link href="/" className="hover:text-foreground">
            Sàn giao dịch
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-sans text-foreground" translate="no">
            {seller.studentCode}
          </span>
        </div>

        {/* Public Seller Header Card */}
        <section className="mb-10 rounded-xl border border-brand-border bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-nocturne font-display text-xl font-semibold text-brass">
                {getInitials(seller.fullName)}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-sans text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
                    {seller.fullName}
                  </h1>
                  {isVerifiedEdu && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-3 py-0.5 text-xs font-semibold text-success">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Đã xác thực .edu.vn
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-secondary">
                  Khoa{' '}
                  <strong className="text-foreground">{seller.faculty}</strong>{' '}
                  · MSSV{' '}
                  <span
                    className="font-sans font-semibold text-foreground"
                    translate="no"
                  >
                    {seller.studentCode}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 border-t border-brand-border pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0">
              <div>
                <div className="flex items-center gap-1 text-xs text-brand-muted">
                  <Star
                    className="h-3.5 w-3.5 text-warning"
                    aria-hidden="true"
                  />
                  Độ tin cậy
                </div>
                <div className="mt-1 font-sans text-2xl font-semibold text-foreground tabular-nums">
                  {seller.trustScore.toFixed(1)}
                  <span className="text-xs font-normal text-ink-secondary">
                    {' '}
                    / 5.0
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1 text-xs text-brand-muted">
                  <BookOpen
                    className="h-3.5 w-3.5 text-foreground"
                    aria-hidden="true"
                  />
                  Đơn hoàn tất
                </div>
                <div className="mt-1 font-sans text-2xl font-semibold text-foreground tabular-nums">
                  {completedSellCount}
                </div>
              </div>
              {session?.userId !== seller.id &&
                canTradeOnMarketplace(session?.role) && (
                  <div className="col-span-2 pt-1">
                    <ListingChatDrawer
                      sellerId={seller.id}
                      listingId={listings[0]?.id}
                      loginNextPath={`/sellers/${seller.studentCode}`}
                      buttonLabel="Nhắn tin với người bán"
                      buttonClassName="w-full sm:w-auto"
                      currentUserId={session?.userId ?? null}
                    />
                  </div>
                )}
            </div>
          </div>
        </section>

        {/* Active Listings */}
        <section className="mb-14">
          <div className="mb-6 flex items-baseline justify-between border-b border-brand-border pb-3">
            <h2 className="font-sans text-2xl font-normal text-foreground">
              Tin đăng đang mở ({listings.length})
            </h2>
            <span className="font-sans text-xs text-brand-muted">
              Giao nhận trực tiếp tại HCMUTE
            </span>
          </div>
          <ListingGrid listings={listings} courseMap={courseMap} />
        </section>

        {/* Buyer Reviews */}
        <section>
          <div className="mb-6 flex items-baseline justify-between border-b border-brand-border pb-3">
            <h2 className="inline-flex items-center gap-2 font-sans text-2xl font-normal text-foreground">
              <MessageSquareQuote
                className="h-5 w-5 text-brand"
                aria-hidden="true"
              />
              Đánh giá từ người mua ({reviews.length})
            </h2>
          </div>

          {reviews.length === 0 ? (
            <div className="border border-dashed border-brand-border bg-surface p-8 text-center text-sm text-ink-secondary">
              Sinh viên này chưa có đánh giá giao dịch nào.
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {reviews.map((review) => {
                const boughtItem = review.order?.items[0]?.listing;
                return (
                  <li
                    key={review.id}
                    className="rounded-xl border border-brand-border bg-surface p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          {review.reviewer.fullName}
                        </div>
                        <div className="font-sans text-[11px] text-brand-muted">
                          {review.reviewer.studentCode} ·{' '}
                          {review.reviewer.faculty}
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1 border border-warning/30 bg-warning/10 px-2.5 py-0.5 font-sans text-xs font-semibold text-foreground tabular-nums">
                        <span className="text-warning" aria-hidden="true">
                          ★
                        </span>
                        {review.rating}.0
                      </div>
                    </div>
                    {boughtItem && (
                      <Link
                        href={`/listings/${boughtItem.slug}`}
                        className="mt-2.5 inline-block text-xs font-medium text-brand hover:underline"
                      >
                        Đã mua: {boughtItem.title}
                      </Link>
                    )}
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {review.comment}
                    </p>
                    <div className="mt-3 font-sans text-[11px] text-brand-muted">
                      {new Date(review.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
