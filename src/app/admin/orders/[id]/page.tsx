import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { DISPUTE_WINDOW_HOURS } from '@/config/campus.config';
import { getSessionUser } from '@/lib/auth/session';
import { adminService } from '@/modules/admin/admin.service';
import { OrderResolutionPanel } from '@/components/admin/OrderResolutionPanel';
import {
  PageHeading,
  Status,
  money,
  dateTime,
} from '@/components/admin/shared';

export const dynamic = 'force-dynamic';

export default async function OrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');
  const order = await adminService.order((await params).id);
  if (!order) notFound();

  const methods: Record<string, string> = {
    VIETQR: 'VietQR',
    MOMO_SANDBOX: 'MoMo thử nghiệm',
    CREDIT_POINTS: 'Điểm tín nhiệm',
    DIRECT_SWAP: 'Đổi trực tiếp',
  };

  const deadlineMs =
    new Date(order.meetupTime).getTime() +
    DISPUTE_WINDOW_HOURS * 60 * 60 * 1000;
  const isPastThreeDays = Date.now() >= deadlineMs;

  return (
    <>
      <Link
        href="/admin/orders"
        className="mb-5 inline-block text-sm text-brand"
      >
        Về danh sách đơn hàng
      </Link>
      <PageHeading
        title={order.orderCode}
        description={`Tạo lúc ${dateTime(order.createdAt)} · Hạn 3 ngày bảo vệ: ${dateTime(new Date(deadlineMs))}`}
      >
        <Status value={order.status} />
      </PageHeading>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {order.dispute && (
            <section className="panel border-danger-border bg-danger-soft/30 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-danger">
                  Thông tin khiếu nại từ người mua
                </h2>
                <Status value={order.dispute.status} />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground">
                Lý do: {order.dispute.reason}
              </p>
              <p className="mt-2 text-sm text-ink-secondary">
                {order.dispute.description}
              </p>
              {order.dispute.evidenceUrl && (
                <div className="mt-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.dispute.evidenceUrl}
                    alt="Ảnh bằng chứng khiếu nại"
                    className="max-h-64 rounded-xl border border-brand-border object-contain"
                  />
                </div>
              )}
              {order.dispute.resolutionNote && (
                <p className="mt-3 border-t border-brand-border pt-3 text-xs text-foreground">
                  Kết luận Admin: {order.dispute.resolutionNote}
                </p>
              )}
            </section>
          )}

          <section className="panel p-6">
            <h2 className="mb-5 font-semibold">Sản phẩm trong đơn</h2>
            {order.items.map((i) => (
              <div
                key={i.id}
                className="flex gap-4 border-t border-brand-border py-4"
              >
                {i.listing.images[0] && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={i.listing.images[0].imageUrl}
                    alt=""
                    width={72}
                    height={80}
                    className="h-20 w-18 rounded-xl object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/listings/${i.listing.slug}`}
                    className="font-semibold text-brand"
                  >
                    {i.listing.title}
                  </Link>
                  <p className="mt-2 text-sm text-brand-muted">
                    {i.quantity} sản phẩm · {i.listing.courseCode} · Trạng thái
                    bài: {i.listing.status}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums">
                  {money(i.unitPrice * i.quantity)}
                </p>
              </div>
            ))}
          </section>

          <section className="panel p-6">
            <h2 className="mb-4 font-semibold">Điểm hẹn giao nhận</h2>
            <p>
              {order.meetingPoint?.buildingName ??
                order.customLocationLabel ??
                'Địa điểm tùy chọn'}
            </p>
            <p className="mt-2 text-sm text-ink-secondary">
              {dateTime(order.meetupTime)}
            </p>
            {order.meetupNote && (
              <p className="mt-3 text-sm">{order.meetupNote}</p>
            )}
          </section>

          <OrderResolutionPanel
            orderId={order.id}
            status={order.status}
            canAdminReleasePaid={isPastThreeDays}
            buyerId={order.buyer?.id ?? null}
            sellerId={order.seller.id}
          />
        </div>

        <div className="space-y-6">
          <section className="panel p-6">
            <h2 className="mb-5 font-semibold">Thanh toán</h2>
            <p className="text-3xl font-semibold tabular-nums">
              {money(order.totalAmount)}
            </p>
            <p className="mt-2 text-sm text-brand-muted">
              {order.totalPoints} điểm tín nhiệm
            </p>
            <p className="mt-5 border-t border-brand-border pt-4 text-sm">
              {order.payment
                ? `${methods[order.payment.method]} (${order.payment.status})`
                : 'Chưa ghi nhận thanh toán'}
            </p>
          </section>

          <section className="panel p-6">
            <h2 className="mb-3 text-sm text-brand-muted">Người mua</h2>
            {order.buyer ? (
              <>
                <p className="font-semibold">{order.buyer.fullName}</p>
                <p className="mt-2 font-mono text-xs text-ink-secondary">
                  {order.buyer.studentCode}
                </p>
                <p className="mt-1 break-all text-xs text-brand-muted">
                  {order.buyer.eduEmail}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">
                  {order.guestName || 'Khách chưa đăng nhập'}
                </p>
                {order.guestPhone && (
                  <p className="mt-2 font-mono text-xs text-ink-secondary">
                    {order.guestPhone}
                  </p>
                )}
                {order.guestEmail && (
                  <p className="mt-1 break-all text-xs text-brand-muted">
                    {order.guestEmail}
                  </p>
                )}
              </>
            )}
          </section>

          <section className="panel p-6">
            <h2 className="mb-3 text-sm text-brand-muted">Người bán</h2>
            <p className="font-semibold">{order.seller.fullName}</p>
            <p className="mt-2 font-mono text-xs text-ink-secondary">
              {order.seller.studentCode}
            </p>
            <p className="mt-1 break-all text-xs text-brand-muted">
              {order.seller.eduEmail}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
