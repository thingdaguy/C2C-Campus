import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { CheckoutInteractive } from '@/components/checkout/CheckoutInteractive';
import { getSessionUser } from '@/lib/auth/session';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ listingId: string }>;

export default async function CheckoutPage({ params }: { params: Params }) {
  const { listingId } = await params;
  const [listing, allMeetingPoints, session] = await Promise.all([
    listingService.findById(listingId),
    listingService.getMeetingPoints(),
    getSessionUser(),
  ]);

  if (!listing) notFound();
  if (session?.userId === listing.sellerId) {
    redirect(`/listings/${listing.slug}`);
  }

  const points = allMeetingPoints.filter((mp) =>
    listing.meetingPointIds.includes(mp.id),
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

        <CheckoutInteractive
          listing={listing}
          meetingPoints={points.length > 0 ? points : allMeetingPoints}
          isLoggedIn={Boolean(session)}
        />
      </main>
    </div>
  );
}
