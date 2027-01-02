import { AdminAssistantClient } from '@/components/admin/AdminAssistantClient';
import { PageHeading } from '@/components/admin/shared';
import { requireAdminPage } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminAssistantPage() {
  await requireAdminPage();

  return (
    <div className="space-y-6">
      <PageHeading
        title="Trợ lý AI BI & Đối soát"
        description="Hỏi đáp trực tiếp trên dữ liệu thật Neon PostgreSQL với streaming thời gian thực, tách riêng role ai_readonly chỉ-đọc."
      />
      <AdminAssistantClient />
    </div>
  );
}
