import { auth, signIn } from "@/auth";
import { redirect } from "next/navigation";
import styles from "./sign-in.module.css";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl ?? "/";

  if (session?.user) {
    // New players must pass the 13+ gate before play routes.
    const ageOk = Boolean(
      (session.user as { ageGateOk?: boolean }).ageGateOk,
    );
    if (!ageOk && callbackUrl !== "/age-gate") {
      redirect(
        `/age-gate?callbackUrl=${encodeURIComponent(callbackUrl)}`,
      );
    }
    redirect(callbackUrl);
  }

  const googleReady = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );
  const resendReady = Boolean(process.env.AUTH_RESEND_KEY);

  return (
    <main className={styles.wrap}>
      <h1 className={styles.title}>Sign in</h1>
      <p className={styles.sub}>
        Shake the World uses Google or a magic link. No social passwords are
        ever stored.
      </p>

      {!googleReady && !resendReady ? (
        <p className={styles.warn}>
          Auth providers are not configured yet. Set{" "}
          <code>AUTH_GOOGLE_ID</code> / <code>AUTH_GOOGLE_SECRET</code> and/or{" "}
          <code>AUTH_RESEND_KEY</code> on Railway (or local <code>.env</code>).
        </p>
      ) : null}

      {googleReady ? (
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: callbackUrl });
          }}
        >
          <button className={styles.primary} type="submit">
            Continue with Google
          </button>
        </form>
      ) : null}

      {resendReady ? (
        <form
          className={styles.emailForm}
          action={async (formData) => {
            "use server";
            const email = String(formData.get("email") ?? "");
            await signIn("resend", { email, redirectTo: callbackUrl });
          }}
        >
          <label className={styles.label}>
            Email
            <input
              className={styles.input}
              type="email"
              name="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <button className={styles.secondary} type="submit">
            Email magic link
          </button>
        </form>
      ) : null}
    </main>
  );
}
