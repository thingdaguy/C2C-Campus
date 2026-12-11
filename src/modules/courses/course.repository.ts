import coursesData from '@/data/courses.json';
import type { Course } from '@/types/listing';
import type { CourseRepository } from './course.schema';

const courses = coursesData as Course[];

export class JsonCourseRepository implements CourseRepository {
  async findAll(): Promise<Course[]> {
    return [...courses];
  }

  async findByCode(code: string): Promise<Course | null> {
    const normalized = code.trim().toLowerCase();
    return courses.find((c) => c.courseCode.toLowerCase() === normalized) ?? null;
  }

  async getFaculties(): Promise<string[]> {
    return Array.from(new Set(courses.map((c) => c.faculty)));
  }
}
