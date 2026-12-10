import Link from 'next/link';

export interface ReferralBannerProps {
  showBonusToast?: boolean;
}

export default function ReferralBanner({ showBonusToast = false }: ReferralBannerProps) {
  return (
    <section aria-label="Ưu đãi đầu học kỳ" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border/50 bg-white px-6 py-3.5 text-[13px] text-foreground shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
          <span className="font-semibold text-brand">Đầu học kỳ mới:</span>
          <span className="text-slate-700">
            Mời bạn cùng khoa với mã{' '}
            <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-brand shadow-2xs">
              HCMUTE-2411
            </span>{' '}
            để nhận thêm 3 lượt đăng miễn phí.
          </span>
        </div>

        <Link
          href="/?referral=1"
          className="font-semibold text-brand underline-offset-4 transition hover:text-brand-secondary hover:underline"
        >
          Kích hoạt ưu đãi
        </Link>
      </div>

      {showBonusToast && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] text-emerald-900"
        >
          <span className="font-medium">
            Đã áp dụng mã <strong>HCMUTE-2411</strong>: tài khoản của bạn được cộng thêm 3 lượt đăng miễn phí.
          </span>
          <Link href="/" className="text-xs font-semibold text-emerald-800 hover:underline">
            Đóng thông báo
          </Link>
        </div>
      )}
    </section>
  );
}
