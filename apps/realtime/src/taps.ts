import type { Redis } from "ioredis";
import { REDIS_PREFIX, type TapKind } from "@stw/shared";

const WINDOW_SEC = 5;

function counterKey(kind: TapKind, bucket: number) {
  return `${REDIS_PREFIX}:taps:${kind}:${bucket}`;
}

export async function recordTap(redis: Redis, kind: TapKind) {
  const bucket = Math.floor(Date.now() / 1000);
  const key = counterKey(kind, bucket);
  const totalKey = `${REDIS_PREFIX}:taps:total:${kind}`;
  const pipe = redis.pipeline();
  pipe.incr(key);
  pipe.expire(key, WINDOW_SEC + 2);
  pipe.incr(totalKey);
  await pipe.exec();
}

export async function readTapStats(redis: Redis) {
  const now = Math.floor(Date.now() / 1000);
  const buckets = Array.from({ length: WINDOW_SEC }, (_, i) => now - i);

  const pipe = redis.pipeline();
  for (const b of buckets) {
    pipe.get(counterKey("defend", b));
    pipe.get(counterKey("support", b));
  }
  pipe.get(`${REDIS_PREFIX}:taps:total:defend`);
  pipe.get(`${REDIS_PREFIX}:taps:total:support`);
  const results = await pipe.exec();

  let recentDefend = 0;
  let recentSupport = 0;
  for (let i = 0; i < buckets.length; i++) {
    recentDefend += Number(results?.[i * 2]?.[1] ?? 0);
    recentSupport += Number(results?.[i * 2 + 1]?.[1] ?? 0);
  }
  const base = buckets.length * 2;
  const defend = Number(results?.[base]?.[1] ?? 0);
  const support = Number(results?.[base + 1]?.[1] ?? 0);

  return { defend, support, recentDefend, recentSupport };
}
