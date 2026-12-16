import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

export const taskStatusEnum = pgEnum("task_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "retired",
]);

export const taskPlatformEnum = pgEnum("task_platform", [
  "instagram",
  "tiktok",
  "x",
  "other",
]);

/**
 * Curated task pool. approved requires all four chk_* + approved_by (DB check).
 */
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    platform: taskPlatformEnum("platform").notNull(),
    deepLink: text("deep_link").notNull(),
    status: taskStatusEnum("status").notNull().default("draft"),
    /** Four-point harmless checklist */
    chkOnlineOnly: boolean("chk_online_only").notNull().default(false),
    chkNoPhysicalHarm: boolean("chk_no_physical_harm").notNull().default(false),
    chkNoCredentials: boolean("chk_no_credentials").notNull().default(false),
    chkAdminReviewed: boolean("chk_admin_reviewed").notNull().default(false),
    approvedBy: text("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => users.id),
    pool: text("pool").notNull().default("daily"), // daily | aftershock | dare | mega
    weight: integer("weight").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "tasks_approved_requires_checklist",
      sql`${t.status} <> 'approved' OR (
        ${t.chkOnlineOnly} = true AND
        ${t.chkNoPhysicalHarm} = true AND
        ${t.chkNoCredentials} = true AND
        ${t.chkAdminReviewed} = true AND
        ${t.approvedBy} IS NOT NULL
      )`,
    ),
  ],
);

export const taskProposals = pgTable("task_proposals", {
  id: uuid("id").defaultRandom().primaryKey(),
  proposerUserId: text("proposer_user_id").references(() => users.id),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  platform: taskPlatformEnum("platform").notNull(),
  deepLink: text("deep_link").notNull(),
  status: text("status").notNull().default("pending"),
  /** Set when a banned keyword auto-flags the proposal. */
  flaggedKeyword: text("flagged_keyword"),
  reviewNotes: text("review_notes"),
  reviewedBy: text("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
