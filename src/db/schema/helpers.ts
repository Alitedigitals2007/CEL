import { timestamp } from "drizzle-orm/pg-core";

/**
 * Shared created_at / updated_at column pair.
 * Services set `updatedAt: new Date()` explicitly when mutating rows.
 */
export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};
