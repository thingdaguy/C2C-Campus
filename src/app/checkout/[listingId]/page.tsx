import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { CheckoutInteractive } from '@/components/checkout/CheckoutInteractive';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ listingId: string }>;

export default async function CheckoutPage({ params }: { params: Params }) {
  const { listingId } = await params;
  const [listing, allMeetingPoints] = await Promise.all([
    listingService.findById(listingId),
    listingService.getMeetingPoints(),
  ]);

  if (!listing) notFound();

  const points = allMeetingPoints.filter((mp) =>
    listing.meetingPointIds.includes(mp.id)
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-9 sm:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/tin/${listing.slug}`} className="text-xs font-medium text-brand-muted hover:text-brand">
              Quay lại tin đăng
            </Link>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-foreground">
              Đặt hẹn và thanh toán
            </h1>
          </div>
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
            Xác thực giao dịch HMAC-SHA256
          </span>
        </div>

        <CheckoutInteractive
          listing={listing}
          meetingPoints={points.length > 0 ? points : allMeetingPoints}
        />
      </main>
    </div>
  );
}
