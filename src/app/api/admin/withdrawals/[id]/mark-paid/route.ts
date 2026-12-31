import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { markPaidSchema } from '@/modules/admin/admin.schema';
import { adminService } from '@/modules/admin/admin.service';
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    const actor = await requirePermission('admin:operations', ip);
    const { bankRefCode } = markPaidSchema.parse(
      await req.json().catch(() => ({})),
    );
    return ok({
      withdrawal: await adminService.resolveWithdrawal(
        (await params).id,
        'PAID',
        bankRefCode || '',
        { userId: actor.userId, ip },
      ),
    });
  } catch (e) {
    return handleApiError(e);
  }
}
