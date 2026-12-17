import * as Sentry from "@sentry/node";

let enabled = false;

/** Env-gated Sentry for the BullMQ worker. No-op without SENTRY_DSN. */
export function initWorkerSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || enabled) return;

  Sentry.init({
    dsn,
    environment:
      process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.05),
    initialScope: {
      tags: { service: "worker" },
    },
  });
  enabled = true;
}

export async function captureWorkerFatal(err: unknown): Promise<void> {
  if (!enabled) return;
  Sentry.captureException(err);
  await Sentry.close(2_000);
}
