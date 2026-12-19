import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const planners = sqliteTable('planners', {
  user: text('user').primaryKey(),
  version: integer('version').notNull(),
  data: text('data').notNull()
});
