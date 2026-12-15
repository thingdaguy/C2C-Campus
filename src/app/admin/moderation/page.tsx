import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { ModerationPanel, type ModerationListingRow } from '@/components/admin/ModerationPanel';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function ModerationPage() {
  const session = await getSessionUser();
  if (!session) {
    redirect('/login?next=/admin/moderation');
  }
  if (session.role !== 'ADMIN' && session.role !== 'MODERATOR') {
    redirect('/');
  }

  const rawListings = await prisma.listing.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      seller: {
        select: {
          studentCode: true,
          fullName: true,
          faculty: true,
        },
      },
    },
  });

  const listings: ModerationListingRow[] = rawListings.map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    courseCode: item.courseCode,
    category: item.category,
    price: item.price,
    status: item.status,
    createdAt: item.createdAt.toISOString(),
    seller: item.seller,
  }));

  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <Navbar activeRoute="moderation" />
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <ModerationPanel initialListings={listings} actorRole={session.role} />
      </main>
    </div>
  );
}
