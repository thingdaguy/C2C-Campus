import { PrismaListingRepository } from './listing.repository';
import type { ListingFilter, ListingRepository } from './listing.schema';

export class ListingService {
  constructor(private readonly repo: ListingRepository) {}

  findAll(filter?: ListingFilter) {
    return this.repo.findAll(filter);
  }

  findBySlug(slug: string) {
    return this.repo.findBySlug(slug);
  }

  findById(id: string) {
    return this.repo.findById(id);
  }

  getMeetingPoints() {
    return this.repo.getMeetingPoints();
  }

  getSellerById(id: string) {
    return this.repo.getSellerById(id);
  }
}

export const listingService = new ListingService(new PrismaListingRepository());
