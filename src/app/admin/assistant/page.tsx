import { AdminAssistantClient } from '@/components/admin/AdminAssistantClient';
import { requireAdminPage } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminAssistantPage() {
  await requireAdminPage();

  return <AdminAssistantClient />;
}
