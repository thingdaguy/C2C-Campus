import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { rejectWithdrawalSchema } from '@/modules/admin/admin.schema';
import { adminService } from '@/modules/admin/admin.service';
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const actor = await requirePermission('admin:operations', ip);
    const { reason } = rejectWithdrawalSchema.parse(await req.json());
    return ok({
      withdrawal: await adminService.resolveWithdrawal(
        (await params).id,
        'REJECTED',
        reason,
        { userId: actor.userId, ip },
      ),
    });
  } catch (e) {
    return handleApiError(e);
  }
}
