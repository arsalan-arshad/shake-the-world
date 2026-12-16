import { RevealClient } from "./RevealClient";

export const dynamic = "force-dynamic";

/**
 * Client-only shell — avoids SSR getDb() crashes when DATABASE_URL is
 * briefly unavailable (live /reveal 500). RevealClient polls APIs instead.
 */
export default function RevealPage() {
  return <RevealClient initialRoundId={null} />;
}
