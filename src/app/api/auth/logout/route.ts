import { handleApiError, ok } from '@/lib/http/api-response';
import { authService } from '@/modules/auth/auth.service';

export async function POST() {
  try {
    const result = await authService.logout();
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
