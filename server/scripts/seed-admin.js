// Creates (or resets the password of) the admin account from server/.env.
// Usage: npm run seed:admin
import 'dotenv/config';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { SeedError, seedAdmin } from '../src/services/admin-seed.service.js';

try {
  await connectDB(process.env.MONGODB_URI);
  const { admin, created } = await seedAdmin({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  console.log(`${created ? 'Created' : 'Updated'} admin account: ${admin.email}`);
} catch (err) {
  console.error(err instanceof SeedError ? err.message : err);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
