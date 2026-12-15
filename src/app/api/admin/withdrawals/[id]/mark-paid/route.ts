import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ id: string }>;

const markPaidSchema = z.object({
  bankRefCode: z.string().trim().max(80).optional(),
});

export async function POST(req: Request, { params }: { params: Params }) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    const admin = await requireRole(['ADMIN'], ip);
    const { id } = await params;

    const body = await req.json().catch(() => ({}));
    const parsed = markPaidSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, 'Dữ liệu không hợp lệ.', 'VALIDATION_ERROR');
    }

    const existing = await prisma.withdrawalRequest.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Không tìm thấy yêu cầu rút tiền.', 'NOT_FOUND');

    const updated = await prisma.withdrawalRequest.update({
      where: { id },
      data: {
        status: 'PAID',
        bankRefCode: parsed.data.bankRefCode || `MANUAL-${Date.now().toString(36).toUpperCase()}`,
        processedBy: admin.userId,
        paidAt: new Date(),
      },
    });

    return ok({ withdrawal: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
