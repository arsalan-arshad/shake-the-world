import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OrbsClient } from "./OrbsClient";
import styles from "./orbs.module.css";

export const metadata = {
  title: "Orbs · Shake the World",
  description: "Attention orbs, login streaks, and daily missions.",
};

export default async function OrbsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in?callbackUrl=/orbs");
  }
  return (
    <main className={styles.wrap}>
      <OrbsClient />
    </main>
  );
}
