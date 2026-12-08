import type { RiskLevel } from './enums';

export interface BehaviorEvent {
  id: string;
  userId: string;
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
  userId: string;
  action: string;
  ipAddress: string;
  riskLevel: RiskLevel;
  createdAt: string;
}
