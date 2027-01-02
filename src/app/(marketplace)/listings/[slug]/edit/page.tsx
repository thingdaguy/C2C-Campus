import { notFound, redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { EditListingForm } from '@/components/listings/EditListingForm';
import { canModerateListings } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { listingService } from '@/modules/listings/listing.service';

export const dynamic = 'force-dynamic';

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [session, listing] = await Promise.all([
    getSessionUser(),
    listingService.findBySlug(slug),
  ]);

  if (!listing) {
    notFound();
  }

  if (!session) {
    redirect(`/login?next=/listings/${slug}/edit`);
  }

  const canEdit =
    session.userId === listing.sellerId ||
    canModerateListings(session.role);

  if (!canEdit) {
    redirect(`/listings/${slug}`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-foreground">
      <Navbar activeRoute="new" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-5 py-10 sm:px-8"
      >
        <div className="border-b border-brand-border/80 pb-5">
          <p className="font-sans text-[11px] font-semibold tracking-normal text-brand">
            Quản lý tin đăng · {listing.courseCode}
          </p>
          <h1 className="mt-1 font-sans text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Chỉnh sửa tin đăng
          </h1>
        </div>

        <EditListingForm
          listing={{
            id: listing.id,
            slug: listing.slug,
            title: listing.title,
            description: listing.description,
            price: listing.price,
            listingType: listing.listingType,
            allowVietqr: listing.allowVietqr ?? true,
            allowDirectPay: listing.allowDirectPay ?? true,
            status: listing.status,
            images: listing.images.map((img) => img.imageUrl),
          }}
        />
      </main>
    </div>
  );
}
