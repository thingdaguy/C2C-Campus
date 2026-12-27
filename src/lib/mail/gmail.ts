import nodemailer from 'nodemailer';

interface SendOtpEmailInput {
  to: string;
  fullName: string;
  otp: string;
}

export async function sendOtpEmail({
  to,
  fullName,
  otp,
}: SendOtpEmailInput): Promise<void> {
  if (process.env.MAIL_SANDBOX_MODE === 'true') {
    console.info(`[MAIL_SANDBOX_MODE] OTP for ${to}: ${otp}`);
    return;
  }

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || '465');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!user || !pass) {
    throw new Error('Thiếu cấu hình SMTP_USER hoặc SMTP_PASS trong .env');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: `[CampusC2C] Mã xác thực tài khoản sinh viên: ${otp}`,
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #d7dfd8; background: #f2ede0; color: #152530;">
        <h2 style="margin: 0 0 12px;">Xác thực tài khoản CampusC2C</h2>
        <p>Xin chào <strong>${fullName}</strong>,</p>
        <p>Mã OTP kích hoạt tài khoản sinh viên <code>${to}</code> của bạn là:</p>
        <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 14px 18px; background: #152530; color: #e6c973; display: inline-block; margin: 12px 0;">
          ${otp}
        </div>
        <p style="font-size: 13px; color: #475569;">Mã có hiệu lực trong 10 phút. Không chia sẻ mã này cho người khác.</p>
      </div>
    `,
  });
}
