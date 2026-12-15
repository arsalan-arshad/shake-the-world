"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { auditLog, tasks } from "@stw/db";
import { eq } from "drizzle-orm";

async function requireAdmin() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "moderator")) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

export async function createTask(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const db = getDb();

  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const platform = String(formData.get("platform") ?? "other") as
    | "instagram"
    | "tiktok"
    | "x"
    | "other";
  const deepLink = String(formData.get("deep_link") ?? "").trim();
  const pool = String(formData.get("pool") ?? "daily").trim() || "daily";
  const slugBase =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "task";
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;

  const chkOnlineOnly = formData.get("chk_online_only") === "on";
  const chkNoPhysicalHarm = formData.get("chk_no_physical_harm") === "on";
  const chkNoCredentials = formData.get("chk_no_credentials") === "on";
  const chkAdminReviewed = formData.get("chk_admin_reviewed") === "on";
  const approveNow = formData.get("approve_now") === "on";

  if (!title || !summary || !deepLink) {
    throw new Error("Title, summary, and deep link are required.");
  }

  const allChecks =
    chkOnlineOnly && chkNoPhysicalHarm && chkNoCredentials && chkAdminReviewed;

  if (approveNow && !allChecks) {
    throw new Error("Cannot approve without all four checklist items.");
  }

  const [row] = await db
    .insert(tasks)
    .values({
      slug,
      title,
      summary,
      platform,
      deepLink,
      pool,
      createdBy: user.id,
      chkOnlineOnly,
      chkNoPhysicalHarm,
      chkNoCredentials,
      chkAdminReviewed,
      status: approveNow && allChecks ? "approved" : "draft",
      approvedBy: approveNow && allChecks ? user.id : null,
      approvedAt: approveNow && allChecks ? new Date() : null,
    })
    .returning();

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: approveNow ? "task.approve_create" : "task.create",
    targetType: "task",
    targetId: row?.id,
    meta: JSON.stringify({ slug, title }),
  });

  revalidatePath("/admin/tasks");
}

export async function approveTask(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const db = getDb();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing task id");

  const [existing] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!existing) throw new Error("Task not found");

  const allChecks =
    existing.chkOnlineOnly &&
    existing.chkNoPhysicalHarm &&
    existing.chkNoCredentials &&
    existing.chkAdminReviewed;

  if (!allChecks) {
    throw new Error("Task checklist incomplete — edit checks before approving.");
  }

  await db
    .update(tasks)
    .set({
      status: "approved",
      approvedBy: user.id,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id));

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "task.approve",
    targetType: "task",
    targetId: id,
  });

  revalidatePath("/admin/tasks");
}

export async function updateTaskChecks(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const db = getDb();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing task id");

  await db
    .update(tasks)
    .set({
      chkOnlineOnly: formData.get("chk_online_only") === "on",
      chkNoPhysicalHarm: formData.get("chk_no_physical_harm") === "on",
      chkNoCredentials: formData.get("chk_no_credentials") === "on",
      chkAdminReviewed: formData.get("chk_admin_reviewed") === "on",
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id));

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "task.checklist_update",
    targetType: "task",
    targetId: id,
  });

  revalidatePath("/admin/tasks");
}
