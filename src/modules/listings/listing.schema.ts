import type {
  CampusZone,
  ListingCategory,
  ListingType,
} from '@/types/enums';
import type { Listing } from '@/types/listing';
import type { MeetingPoint } from '@/types/order';
import type { StudentUser } from '@/types/user';

export interface ListingFilter {
  q?: string;
  courseCode?: string;
  faculty?: string;
  category?: ListingCategory;
  listingType?: ListingType;
  campusZone?: CampusZone;
}

export interface ListingRepository {
  findAll(filter?: ListingFilter): Promise<Listing[]>;
  findBySlug(slug: string): Promise<Listing | null>;
  findById(id: string): Promise<Listing | null>;
  getMeetingPoints(): Promise<MeetingPoint[]>;
  getSellerById(id: string): Promise<StudentUser | null>;
}

const VALID_CATEGORIES = new Set<ListingCategory>(['TEXTBOOK', 'STUDY_DEVICE', 'LAB_KIT']);
const VALID_TYPES = new Set<ListingType>(['SELL', 'SWAP', 'FREE_SHARE']);
const VALID_ZONES = new Set<CampusZone>(['MAIN_CAMPUS', 'DORM_A', 'DORM_B', 'LIBRARY', 'LAB_AREA']);

export function parseListingFilter(params: URLSearchParams | Record<string, string | string[] | undefined>): ListingFilter {
  const get = (key: string): string | undefined => {
    const val = params instanceof URLSearchParams ? params.get(key) ?? undefined : params[key];
    return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined;
  };

  const category = get('category') as ListingCategory | undefined;
  const listingType = get('listingType') as ListingType | undefined;
  const campusZone = get('campusZone') as CampusZone | undefined;

  return {
    q: get('q'),
    courseCode: get('courseCode'),
    faculty: get('faculty'),
    category: category && VALID_CATEGORIES.has(category) ? category : undefined,
    listingType: listingType && VALID_TYPES.has(listingType) ? listingType : undefined,
    campusZone: campusZone && VALID_ZONES.has(campusZone) ? campusZone : undefined,
  };
}
