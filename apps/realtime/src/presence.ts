import type { Redis } from "ioredis";
import { REDIS_PREFIX, type PresenceJoin } from "@stw/shared";

const PRESENCE_TTL_SEC = 45;
const ONLINE_SET = `${REDIS_PREFIX}:presence:online`;
const CITY_HASH = `${REDIS_PREFIX}:presence:by_city`;

function socketKey(socketId: string) {
  return `${REDIS_PREFIX}:presence:sock:${socketId}`;
}

export type PresenceState = {
  online: number;
  byCity: Record<string, number>;
};

export async function joinPresence(
  redis: Redis,
  socketId: string,
  join: PresenceJoin,
): Promise<PresenceState> {
  const key = socketKey(socketId);
  const prev = await redis.hgetall(key);
  const prevCity = prev.cityId;

  const pipe = redis.pipeline();
  pipe.hset(key, {
    userId: join.userId ?? "",
    cityId: join.cityId ?? "",
    handle: join.handle ?? "",
    joinedAt: String(Date.now()),
  });
  pipe.expire(key, PRESENCE_TTL_SEC);
  pipe.sadd(ONLINE_SET, socketId);
  pipe.expire(ONLINE_SET, PRESENCE_TTL_SEC * 4);

  if (prevCity && prevCity !== join.cityId) {
    pipe.hincrby(CITY_HASH, prevCity, -1);
  }
  if (join.cityId && join.cityId !== prevCity) {
    pipe.hincrby(CITY_HASH, join.cityId, 1);
  }
  await pipe.exec();

  // Clamp city counters at 0
  if (prevCity) {
    const v = Number(await redis.hget(CITY_HASH, prevCity));
    if (Number.isFinite(v) && v < 0) await redis.hset(CITY_HASH, prevCity, "0");
  }

  return readPresence(redis);
}

export async function heartbeatPresence(redis: Redis, socketId: string) {
  const key = socketKey(socketId);
  const exists = await redis.exists(key);
  if (!exists) return;
  await redis.expire(key, PRESENCE_TTL_SEC);
  await redis.expire(ONLINE_SET, PRESENCE_TTL_SEC * 4);
}

export async function leavePresence(
  redis: Redis,
  socketId: string,
): Promise<PresenceState> {
  const key = socketKey(socketId);
  const prev = await redis.hgetall(key);
  const pipe = redis.pipeline();
  pipe.del(key);
  pipe.srem(ONLINE_SET, socketId);
  if (prev.cityId) {
    pipe.hincrby(CITY_HASH, prev.cityId, -1);
  }
  await pipe.exec();

  if (prev.cityId) {
    const v = Number(await redis.hget(CITY_HASH, prev.cityId));
    if (Number.isFinite(v) && v < 0) await redis.hset(CITY_HASH, prev.cityId, "0");
  }

  return readPresence(redis);
}

export async function readPresence(redis: Redis): Promise<PresenceState> {
  const [members, cityHash] = await Promise.all([
    redis.smembers(ONLINE_SET),
    redis.hgetall(CITY_HASH),
  ]);

  // Prune dead sockets (TTL expired keys)
  const alive: string[] = [];
  if (members.length) {
    const pipe = redis.pipeline();
    for (const id of members) pipe.exists(socketKey(id));
    const results = await pipe.exec();
    results?.forEach((res, i) => {
      const ok = res?.[1] === 1;
      const id = members[i]!;
      if (ok) alive.push(id);
      else void redis.srem(ONLINE_SET, id);
    });
  }

  const byCity: Record<string, number> = {};
  for (const [cityId, raw] of Object.entries(cityHash)) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) byCity[cityId] = n;
  }

  return { online: alive.length, byCity };
}
