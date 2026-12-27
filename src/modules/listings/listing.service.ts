import { PrismaListingRepository } from './listing.repository';
import type {
  CreateListingInput,
  ListingFilter,
  ListingRepository,
  UpdateListingInput,
} from './listing.schema';

export class ListingService {
  constructor(private readonly repo: ListingRepository) {}

  findAll(filter?: ListingFilter) {
    return this.repo.findAll(filter);
  }

  findPaginated(filter?: ListingFilter, page?: number, pageSize?: number) {
    return this.repo.findPaginated(filter, page, pageSize);
  }

  findBySlug(slug: string) {
    return this.repo.findBySlug(slug);
  }

  findById(id: string) {
    return this.repo.findById(id);
  }

  findBySellerId(sellerId: string) {
    return this.repo.findBySellerId(sellerId);
  }

  getMeetingPoints() {
    return this.repo.getMeetingPoints();
  }

  getSellerById(id: string) {
    return this.repo.getSellerById(id);
  }

  create(sellerId: string, input: CreateListingInput) {
    return this.repo.create(sellerId, input);
  }

  updateByOwnerOrAdmin(
    id: string,
    actorId: string,
    isAdminOrMod: boolean,
    input: UpdateListingInput,
  ) {
    return this.repo.updateByOwnerOrAdmin(id, actorId, isAdminOrMod, input);
  }
}

export const listingService = new ListingService(new PrismaListingRepository());
