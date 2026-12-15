import Image from 'next/image';
import Link from 'next/link';
import { REFERRAL_CAMPAIGN } from '@/config/campus.config';
import type { CampusZone } from '@/types/enums';

export interface ReferralBannerProps {
  showBonusToast?: boolean;
  totalListings?: number;
  initialQuery?: string;
  initialZone?: string;
}

const CAMPUS_ZONE_OPTIONS: { value: CampusZone; label: string }[] = [
  { value: 'MAIN_CAMPUS', label: 'Cơ sở chính' },
  { value: 'DORM_A', label: 'KTX Khu A' },
  { value: 'DORM_B', label: 'KTX Khu B' },
  { value: 'LIBRARY', label: 'Thư viện' },
  { value: 'LAB_AREA', label: 'Khu Lab' },
];

export default function ReferralBanner({
  showBonusToast = false,
  totalListings = 12,
  initialQuery,
  initialZone,
}: ReferralBannerProps) {
  return (
    <section aria-label="Giới thiệu và tìm kiếm giáo trình HCMUTE">
      {/* Edge-to-edge 50/50 Editorial Split Hero */}
      <div className="grid grid-cols-1 border-b border-brand-border lg:grid-cols-12">
        {/* Left 6 cols: Full-bleed warm library photograph */}
        <div className="relative min-h-[300px] bg-nocturne lg:col-span-6 lg:min-h-[500px]">
          <Image
            src="/images/hero-library.jpg"
            alt="Kệ sách thư viện đại học dưới ánh đèn vàng ấm"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-nocturne/65 via-transparent to-nocturne/15"
          />
          <span className="absolute bottom-5 left-5 font-mono text-[11px] font-medium tracking-normal text-surface/90">
            THƯ VIỆN TRUNG TÂM HCMUTE
          </span>
        </div>

        {/* Right 6 cols: Warm Paper Editorial Space with Meridian Line & Dot */}
        <div className="relative flex flex-col justify-between border-t border-brand-border bg-canvas px-6 py-12 sm:px-12 lg:col-span-6 lg:border-t-0 lg:border-l lg:border-brand/50 lg:px-16 lg:py-16">
          {/* Meridian registration dot */}
          <span
            aria-hidden="true"
            className="absolute top-14 -left-[6px] hidden h-3 w-3 rounded-full bg-brand ring-4 ring-canvas lg:block"
          />

          <div className="my-auto space-y-6">
            <h1 className="font-display text-5xl font-normal leading-[0.95] tracking-[-0.04em] text-foreground [text-wrap:balance] sm:text-6xl lg:text-[4.5rem]">
              Giáo trình &amp; thiết bị,
              <br />
              <span className="italic text-brand">truyền tay đúng môn.</span>
            </h1>

            <p className="max-w-md text-[15px] leading-relaxed text-ink-secondary">
              Sàn trao đổi nội bộ sinh viên HCMUTE theo từng mã học phần. Xác
              thực tài khoản{' '}
              <span
                className="font-mono text-[13px] font-semibold text-foreground"
                translate="no"
              >
                .edu.vn
              </span>{' '}
              và hẹn nhận trực tiếp tại năm điểm công khai trong trường.
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <a
                href="#catalog"
                className="inline-flex items-center bg-brand px-6 py-3.5 text-xs font-semibold tracking-wide text-surface transition-colors duration-150 hover:bg-brand-hover"
              >
                Khám phá {totalListings} tin đăng
              </a>

              {showBonusToast ? (
                <span className="font-mono text-xs font-semibold text-success">
                  Đã kích hoạt mã {REFERRAL_CAMPAIGN.code} (+
                  {REFERRAL_CAMPAIGN.bonusListings} lượt đăng)
                </span>
              ) : (
                <Link
                  href="/?referral=1"
                  className="border-b border-foreground/50 py-1 text-[13px] font-medium text-foreground transition-colors duration-150 hover:border-brand hover:text-brand"
                >
                  Kích hoạt mã {REFERRAL_CAMPAIGN.code}
                </Link>
              )}
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-brand-border/80 pt-4 text-xs text-brand-muted">
            <span>Thủ Đức, TP.HCM · Không thu phí trung gian</span>
            <span className="font-mono">Học kỳ 2026</span>
          </div>
        </div>
      </div>

      {/* Architectural Full-Width Search Ledger Strip */}
      <div className="border-b border-brand-border bg-surface-subtle">
        <form
          method="GET"
          action="/"
          role="search"
          aria-label="Tìm kiếm giáo trình và thiết bị"
          className="mx-auto flex max-w-7xl flex-col sm:flex-row sm:items-stretch"
        >
          <div className="flex flex-1 items-center border-b border-brand-border px-5 py-3 sm:border-r sm:border-b-0 sm:px-8 lg:px-10">
            <label
              htmlFor="hero-search-q"
              className="mr-3 font-mono text-[11px] font-semibold text-brand-muted"
            >
              TỪ KHÓA
            </label>
            <input
              id="hero-search-q"
              type="search"
              name="q"
              defaultValue={initialQuery ?? ''}
              placeholder="Nhập tên giáo trình, Casio, Arduino hoặc mã ECOM430984…"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground placeholder:font-normal placeholder:text-brand-muted/75 focus:outline-none"
            />
          </div>

          <div className="flex items-center border-b border-brand-border px-5 py-3 sm:w-64 sm:border-r sm:border-b-0">
            <label
              htmlFor="hero-search-zone"
              className="mr-3 font-mono text-[11px] font-semibold text-brand-muted"
            >
              KHU VỰC
            </label>
            <select
              id="hero-search-zone"
              name="campusZone"
              defaultValue={initialZone ?? ''}
              className="min-w-0 flex-1 cursor-pointer bg-surface-subtle text-sm font-medium text-foreground focus:outline-none"
            >
              <option value="">Mọi khu vực</option>
              {CAMPUS_ZONE_OPTIONS.map((zone) => (
                <option key={zone.value} value={zone.value}>
                  {zone.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="cursor-pointer bg-nocturne px-8 py-3.5 text-xs font-semibold tracking-normal text-surface transition-colors duration-150 hover:bg-brand sm:py-0"
          >
            TÌM KIẾM
          </button>
        </form>
      </div>

      {showBonusToast && (
        <div className="border-b border-success-border bg-success-soft">
          <div
            role="status"
            aria-live="polite"
            className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13px] text-success sm:px-8 lg:px-10"
          >
            <span>
              Đã áp dụng mã{' '}
              <strong className="font-mono">{REFERRAL_CAMPAIGN.code}</strong>:
              tài khoản của bạn được cộng thêm {REFERRAL_CAMPAIGN.bonusListings}{' '}
              lượt đăng miễn phí cho học kỳ này.
            </span>
            <Link
              href="/"
              className="text-xs font-semibold underline underline-offset-4 hover:text-foreground"
            >
              Đóng thông báo
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
