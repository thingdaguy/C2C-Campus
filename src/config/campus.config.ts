import type { CampusZone } from '@/types/enums';

export const CAMPUS_ZONE_LABELS: Record<CampusZone, string> = {
  MAIN_CAMPUS: 'Cơ sở chính',
  DORM_A: 'KTX Khu A',
  DORM_B: 'KTX Khu B',
  LIBRARY: 'Thư viện',
  LAB_AREA: 'Khu Lab',
};

export const HCMUTE_CAMPUS_ADDRESS =
  'Trường Đại học Sư phạm Kỹ thuật TP.HCM, Số 1 Võ Văn Ngân, Linh Chiểu, Thủ Đức';

export const HCMUTE_CAMPUS_COORDS = {
  lat: 10.850632,
  lng: 106.771913,
} as const;

export const LISTING_QUOTA_PRICE_VND = 5_000;
export const MIN_WITHDRAWAL_AMOUNT = 100_000;
export const DISPUTE_WINDOW_HOURS = 72;

export const CANONICAL_FACULTIES = [
  'CNTT',
  'Cơ khí',
  'Điện - Điện tử',
  'Kinh tế',
  'Xây dựng',
  'In & Truyền thông',
  'Ngoại ngữ',
] as const;
