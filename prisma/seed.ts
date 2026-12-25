import { PrismaClient } from '@prisma/client';
import { seedCourses } from './seeds/courses.seed';
import { seedFullScaleData } from './seeds/full.seed';
import { seedListings } from './seeds/listings.seed';
import { seedMeetingPoints } from './seeds/meetingPoints.seed';
import { seedOrders } from './seeds/orders.seed';
import { seedTelemetry } from './seeds/telemetry.seed';
import { seedUsers } from './seeds/users.seed';

const prisma = new PrismaClient();

async function main() {
  const isFull =
    process.env.SEED_MODE === 'full' || process.argv.includes('--full');
  console.log(`Starting database seed (mode: ${isFull ? 'full' : 'minimal'})...`);

  // Run base seeders inside one transaction so any error rolls back all writes.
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

  if (isFull) {
    const fullSummary = await seedFullScaleData(prisma);
    console.log('Seed completed successfully (full):', {
      ...summary,
      ...fullSummary,
    });
    return;
  }

  console.log('Seed completed successfully (minimal):', summary);
}

main()
  .catch((error) => {
    console.error('Seed failed and rolled back:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
