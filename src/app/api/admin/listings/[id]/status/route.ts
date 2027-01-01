import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { moderationSchema } from '@/modules/admin/admin.schema';
import { adminService } from '@/modules/admin/admin.service';
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const actor = await requirePermission('admin:moderate', ip);
    const { status, reason } = moderationSchema.parse(await req.json());
    return ok({
      listing: await adminService.moderate((await params).id, status, reason, {
        userId: actor.userId,
        ip,
      }),
    });
  } catch (e) {
    return handleApiError(e);
  }
}
