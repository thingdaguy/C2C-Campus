import Link from 'next/link';
import type { StudentUser } from '@/types';

interface SellerTrustCardProps {
  seller: StudentUser | null;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SellerTrustCard({ seller }: SellerTrustCardProps) {
  if (!seller) {
    return (
      <section className="rounded-2xl border border-brand-border/75 bg-surface p-5 shadow-card">
        <h2 className="text-sm font-semibold text-foreground">
          Thông tin người bán
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Không tìm thấy hồ sơ sinh viên của người đăng tin.
        </p>
      </section>
    );
  }

  const initials = getInitials(seller.fullName);
  const isVerifiedEdu = seller.eduEmail.toLowerCase().endsWith('.edu.vn');

  return (
    <section className="rounded-xl border border-brand-border bg-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-nocturne text-sm font-bold text-brass">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-foreground">
                {seller.fullName}
              </h2>
              {isVerifiedEdu && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-success"
                    aria-hidden="true"
                  />
                  Đã xác thực .edu.vn
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-ink-secondary">
              Khoa {seller.faculty} (
              <span className="font-sans text-xs">{seller.studentCode}</span>)
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-brand-border/50 pt-4 text-[13px]">
        <div>
          <span className="block text-xs text-brand-muted">Độ tin cậy</span>
          <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
            <span className="text-warning" aria-hidden="true">
              ★
            </span>
            {seller.trustScore.toFixed(1)} / 5.0
          </span>
        </div>
        <div>
          <span className="block text-xs text-brand-muted">Điểm tín nhiệm</span>
          <span className="mt-0.5 block font-semibold text-brand tabular-nums">
            {seller.creditPoints.toLocaleString('vi-VN')} điểm
          </span>
        </div>
      </div>

      <div className="mt-4 border-t border-brand-border/50 pt-3">
        <Link
          href={`/sellers/${seller.studentCode}`}
          className="inline-flex items-center text-xs font-semibold text-brand transition-colors hover:text-foreground"
        >
          Xem hồ sơ &amp; đánh giá →
        </Link>
      </div>
    </section>
  );
}
