export type UserRole = 'STUDENT' | 'MODERATOR' | 'ADMIN';

export type UserStatus = 'PENDING_VERIFY' | 'ACTIVE' | 'LOCKED';

export type CampusZone =
  | 'MAIN_CAMPUS'
  | 'DORM_A'
  | 'DORM_B'
  | 'LIBRARY'
  | 'LAB_AREA';

export type LocationScope =
  | 'CAMPUS_PRESET'
  | 'CAMPUS_CUSTOM'
  | 'OUTSIDE_CAMPUS';

export type OrderStatus =
  | 'PENDING'
  | 'MEETUP_SET'
  | 'PAID'
  | 'DISPUTED'
  | 'COMPLETED'
  | 'REFUNDED'
  | 'CANCELLED';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export type PaymentMethod =
  | 'VIETQR'
  | 'MOMO_SANDBOX'
  | 'CREDIT_POINTS'
  | 'DIRECT_SWAP';

export type ListingType = 'SELL' | 'SWAP' | 'FREE_SHARE';

export type ItemCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR';

export type ListingStatus = 'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN';

export type ListingCategory = 'TEXTBOOK' | 'STUDY_DEVICE' | 'LAB_KIT';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type WithdrawalStatus = 'PENDING' | 'PAID' | 'REJECTED';

export type DisputeStatus = 'OPEN' | 'RESOLVED_SELLER' | 'RESOLVED_BUYER';

export type ChatThreadType = 'LISTING' | 'SUPPORT';
