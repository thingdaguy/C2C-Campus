import type {
  ListingStatus,
  LocationScope,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  WithdrawalStatus,
} from '@/types/enums';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Chờ xử lý',
  MEETUP_SET: 'Đã hẹn · Chờ thanh toán',
  PAID: 'Đã thanh toán (Giữ tiền)',
  DISPUTED: 'Đang khiếu nại',
  COMPLETED: 'Hoàn tất',
  REFUNDED: 'Đã hoàn tiền',
  CANCELLED: 'Đã hủy',
};

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  ACTIVE: 'Đang mở bán',
  RESERVED: 'Đang giữ chỗ',
  SOLD: 'Đã bán',
  HIDDEN: 'Đã ẩn',
};

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  PENDING: 'Chờ duyệt chi',
  PAID: 'Đã chi',
  REJECTED: 'Đã từ chối',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  FAILED: 'Thất bại',
  REFUNDED: 'Đã hoàn tiền',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  VIETQR: 'Chuyển khoản VietQR',
  MOMO_SANDBOX: 'Ví MoMo (Demo)',
  CREDIT_POINTS: 'Điểm tín nhiệm Campus',
  DIRECT_SWAP: 'Đổi trực tiếp',
};

import { DISPUTE_WINDOW_HOURS } from '@/config/campus.config';

export function getDisputeDeadline(meetupTime: string | Date): Date {
  return new Date(
    new Date(meetupTime).getTime() + DISPUTE_WINDOW_HOURS * 60 * 60 * 1000,
  );
}

export function isPastDisputeWindow(meetupTime: string | Date): boolean {
  return Date.now() >= getDisputeDeadline(meetupTime).getTime();
}

export const LOCATION_SCOPE_LABELS: Record<LocationScope, string> = {
  CAMPUS_PRESET: 'Điểm hẹn trong trường UTE',
  CAMPUS_CUSTOM: 'Vị trí khác trong trường UTE',
  OUTSIDE_CAMPUS: 'Địa điểm ngoài trường',
};
