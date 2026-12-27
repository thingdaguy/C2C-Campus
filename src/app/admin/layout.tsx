import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { AdminShell } from '@/components/admin/AdminShell';
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'ADMIN' && user.role !== 'MODERATOR') redirect('/');
  return (
    <AdminShell name={user.fullName} role={user.role}>
      {children}
    </AdminShell>
  );
}
