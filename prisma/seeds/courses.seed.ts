import type { Prisma } from '@prisma/client';
import coursesData from '../../src/data/courses.json';
import type { Course } from '../../src/types/listing';

export async function seedCourses(tx: Prisma.TransactionClient) {
  const courses = coursesData as Course[];

  for (const course of courses) {
    await tx.course.upsert({
      where: { id: course.id },
      update: {
        courseCode: course.courseCode,
        courseName: course.courseName,
        faculty: course.faculty,
        semesterWeek: course.semesterWeek,
        seoSlug: course.seoSlug,
      },
      create: {
        id: course.id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        faculty: course.faculty,
        semesterWeek: course.semesterWeek,
        seoSlug: course.seoSlug,
      },
    });
  }

  return { courses: courses.length };
}
