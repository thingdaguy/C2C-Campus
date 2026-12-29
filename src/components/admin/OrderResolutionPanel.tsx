'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, MessageCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';

interface OrderResolutionPanelProps {
  orderId: string;
  status: string;
  canAdminReleasePaid: boolean;
  buyerId: string | null;
  sellerId: string;
}

export function OrderResolutionPanel({
  orderId,
  status,
  canAdminReleasePaid,
  buyerId,
  sellerId,
}: OrderResolutionPanelProps) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [listingStatus, setListingStatus] = useState<'ACTIVE' | 'HIDDEN'>(
    'ACTIVE',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const canResolve =
    status === 'DISPUTED' || (status === 'PAID' && canAdminReleasePaid);
  const canRefund = status === 'DISPUTED' || status === 'PAID';

  async function resolve(decision: 'COMPLETED' | 'REFUNDED') {
    if (reason.trim().length < 3) {
      setError('Vui lòng nhập lý do xử lý (tối thiểu 3 ký tự).');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          reason: reason.trim(),
          ...(decision === 'REFUNDED' ? { listingStatus } : {}),
        }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        throw new Error(j.error?.message ?? 'Không thể xử lý đơn hàng.');
      }
      setNotice(
        decision === 'COMPLETED'
          ? 'Đã giải ngân vào ví người bán và hoàn tất đơn.'
          : `Đã hoàn tiền cho người mua và chuyển bài đăng sang ${listingStatus}.`,
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối.');
    } finally {
      setBusy(false);
    }
  }

  async function openSupportChat(targetUserId: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'SUPPORT',
          orderId,
          targetUserId,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        throw new Error(j.error?.message ?? 'Không thể mở hội thoại.');
      }
      router.push(`/admin/messages?threadId=${encodeURIComponent(j.data.thread.id)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="panel space-y-3 p-6">
        <h2 className="font-semibold">Liên hệ nhanh với các bên</h2>
        <div className="flex flex-wrap gap-2">
          {buyerId && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void openSupportChat(buyerId)}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Nhắn cho Người mua
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void openSupportChat(sellerId)}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Nhắn cho Người bán
          </Button>
        </div>
      </section>

      {(canResolve || canRefund) && (
        <section className="panel space-y-4 p-6">
          <h2 className="font-semibold">Xử lý Escrow &amp; Tranh chấp</h2>
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập kết luận xác minh của Admin (bắt buộc)..."
          />

          <div className="rounded-xl border border-brand-border bg-canvas p-3 text-xs">
            <p className="font-semibold text-foreground">
              Nếu chọn Hoàn tiền (REFUNDED), xử lý bài đăng thế nào?
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="listingResolution"
                  checked={listingStatus === 'ACTIVE'}
                  onChange={() => setListingStatus('ACTIVE')}
                />
                <span>Mở bán lại bài đăng (ACTIVE) — hủy kèo bình thường</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="listingResolution"
                  checked={listingStatus === 'HIDDEN'}
                  onChange={() => setListingStatus('HIDDEN')}
                />
                <span>Ẩn bài đăng (HIDDEN) — người bán vi phạm / lừa đảo</span>
              </label>
            </div>
          </div>

          {error && <p className="text-xs font-medium text-danger">{error}</p>}
          {notice && (
            <p className="text-xs font-medium text-success">{notice}</p>
          )}

          <div className="flex flex-wrap gap-2.5">
            {canResolve && (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void resolve('COMPLETED')}
              >
                <CheckCircle2 className="h-4 w-4" />
                Giải ngân cho người bán (COMPLETED)
              </Button>
            )}
            {canRefund && (
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => void resolve('REFUNDED')}
              >
                <RotateCcw className="h-4 w-4" />
                Hoàn tiền người mua (REFUNDED)
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
