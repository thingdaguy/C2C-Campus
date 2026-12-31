import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { adminService } from '@/modules/admin/admin.service';
import { adminQuerySchema } from '@/modules/admin/admin.schema';
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission('admin:moderate');
    return ok(
      await adminService.audit(
        adminQuerySchema.parse({
          targetId: (await params).id,
          page: new URL(req.url).searchParams.get('page') || 1,
        }),
      ),
    );
  } catch (e) {
    return handleApiError(e);
  }
}
