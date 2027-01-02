import type { Prisma } from '@prisma/client';
import { AppError } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import { mediaStorage } from '@/lib/storage/media-storage';
import type { Listing, ListingImage } from '@/types/listing';
import type { MeetingPoint } from '@/types/order';
import type { StudentUser } from '@/types/user';
import {
  CATALOG_PAGE_SIZE,
  type CreateListingInput,
  type ListingFilter,
  type ListingRepository,
  type PaginatedListings,
  type UpdateListingInput,
} from './listing.schema';

const ACTIVE_PURCHASABLE_WHERE: Prisma.ListingWhereInput = {
  status: 'ACTIVE',
  seller: { status: 'ACTIVE' },
  orderItems: {
    none: {
      order: {
        OR: [
          { status: { in: ['PAID', 'DISPUTED', 'COMPLETED'] } },
          {
            sellerConfirmedAt: { not: null },
            status: { notIn: ['CANCELLED', 'REFUNDED'] },
          },
        ],
      },
    },
  },
};

function buildListingWhere(filter?: ListingFilter): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = { ...ACTIVE_PURCHASABLE_WHERE };
  const query = filter?.q?.trim();

  if (query) {
    where.OR = [
      { title: { contains: query, mode: 'insensitive' } },
      { description: { contains: query, mode: 'insensitive' } },
      { courseCode: { contains: query, mode: 'insensitive' } },
      { slug: { contains: query, mode: 'insensitive' } },
    ];
  }

  if (filter?.meetingPointId)
    where.meetingPointIds = { has: filter.meetingPointId };
  if (filter?.courseCode) where.courseCode = filter.courseCode;
  if (filter?.faculty) where.course = { faculty: filter.faculty };
  if (filter?.category) where.category = filter.category;
  if (filter?.listingType) where.listingType = filter.listingType;
  if (filter?.campusZone) where.campusZone = filter.campusZone;
  return where;
}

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
    condition: row.condition,
    listingType: row.listingType,
    status: row.status,
    allowVietqr: row.allowVietqr,
    allowDirectPay: row.allowDirectPay,
    meetingPointIds: row.meetingPointIds,
    campusZone: row.campusZone,
    locationScope: row.locationScope,
    customLocationLabel: row.customLocationLabel,
    customLocationLat: row.customLocationLat,
    customLocationLng: row.customLocationLng,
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
    const rows = await prisma.listing.findMany({
      where: buildListingWhere(filter),
      include: { images: true },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map(toListingDomain);
  }

  async findPaginated(
    filter?: ListingFilter,
    page = 1,
    pageSize = CATALOG_PAGE_SIZE,
  ): Promise<PaginatedListings> {
    const where = buildListingWhere(filter);
    const total = await prisma.listing.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);

    const rows = await prisma.listing.findMany({
      where,
      include: { images: true },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: rows.map(toListingDomain),
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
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

  async findBySellerId(sellerId: string): Promise<Listing[]> {
    const rows = await prisma.listing.findMany({
      where: {
        ...ACTIVE_PURCHASABLE_WHERE,
        sellerId,
      },
      include: { images: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toListingDomain);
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
        trustScore: true,
        role: true,
        status: true,
      },
    });
  }

  async create(sellerId: string, input: CreateListingInput): Promise<Listing> {
    const fallbackImage =
      input.category === 'TEXTBOOK'
        ? '/images/listings/lst-01.jpg'
        : input.category === 'STUDY_DEVICE'
          ? '/images/listings/lst-05.jpg'
          : '/images/listings/lst-09.jpg';

    const candidateUrls = [
      ...(input.images ?? []),
      ...(input.imageUrl ? [input.imageUrl] : []),
    ];
    const normalizedUrls = mediaStorage.normalizeAssetUrls(candidateUrls, 5);
    const finalUrls =
      normalizedUrls.length > 0 ? normalizedUrls : [fallbackImage];

    const slugBase = input.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const slug = `${slugBase || 'listing'}-${Date.now().toString(36)}`;

    const row = await prisma.$transaction(async (tx) => {
      const [seller, course] = await Promise.all([
        tx.studentUser.findUnique({ where: { id: sellerId } }),
        tx.course.findUnique({ where: { courseCode: input.courseCode } }),
      ]);
      if (!seller)
        throw new AppError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND');
      if (!course) {
        throw new AppError(
          400,
          `Mã học phần "${input.courseCode}" chưa tồn tại trong danh mục.`,
          'COURSE_NOT_FOUND',
        );
      }
      if (input.meetingPointIds.length > 0) {
        const validPoints = await tx.meetingPoint.findMany({
          where: { id: { in: input.meetingPointIds }, isActive: true },
          select: { id: true },
        });
        if (validPoints.length !== new Set(input.meetingPointIds).size) {
          throw new AppError(
            400,
            'Một hoặc nhiều điểm hẹn được chọn không hợp lệ hoặc đang tạm ngưng.',
            'INVALID_MEETING_POINT',
          );
        }
      }
      const quotaUpdated = await tx.studentUser.updateMany({
        where: { id: sellerId, freeListingQuota: { gte: 1 } },
        data: { freeListingQuota: { decrement: 1 } },
      });
      if (quotaUpdated.count !== 1) {
        throw new AppError(
          403,
          'Bạn đã hết lượt đăng tin miễn phí. Hãy mua thêm lượt (5.000đ/lượt) để tiếp tục đăng tin.',
          'QUOTA_EXCEEDED',
        );
      }

      return tx.listing.create({
        data: {
          slug,
          sellerId,
          courseCode: input.courseCode,
          category: input.category,
          title: input.title,
          description: input.description,
          price: input.listingType === 'FREE_SHARE' ? 0 : input.price,
          condition: input.condition,
          listingType: input.listingType,
          allowVietqr:
            input.listingType === 'SELL' ? (input.allowVietqr ?? true) : false,
          allowDirectPay:
            input.listingType === 'SELL'
              ? (input.allowDirectPay ?? true)
              : true,
          campusZone: input.campusZone,
          locationScope: input.locationScope ?? 'CAMPUS_PRESET',
          customLocationLabel: input.customLocationLabel ?? null,
          customLocationLat: input.customLocationLat ?? null,
          customLocationLng: input.customLocationLng ?? null,
          meetingPointIds: input.meetingPointIds,
          status: 'ACTIVE',
          images: {
            create: finalUrls.map((url, idx) => ({
              imageUrl: url,
              isPrimary: idx === 0,
              sortOrder: idx,
            })),
          },
        },
        include: { images: true },
      });
    });

    return toListingDomain(row);
  }

  async updateByOwnerOrAdmin(
    id: string,
    actorId: string,
    isAdminOrMod: boolean,
    input: UpdateListingInput,
  ): Promise<Listing> {
    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing)
      throw new AppError(404, 'Không tìm thấy tin đăng.', 'LISTING_NOT_FOUND');
    if (existing.sellerId !== actorId && !isAdminOrMod) {
      throw new AppError(
        403,
        'Bạn không có quyền chỉnh sửa tin của người khác.',
        'FORBIDDEN',
      );
    }

    if (
      !isAdminOrMod &&
      (existing.status === 'RESERVED' || existing.status === 'SOLD')
    ) {
      throw new AppError(
        409,
        'Tin đăng đang có giao dịch hoặc đã bán, không thể chỉnh sửa nội dung hay trạng thái.',
        'LISTING_LOCKED',
      );
    }

    if (
      !isAdminOrMod &&
      input.status !== undefined &&
      input.status !== 'ACTIVE' &&
      input.status !== 'HIDDEN'
    ) {
      throw new AppError(
        400,
        'Người bán chỉ có thể chuyển trạng thái giữa Đang mở bán và Ẩn tin.',
        'INVALID_LISTING_STATUS',
      );
    }

    const normalizedImages =
      input.images !== undefined
        ? mediaStorage.normalizeAssetUrls(input.images, 5)
        : undefined;

    const nextAllowVietqr =
      existing.listingType === 'SELL'
        ? (input.allowVietqr ?? existing.allowVietqr)
        : false;
    const nextAllowDirectPay =
      existing.listingType === 'SELL'
        ? (input.allowDirectPay ?? existing.allowDirectPay)
        : true;
    if (existing.listingType === 'SELL' && !nextAllowVietqr && !nextAllowDirectPay) {
      throw new AppError(
        400,
        'Vui lòng bật ít nhất 1 hình thức thanh toán (VietQR hoặc Tiền mặt).',
        'VALIDATION_ERROR',
      );
    }

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.allowVietqr !== undefined
          ? { allowVietqr: nextAllowVietqr }
          : {}),
        ...(input.allowDirectPay !== undefined
          ? { allowDirectPay: nextAllowDirectPay }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(normalizedImages !== undefined
          ? {
              images: {
                deleteMany: {},
                create: normalizedImages.map((url, idx) => ({
                  imageUrl: url,
                  isPrimary: idx === 0,
                  sortOrder: idx,
                })),
              },
            }
          : {}),
      },
      include: { images: true },
    });

    return toListingDomain(updated);
  }
}
