import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks, cases } from "@/db/schema";
import { route, HttpError, audit } from "@/lib/http";
import { recomputeBlocked } from "@/lib/agents/nodes";
import { onTaskCompleted } from "@/lib/agents/reassess";

const Body = z.object({ status: z.enum(["TODO", "IN_PROGRESS", "WAITING", "COMPLETED"]).optional(), notes: z.string().max(2000).optional() });

export const PATCH = route<{ id: string }>(async ({ req, user, params }) => {
  const b = Body.parse(await req.json());
  const [t] = await db.select({ t: tasks }).from(tasks).innerJoin(cases, eq(cases.id, tasks.caseId)).where(and(eq(tasks.id, params.id), eq(cases.userId, user.id))).limit(1).then((r) => r);
  if (!t) throw new HttpError(404, "Task not found");
  const task = t.t;
  if (b.status && task.status === "BLOCKED") throw new HttpError(409, "This task is blocked until the steps it depends on are completed.");
  const patch: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
  if (b.notes !== undefined) patch.notes = b.notes;
  if (b.status) { patch.status = b.status; patch.completedAt = b.status === "COMPLETED" ? new Date() : null; }
  await db.update(tasks).set(patch).where(eq(tasks.id, task.id));
  await audit(user.id, "task_update", "task", task.id, { status: b.status });
  await recomputeBlocked(task.caseId);
  let reassessment = null;
  if (b.status === "COMPLETED" && task.status !== "COMPLETED") reassessment = await onTaskCompleted(user.id, task.id);
  const [fresh] = await db.select().from(tasks).where(eq(tasks.id, task.id));
  return { task: fresh, reassessment };
});
