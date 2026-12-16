import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FriendsClient } from "./FriendsClient";
import styles from "../shake/shake.module.css";

export default async function FriendsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in?callbackUrl=/friends");
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Social</p>
      <h1 className={styles.title}>Friends & Fade Away</h1>
      <p className={styles.sub}>
        Invite friends, accept requests, and revive ghosts. Ghosts can still
        shake — they cannot raid or boost until revived.
      </p>
      <FriendsClient />
    </main>
  );
}
