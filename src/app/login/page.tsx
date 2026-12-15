'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <div className="border border-foreground/20 bg-surface p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-secondary">
          CampusC2C Auth
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-foreground">
          Đăng nhập sinh viên (.edu.vn)
        </h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
            <label className="block text-xs font-semibold text-foreground">Mật khẩu</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full border border-foreground/25 bg-canvas px-3 py-2 text-sm text-foreground"
            />
          </div>
          {error && <p className="text-xs font-medium text-danger">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-nocturne px-4 py-2.5 text-sm font-semibold text-surface disabled:opacity-60"
          >
            {loading ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="mt-5 border-t border-foreground/15 pt-4">
          <p className="text-xs font-semibold text-ink-secondary">Điền nhanh tài khoản Demo:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo('22110001@student.hcmute.edu.vn')}
              className="border border-foreground/20 px-2.5 py-1 text-xs text-foreground hover:bg-canvas"
            >
              Sinh viên Demo
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin.tmdt@hcmute.edu.vn')}
              className="border border-foreground/20 px-2.5 py-1 text-xs text-foreground hover:bg-canvas"
            >
              Admin Demo
            </button>
          </div>
        </div>

        <p className="mt-4 text-xs text-ink-secondary">
          Chưa có tài khoản?{' '}
          <Link href="/register" className="font-semibold text-brand underline">
            Đăng ký bằng email .edu.vn
          </Link>
        </p>
      </div>
    </main>
  );
}
