import { PrismaClient } from '@prisma/client';

// Usage: node --env-file=.env scripts/make-admin.js someone@example.com
const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.log('Add the email of an account that has already signed up.');
  process.exit(1);
}
const db = new PrismaClient();
const { count } = await db.user.updateMany({ where: { email }, data: { role: 'ADMIN' } });
console.log(count ? `${email} is now an admin. Log out and log in again.` : `No account uses ${email}. Sign up first.`);
await db.$disconnect();
