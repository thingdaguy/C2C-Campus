'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRef = searchParams.get('ref') ?? '';

  const [step, setStep] = useState<'register' | 'verify'>('register');
  const [eduEmail, setEduEmail] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [faculty, setFaculty] = useState('Công nghệ thông tin');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialRef);
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eduEmail,
          studentCode,
          fullName,
          faculty,
          password,
          referralCode: referralCode || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Đăng ký thất bại.');
        return;
      }
      setMessage(json.data.message);
      setStep('verify');
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eduEmail,
          otp,
          referralCode: referralCode || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Xác thực OTP thất bại.');
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="auth" />
      <main id="main-content" className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        <section className="flex flex-col justify-between bg-nocturne px-8 py-12 text-surface lg:col-span-5 lg:px-14 lg:py-16">
          <div className="space-y-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-brass">
              Xác thực Gmail OTP thật
            </span>
            <h1 className="font-display text-4xl font-normal leading-[1.02] tracking-[-0.035em] text-surface sm:text-5xl">
              Gia nhập cộng đồng{' '}
              <span className="italic text-brass">truyền tay giáo trình.</span>
            </h1>
            <p className="text-sm leading-relaxed text-surface/75">
              Hệ thống gửi mã OTP 6 số trực tiếp về hộp thư <span className="font-mono text-brass">.edu.vn</span> của bạn. Nhập mã giới thiệu từ bạn cùng khoa để nhận thêm lượt đăng miễn phí.
            </p>
          </div>
          <div className="mt-10 flex items-center gap-2.5 border-t border-surface/15 pt-5 text-xs text-surface/70">
            <MailCheck className="h-4 w-4 text-brass" aria-hidden="true" />
            <span>Tặng ngay 50 điểm tín nhiệm khi kích hoạt thành công</span>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:col-span-7">
          <Card className="w-full max-w-lg p-6 sm:p-8">
            <p className="font-mono text-[11px] uppercase tracking-wider text-brand">
              CampusC2C Registration
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-semibold text-foreground">
              {step === 'register' ? 'Đăng ký tài khoản .edu.vn' : 'Nhập mã OTP từ Gmail'}
            </h2>

            {step === 'register' ? (
              <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-foreground">Email .edu.vn</label>
                  <Input
                    type="email"
                    required
                    value={eduEmail}
                    onChange={(e) => setEduEmail(e.target.value)}
                    placeholder="24110339@student.hcmute.edu.vn"
                    className="mt-1"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-foreground">MSSV</label>
                    <Input
                      type="text"
                      required
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                      placeholder="24110339"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground">Khoa</label>
                    <Input
                      type="text"
                      required
                      value={faculty}
                      onChange={(e) => setFaculty(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Họ và tên</label>
                  <Input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="mt-1"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-foreground">Mật khẩu (tối thiểu 6 ký tự)</label>
                    <Input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground">Mã giới thiệu (nếu có)</label>
                    <Input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder="MSSV bạn bè"
                      className="mt-1"
                    />
                  </div>
                </div>
                {error && <p className="text-xs font-medium text-danger">{error}</p>}
                <Button type="submit" variant="nocturne" size="lg" disabled={loading} className="w-full">
                  {loading ? 'Đang gửi OTP...' : 'Gửi mã OTP xác thực'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerify} className="mt-5 space-y-4">
                {message && <p className="text-xs font-medium text-success">{message}</p>}
                <div>
                  <label className="block text-xs font-semibold text-foreground">Mã OTP 6 chữ số</label>
                  <Input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="mt-1 font-mono text-lg tracking-widest"
                  />
                </div>
                {error && <p className="text-xs font-medium text-danger">{error}</p>}
                <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full">
                  {loading ? 'Đang xác thực...' : 'Kích hoạt tài khoản'}
                </Button>
              </form>
            )}

            <p className="mt-5 text-xs text-ink-secondary">
              Đã có tài khoản?{' '}
              <Link href="/login" className="font-semibold text-brand hover:underline">
                Đăng nhập ngay
              </Link>
            </p>
          </Card>
        </section>
      </main>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-ink-secondary">Đang tải...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
