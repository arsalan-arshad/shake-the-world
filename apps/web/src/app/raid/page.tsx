import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { RaidClient } from "./RaidClient";
import styles from "./raid.module.css";

export const dynamic = "force-dynamic";

export default async function RaidPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/raid");
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Unfollow Raid</p>
      <h1 className={styles.title}>Counter Shake</h1>
      <p className={styles.sub}>
        Admin-approved celebs and brands only. You act by hand — deep links,
        never bots or passwords. Follower deltas are indicative, not proof of
        attribution.
      </p>
      <RaidClient />
    </main>
  );
}
