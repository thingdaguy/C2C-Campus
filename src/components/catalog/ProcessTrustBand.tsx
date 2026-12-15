const STEPS = [
  {
    num: '1',
    title: 'Xác thực sinh viên .edu.vn',
    desc: 'Chỉ tài khoản sinh viên HCMUTE được xác thực mới có quyền đăng bán, đổi chéo hoặc đặt hẹn nhận giáo trình.',
    accent: false,
  },
  {
    num: '2',
    title: 'Hẹn gặp tại 5 điểm công khai',
    desc: 'Chọn Thư viện Trung tâm, Sảnh Tòa A2, KTX hoặc Xưởng Lab theo khung giờ cố định trong khuôn viên trường.',
    accent: false,
  },
  {
    num: '3',
    title: 'Quét QR ký số HMAC-SHA256',
    desc: 'Kiểm tra tình trạng sách và thiết bị trực tiếp trước khi quét mã Check-in xác nhận hoàn tất giao dịch.',
    accent: true,
  },
];

export function ProcessTrustBand() {
  return (
    <section
      aria-labelledby="process-trust-heading"
      className="bg-nocturne py-16 text-surface"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-surface/15 pb-8">
          <h2
            id="process-trust-heading"
            className="font-sans text-3xl font-semibold leading-[1.04] tracking-[-0.03em] text-surface sm:text-5xl"
          >
            Ít rủi ro hơn.
            <br />
            Minh bạch từng bước.
          </h2>
          <span className="font-mono text-xs tracking-normal text-brass">
            QUY TRÌNH TRAO ĐỔI AN TOÀN
          </span>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.num} className="space-y-4">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${
                    step.accent
                      ? 'bg-danger text-surface'
                      : 'border border-surface/35 text-surface/85'
                  }`}
                >
                  {step.num}
                </span>
                <span
                  className="h-px flex-1 bg-surface/15"
                  aria-hidden="true"
                />
              </div>

              <h3
                className={`font-display text-xl font-semibold ${
                  step.accent ? 'text-brass' : 'text-surface'
                }`}
              >
                {step.title}
              </h3>

              <p className="text-sm leading-relaxed text-surface/75">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
