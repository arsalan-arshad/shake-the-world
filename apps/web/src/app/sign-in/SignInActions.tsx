"use client";

import { AnalyticsEvents, track } from "@/lib/analytics";
import styles from "./sign-in.module.css";

/** Client submit buttons so we can fire PostHog before the server action. */
export function GoogleSignInButton() {
  return (
    <button
      className={styles.primary}
      type="submit"
      onClick={() => track(AnalyticsEvents.signIn, { provider: "google" })}
    >
      Continue with Google
    </button>
  );
}

export function MagicLinkSignInButton() {
  return (
    <button
      className={styles.secondary}
      type="submit"
      onClick={() => track(AnalyticsEvents.signIn, { provider: "resend" })}
    >
      Email magic link
    </button>
  );
}
