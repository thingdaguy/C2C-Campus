import type { UserRole, UserStatus } from './enums';

export interface StudentUser {
  id: string;
  studentCode: string;
  eduEmail: string;
  fullName: string;
  faculty: string;
  creditPoints: number;
  trustScore: number;
  role: UserRole;
  status: UserStatus;
}

export interface ReferralInvite {
  id: string;
  inviterId: string;
  inviteeEmail: string;
  referralCode: string;
  bonusListings: number;
  isRedeemed: boolean;
  createdAt: string;
}

export interface TransactionReview {
  id: string;
  orderId: string;
  reviewerId: string;
  targetUserId: string;
  rating: number;
  comment: string;
  createdAt: string;
}
