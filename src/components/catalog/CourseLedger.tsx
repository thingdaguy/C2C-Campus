import Link from 'next/link';
import type { Course } from '@/types';

interface CourseLedgerProps {
  courses: Course[];
}

export function CourseLedger({ courses }: CourseLedgerProps) {
  return (
    <section
      aria-labelledby="course-ledger-heading"
      className="border-y border-brand-border bg-surface py-16"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 items-end gap-4 border-b border-brand-border pb-6 md:grid-cols-12">
          <div className="md:col-span-7">
            <h2
              id="course-ledger-heading"
              className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground [text-wrap:balance] sm:text-4xl"
            >
              Danh mục học phần.
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-secondary md:col-span-5 md:text-right">
            Chọn đúng mã học phần để lọc giáo trình, tài liệu ôn thi và thiết bị
            thực hành theo từng khoa.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-2 md:grid-cols-2">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.courseCode}`}
              className="group flex items-baseline justify-between gap-4 border-b border-brand-border/75 py-4 transition-colors duration-150 hover:border-nocturne"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-lg font-semibold text-foreground transition-colors group-hover:text-brand">
                    {course.courseName}
                  </span>
                  <span
                    translate="no"
                    className="font-mono text-xs font-medium text-brand-muted"
                  >
                    {course.courseCode}
                  </span>
                </div>
                <p className="text-[13px] text-ink-secondary">
                  Khoa {course.faculty}
                </p>
              </div>

              <span className="shrink-0 font-mono text-xs font-medium text-brand-muted tabular-nums group-hover:text-foreground">
                Cao điểm tuần {course.semesterWeek}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
