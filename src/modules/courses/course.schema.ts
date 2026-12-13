import type { Course } from '@/types/listing';

export interface CourseRepository {
  findAll(): Promise<Course[]>;
  findByCode(code: string): Promise<Course | null>;
  getFaculties(): Promise<string[]>;
}
