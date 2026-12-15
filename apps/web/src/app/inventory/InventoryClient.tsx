"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./inventory.module.css";

type Item = {
  itemId: string;
  slug: string;
  name: string;
  kind: string;
  equipped: boolean;
};

export function InventoryClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/inventory");
    if (!res.ok) {
      setError("Could not load inventory");
      return;
    }
    const data = await res.json();
    setItems(data.items ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function toggle(itemId: string, equipped: boolean) {
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ itemId, equipped: !equipped }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Equip failed");
      return;
    }
    void refresh();
  }

  return (
    <div>
      {items.length === 0 ? (
        <p className={styles.muted}>
          Empty — clear a World Dare goal to earn a collectible.
        </p>
      ) : (
        items.map((it) => (
          <div key={it.itemId} className={styles.row}>
            <span>
              {it.name} · {it.kind} · {it.slug}
              {it.equipped ? " · equipped" : ""}
            </span>
            <button
              className={styles.btn}
              type="button"
              onClick={() => void toggle(it.itemId, it.equipped)}
            >
              {it.equipped ? "Unequip" : "Equip"}
            </button>
          </div>
        ))
      )}
      {error ? <p className={styles.muted}>{error}</p> : null}
      <nav className={styles.links}>
        <Link href="/boss">Boss</Link>
        <Link href="/">Home</Link>
      </nav>
    </div>
  );
}
