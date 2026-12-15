import { handleApiError, ok } from '@/lib/http/api-response';
import { authService } from '@/modules/auth/auth.service';

export async function GET() {
  try {
    const user = await authService.me();
    return ok({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
