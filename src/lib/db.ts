import { PrismaClient } from "@/generated/prisma";

const globalForPrisma = globalThis as unknown as {
  /** Bump when schema adds models so HMR does not keep a stale PrismaClient. */
  prismaAdminV4: PrismaClient | undefined;
};

/**
 * Prefer DIRECT_URL (non-pooled). Neon/pgbouncer pooler breaks Prisma
 * interactive transactions (P2028) used by admin deletes and multi-step writes.
 */
const datasourceUrl =
  process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();

export const db =
  globalForPrisma.prismaAdminV4 ??
  new PrismaClient({
    datasources: datasourceUrl ? { db: { url: datasourceUrl } } : undefined,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaAdminV4 = db;
}
