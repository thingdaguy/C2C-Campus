import type { CampusZone } from '@/types/enums';

export const CAMPUS_ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Cơ sở chính',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu Lab',
};

export const REFERRAL_CAMPAIGN = {
  code: 'HCMUTE-2411',
  bonusListings: 3,
} as const;
