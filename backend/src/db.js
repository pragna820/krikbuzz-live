import { PrismaClient } from '@prisma/client';

// One shared database connection for the whole app.
export const db = new PrismaClient();
