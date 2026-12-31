import Link from 'next/link';
export default function Footer() {
  return (
    <footer className="mt-auto border-t border-brand-border bg-surface">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-7 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            translate="no"
            className="font-display text-xl font-semibold text-brand"
          >
            campus<span className="text-foreground">.</span>
          </Link>
          <span className="text-sm text-ink-secondary">
            Đồ dùng mới một hành trình · Kết nối sinh viên HCMUTE.
          </span>
        </div>
        <p className="text-xs text-brand-muted">
          Sàn trao đổi &amp; mua bán giáo trình, học cụ nội bộ HCMUTE
        </p>
      </div>
    </footer>
  );
}
