import { sql } from "drizzle-orm";
import { bigint, pgTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    email: varchar("email", { length: 255 }).notNull(),
    name: varchar("name", { length: 120 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // case-insensitive uniqueness: `Alice@` and `alice@` are the same account
  (table) => [uniqueIndex("users_email_lower_unique").on(sql`lower(${table.email})`)],
);
