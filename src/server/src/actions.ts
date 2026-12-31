// 机甲熊猫办公室 — task board actions.
//
// Departments and their duties live in the client (fixed office layout);
// tasks are the durable records. Department status lights and the top
// counters are derived from task statuses on the client, so they always
// reflect the real board.

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const departmentSchema = z.enum(schema.DEPARTMENTS);
const statusSchema = z.enum(schema.STATUSES);

const taskSchema = z.object({
  id: z.number(),
  title: z.string(),
  note: z.string(),
  department: departmentSchema,
  status: statusSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

type TaskRow = typeof schema.tasks.$inferSelect;

function toTask(row: TaskRow): z.infer<typeof taskSchema> {
  return {
    id: row.id,
    title: row.title,
    note: row.note,
    department: row.department,
    status: row.status,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

// Example starting task cards. Replace them with your own work.
const SEED_TASKS: Array<{
  title: string;
  note: string;
  department: schema.Department;
  status: schema.TaskStatus;
}> = [
  {
    title: "示例：第一条作品已发布",
    note: "已完成，待复盘。把这张卡改成你自己的活就行。",
    department: "ops",
    status: "done",
  },
  {
    title: "示例：今晚要发的内容",
    note: "待发布，发布前需要主人确认。",
    department: "ops",
    status: "confirm",
  },
  {
    title: "示例：想三个新选题",
    note: "还没开始，先记在这里。",
    department: "creation",
    status: "todo",
  },
  {
    title: "示例：电脑软件升级",
    note: "进行中，重启这一步需要主人出手。",
    department: "pc",
    status: "confirm",
  },
  {
    title: "示例：消息通道值守",
    note: "已接通，值守中，负责主动推送。",
    department: "duty",
    status: "doing",
  },
  {
    title: "示例：记忆保养",
    note: "每周查重、清过期、修冲突。",
    department: "memory",
    status: "todo",
  },
];

export const Actions = {
  listTasks: defineAction({
    description: "Lists every task card in the office, oldest first.",
    request: z.object({}),
    response: z.object({ tasks: z.array(taskSchema) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.tasks).orderBy(asc(schema.tasks.id));
      return { tasks: rows.map(toTask) };
    },
  }),

  addTask: defineAction({
    description: "Assigns a new task card to a department (派活).",
    request: z.object({
      title: z.string().trim().min(1, "任务内容不能为空").max(200),
      note: z.string().trim().max(1000).default(""),
      department: departmentSchema,
      status: statusSchema.default("todo"),
    }),
    response: z.object({ task: taskSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const [inserted] = await db
        .insert(schema.tasks)
        .values({
          title: args.title,
          note: args.note,
          department: args.department,
          status: args.status,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      if (!inserted) throw new Error("派活失败，请再试一次");
      ctx.invalidateQueries();
      return { task: toTask(inserted) };
    },
  }),

  updateTask: defineAction({
    description: "Edits a task card's title, note, department, or status.",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1, "任务内容不能为空").max(200),
      note: z.string().trim().max(1000),
      department: departmentSchema,
      status: statusSchema,
    }),
    response: z.object({ task: taskSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [updated] = await db
        .update(schema.tasks)
        .set({
          title: args.title,
          note: args.note,
          department: args.department,
          status: args.status,
          updatedAt: new Date(),
        })
        .where(eq(schema.tasks.id, args.id))
        .returning();
      if (!updated) throw new Error("这张任务卡已经不在了");
      ctx.invalidateQueries();
      return { task: toTask(updated) };
    },
  }),

  setTaskStatus: defineAction({
    description: "Moves a task card to another board column (待办/进行中/待主人确认/已完成).",
    request: z.object({
      id: z.number().int().positive(),
      status: statusSchema,
    }),
    response: z.object({ task: taskSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [updated] = await db
        .update(schema.tasks)
        .set({ status: args.status, updatedAt: new Date() })
        .where(eq(schema.tasks.id, args.id))
        .returning();
      if (!updated) throw new Error("这张任务卡已经不在了");
      ctx.invalidateQueries();
      return { task: toTask(updated) };
    },
  }),

  deleteTask: defineAction({
    description: "Deletes a task card from the board.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.tasks).where(eq(schema.tasks.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedOffice: defineAction({
    description:
      "One-time setup: puts the office's starting task cards on the board. Safe to call again; it never duplicates or overwrites.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean(), count: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [flag] = await db
        .select()
        .from(schema.officeMeta)
        .where(eq(schema.officeMeta.key, "seeded"));
      if (flag) {
        const rows = await db.select({ id: schema.tasks.id }).from(schema.tasks);
        return { seeded: false, count: rows.length };
      }
      const now = new Date();
      await db.batch([
        db.insert(schema.tasks).values(
          SEED_TASKS.map((t) => ({ ...t, createdAt: now, updatedAt: now })),
        ),
        db.insert(schema.officeMeta).values({ key: "seeded", value: now.toISOString() }),
      ]);
      ctx.invalidateQueries();
      return { seeded: true, count: SEED_TASKS.length };
    },
  }),
} satisfies ActionsModule;
