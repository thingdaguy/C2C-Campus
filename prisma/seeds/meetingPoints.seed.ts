import type { Prisma } from '@prisma/client';
import meetingPointsData from '../../src/data/meetingPoints.json';
import type { MeetingPoint } from '../../src/types/order';

export async function seedMeetingPoints(tx: Prisma.TransactionClient) {
  const meetingPoints = meetingPointsData as MeetingPoint[];

  for (const point of meetingPoints) {
    await tx.meetingPoint.upsert({
      where: { id: point.id },
      update: {
        campusZone: point.campusZone,
        buildingName: point.buildingName,
        latitude: point.latitude,
        longitude: point.longitude,
        isActive: point.isActive,
      },
      create: {
        id: point.id,
        campusZone: point.campusZone,
        buildingName: point.buildingName,
        latitude: point.latitude,
        longitude: point.longitude,
        isActive: point.isActive,
      },
    });
  }

  return { meetingPoints: meetingPoints.length };
}
