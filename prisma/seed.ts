import { PrismaClient } from '@prisma/client';
import { seedCourses } from './seeds/courses.seed';
import { seedListings } from './seeds/listings.seed';
import { seedMeetingPoints } from './seeds/meetingPoints.seed';
import { seedOrders } from './seeds/orders.seed';
import { seedTelemetry } from './seeds/telemetry.seed';
import { seedUsers } from './seeds/users.seed';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting transactional database seed...');

  // Run all seeders inside one transaction so any error rolls back all writes.
  const summary = await prisma.$transaction(
    async (tx) => {
      const usersSummary = await seedUsers(tx);
      const coursesSummary = await seedCourses(tx);
      const meetingPointsSummary = await seedMeetingPoints(tx);
      const listingsSummary = await seedListings(tx);
      const ordersSummary = await seedOrders(tx);
      const telemetrySummary = await seedTelemetry(tx);

      return {
        ...usersSummary,
        ...coursesSummary,
        ...meetingPointsSummary,
        ...listingsSummary,
        ...ordersSummary,
        ...telemetrySummary,
      };
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );

  console.log('Seed completed successfully:', summary);
}

main()
  .catch((error) => {
    console.error('Seed failed and rolled back:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
