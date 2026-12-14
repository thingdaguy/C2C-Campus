import type { Prisma } from '@prisma/client';
import analyticsData from '../../src/data/analytics.json';
import type { BehaviorEvent, SecurityAuditLog } from '../../src/types/telemetry';

export async function seedTelemetry(tx: Prisma.TransactionClient) {
  const { behaviorEvents, securityAuditLogs } = analyticsData as {
    behaviorEvents: BehaviorEvent[];
    securityAuditLogs: SecurityAuditLog[];
  };

  for (const evt of behaviorEvents) {
    await tx.behaviorEvent.upsert({
      where: { id: evt.id },
      update: {
        userId: evt.userId,
        sessionId: evt.sessionId,
        eventType: evt.eventType,
        courseCode: evt.courseCode,
        utmSource: evt.utmSource,
        utmCampaign: evt.utmCampaign,
        deviceType: evt.deviceType,
        createdAt: new Date(evt.createdAt),
      },
      create: {
        id: evt.id,
        userId: evt.userId,
        sessionId: evt.sessionId,
        eventType: evt.eventType,
        courseCode: evt.courseCode,
        utmSource: evt.utmSource,
        utmCampaign: evt.utmCampaign,
        deviceType: evt.deviceType,
        createdAt: new Date(evt.createdAt),
      },
    });
  }

  for (const log of securityAuditLogs) {
    await tx.securityAuditLog.upsert({
      where: { id: log.id },
      update: {
        userId: log.userId,
        action: log.action,
        ipAddress: log.ipAddress,
        riskLevel: log.riskLevel,
        createdAt: new Date(log.createdAt),
      },
      create: {
        id: log.id,
        userId: log.userId,
        action: log.action,
        ipAddress: log.ipAddress,
        riskLevel: log.riskLevel,
        createdAt: new Date(log.createdAt),
      },
    });
  }

  return {
    behaviorEvents: behaviorEvents.length,
    securityAuditLogs: securityAuditLogs.length,
  };
}
