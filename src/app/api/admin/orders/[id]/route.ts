import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError, AppError } from '@/lib/http/api-response';
import { adminService } from '@/modules/admin/admin.service';
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission('admin:operations');
    const order = await adminService.order((await params).id);
    if (!order)
      throw new AppError(404, 'Không tìm thấy đơn hàng.', 'NOT_FOUND');
    return ok({ order });
  } catch (e) {
    return handleApiError(e);
  }
}
