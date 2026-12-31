import { redirect } from 'next/navigation';
import NewListingScreen from '@/components/screens/NewListingScreen';
import { hasPermission } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/prisma';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getSessionUser();
  if (!session) {
    redirect('/login?next=/listings/new');
  }
  if (!hasPermission(session.role, 'marketplace:trade')) {
    redirect('/admin');
  }

  const [points, courses, user] = await Promise.all([
    listingService.getMeetingPoints(),
    courseService.findAll(),
    prisma.studentUser.findUnique({
      where: { id: session.userId },
      select: { freeListingQuota: true, walletBalance: true },
    }),
  ]);

  return (
    <NewListingScreen
      points={points.filter((p) => p.isActive)}
      courses={courses.map((c) => ({
        courseCode: c.courseCode,
        courseName: c.courseName,
        faculty: c.faculty,
      }))}
      initialQuota={user?.freeListingQuota ?? 0}
      initialWalletBalance={user?.walletBalance ?? 0}
    />
  );
}
