import { Redis } from "ioredis";

let client: Redis | null = null;

/** Lazy Redis for rate limits (optional locally — limits noop without REDIS_URL). */
export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!client) {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
    });
    client.on("error", (err) => {
      console.warn("[redis]", err.message);
    });
  }
  return client;
}
