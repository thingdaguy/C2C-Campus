import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { verifyOtpSchema } from '@/modules/auth/auth.schema';
import { authService } from '@/modules/auth/auth.service';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const result = await authService.verifyOtp(parsed.data);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
