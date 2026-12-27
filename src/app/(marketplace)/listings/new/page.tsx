import NewListingScreen from '@/components/screens/NewListingScreen';
import { courseService } from '@/modules/courses/course.service';
import { listingService } from '@/modules/listings/listing.service';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [points, courses] = await Promise.all([
    listingService.getMeetingPoints(),
    courseService.findAll(),
  ]);
  return (
    <NewListingScreen
      points={points.filter((p) => p.isActive)}
      courses={courses.map((c) => ({
        courseCode: c.courseCode,
        courseName: c.courseName,
        faculty: c.faculty,
      }))}
    />
  );
}
