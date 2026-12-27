import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { updateListingSchema } from '@/modules/listings/listing.schema';
import { listingService } from '@/modules/listings/listing.service';

type Params = Promise<{ id: string }>;

export async function PATCH(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const parsed = updateListingSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const isAdminOrMod =
      session.role === 'ADMIN' || session.role === 'MODERATOR';
    const listing = await listingService.updateByOwnerOrAdmin(
      id,
      session.userId,
      isAdminOrMod,
      parsed.data,
    );
    return ok({ listing });
  } catch (err) {
    return handleApiError(err);
  }
}
