import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { userAgeGateOk } from "@/lib/age-gate";
import { getDb } from "@/lib/db";
import { rounds } from "@stw/db";
import { desc, sql } from "drizzle-orm";
import { ShakeClient } from "./ShakeClient";
import styles from "./shake.module.css";

export const dynamic = "force-dynamic";

export default async function ShakePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/shake");
  }
  if (session.user.id && !(await userAgeGateOk(session.user.id))) {
    redirect("/age-gate?callbackUrl=/shake");
  }

  const db = getDb();
  const [active] = await db
    .select()
    .from(rounds)
    .where(sql`${rounds.status} in ('shake', 'proof', 'countdown', 'voting')`)
    .orderBy(desc(rounds.scheduledAt))
    .limit(1);

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Shake Hour</p>
      <h1 className={styles.title}>Do it by hand</h1>
      <p className={styles.sub}>
        Deep links only — the game never bots, scrapes, or stores social
        passwords. Submit proof when you&apos;re done.
      </p>
      <ShakeClient
        initialRoundId={active?.id ?? null}
        userEmail={session.user.email ?? null}
      />
    </main>
  );
}
