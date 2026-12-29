import type {
  CampusZone,
  DisputeStatus,
  LocationScope,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  WithdrawalStatus,
} from './enums';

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
  buyerId: string | null;
  guestSessionId?: string | null;
  guestName?: string | null;
  guestEmail?: string | null;
  guestPhone?: string | null;
  sellerId: string;
  meetingPointId: string | null;
  locationScope?: LocationScope;
  customLocationLabel?: string | null;
  customLocationLat?: number | null;
  customLocationLng?: number | null;
  items: OrderItem[];
  totalAmount: number;
  totalPoints: number;
  status: OrderStatus;
  meetupTime: string;
  meetupNote?: string | null;
  qrCheckinToken?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface Dispute {
  id: string;
  orderId: string;
  openedById: string;
  reason: string;
  description: string;
  evidenceUrl?: string | null;
  status: DisputeStatus;
  resolvedById?: string | null;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export type { WithdrawalStatus };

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
  rejectionReason?: string | null;
  processedAt?: string | null;
  createdAt: string;
  paidAt?: string | null;
}

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status?: PaymentStatus;
  qrPayload: string;
  amount: number;
  pointsUsed: number;
  signatureHash: string;
  referenceCode?: string | null;
  paidAt: string | null;
}
