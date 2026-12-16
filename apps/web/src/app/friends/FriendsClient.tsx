"use client";

import { useCallback, useEffect, useState } from "react";
import { ShareCardButton } from "@/components/ShareCardButton";
import styles from "../shake/shake.module.css";

type FriendsPayload = {
  friends: Array<{
    id: string;
    status: string;
    direction: string;
    user: {
      id: string;
      handle?: string | null;
      name?: string | null;
      isGhost?: boolean;
      fame?: number;
    };
  }>;
  ghosts: Array<{
    id: string;
    handle: string | null;
    name: string | null;
    fame: number;
  }>;
  config: { selfReviveOrbCost: number };
};

type GhostPayload = {
  me: {
    isGhost: boolean;
    fame: number;
    orbBalance: number;
    trustScore: number;
  } | null;
  config: { selfReviveOrbCost: number };
};

type InvitesPayload = {
  invites: Array<{ code: string; usesLeft: number }>;
  config: { creatorReward: number; redeemReward: number; weeklyCap: number };
};

export function FriendsClient() {
  const [friends, setFriends] = useState<FriendsPayload | null>(null);
  const [ghost, setGhost] = useState<GhostPayload | null>(null);
  const [invites, setInvites] = useState<InvitesPayload | null>(null);
  const [to, setTo] = useState("");
  const [redeem, setRedeem] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [f, g, i] = await Promise.all([
      fetch("/api/friends"),
      fetch("/api/me/ghost"),
      fetch("/api/invites"),
    ]);
    if (f.ok) setFriends(await f.json());
    if (g.ok) setGhost(await g.json());
    if (i.ok) setInvites(await i.json());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function requestFriend() {
    setBusy(true);
    setError(null);
    setMsg(null);
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Request failed");
      return;
    }
    setMsg("Friend request sent");
    setTo("");
    void refresh();
  }

  async function respond(id: string, action: "accept" | "decline") {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/friends/${id}/respond`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Respond failed");
      return;
    }
    setMsg(action === "accept" ? "Friend accepted" : "Request declined");
    void refresh();
  }

  async function revive(friendUserId: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/friends/revive", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ friendUserId }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Revive failed");
      return;
    }
    setMsg("Friend revived from Fade Away");
    void refresh();
  }

  async function selfRevive() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/me/ghost", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Self-revive failed");
      return;
    }
    setMsg(`Self-revived (−${body.orbsSpent} orbs)`);
    void refresh();
  }

  async function createInvite() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ uses: 3 }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Invite failed");
      return;
    }
    setMsg(`Invite code ${body.invite?.code}`);
    void refresh();
  }

  async function redeemInvite() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/invites/redeem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: redeem }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Redeem failed");
      return;
    }
    setMsg(`Redeemed — +${body.orbs} orbs`);
    setRedeem("");
    void refresh();
  }

  const me = ghost?.me;

  return (
    <div className={styles.card}>
      <section className={styles.card} style={{ background: "transparent" }}>
        <h2 style={{ margin: 0 }}>Your state</h2>
        {me ? (
          <p className={styles.meta}>
            {me.isGhost ? "Ghost (Fade Away)" : "Alive"} · fame {me.fame} · orbs{" "}
            {me.orbBalance} · trust {me.trustScore.toFixed(2)}
          </p>
        ) : (
          <p className={styles.meta}>Loading…</p>
        )}
        {me?.isGhost ? (
          <button
            className={styles.btn}
            type="button"
            disabled={busy}
            onClick={() => void selfRevive()}
          >
            Self-revive (−{ghost?.config.selfReviveOrbCost ?? 25} orbs)
          </button>
        ) : null}
        <ShareCardButton kind="revive" label="Share revive card" />
      </section>

      <section>
        <h2 style={{ margin: "0 0 0.5rem" }}>Friend request</h2>
        <div className={styles.actions}>
          <input
            className={styles.input}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="Handle or user id"
            disabled={busy}
          />
          <button
            className={styles.btn}
            type="button"
            disabled={busy || !to.trim()}
            onClick={() => void requestFriend()}
          >
            Send
          </button>
        </div>
      </section>

      <section>
        <h2 style={{ margin: "0 0 0.5rem" }}>Friends</h2>
        <ul className={styles.stats}>
          {(friends?.friends ?? []).map((f) => (
            <li key={f.id}>
              {f.user.handle ?? f.user.name ?? f.user.id.slice(0, 8)} —{" "}
              {f.status}
              {f.user.isGhost ? " · ghost" : ""}
              {f.status === "pending" && f.direction === "incoming" ? (
                <>
                  {" "}
                  <button
                    className={styles.btnGhost}
                    type="button"
                    disabled={busy}
                    onClick={() => void respond(f.id, "accept")}
                  >
                    Accept
                  </button>
                  <button
                    className={styles.btnGhost}
                    type="button"
                    disabled={busy}
                    onClick={() => void respond(f.id, "decline")}
                  >
                    Decline
                  </button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 style={{ margin: "0 0 0.5rem" }}>Ghosts you can revive</h2>
        {(friends?.ghosts ?? []).length === 0 ? (
          <p className={styles.meta}>No ghost friends right now.</p>
        ) : (
          <ul className={styles.stats}>
            {friends!.ghosts.map((g) => (
              <li key={g.id}>
                {g.handle ?? g.name ?? g.id.slice(0, 8)} · fame {g.fame}{" "}
                <button
                  className={styles.btn}
                  type="button"
                  disabled={busy || me?.isGhost}
                  onClick={() => void revive(g.id)}
                >
                  Revive
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 style={{ margin: "0 0 0.5rem" }}>Invites</h2>
        <p className={styles.meta}>
          Creator +{invites?.config.creatorReward ?? "…"} orbs · redeemer +
          {invites?.config.redeemReward ?? "…"} · weekly cap{" "}
          {invites?.config.weeklyCap ?? "…"}
        </p>
        <div className={styles.actions}>
          <button
            className={styles.btn}
            type="button"
            disabled={busy}
            onClick={() => void createInvite()}
          >
            Create invite
          </button>
        </div>
        <ul className={styles.stats}>
          {(invites?.invites ?? []).map((i) => (
            <li key={i.code}>
              <code>{i.code}</code> · uses left {i.usesLeft}
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          <input
            className={styles.input}
            value={redeem}
            onChange={(e) => setRedeem(e.target.value)}
            placeholder="Redeem code"
            disabled={busy}
          />
          <button
            className={styles.btnGhost}
            type="button"
            disabled={busy || !redeem.trim()}
            onClick={() => void redeemInvite()}
          >
            Redeem
          </button>
        </div>
      </section>

      {msg ? <p className={styles.msg}>{msg}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
