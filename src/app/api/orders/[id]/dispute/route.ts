import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import { transitionOrder } from '@/modules/orders/order-state-machine';

type Params = Promise<{ id: string }>;

const disputeSchema = z.object({
  reason: z.string().trim().min(3, 'Vui lòng chọn lý do khiếu nại.').max(120),
  description: z
    .string()
    .trim()
    .min(10, 'Mô tả chi tiết tối thiểu 10 ký tự.')
    .max(1000),
  evidenceUrl: z.string().trim().max(500).optional().nullable(),
});

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const session = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const parsed = disputeSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Thông tin khiếu nại không hợp lệ.',
        'VALIDATION_ERROR',
      );
    }

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    const updated = await prisma.$transaction((tx) =>
      transitionOrder(tx, {
        orderId: id,
        toStatus: 'DISPUTED',
        actorRole: 'BUYER',
        actorId: session.userId,
        disputePayload: {
          reason: parsed.data.reason,
          description: parsed.data.description,
          evidenceUrl: parsed.data.evidenceUrl ?? null,
        },
        ipAddress,
      }),
    );

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
