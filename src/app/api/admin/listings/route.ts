import { requireRole } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { adminQuerySchema } from '@/modules/admin/admin.schema';
import { adminService } from '@/modules/admin/admin.service';
export async function GET(req: Request) {
  try {
    await requireRole(['ADMIN', 'MODERATOR']);
    const query = adminQuerySchema.parse(
      Object.fromEntries(new URL(req.url).searchParams),
    );
    return ok(await adminService.listings(query));
  } catch (e) {
    return handleApiError(e);
  }
}
