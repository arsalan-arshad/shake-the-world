"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { CONFIG } from "@stw/shared";
import {
  auditLog,
  bannedKeywords,
  proofs,
  reports,
  taskProposals,
  tasks,
} from "@stw/db";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { adjustTrust } from "@/lib/ghost";

async function requireMod() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "moderator")) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

export async function decideSpotCheck(formData: FormData): Promise<void> {
  const user = await requireMod();
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  if (!id || (decision !== "approve" && decision !== "reject")) {
    throw new Error("Invalid spot-check decision");
  }

  const db = getDb();
  const [proof] = await db.select().from(proofs).where(eq(proofs.id, id)).limit(1);
  if (!proof) throw new Error("Proof not found");
  if (proof.spotCheckStatus !== "queued") {
    throw new Error(`Proof spot-check is ${proof.spotCheckStatus}`);
  }

  if (decision === "approve") {
    await db
      .update(proofs)
      .set({ spotCheckStatus: "approved" })
      .where(eq(proofs.id, id));
  } else {
    await db
      .update(proofs)
      .set({
        spotCheckStatus: "rejected",
        trustWeight: 0,
        purgedAt: new Date(),
      })
      .where(eq(proofs.id, id));
    await adjustTrust(proof.userId, CONFIG.trust.spotCheckRejectDelta);
  }

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: `proof.spot_check.${decision}`,
    targetType: "proof",
    targetId: id,
    meta: JSON.stringify({ notes: notes || null, userId: proof.userId }),
  });

  revalidatePath("/admin/moderation");
}

export async function resolveReport(formData: FormData): Promise<void> {
  const user = await requireMod();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "resolved");
  if (!id) throw new Error("Missing report id");

  const db = getDb();
  await db
    .update(reports)
    .set({
      status: status === "dismissed" ? "dismissed" : "resolved",
      resolvedAt: new Date(),
    })
    .where(eq(reports.id, id));

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "report.resolve",
    targetType: "report",
    targetId: id,
    meta: JSON.stringify({ status }),
  });

  revalidatePath("/admin/moderation");
}

export async function reviewProposal(formData: FormData): Promise<void> {
  const user = await requireMod();
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  if (!id || (decision !== "approve" && decision !== "reject")) {
    throw new Error("Invalid proposal decision");
  }

  const db = getDb();
  const [prop] = await db
    .select()
    .from(taskProposals)
    .where(eq(taskProposals.id, id))
    .limit(1);
  if (!prop) throw new Error("Proposal not found");

  if (decision === "reject") {
    await db
      .update(taskProposals)
      .set({
        status: "rejected",
        reviewNotes: notes || null,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      })
      .where(eq(taskProposals.id, id));
  } else {
    const slugBase =
      prop.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48) || "proposal";
    const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;

    // Create as draft — admin still must complete 4-checklist on /admin/tasks
    await db.insert(tasks).values({
      slug,
      title: prop.title,
      summary: prop.summary,
      platform: prop.platform,
      deepLink: prop.deepLink,
      status: "draft",
      createdBy: user.id,
      pool: "daily",
    });

    await db
      .update(taskProposals)
      .set({
        status: "approved",
        reviewNotes: notes || "Promoted to draft task — complete checklist to approve",
        reviewedBy: user.id,
        reviewedAt: new Date(),
      })
      .where(eq(taskProposals.id, id));
  }

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: `proposal.${decision}`,
    targetType: "task_proposal",
    targetId: id,
    meta: JSON.stringify({ notes: notes || null }),
  });

  revalidatePath("/admin/moderation");
  revalidatePath("/admin/tasks");
}

export async function addBannedKeyword(formData: FormData): Promise<void> {
  const user = await requireMod();
  const keyword = String(formData.get("keyword") ?? "").trim().toLowerCase();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!keyword) throw new Error("Keyword required");

  const db = getDb();
  const [existing] = await db
    .select()
    .from(bannedKeywords)
    .where(eq(bannedKeywords.keyword, keyword))
    .limit(1);
  if (!existing) {
    await db.insert(bannedKeywords).values({ keyword, reason: reason || null });
  }

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "banned_keyword.add",
    targetType: "banned_keyword",
    targetId: keyword,
  });

  revalidatePath("/admin/moderation");
}

export async function removeBannedKeyword(formData: FormData): Promise<void> {
  const user = await requireMod();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");

  const db = getDb();
  await db.delete(bannedKeywords).where(eq(bannedKeywords.id, id));

  await db.insert(auditLog).values({
    actorUserId: user.id,
    action: "banned_keyword.remove",
    targetType: "banned_keyword",
    targetId: id,
  });

  revalidatePath("/admin/moderation");
}
