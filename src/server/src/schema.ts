import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const DEPARTMENTS = [
  "dispatch",
  "creation",
  "ops",
  "duty",
  "pc",
  "research",
  "memory",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const STATUSES = ["todo", "doing", "confirm", "done"] as const;
export type TaskStatus = (typeof STATUSES)[number];

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  note: text("note").notNull().default(""),
  department: text("department", { enum: DEPARTMENTS }).notNull(),
  status: text("status", { enum: STATUSES }).notNull().default("todo"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Key/value flags, e.g. whether the office's starting task cards were seeded.
export const officeMeta = sqliteTable("office_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
