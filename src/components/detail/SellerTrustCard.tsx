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
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
        <h3 className="text-sm font-semibold text-foreground">Thông tin người bán</h3>
        <p className="mt-2 text-sm text-slate-500">
          Không tìm thấy hồ sơ sinh viên của người đăng tin.
        </p>
      </section>
    );
  }

  const initials = getInitials(seller.fullName);
  const isVerifiedEdu = seller.eduEmail.toLowerCase().endsWith('.edu.vn');

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold text-foreground">{seller.fullName}</h3>
              {isVerifiedEdu && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  Đã xác thực .edu.vn
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-slate-500">
              Khoa {seller.faculty} ({seller.studentCode})
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-[13px]">
        <div>
          <span className="block text-xs text-slate-400">Độ tin cậy</span>
          <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-foreground">
            <span className="text-amber-500">★</span>
            {seller.trustScore.toFixed(1)} / 5.0
          </span>
        </div>
        <div>
          <span className="block text-xs text-slate-400">Điểm tín nhiệm</span>
          <span className="mt-0.5 block font-semibold text-brand tabular-nums">
            {seller.creditPoints} điểm
          </span>
        </div>
      </div>
    </section>
  );
}
