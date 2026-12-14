import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { Listing, ListingImage } from '@/types/listing';
import type { MeetingPoint } from '@/types/order';
import type { StudentUser } from '@/types/user';
import type { ListingFilter, ListingRepository } from './listing.schema';

type ListingRow = Prisma.ListingGetPayload<{
  include: { images: true };
}>;

function toListingDomain(row: ListingRow): Listing {
  const images: ListingImage[] = row.images
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((img) => ({
      id: img.id,
      imageUrl: img.imageUrl,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder,
    }));

  const base = {
    id: row.id,
    slug: row.slug,
    sellerId: row.sellerId,
    courseCode: row.courseCode,
    title: row.title,
    description: row.description,
    price: row.price,
    pointValue: row.pointValue,
    condition: row.condition,
    listingType: row.listingType,
    status: row.status,
    meetingPointIds: row.meetingPointIds,
    campusZone: row.campusZone,
    images,
    viewCount: row.viewCount,
    createdAt: row.createdAt.toISOString(),
  };

  if (row.category === 'TEXTBOOK') {
    return {
      ...base,
      category: 'TEXTBOOK',
      isbn: row.isbn ?? '',
      edition: row.edition ?? '',
      authors: row.authors,
      hasNotes: row.hasNotes ?? false,
      publishYear: row.publishYear ?? new Date().getFullYear(),
    };
  }

  if (row.category === 'STUDY_DEVICE') {
    return {
      ...base,
      category: 'STUDY_DEVICE',
      brand: row.brand ?? '',
      model: row.model ?? '',
      warrantyMonths: row.warrantyMonths ?? 0,
      accessoriesIncluded: row.accessoriesIncluded,
    };
  }

  return {
    ...base,
    category: 'LAB_KIT',
    subjectArea: row.subjectArea ?? '',
    componentList: row.componentList,
    safetyChecked: row.safetyChecked ?? false,
  };
}

export class PrismaListingRepository implements ListingRepository {
  async findAll(filter?: ListingFilter): Promise<Listing[]> {
    const where: Prisma.ListingWhereInput = {};
    const query = filter?.q?.trim();

    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { courseCode: { contains: query, mode: 'insensitive' } },
        { slug: { contains: query, mode: 'insensitive' } },
      ];
    }

    if (filter?.courseCode) where.courseCode = filter.courseCode;
    if (filter?.faculty) where.course = { faculty: filter.faculty };
    if (filter?.category) where.category = filter.category;
    if (filter?.listingType) where.listingType = filter.listingType;
    if (filter?.campusZone) where.campusZone = filter.campusZone;

    const rows = await prisma.listing.findMany({
      where,
      include: { images: true },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map(toListingDomain);
  }

  async findBySlug(slug: string): Promise<Listing | null> {
    const row = await prisma.listing.findUnique({
      where: { slug },
      include: { images: true },
    });
    return row ? toListingDomain(row) : null;
  }

  async findById(id: string): Promise<Listing | null> {
    const row = await prisma.listing.findUnique({
      where: { id },
      include: { images: true },
    });
    return row ? toListingDomain(row) : null;
  }

  async getMeetingPoints(): Promise<MeetingPoint[]> {
    return prisma.meetingPoint.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async getSellerById(id: string): Promise<StudentUser | null> {
    return prisma.studentUser.findUnique({
      where: { id },
      select: {
        id: true,
        studentCode: true,
        eduEmail: true,
        fullName: true,
        faculty: true,
        creditPoints: true,
        trustScore: true,
        role: true,
        status: true,
      },
    });
  }
}
