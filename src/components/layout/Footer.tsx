import Link from 'next/link';
export default function Footer() {
  return (
    <footer className="mt-auto border-t border-brand-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-5 py-10 sm:px-8">
        <div>
          <Link
            href="/"
            className="font-display text-2xl font-semibold text-brand"
          >
            campus.
          </Link>
          <p className="mt-2 text-sm text-ink-secondary">
            Đồ dùng mới một hành trình. Kết nối sinh viên HCMUTE.
          </p>
        </div>
        <nav
          aria-label="Liên kết cuối trang"
          className="flex flex-wrap gap-6 text-sm text-ink-secondary"
        >
          <Link href="/">Khám phá</Link>
          <Link href="/map">Điểm hẹn</Link>
          <Link href="/messages">Tin nhắn</Link>
          <Link href="/listings/new">Đăng tin</Link>
          <Link href="/account">Tài khoản</Link>
        </nav>
      </div>
    </footer>
  );
}
