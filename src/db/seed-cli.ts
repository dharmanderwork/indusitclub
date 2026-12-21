import 'dotenv/config';
import { ensureDatabaseReady } from './bootstrap.ts';
import { ensureSeeded } from './seed.ts';

async function main() {
  console.log('Ensuring database tables exist...');
  await ensureDatabaseReady({ ensurePrimaryTenant: false });
  console.log('Running explicit database seed...');
  await ensureSeeded({ force: true });
  console.log('Seed completed successfully.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
