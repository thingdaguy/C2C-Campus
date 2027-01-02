import { z } from 'zod';
import type { CampusZone, ListingCategory, ListingType } from '@/types/enums';
import type { Listing } from '@/types/listing';
import type { MeetingPoint } from '@/types/order';
import type { StudentUser } from '@/types/user';

export interface ListingFilter {
  q?: string;
  meetingPointId?: string;
  courseCode?: string;
  faculty?: string;
  category?: ListingCategory;
  listingType?: ListingType;
  campusZone?: CampusZone;
}

export interface PaginatedListings {
  items: Listing[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const CATALOG_PAGE_SIZE = 12;

export interface ListingRepository {
  findAll(filter?: ListingFilter): Promise<Listing[]>;
  findPaginated(
    filter?: ListingFilter,
    page?: number,
    pageSize?: number,
  ): Promise<PaginatedListings>;
  findBySlug(slug: string): Promise<Listing | null>;
  findById(id: string): Promise<Listing | null>;
  findBySellerId(sellerId: string): Promise<Listing[]>;
  getMeetingPoints(): Promise<MeetingPoint[]>;
  getSellerById(id: string): Promise<StudentUser | null>;
  create(sellerId: string, input: CreateListingInput): Promise<Listing>;
  updateByOwnerOrAdmin(
    id: string,
    actorId: string,
    isAdminOrMod: boolean,
    input: UpdateListingInput,
  ): Promise<Listing>;
}

export const createListingSchema = z
  .object({
    courseCode: z.string().trim().min(2).max(20),
    category: z.enum(['TEXTBOOK', 'STUDY_DEVICE', 'LAB_KIT']),
    title: z.string().trim().min(4).max(160),
    description: z.string().trim().min(10).max(2000),
    price: z.number().int().min(0).max(50_000_000),
    condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR']),
    listingType: z.enum(['SELL', 'SWAP', 'FREE_SHARE']),
    allowVietqr: z.boolean().optional(),
    allowDirectPay: z.boolean().optional(),
    campusZone: z.enum([
      'MAIN_CAMPUS',
      'DORM_A',
      'DORM_B',
      'LIBRARY',
      'LAB_AREA',
    ]),
    locationScope: z
      .enum(['CAMPUS_PRESET', 'CAMPUS_CUSTOM', 'OUTSIDE_CAMPUS'])
      .default('CAMPUS_PRESET'),
    customLocationLabel: z.string().trim().max(240).optional().nullable(),
    customLocationLat: z.number().min(-90).max(90).optional().nullable(),
    customLocationLng: z.number().min(-180).max(180).optional().nullable(),
    meetingPointIds: z.array(z.string().min(1)).default([]),
    imageUrl: z.string().trim().optional(),
    images: z.array(z.string().trim().min(1)).max(5).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.locationScope === 'CAMPUS_PRESET' &&
      data.meetingPointIds.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['meetingPointIds'],
        message: 'Vui lòng chọn ít nhất 1 điểm hẹn trong trường.',
      });
    }
    if (
      (data.locationScope === 'CAMPUS_CUSTOM' ||
        data.locationScope === 'OUTSIDE_CAMPUS') &&
      (!data.customLocationLabel || data.customLocationLabel.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customLocationLabel'],
        message: 'Vui lòng nhập địa điểm cụ thể (tối thiểu 3 ký tự).',
      });
    }
    if (
      data.listingType === 'SELL' &&
      data.allowVietqr === false &&
      data.allowDirectPay === false
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allowVietqr'],
        message: 'Vui lòng bật ít nhất 1 hình thức thanh toán (VietQR hoặc Tiền mặt).',
      });
    }
  });

export const updateListingSchema = z.object({
  title: z.string().trim().min(4).max(160).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  price: z.number().int().min(0).max(50_000_000).optional(),
  allowVietqr: z.boolean().optional(),
  allowDirectPay: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN']).optional(),
  images: z.array(z.string().trim().min(1)).max(5).optional(),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;

const VALID_CATEGORIES = new Set<ListingCategory>([
  'TEXTBOOK',
  'STUDY_DEVICE',
  'LAB_KIT',
]);
const VALID_TYPES = new Set<ListingType>(['SELL', 'SWAP', 'FREE_SHARE']);
const VALID_ZONES = new Set<CampusZone>([
  'MAIN_CAMPUS',
  'DORM_A',
  'DORM_B',
  'LIBRARY',
  'LAB_AREA',
]);

export function parseListingFilter(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): ListingFilter {
  const get = (key: string): string | undefined => {
    const val =
      params instanceof URLSearchParams
        ? (params.get(key) ?? undefined)
        : params[key];
    return typeof val === 'string' && val.trim() !== ''
      ? val.trim()
      : undefined;
  };

  const category = get('category') as ListingCategory | undefined;
  const listingType = get('listingType') as ListingType | undefined;
  const campusZone = get('campusZone') as CampusZone | undefined;

  return {
    q: get('q'),
    meetingPointId: get('meetingPointId'),
    courseCode: get('courseCode'),
    faculty: get('faculty'),
    category: category && VALID_CATEGORIES.has(category) ? category : undefined,
    listingType:
      listingType && VALID_TYPES.has(listingType) ? listingType : undefined,
    campusZone:
      campusZone && VALID_ZONES.has(campusZone) ? campusZone : undefined,
  };
}

export function parsePositiveInt(
  raw: string | string[] | null | undefined,
  fallback: number,
  max = 100,
): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  const num = Number(str);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(max, Math.floor(num));
}
