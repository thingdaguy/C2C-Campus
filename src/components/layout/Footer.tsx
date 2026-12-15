import Link from 'next/link';

const QUICK_COURSES = [
  { code: 'ECOM430984', name: 'Thương mại điện tử' },
  { code: 'MALE431984', name: 'Học máy' },
  { code: 'SPPR330885', name: 'Xử lý tiếng nói' },
  { code: 'CLCO332779', name: 'Điện toán đám mây' },
];

const CAMPUS_PICKUPS = [
  { label: 'Thư viện Trung tâm', note: 'Tầng trệt · Khu A' },
  { label: 'Sảnh Tòa nhà Trung tâm', note: 'Khu vực Tòa A2' },
  { label: 'Sảnh KTX Khu A & Khu B', note: 'Cổng chính ký túc xá' },
  { label: 'Xưởng Thực hành Cơ khí', note: 'Khu Lab & Thực nghiệm' },
];

export default function Footer() {
  return (
    <footer className="border-t border-surface/15 bg-nocturne text-surface">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-10 border-b border-surface/15 pb-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <Link
              href="/"
              className="inline-block font-display text-3xl font-semibold italic tracking-tight text-brass"
            >
              <span translate="no">campus.</span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-surface/75">
              Không gian trao đổi giáo trình, máy tính và bộ kit thực hành nội bộ dành riêng cho sinh viên Đại học Sư phạm Kỹ thuật TP.HCM.
            </p>
            <p className="pt-1 font-mono text-xs text-brass/90">
              Xác thực .edu.vn · Giao nhận trực tiếp tại trường
            </p>
          </div>

          <div className="space-y-3 md:col-span-4">
            <h2 className="font-display text-base font-semibold text-brass">
              Học phần nổi bật
            </h2>
            <ul className="space-y-2.5 text-[13px]">
              {QUICK_COURSES.map((course) => (
                <li key={course.code}>
                  <Link
                    href={`/courses/${course.code}`}
                    className="group inline-flex items-baseline gap-3 text-surface/80 transition-colors duration-150 hover:text-brass"
                  >
                    <span className="font-mono text-xs text-brass/80 group-hover:text-brass">
                      {course.code}
                    </span>
                    <span>{course.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h2 className="font-display text-base font-semibold text-brass">
              Điểm hẹn giao nhận
            </h2>
            <ul className="space-y-2.5 text-[13px]">
              {CAMPUS_PICKUPS.map((zone) => (
                <li key={zone.label} className="flex flex-col">
                  <span className="font-medium text-surface/90">{zone.label}</span>
                  <span className="text-xs text-surface/55">{zone.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-surface/55">
          <p>CampusC2C HCMUTE · Đề tài Thương mại điện tử ECOM430984</p>
          <div className="flex items-center gap-6">
            <Link href="/" className="transition-colors hover:text-surface">
              Sàn giao dịch
            </Link>
            <Link href="/courses/ECOM430984" className="transition-colors hover:text-surface">
              Danh mục môn học
            </Link>
            <Link href="/admin/bi" className="transition-colors hover:text-surface">
              Admin BI
            </Link>
            <a href="#main-content" className="font-mono transition-colors hover:text-brass">
              Lên đầu trang
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
