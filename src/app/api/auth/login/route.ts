import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { loginSchema } from '@/modules/auth/auth.schema';
import { authService } from '@/modules/auth/auth.service';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    const user = await authService.login(parsed.data, ip);
    return ok({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
