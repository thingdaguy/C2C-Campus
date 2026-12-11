import type { SecurityAuditLog } from '@/types/telemetry';

export interface TelemetryKpis {
  totalListings: number;
  activeListings: number;
  totalOrders: number;
  completedOrders: number;
  totalGmv: number;
  totalPointsExchanged: number;
  totalUsers: number;
  activeUsers: number;
  totalEvents: number;
  highRiskAlerts: number;
}

export interface WeeklyCourseDemandCell {
  courseCode: string;
  week: number;
  eventCount: number;
}

export interface FacultyExchangeLink {
  sourceFaculty: string;
  targetFaculty: string;
  orderCount: number;
  totalAmount: number;
}

export interface MeetingPointSuccessRate {
  meetingPointId: string;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  successRate: number;
}

export interface DashboardSummary {
  kpis: TelemetryKpis;
  weeklyCourseDemand: WeeklyCourseDemandCell[];
  facultyExchangeLinks: FacultyExchangeLink[];
  meetingPointSuccessRates: MeetingPointSuccessRate[];
  securityAuditLogs: SecurityAuditLog[];
}

export interface TelemetryRepository {
  getDashboardSummary(): Promise<DashboardSummary>;
}
