import { prisma } from '@/lib/prisma';
import type { Course } from '@/types/listing';
import type { CourseRepository } from './course.schema';

export class PrismaCourseRepository implements CourseRepository {
  async findAll(): Promise<Course[]> {
    return prisma.course.findMany({
      orderBy: { courseCode: 'asc' },
    });
  }

  async findByCode(code: string): Promise<Course | null> {
    const normalized = code.trim();
    if (!normalized) return null;

    return prisma.course.findFirst({
      where: {
        courseCode: { equals: normalized, mode: 'insensitive' },
      },
    });
  }

  async getFaculties(): Promise<string[]> {
    const rows = await prisma.course.findMany({
      select: { faculty: true },
      distinct: ['faculty'],
      orderBy: { faculty: 'asc' },
    });
    return rows.map((row) => row.faculty);
  }
}
