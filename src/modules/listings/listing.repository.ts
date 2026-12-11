import coursesData from '@/data/courses.json';
import listingsData from '@/data/listings.json';
import meetingPointsData from '@/data/meetingPoints.json';
import usersData from '@/data/users.json';
import type { Course, Listing } from '@/types/listing';
import type { MeetingPoint } from '@/types/order';
import type { StudentUser } from '@/types/user';
import type { ListingFilter, ListingRepository } from './listing.schema';

const listings = listingsData as Listing[];
const courses = coursesData as Course[];
const meetingPoints = meetingPointsData as MeetingPoint[];
const users = (usersData as { users: StudentUser[] }).users;

export class JsonListingRepository implements ListingRepository {
  async findAll(filter?: ListingFilter): Promise<Listing[]> {
    if (!filter) return [...listings];

    const query = filter.q?.trim().toLowerCase();
    const facultyCourseCodes = filter.faculty
      ? new Set(
          courses
            .filter((course) => course.faculty === filter.faculty)
            .map((course) => course.courseCode),
        )
      : null;

    return listings.filter((listing) => {
      if (query) {
        const matchesQuery =
          listing.title.toLowerCase().includes(query) ||
          listing.description.toLowerCase().includes(query) ||
          listing.courseCode.toLowerCase().includes(query) ||
          listing.slug.toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }

      if (filter.courseCode && listing.courseCode !== filter.courseCode) return false;
      if (facultyCourseCodes && !facultyCourseCodes.has(listing.courseCode)) return false;
      if (filter.category && listing.category !== filter.category) return false;
      if (filter.listingType && listing.listingType !== filter.listingType) return false;
      if (filter.campusZone && listing.campusZone !== filter.campusZone) return false;

      return true;
    });
  }

  async findBySlug(slug: string): Promise<Listing | null> {
    return listings.find((listing) => listing.slug === slug) ?? null;
  }

  async findById(id: string): Promise<Listing | null> {
    return listings.find((listing) => listing.id === id) ?? null;
  }

  async getMeetingPoints(): Promise<MeetingPoint[]> {
    return [...meetingPoints];
  }

  async getSellerById(id: string): Promise<StudentUser | null> {
    return users.find((user) => user.id === id) ?? null;
  }
}
