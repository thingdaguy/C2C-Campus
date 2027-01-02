import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

  const [courses, listings] = await Promise.all([
    prisma.course.findMany({ select: { courseCode: true } }),
    prisma.listing.findMany({
      where: {
        status: 'ACTIVE',
        seller: { status: 'ACTIVE' },
        orderItems: {
          none: {
            order: {
              OR: [
                { status: { in: ['PAID', 'DISPUTED', 'COMPLETED'] } },
                {
                  sellerConfirmedAt: { not: null },
                  status: { notIn: ['CANCELLED', 'REFUNDED'] },
                },
              ],
            },
          },
        },
      },
      select: { slug: true, createdAt: true },
    }),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'daily', priority: 1.0 },
  ];

  const courseRoutes: MetadataRoute.Sitemap = courses.map((c) => ({
    url: `${baseUrl}/courses/${c.courseCode}`,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const listingRoutes: MetadataRoute.Sitemap = listings.map((l) => ({
    url: `${baseUrl}/listings/${l.slug}`,
    lastModified: l.createdAt,
    changeFrequency: 'daily',
    priority: 0.75,
  }));

  return [...staticRoutes, ...courseRoutes, ...listingRoutes];
}
