import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import {
  createListingSchema,
  parseListingFilter,
} from '@/modules/listings/listing.schema';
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

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = createListingSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu tin đăng không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const listing = await listingService.create(session.userId, parsed.data);
    return ok({ listing }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
