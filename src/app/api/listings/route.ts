import { handleApiError, ok } from '@/lib/http/api-response';
import { parseListingFilter } from '@/modules/listings/listing.schema';
import { listingService } from '@/modules/listings/listing.service';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const filter = parseListingFilter(searchParams);
    const listings = await listingService.findAll(filter);
    return ok({ items: listings, total: listings.length });
  } catch (err) {
    return handleApiError(err);
  }
}
