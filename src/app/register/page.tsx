'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <div className="border border-foreground/20 bg-surface p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-secondary">
          CampusC2C Auth
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-foreground">
          {step === 'register' ? 'Đăng ký tài khoản .edu.vn' : 'Nhập mã OTP từ Gmail'}
        </h1>

        {step === 'register' ? (
          <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-foreground">Email .edu.vn</label>
              <input
                type="email"
                required
                value={eduEmail}
                onChange={(e) => setEduEmail(e.target.value)}
                placeholder="24110339@student.hcmute.edu.vn"
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">Mã số sinh viên</label>
              <input
                type="text"
                required
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="24110339"
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">Họ và tên</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">Khoa</label>
              <input
                type="text"
                required
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">Mật khẩu (&gt;= 8 ký tự)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">Mã giới thiệu (tùy chọn)</label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="MSSV người mời"
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
              />
            </div>
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-nocturne px-4 py-2.5 text-sm font-semibold text-surface disabled:opacity-60"
            >
              {loading ? 'Đang gửi OTP...' : 'Gửi mã OTP qua Email'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            {message && <p className="text-xs text-brand">{message}</p>}
            <div>
              <label className="block text-xs font-semibold text-foreground">Mã OTP (6 số)</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 font-mono text-base tracking-widest text-foreground"
              />
            </div>
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-nocturne px-4 py-2.5 text-sm font-semibold text-surface disabled:opacity-60"
            >
              {loading ? 'Đang xác thực...' : 'Kích hoạt tài khoản'}
            </button>
          </form>
        )}

        <p className="mt-4 text-xs text-ink-secondary">
          Đã có tài khoản?{' '}
          <Link href="/login" className="font-semibold text-brand underline">
            Đăng nhập
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-ink-secondary">Đang tải...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
