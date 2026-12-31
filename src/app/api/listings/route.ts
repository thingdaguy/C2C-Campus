import { requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import {
  CATALOG_PAGE_SIZE,
  createListingSchema,
  parseListingFilter,
  parsePositiveInt,
} from '@/modules/listings/listing.schema';
import { listingService } from '@/modules/listings/listing.service';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const filter = parseListingFilter(searchParams);
    if (searchParams.has('page') || searchParams.has('limit')) {
      const page = parsePositiveInt(searchParams.get('page'), 1);
      const limit = parsePositiveInt(
        searchParams.get('limit'),
        CATALOG_PAGE_SIZE,
        50,
      );
      return ok(await listingService.findPaginated(filter, page, limit));
    }
    const listings = await listingService.findAll(filter);
    return ok({ items: listings, total: listings.length });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requirePermission(
      'marketplace:trade',
      req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1',
      'Tài khoản Quản trị viên chỉ điều hành sàn, không đăng bán sản phẩm.',
    );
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
