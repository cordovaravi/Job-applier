import { PrismaClient } from "@prisma/client";

// Single shared client across the process.
export const prisma = new PrismaClient();
