import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ id: string }>;

const statusSchema = z.object({
  status: z.enum(['ACTIVE', 'HIDDEN']),
});

export async function PATCH(req: Request, { params }: { params: Params }) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    await requireRole(['ADMIN', 'MODERATOR'], ip);
    const { id } = await params;

    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, 'Trạng thái không hợp lệ.', 'VALIDATION_ERROR');
    }

    const updated = await prisma.listing.update({
      where: { id },
      data: { status: parsed.data.status },
      select: { id: true, status: true },
    });

    return ok({ listing: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
