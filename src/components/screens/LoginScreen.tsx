'use client';

import { useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getDefaultLandingPath } from '@/lib/auth/rbac';

export default function LoginPage() {
  const [eduEmail, setEduEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeDemo, setActiveDemo] = useState<string | null>(null);

  async function performLogin(emailValue: string, passwordValue: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eduEmail: emailValue.trim(),
          password: passwordValue,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
        data?: { user?: { role?: string } };
      } | null;

      if (!res.ok || !json?.ok) {
        setError(
          json?.error?.message ??
            `Đăng nhập thất bại (HTTP ${res.status}). Vui lòng kiểm tra lại.`,
        );
        setLoading(false);
        setActiveDemo(null);
        return;
      }

      const next = new URLSearchParams(window.location.search).get('next');
      const target =
        next &&
        next.startsWith('/') &&
        !next.startsWith('//') &&
        !next.includes('\\')
          ? next
          : getDefaultLandingPath(json.data?.user?.role);

      window.location.assign(target);
    } catch {
      setError('Không thể kết nối máy chủ.');
      setLoading(false);
      setActiveDemo(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setActiveDemo(null);
    await performLogin(eduEmail, password);
  }

  async function loginDemo(email: string) {
    setActiveDemo(email);
    setEduEmail(email);
    setPassword('Campus@2026');
    await performLogin(email, 'Campus@2026');
  }

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="auth" />
      <main
        id="main-content"
        className="grid flex-1 grid-cols-1 lg:grid-cols-12"
      >
        {/* Left 6 cols: Nocturne Editorial Brand Panel */}
        <section className="hidden flex-col justify-center bg-brand-soft px-12 py-12 lg:col-span-6 lg:flex">
          <h1 className="max-w-md font-display text-5xl leading-tight tracking-tight text-foreground">
            Rất vui được gặp lại bạn.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-ink-secondary">
            Đăng nhập để tiếp tục tìm món đồ bạn cần, theo dõi giao dịch và chia
            sẻ cùng bạn bè.
          </p>
          <img
            src="/images/hero-library.jpg"
            alt="Không gian học tập"
            width={640}
            height={360}
            className="mt-10 aspect-video w-full rounded-2xl object-cover"
          />
          <p className="mt-5 text-sm text-brand">
            Kết nối bằng email .edu.vn của bạn.
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:col-span-6">
          <Card className="w-full max-w-md border-0 bg-transparent p-2 sm:p-8">
            <h2 className="mt-1.5 font-sans text-2xl font-semibold tracking-tight text-foreground">
              Đăng nhập tài khoản
            </h2>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-foreground"
                >
                  Email .edu.vn
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  name="email"
                  spellCheck={false}
                  required
                  value={eduEmail}
                  onChange={(e) => setEduEmail(e.target.value)}
                  placeholder="24110339@student.hcmute.edu.vn"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-foreground"
                >
                  Mật khẩu
                </label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  name="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              {error && (
                <p role="alert" className="text-sm font-medium text-danger">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                variant="nocturne"
                size="lg"
                disabled={loading}
                className="w-full"
              >
                {loading ? 'Đang xử lý…' : 'Đăng nhập'}
              </Button>
            </form>

            <div className="mt-6 border-t border-brand-border/60 pt-4">
              <p className="text-xs font-semibold text-ink-secondary">
                Đăng nhập nhanh tài khoản Demo (1 chạm):
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void loginDemo('23145032@student.hcmute.edu.vn')}
                >
                  {activeDemo === '23145032@student.hcmute.edu.vn'
                    ? 'Đang đăng nhập…'
                    : 'Sinh viên Demo'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void loginDemo('22110101@student.hcmute.edu.vn')}
                >
                  {activeDemo === '22110101@student.hcmute.edu.vn'
                    ? 'Đang đăng nhập…'
                    : 'Admin Demo'}
                </Button>
              </div>
            </div>

            <p className="mt-5 text-xs text-ink-secondary">
              Chưa có tài khoản?{' '}
              <Link
                href="/register"
                className="font-semibold text-brand hover:underline"
              >
                Đăng ký email .edu.vn
              </Link>
            </p>
          </Card>
        </section>
      </main>
    </div>
  );
}
