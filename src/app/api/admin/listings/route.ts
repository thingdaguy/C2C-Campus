import { requireRole } from '@/lib/auth/session';
import { handleApiError, ok } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    await requireRole(['ADMIN', 'MODERATOR'], ip);

    const listings = await prisma.listing.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        seller: {
          select: {
            studentCode: true,
            fullName: true,
            faculty: true,
          },
        },
        images: {
          orderBy: { sortOrder: 'asc' },
          take: 1,
        },
      },
    });

    return ok({ listings });
  } catch (err) {
    return handleApiError(err);
  }
}
