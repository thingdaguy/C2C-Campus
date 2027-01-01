import { requirePermission } from '@/lib/auth/session';
import { ok, handleApiError } from '@/lib/http/api-response';
import { getAnalytics } from '@/modules/admin/analytics.service';

export async function GET(req: Request) {
  try {
    await requirePermission('admin:operations');
    const p = new URL(req.url).searchParams;
    return ok(
      await getAnalytics({
        faculty: p.get('faculty') || undefined,
        courseCode: p.get('courseCode') || undefined,
        meetingPointId: p.get('meetingPointId') || undefined,
        utmSource: p.get('utmSource') || undefined,
        dateFrom: p.get('dateFrom') || undefined,
        dateTo: p.get('dateTo') || undefined,
      }),
    );
  } catch (e) {
    return handleApiError(e);
  }
}
