import { execSync } from 'node:child_process';

function run(command: string, label: string) {
  console.log(`[db:setup] ${label}...`);
  execSync(command, { stdio: 'inherit' });
}

function main() {
  if (!process.env.DATABASE_URL) {
    // Load .env when invoked directly outside Prisma CLI.
    execSync('node -e "process.loadEnvFile && process.loadEnvFile()"', {
      stdio: 'ignore',
    });
  }

  run('npx prisma generate', 'Generating Prisma Client');
  run('npx prisma db push', 'Pushing schema to Neon PostgreSQL');
  run('npx tsx prisma/seed.ts', 'Seeding database (transactional)');

  console.log('[db:setup] Database setup finished.');
}

try {
  main();
} catch (error) {
  console.error('[db:setup] Failed:', error);
  process.exit(1);
}
