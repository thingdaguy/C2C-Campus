import { hasPermission } from '@/lib/auth/rbac';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import {
  createThreadSchema,
  legacyListingThreadSchema,
} from '@/modules/chat/chat.schema';
import { chatService } from '@/modules/chat/chat.service';

export async function GET() {
  try {
    const session = await requireAuth();
    const threads = await chatService.listThreads(session.userId, session.role);
    return ok({ threads });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();

    // Support both discriminated { type: 'LISTING' | 'SUPPORT' } and legacy { listingId }
    const parsedDiscriminated = createThreadSchema.safeParse(body);
    if (parsedDiscriminated.success) {
      if (parsedDiscriminated.data.type === 'LISTING') {
        if (!hasPermission(session.role, 'marketplace:trade')) {
          throw new AppError(
            403,
            'Quản trị viên vui lòng nhắn hỗ trợ qua trang Quản trị.',
            'FORBIDDEN',
          );
        }
        const thread = await chatService.openOrCreateThread(
          parsedDiscriminated.data.listingId,
          session.userId,
        );
        return ok({ thread }, 201);
      }

      if (parsedDiscriminated.data.type === 'DIRECT') {
        if (!hasPermission(session.role, 'marketplace:trade')) {
          throw new AppError(
            403,
            'Quản trị viên vui lòng nhắn hỗ trợ qua trang Quản trị.',
            'FORBIDDEN',
          );
        }
        const thread = await chatService.openOrCreateDirectThread({
          actorId: session.userId,
          partnerId: parsedDiscriminated.data.partnerId,
          listingId: parsedDiscriminated.data.listingId,
        });
        return ok({ thread }, 201);
      }

      const thread = await chatService.openOrCreateSupportThread({
        actorId: session.userId,
        actorRole: session.role,
        orderId: parsedDiscriminated.data.orderId,
        targetUserId: parsedDiscriminated.data.targetUserId,
      });
      return ok({ thread }, 201);
    }

    const parsedLegacy = legacyListingThreadSchema.safeParse(body);
    if (!parsedLegacy.success) {
      throw new AppError(
        400,
        parsedDiscriminated.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    if (!hasPermission(session.role, 'marketplace:trade')) {
      throw new AppError(
        403,
        'Quản trị viên vui lòng nhắn hỗ trợ qua trang Quản trị.',
        'FORBIDDEN',
      );
    }

    const thread = await chatService.openOrCreateThread(
      parsedLegacy.data.listingId,
      session.userId,
    );
    return ok({ thread }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
