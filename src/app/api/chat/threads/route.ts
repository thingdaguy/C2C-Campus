import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { createThreadSchema } from '@/modules/chat/chat.schema';
import { chatService } from '@/modules/chat/chat.service';

export async function GET() {
  try {
    const session = await requireAuth();
    const threads = await chatService.listThreads(session.userId);
    return ok({ threads });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = createThreadSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const thread = await chatService.openOrCreateThread(
      parsed.data.listingId,
      session.userId,
    );
    return ok({ thread }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
