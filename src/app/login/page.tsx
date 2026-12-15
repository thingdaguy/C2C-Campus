'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, KeyRound } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  const router = useRouter();
  const [eduEmail, setEduEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eduEmail, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Đăng nhập thất bại.');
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

  function fillDemo(email: string) {
    setEduEmail(email);
    setPassword('Campus@2026');
  }

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="auth" />
      <main id="main-content" className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left 6 cols: Nocturne Editorial Brand Panel */}
        <section className="flex flex-col justify-between bg-nocturne px-8 py-12 text-surface lg:col-span-6 lg:px-16 lg:py-16">
          <div className="space-y-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-brass">
              Xác thực nội bộ .edu.vn
            </span>
            <h1 className="font-display text-4xl font-normal leading-[1.02] tracking-[-0.035em] text-surface sm:text-5xl lg:text-[3.5rem]">
              Một tài khoản sinh viên,
              <br />
              <span className="italic text-brass">giao dịch an toàn.</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-surface/75">
              Chỉ sinh viên có email <span className="font-mono text-brass">.edu.vn</span> mới có thể đăng tin, đặt hẹn tại 5 điểm trường và thanh toán VietQR Escrow.
            </p>
          </div>

          <div className="mt-10 flex items-center gap-3 border-t border-surface/15 pt-5 text-xs text-surface/70">
            <ShieldCheck className="h-4 w-4 text-brass" aria-hidden="true" />
            <span>Phiên JWT HttpOnly · Mã hóa bcrypt · Kiểm soát phân quyền RBAC</span>
          </div>
        </section>

        {/* Right 6 cols: Login Form */}
        <section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:col-span-6">
          <Card className="w-full max-w-md p-6 sm:p-8">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-brand">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              CampusC2C Auth
            </div>
            <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground">
              Đăng nhập tài khoản
            </h2>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-foreground">
                  Email .edu.vn
                </label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  value={eduEmail}
                  onChange={(e) => setEduEmail(e.target.value)}
                  placeholder="24110339@student.hcmute.edu.vn"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-foreground">
                  Mật khẩu
                </label>
                <Input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              {error && <p className="text-xs font-medium text-danger">{error}</p>}
              <Button type="submit" variant="nocturne" size="lg" disabled={loading} className="w-full">
                {loading ? 'Đang xử lý...' : 'Đăng nhập'}
              </Button>
            </form>

            <div className="mt-6 border-t border-brand-border/60 pt-4">
              <p className="text-xs font-semibold text-ink-secondary">Điền nhanh tài khoản Demo:</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fillDemo('23145032@student.hcmute.edu.vn')}
                >
                  Sinh viên Demo
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fillDemo('22110101@student.hcmute.edu.vn')}
                >
                  Admin Demo
                </Button>
              </div>
            </div>

            <p className="mt-5 text-xs text-ink-secondary">
              Chưa có tài khoản?{' '}
              <Link href="/register" className="font-semibold text-brand hover:underline">
                Đăng ký email .edu.vn
              </Link>
            </p>
          </Card>
        </section>
      </main>
    </div>
  );
}
