import type { RiskLevel } from './enums';

export interface BehaviorEvent {
  id: string;
  userId: string | null;
  sessionId: string;
  eventType: string;
  courseCode: string;
  utmSource: string;
  utmCampaign: string;
  deviceType: string;
  createdAt: string;
}

export interface SecurityAuditLog {
  id: string;
  userId: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  reason?: string | null;
  beforeStatus?: string | null;
  afterStatus?: string | null;
  ipAddress: string;
  riskLevel: RiskLevel;
  createdAt: string;
}
