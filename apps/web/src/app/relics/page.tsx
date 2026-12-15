import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { RelicsClient } from "./RelicsClient";
import styles from "./relics.module.css";

export const dynamic = "force-dynamic";

export default async function RelicsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/relics");
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Keepsakes</p>
      <h1 className={styles.title}>Relics</h1>
      <p className={styles.sub}>
        After a Big Bang, every Mega participant keeps exactly one relic from
        the archived season.
      </p>
      <RelicsClient />
    </main>
  );
}
