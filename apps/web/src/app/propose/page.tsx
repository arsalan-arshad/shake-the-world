import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ProposeClient } from "./ProposeClient";
import styles from "../shake/shake.module.css";

export default async function ProposePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in?callbackUrl=/propose");
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Curation</p>
      <h1 className={styles.title}>Propose a task</h1>
      <p className={styles.sub}>
        Player ideas go to the admin queue. Banned keywords auto-flag proposals
        before review. Approved proposals become draft tasks — admins still
        complete the four-point checklist.
      </p>
      <ProposeClient />
    </main>
  );
}
