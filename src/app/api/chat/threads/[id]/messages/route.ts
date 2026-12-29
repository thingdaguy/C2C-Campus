import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { sendMessageSchema } from '@/modules/chat/chat.schema';
import { chatService } from '@/modules/chat/chat.service';

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const data = await chatService.getThreadMessages(
      id,
      session.userId,
      session.role,
    );
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Tin nhắn không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }
    const message = await chatService.sendMessage(
      id,
      session.userId,
      parsed.data.content,
      session.role,
    );
    return ok({ message }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
