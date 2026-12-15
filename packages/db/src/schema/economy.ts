import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { cities, seasons } from "./world";

/** Append-only orb ledger. Balances updated in the same transaction. */
export const orbLedger = pgTable("orb_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  refType: text("ref_type"),
  refId: text("ref_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Append-only fame ledger. */
export const fameEvents = pgTable("fame_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  seasonId: uuid("season_id").references(() => seasons.id),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  refType: text("ref_type"),
  refId: text("ref_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const spotlights = pgTable("spotlights", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const fanWall = pgTable("fan_wall", {
  id: uuid("id").defaultRandom().primaryKey(),
  spotlightId: uuid("spotlight_id")
    .notNull()
    .references(() => spotlights.id, { onDelete: "cascade" }),
  fromUserId: text("from_user_id").references(() => users.id),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const heists = pgTable("heists", {
  id: uuid("id").defaultRandom().primaryKey(),
  spotlightId: uuid("spotlight_id").references(() => spotlights.id),
  challengerUserId: text("challenger_user_id").references(() => users.id),
  challengerCityId: uuid("challenger_city_id").references(() => cities.id),
  status: text("status").notNull().default("open"),
  seed: text("seed"),
  score: integer("score"),
  winnerUserId: text("winner_user_id").references(() => users.id),
  inputLog: text("input_log"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const raids = pgTable("raids", {
  id: uuid("id").defaultRandom().primaryKey(),
  seasonId: uuid("season_id").references(() => seasons.id),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("scheduled"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  winnerTeam: text("winner_team"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** In-game Heroes vs Villains actions (attack / defend / boost). */
export const raidActions = pgTable("raid_actions", {
  id: uuid("id").defaultRandom().primaryKey(),
  raidId: uuid("raid_id")
    .notNull()
    .references(() => raids.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  team: text("team").notNull(),
  kind: text("kind").notNull(),
  power: integer("power").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const realWorldTargets = pgTable("real_world_targets", {
  id: uuid("id").defaultRandom().primaryKey(),
  handle: text("handle").notNull(),
  platform: text("platform").notNull(),
  displayName: text("display_name").notNull(),
  approved: boolean("approved").notNull().default(false),
  approvedBy: text("approved_by").references(() => users.id),
  cooldownUntil: timestamp("cooldown_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const realWorldNominations = pgTable("real_world_nominations", {
  id: uuid("id").defaultRandom().primaryKey(),
  nominatorUserId: text("nominator_user_id").references(() => users.id),
  handle: text("handle").notNull(),
  platform: text("platform").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const raidRounds = pgTable("raid_rounds", {
  id: uuid("id").defaultRandom().primaryKey(),
  raidId: uuid("raid_id")
    .notNull()
    .references(() => raids.id, { onDelete: "cascade" }),
  targetId: uuid("target_id").references(() => realWorldTargets.id),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const followerSnapshots = pgTable("follower_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  targetId: uuid("target_id")
    .notNull()
    .references(() => realWorldTargets.id, { onDelete: "cascade" }),
  count: integer("count").notNull(),
  recordedBy: text("recorded_by").references(() => users.id),
  recordedAt: timestamp("recorded_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
