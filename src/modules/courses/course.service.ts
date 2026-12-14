import { PrismaCourseRepository } from './course.repository';
import type { CourseRepository } from './course.schema';

export class CourseService {
  constructor(private readonly repo: CourseRepository) {}

  findAll() {
    return this.repo.findAll();
  }

  findByCode(code: string) {
    return this.repo.findByCode(code);
  }

  getFaculties() {
    return this.repo.getFaculties();
  }
}

export const courseService = new CourseService(new PrismaCourseRepository());
