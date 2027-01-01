import { z } from 'zod';
import { requirePermission } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { adminService } from '@/modules/admin/admin.service';

type Params = Promise<{ id: string }>;

const resolveOrderSchema = z.object({
  decision: z.enum(['COMPLETED', 'REFUNDED']),
  reason: z.string().trim().min(3, 'Vui lòng nhập lý do xử lý.').max(500),
  listingStatus: z.enum(['ACTIVE', 'HIDDEN']).optional(),
});

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    const session = await requirePermission('admin:operations', ip);
    const { id } = await params;

    const body = await req.json();
    const parsed = resolveOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu xử lý không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const order = await adminService.resolveOrder(
      id,
      parsed.data.decision,
      parsed.data.reason,
      { userId: session.userId, ip },
      parsed.data.listingStatus,
    );

    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
