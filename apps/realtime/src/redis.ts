import { Redis } from "ioredis";

export function createRedis(url = process.env.REDIS_URL) {
  if (!url) {
    throw new Error("REDIS_URL is required for realtime");
  }
  return new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}
