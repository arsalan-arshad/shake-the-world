import {
  boolean,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { cities } from "./world";
import { tasks } from "./tasks";

export const roundStatusEnum = pgEnum("round_status", [
  "scheduled",
  "voting",
  "countdown",
  "shake",
  "proof",
  "compute",
  "reveal",
  "aftershocks",
  "settled",
]);

export const rounds = pgTable("rounds", {
  id: uuid("id").defaultRandom().primaryKey(),
  dayKey: text("day_key").notNull().unique(),
  status: roundStatusEnum("status").notNull().default("scheduled"),
  winningOptionId: uuid("winning_option_id"),
  magnitude: doublePrecision("magnitude"),
  epicenterCityId: uuid("epicenter_city_id").references(() => cities.id),
  title: text("title"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  votingStartsAt: timestamp("voting_starts_at", { withTimezone: true }),
  shakeStartsAt: timestamp("shake_starts_at", { withTimezone: true }),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const roundOptions = pgTable("round_options", {
  id: uuid("id").defaultRandom().primaryKey(),
  roundId: uuid("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => tasks.id),
  sortOrder: integer("sort_order").notNull().default(0),
  voteCount: integer("vote_count").notNull().default(0),
  swingWeight: doublePrecision("swing_weight").notNull().default(0),
});

export const votes = pgTable(
  "votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roundId: uuid("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => roundOptions.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("votes_round_user_uidx").on(t.roundId, t.userId)],
);

export const swings = pgTable("swings", {
  id: uuid("id").defaultRandom().primaryKey(),
  roundId: uuid("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  optionId: uuid("option_id")
    .notNull()
    .references(() => roundOptions.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  orbsSpent: integer("orbs_spent").notNull(),
  weight: doublePrecision("weight").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const participations = pgTable(
  "participations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roundId: uuid("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    cityId: uuid("city_id").references(() => cities.id),
    didItAt: timestamp("did_it_at", { withTimezone: true }),
    lateJoin: boolean("late_join").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("participations_round_user_uidx").on(t.roundId, t.userId)],
);

export const shakes = pgTable("shakes", {
  id: uuid("id").defaultRandom().primaryKey(),
  roundId: uuid("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  magnitude: doublePrecision("magnitude").notNull(),
  impact: doublePrecision("impact").notNull().default(0),
  pEff: doublePrecision("p_eff").notNull().default(0),
  epicenterCityId: uuid("epicenter_city_id").references(() => cities.id),
  revealedAt: timestamp("revealed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const aftershocks = pgTable("aftershocks", {
  id: uuid("id").defaultRandom().primaryKey(),
  parentShakeId: uuid("parent_shake_id")
    .notNull()
    .references(() => shakes.id, { onDelete: "cascade" }),
  taskId: uuid("task_id").references(() => tasks.id),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  magnitudeBonus: doublePrecision("magnitude_bonus").notNull().default(0),
  /** scheduled → active → settled */
  status: text("status").notNull().default("scheduled"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** One completion per user per aftershock slot (honour/link follow-up). */
export const aftershockCompletions = pgTable(
  "aftershock_completions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    aftershockId: uuid("aftershock_id")
      .notNull()
      .references(() => aftershocks.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    kind: text("kind").notNull().default("honour"),
    trustWeight: doublePrecision("trust_weight").notNull().default(0.5),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("aftershock_completions_user_uidx").on(t.aftershockId, t.userId),
  ],
);

export const proofs = pgTable("proofs", {
  id: uuid("id").defaultRandom().primaryKey(),
  roundId: uuid("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  kind: text("kind").notNull(),
  storageKey: text("storage_key"),
  linkUrl: text("link_url"),
  sha256: text("sha256"),
  phash: text("phash"),
  trustWeight: doublePrecision("trust_weight").notNull().default(1),
  late: boolean("late").notNull().default(false),
  spotCheckStatus: text("spot_check_status").default("none"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  purgedAt: timestamp("purged_at", { withTimezone: true }),
});
