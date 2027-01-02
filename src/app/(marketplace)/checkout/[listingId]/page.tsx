import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { CheckoutInteractive } from '@/components/checkout/CheckoutInteractive';
import { LISTING_STATUS_LABELS } from '@/config/order-status.config';
import { canTradeOnMarketplace } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';
import { listingService } from '@/modules/listings/listing.service';
import { getGuestSessionId } from '@/modules/orders/guest-session';

type Params = Promise<{ listingId: string }>;
type SearchParams = Promise<{ orderId?: string }>;

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { listingId } = await params;
  const sp = await searchParams;
  const [listing, allMeetingPoints, session, guestSessionId] = await Promise.all([
    listingService.findById(listingId),
    listingService.getMeetingPoints(),
    getSessionUser(),
    getGuestSessionId(),
  ]);

  if (!listing) notFound();
  if (session?.userId === listing.sellerId) {
    redirect(`/listings/${listing.slug}`);
  }

  let initialOrder: {
    id: string;
    orderCode: string;
    status: 'PENDING' | 'MEETUP_SET' | 'PAID' | 'COMPLETED' | 'DISPUTED' | 'REFUNDED' | 'CANCELLED';
    totalAmount: number;
    sellerConfirmedAt: string | null;
    paymentMethod: 'VIETQR' | 'DIRECT_SWAP';
    qrCheckinToken: string | null;
    vietqrUrl: string | null;
    transferContent: string;
    isGuestOrder: boolean;
  } | null = null;

  if (sp.orderId && (session || guestSessionId)) {
    const found = await prisma.order.findUnique({
      where: { id: sp.orderId },
      include: { payment: true, items: { select: { listingId: true } } },
    });
    const owns =
      found &&
      found.items.some((i) => i.listingId === listing.id) &&
      ((session && found.buyerId === session.userId) ||
        (!found.buyerId &&
          guestSessionId &&
          found.guestSessionId === guestSessionId));
    if (owns && found) {
      initialOrder = {
        id: found.id,
        orderCode: found.orderCode,
        status: found.status,
        totalAmount: found.totalAmount,
        sellerConfirmedAt: found.sellerConfirmedAt
          ? found.sellerConfirmedAt.toISOString()
          : null,
        paymentMethod: found.payment?.method ?? 'VIETQR',
        qrCheckinToken: found.qrCheckinToken,
        vietqrUrl:
          found.payment?.method === 'VIETQR' && found.payment.qrPayload
            ? found.payment.qrPayload
            : null,
        transferContent: `CAMPUS ${found.orderCode}`,
        isGuestOrder: !found.buyerId,
      };
    }
  }

  const adminBlocked = !canTradeOnMarketplace(session?.role);
  const unavailableForPurchase =
    !initialOrder && listing.status !== 'ACTIVE';
  const requiresLoginForNonSale = !session && listing.listingType !== 'SELL';

  const points = allMeetingPoints.filter(
    (mp) => mp.isActive && listing.meetingPointIds.includes(mp.id),
  );

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="checkout" />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-5 py-8 sm:px-8 lg:px-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-border/70 pb-5">
          <div className="space-y-1.5">
            <Link
              href={`/listings/${listing.slug}`}
              className="inline-block text-xs font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Quay lại tin đăng
            </Link>
            <h1 className="font-sans text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
              Đặt hẹn và thanh toán
            </h1>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-border/75 bg-surface px-3.5 py-1.5 text-xs font-semibold text-brand shadow-2xs">
            <span
              className="h-1.5 w-1.5 rounded-full bg-success"
              aria-hidden="true"
            />
            Kiểm tra thông tin trước khi thanh toán
          </span>
        </div>

        {adminBlocked ? (
          <div className="max-w-xl space-y-4 rounded-2xl border border-brand-border bg-surface-subtle p-6">
            <h2 className="text-base font-semibold text-foreground">
              Tài khoản Quản trị viên không tham gia đặt mua
            </h2>
            <p className="text-sm text-ink-secondary">
              Vai trò Quản trị viên chỉ dùng để điều hành đơn hàng, giải ngân và
              kiểm duyệt trên sàn.
            </p>
            <Link
              href="/admin"
              className="inline-block rounded-xl bg-nocturne px-4 py-2 text-xs font-semibold text-surface hover:bg-brand"
            >
              Về trang Quản trị
            </Link>
          </div>
        ) : unavailableForPurchase ? (
          <div className="max-w-xl space-y-4 rounded-2xl border border-warning-border bg-warning-soft/40 p-6">
            <h2 className="text-base font-semibold text-foreground">
              Tin đăng này hiện không thể đặt hẹn
            </h2>
            <p className="text-sm text-ink-secondary">
              Sản phẩm đang ở trạng thái{' '}
              <strong>
                {LISTING_STATUS_LABELS[listing.status] ?? listing.status}
              </strong>
              . Vui lòng chọn sản phẩm khác đang mở bán.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/listings/${listing.slug}`}
                className="rounded-xl border border-brand-border bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-foreground"
              >
                Quay lại tin đăng
              </Link>
              <Link
                href="/"
                className="rounded-xl bg-nocturne px-4 py-2 text-xs font-semibold text-surface hover:bg-brand"
              >
                Khám phá tin khác
              </Link>
            </div>
          </div>
        ) : requiresLoginForNonSale ? (
          <div className="max-w-xl space-y-4 rounded-2xl border border-brand/30 bg-brand-soft/40 p-6">
            <h2 className="text-base font-semibold text-foreground">
              Cần đăng nhập tài khoản sinh viên .edu.vn
            </h2>
            <p className="text-sm text-ink-secondary">
              Chế độ Khách chưa đăng nhập chỉ áp dụng khi mua hàng trả trước qua
              VietQR. Với tin <strong>Đổi chéo</strong> hoặc{' '}
              <strong>Tặng miễn phí</strong>, vui lòng đăng nhập để tạo lịch hẹn
              và nhận mã QR Check-in.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/login?next=/checkout/${listing.id}`}
                className="rounded-xl bg-nocturne px-4 py-2.5 text-xs font-semibold text-surface hover:bg-brand"
              >
                Đăng nhập để đặt hẹn
              </Link>
              <Link
                href={`/listings/${listing.slug}`}
                className="rounded-xl border border-brand-border bg-surface px-4 py-2.5 text-xs font-semibold text-foreground hover:border-foreground"
              >
                Quay lại tin đăng
              </Link>
            </div>
          </div>
        ) : (
          <CheckoutInteractive
            listing={listing}
            meetingPoints={points}
            isLoggedIn={Boolean(session)}
            initialOrder={initialOrder}
          />
        )}
      </main>
    </div>
  );
}
