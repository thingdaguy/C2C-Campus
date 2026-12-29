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
  isVerified?: boolean;
  freeListingQuota?: number;
  walletBalance?: number;
  bankId?: string | null;
  bankAccountNo?: string | null;
  bankAccountName?: string | null;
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
