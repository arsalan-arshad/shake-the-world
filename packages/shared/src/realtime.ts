import { z } from "zod";

/** Redis key prefix: stw:<domain>:<id>:<field> */
export const REDIS_PREFIX = "stw" as const;

export const PresenceJoinSchema = z.object({
  userId: z.string().min(1).optional(),
  cityId: z.string().uuid().optional(),
  handle: z.string().max(64).optional(),
});

export type PresenceJoin = z.infer<typeof PresenceJoinSchema>;

export const TapKindSchema = z.enum(["defend", "support"]);
export type TapKind = z.infer<typeof TapKindSchema>;

export const TapEventSchema = z.object({
  kind: TapKindSchema,
  cityId: z.string().uuid().optional(),
  targetUserId: z.string().optional(),
  heistId: z.string().uuid().optional(),
  raidId: z.string().uuid().optional(),
});

export type TapEvent = z.infer<typeof TapEventSchema>;

export type WorldSnapshot = {
  serverTime: number;
  presence: {
    online: number;
    byCity: Record<string, number>;
  };
  taps: {
    defend: number;
    support: number;
    /** Rolling window counters (last ~5s buckets summed). */
    recentDefend: number;
    recentSupport: number;
  };
  round: {
    id: string | null;
    status: string | null;
    dayKey: string | null;
  };
};

/** Client → server */
export const CLIENT_EVENTS = {
  presenceJoin: "presence:join",
  presenceLeave: "presence:leave",
  tap: "tap",
  ping: "client:ping",
} as const;

/** Server → client */
export const SERVER_EVENTS = {
  hello: "server:hello",
  snapshot: "world:snapshot",
  presenceUpdate: "presence:update",
  tapFanout: "tap:fanout",
  quakeReveal: "quake:reveal",
  spotlightAwarded: "spotlight:awarded",
  pong: "server:pong",
  error: "server:error",
} as const;

export const STW_EVENTS_CHANNEL = "stw:events";

export type StwBusEvent =
  | { type: "round.status"; roundId: string; status: string; dayKey?: string }
  | { type: "tap"; payload: TapEvent & { userId?: string; at: number } }
  | { type: "presence.delta"; online: number }
  | { type: "quake.reveal"; payload: import("./magnitude.js").QuakeFxPayload }
  | {
      type: "spotlight.awarded";
      userId: string;
      roundId: string;
      reason: string;
      endsAt: string;
    };
