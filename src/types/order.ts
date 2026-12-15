import type { CampusZone, OrderStatus, PaymentMethod } from './enums';

export interface MeetingPoint {
  id: string;
  campusZone: CampusZone;
  buildingName: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
}

export interface OrderItem {
  id: string;
  listingId: string;
  quantity: number;
  unitPrice: number;
  pointValue: number;
}

export interface Order {
  id: string;
  orderCode: string;
  buyerId: string;
  sellerId: string;
  meetingPointId: string;
  items: OrderItem[];
  totalAmount: number;
  totalPoints: number;
  status: OrderStatus;
  meetupTime: string;
  meetupNote?: string | null;
  qrCheckinToken?: string | null;
  createdAt: string;
}

export type WithdrawalStatus = 'PENDING' | 'PAID' | 'REJECTED';

export interface WithdrawalRequest {
  id: string;
  withdrawalCode: string;
  sellerId: string;
  amount: number;
  bankId: string;
  bankAccountNo: string;
  bankAccountName: string;
  qrUrl: string;
  status: WithdrawalStatus;
  bankRefCode?: string | null;
  processedBy?: string | null;
  createdAt: string;
  paidAt?: string | null;
}

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  qrPayload: string;
  amount: number;
  pointsUsed: number;
  signatureHash: string;
  paidAt: string;
}
