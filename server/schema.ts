import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const planners = sqliteTable("planners", {
  user: text("user").primaryKey(),
  version: integer("version").notNull(),
  data: text("data").notNull(),
});
export const profiles = sqliteTable("profiles", {
  key: text("key").primaryKey(),
  salt: text("salt").notNull(),
  nonce: text("nonce").notNull(),
  sealed: text("sealed").notNull(),
  version: integer("version").notNull(),
});
