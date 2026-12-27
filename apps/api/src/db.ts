import { PrismaClient } from "@prisma/client";

// Single shared PrismaClient instance so we don't open too many DB connections
export const prisma = new PrismaClient();

