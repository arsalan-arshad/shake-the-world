/** Browser CSP for Next.js, R3F/three, Sentry, PostHog, Socket.io, and Cloudflare Web Analytics. */
export function contentSecurityPolicy(): string {
  const realtimeHttp = [
    "https://ws.arsalandev.studio",
    "http://localhost:4001",
    "http://127.0.0.1:4001",
  ];
  const realtimeWs = [
    "wss://ws.arsalandev.studio",
    "ws://localhost:4001",
    "ws://127.0.0.1:4001",
  ];
  const sentry = [
    "https://*.sentry.io",
    "https://*.ingest.sentry.io",
    "https://*.ingest.us.sentry.io",
    "https://*.ingest.de.sentry.io",
    "https://browser.sentry-cdn.com",
  ];
  const posthog = [
    "https://*.posthog.com",
    "https://us.i.posthog.com",
    "https://us-assets.i.posthog.com",
    "https://eu.i.posthog.com",
    "https://eu-assets.i.posthog.com",
  ];
  const cloudflareInsights = [
    "https://static.cloudflareinsights.com",
    "https://cloudflareinsights.com",
  ];

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'unsafe-eval'",
      ...sentry,
      ...posthog,
      ...cloudflareInsights,
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...realtimeHttp,
      ...realtimeWs,
      ...sentry,
      ...posthog,
      ...cloudflareInsights,
      "https:",
    ],
    "worker-src": ["'self'", "blob:"],
    "media-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };

  return Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(" ")}`)
    .join("; ");
}
