import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { cities, seasons } from "./world";
import { rounds, shakes } from "./rounds";

export const bosses = pgTable(
  "bosses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id").references(() => seasons.id),
    name: text("name").notNull().default("The Algorithm"),
    hp: integer("hp").notNull(),
    maxHp: integer("max_hp").notNull(),
    /** active | defeated | escaped */
    status: text("status").notNull().default("active"),
    weekKey: text("week_key").notNull(),
    weekIndex: integer("week_index").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("bosses_week_key_uidx").on(t.weekKey)],
);

export const bossHits = pgTable("boss_hits", {
  id: uuid("id").defaultRandom().primaryKey(),
  bossId: uuid("boss_id")
    .notNull()
    .references(() => bosses.id, { onDelete: "cascade" }),
  shakeId: uuid("shake_id").references(() => shakes.id, {
    onDelete: "set null",
  }),
  roundId: uuid("round_id").references(() => rounds.id, {
    onDelete: "set null",
  }),
  userId: text("user_id").references(() => users.id),
  damage: integer("damage").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const slopZones = pgTable("slop_zones", {
  id: uuid("id").defaultRandom().primaryKey(),
  cityId: uuid("city_id").references(() => cities.id),
  bossId: uuid("boss_id").references(() => bosses.id, {
    onDelete: "set null",
  }),
  orbEarnPenalty: doublePrecision("orb_earn_penalty").notNull().default(0.2),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  clearedAt: timestamp("cleared_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const worldDares = pgTable("world_dares", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  cosmeticKey: text("cosmetic_key"),
  /** potato | pink_sky | hats */
  skinKey: text("skin_key"),
  goalTarget: integer("goal_target").notNull().default(10),
  rewardItemSlug: text("reward_item_slug"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const avatarItems = pgTable("avatar_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const userItems = pgTable(
  "user_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    itemId: uuid("item_id")
      .notNull()
      .references(() => avatarItems.id),
    equipped: boolean("equipped").notNull().default(false),
    acquiredAt: timestamp("acquired_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("user_items_user_item_uidx").on(t.userId, t.itemId)],
);

/** One injection / run of a World Dare into a daily round. */
export const dareRuns = pgTable("dare_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  dareId: uuid("dare_id")
    .notNull()
    .references(() => worldDares.id, { onDelete: "cascade" }),
  roundId: uuid("round_id").references(() => rounds.id, {
    onDelete: "set null",
  }),
  taskId: uuid("task_id"),
  /** open | won | expired */
  status: text("status").notNull().default("open"),
  progress: integer("progress").notNull().default(0),
  skinEndsAt: timestamp("skin_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Exactly-once dare collectible grants. */
export const dareGrants = pgTable(
  "dare_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    dareRunId: uuid("dare_run_id")
      .notNull()
      .references(() => dareRuns.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    itemId: uuid("item_id").references(() => avatarItems.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("dare_grants_run_user_uidx").on(t.dareRunId, t.userId),
  ],
);

export const relics = pgTable(
  "relics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Season that ended / produced the relic (archived season). */
    seasonId: uuid("season_id").references(() => seasons.id),
    userId: text("user_id").references(() => users.id),
    slug: text("slug").notNull(),
    meta: text("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("relics_season_user_uidx").on(t.seasonId, t.userId)],
);

/** Idempotent season rollover ledger (re-run safe). */
export const seasonRollovers = pgTable(
  "season_rollovers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fromSeasonId: uuid("from_season_id")
      .notNull()
      .references(() => seasons.id),
    toSeasonId: uuid("to_season_id").references(() => seasons.id),
    roundId: uuid("round_id"),
    magnitude: doublePrecision("magnitude").notNull(),
    bigBang: boolean("big_bang").notNull().default(false),
    planetSeed: text("planet_seed"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("season_rollovers_from_uidx").on(t.fromSeasonId)],
);

export const friends = pgTable(
  "friends",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    friendUserId: text("friend_user_id")
      .notNull()
      .references(() => users.id),
    /** pending | accepted | declined */
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("friends_pair_uidx").on(t.userId, t.friendUserId),
  ],
);

export const invites = pgTable("invites", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  createdBy: text("created_by").references(() => users.id),
  usesLeft: integer("uses_left").notNull().default(1),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Tracks invite redemptions for weekly creator caps. */
export const inviteRedemptions = pgTable(
  "invite_redemptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inviteId: uuid("invite_id")
      .notNull()
      .references(() => invites.id, { onDelete: "cascade" }),
    redeemerUserId: text("redeemer_user_id")
      .notNull()
      .references(() => users.id),
    weekKey: text("week_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("invite_redemptions_redeemer_uidx").on(t.redeemerUserId),
  ],
);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
