import type {
  CampusZone,
  ItemCondition,
  ListingStatus,
  ListingType,
} from './enums';

export interface Course {
  id: string;
  courseCode: string;
  courseName: string;
  faculty: string;
  semesterWeek: number;
  seoSlug: string;
}

export interface ListingImage {
  id: string;
  imageUrl: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface BaseListing {
  id: string;
  slug: string;
  sellerId: string;
  courseCode: string;
  title: string;
  description: string;
  price: number;
  pointValue: number;
  condition: ItemCondition;
  listingType: ListingType;
  status: ListingStatus;
  meetingPointIds: string[];
  campusZone: CampusZone;
  images: ListingImage[];
  viewCount: number;
  createdAt: string;
}

export interface TextbookListing extends BaseListing {
  category: 'TEXTBOOK';
  isbn: string;
  edition: string;
  authors: string[];
  hasNotes: boolean;
  publishYear: number;
}

export interface StudyDeviceListing extends BaseListing {
  category: 'STUDY_DEVICE';
  brand: string;
  model: string;
  warrantyMonths: number;
  accessoriesIncluded: string[];
}

export interface LabKitListing extends BaseListing {
  category: 'LAB_KIT';
  subjectArea: string;
  componentList: string[];
  safetyChecked: boolean;
}

export type Listing = TextbookListing | StudyDeviceListing | LabKitListing;
