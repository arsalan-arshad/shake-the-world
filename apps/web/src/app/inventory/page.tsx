import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { InventoryClient } from "./InventoryClient";
import styles from "./inventory.module.css";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/inventory");
  }

  return (
    <main className={styles.wrap}>
      <p className={styles.kicker}>Collectibles</p>
      <h1 className={styles.title}>Inventory</h1>
      <p className={styles.sub}>
        World Dare rewards and cosmetics. Equip one item per kind — planet
        instances read equipped flags (no heavy assets).
      </p>
      <InventoryClient />
    </main>
  );
}
