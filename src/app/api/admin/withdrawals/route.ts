import { requireRole } from '@/lib/auth/session';
import { handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    await requireRole(['ADMIN'], ip);

    const withdrawals = await prisma.withdrawalRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        seller: {
          select: { id: true, fullName: true, studentCode: true, eduEmail: true },
        },
      },
    });

    return ok({ withdrawals });
  } catch (err) {
    return handleApiError(err);
  }
}
