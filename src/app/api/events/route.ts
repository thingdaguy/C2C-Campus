import { z } from 'zod';
import { getSessionUser } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

const eventSchema = z.object({
  eventType: z.enum([
    'page_view',
    'product_view',
    'add_to_cart',
    'begin_checkout',
    'purchase',
  ]),
  courseCode: z.string().trim().min(1).max(30).default('GENERAL'),
  utmSource: z.string().trim().max(60).default('direct'),
  utmCampaign: z.string().trim().max(80).default('organic'),
  deviceType: z.string().trim().max(30).default('desktop'),
  sessionId: z.string().trim().max(80).default('anon-session'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Sự kiện không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const session = await getSessionUser();
    let userId = session?.userId;
    if (!userId) {
      const fallbackUser = await prisma.studentUser.findFirst({
        select: { id: true },
      });
      if (!fallbackUser) {
        return ok({ recorded: false, reason: 'NO_SEED_USER' });
      }
      userId = fallbackUser.id;
    }

    const event = await prisma.behaviorEvent.create({
      data: {
        userId,
        sessionId: parsed.data.sessionId,
        eventType: parsed.data.eventType,
        courseCode: parsed.data.courseCode,
        utmSource: parsed.data.utmSource,
        utmCampaign: parsed.data.utmCampaign,
        deviceType: parsed.data.deviceType,
      },
    });

    return ok({ eventId: event.id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
