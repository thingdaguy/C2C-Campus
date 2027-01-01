import { redirect } from 'next/navigation';
import { canModerateListings } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { AdminShell } from '@/components/admin/AdminShell';
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (!canModerateListings(user.role)) redirect('/');
  return (
    <AdminShell name={user.fullName} role={user.role}>
      {children}
    </AdminShell>
  );
}
