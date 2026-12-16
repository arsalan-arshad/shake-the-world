import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import {
  bannedKeywords,
  proofs,
  reports,
  taskProposals,
  users,
} from "@stw/db";
import { getDb } from "@/lib/db";
import { isS3Configured } from "@/lib/s3";
import {
  addBannedKeyword,
  decideSpotCheck,
  removeBannedKeyword,
  resolveReport,
  reviewProposal,
} from "./actions";
import styles from "../admin.module.css";

export default async function AdminModerationPage() {
  const db = getDb();

  const queuedProofs = await db
    .select({
      id: proofs.id,
      roundId: proofs.roundId,
      userId: proofs.userId,
      kind: proofs.kind,
      storageKey: proofs.storageKey,
      sha256: proofs.sha256,
      trustWeight: proofs.trustWeight,
      createdAt: proofs.createdAt,
      handle: users.handle,
      email: users.email,
    })
    .from(proofs)
    .leftJoin(users, eq(users.id, proofs.userId))
    .where(eq(proofs.spotCheckStatus, "queued"))
    .orderBy(desc(proofs.createdAt))
    .limit(40);

  const openReports = await db
    .select()
    .from(reports)
    .where(eq(reports.status, "open"))
    .orderBy(desc(reports.createdAt))
    .limit(40);

  const pendingProposals = await db
    .select()
    .from(taskProposals)
    .where(inArray(taskProposals.status, ["pending", "flagged"]))
    .orderBy(desc(taskProposals.createdAt))
    .limit(40);

  const keywords = await db
    .select()
    .from(bannedKeywords)
    .orderBy(bannedKeywords.keyword);

  const s3Ok = isS3Configured();

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Admin</p>
          <h1 className={styles.title}>Moderation</h1>
          <p className={styles.who}>
            Spot-checks · reports · proposals · keywords
            {s3Ok ? " · S3 configured" : " · S3 not configured"}
          </p>
        </div>
        <Link className={styles.btnGhost} href="/admin">
          ← Admin home
        </Link>
      </header>

      <section className={styles.tile}>
        <h2>Spot-check queue ({queuedProofs.length})</h2>
        {queuedProofs.length === 0 ? (
          <p className={styles.who}>No queued screenshot proofs.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Player</th>
                <th>Proof</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queuedProofs.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.handle ?? p.email ?? p.userId.slice(0, 8)}
                    <br />
                    <span className={styles.who}>
                      trust {p.trustWeight} · {p.createdAt.toISOString()}
                    </span>
                  </td>
                  <td>
                    {p.kind}
                    {p.storageKey ? (
                      <>
                        <br />
                        <a
                          className={styles.btnGhost}
                          href={`/api/proofs/${p.id}/image?redirect=1`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open screenshot
                        </a>
                      </>
                    ) : (
                      <span className={styles.who}> no storage key</span>
                    )}
                    {p.sha256 ? (
                      <>
                        <br />
                        <code>{p.sha256.slice(0, 12)}…</code>
                      </>
                    ) : null}
                  </td>
                  <td>
                    <form action={decideSpotCheck} className={styles.actions}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="approve" />
                      <button type="submit">Approve</button>
                    </form>
                    <form action={decideSpotCheck} className={styles.actions}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <input
                        className={styles.input}
                        name="notes"
                        placeholder="Reject notes"
                      />
                      <button type="submit">Reject</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={styles.tile}>
        <h2>Open reports ({openReports.length})</h2>
        {openReports.length === 0 ? (
          <p className={styles.who}>Queue clear.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Target</th>
                <th>Reason</th>
                <th>Resolve</th>
              </tr>
            </thead>
            <tbody>
              {openReports.map((r) => (
                <tr key={r.id}>
                  <td>
                    <code>{r.targetType}</code> {r.targetId}
                  </td>
                  <td>{r.reason}</td>
                  <td>
                    <form action={resolveReport}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="resolved" />
                      <button type="submit">Resolve</button>
                    </form>
                    <form action={resolveReport}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="dismissed" />
                      <button type="submit">Dismiss</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={styles.tile}>
        <h2>Task proposals ({pendingProposals.length})</h2>
        {pendingProposals.length === 0 ? (
          <p className={styles.who}>No pending proposals.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Proposal</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {pendingProposals.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.title}</strong>
                    <br />
                    <span className={styles.who}>{p.summary}</span>
                    <br />
                    <a href={p.deepLink} target="_blank" rel="noreferrer">
                      {p.platform} link
                    </a>
                  </td>
                  <td>
                    {p.status}
                    {p.flaggedKeyword ? (
                      <>
                        <br />
                        <span className={styles.who}>
                          flagged: {p.flaggedKeyword}
                        </span>
                      </>
                    ) : null}
                  </td>
                  <td>
                    <form action={reviewProposal}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="approve" />
                      <button type="submit">Approve → draft task</button>
                    </form>
                    <form action={reviewProposal}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <input
                        className={styles.input}
                        name="notes"
                        placeholder="Reject notes"
                      />
                      <button type="submit">Reject</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={styles.tile}>
        <h2>Banned keywords</h2>
        <form action={addBannedKeyword} className={styles.actions}>
          <input
            className={styles.input}
            name="keyword"
            placeholder="keyword"
            required
          />
          <input
            className={styles.input}
            name="reason"
            placeholder="reason (optional)"
          />
          <button type="submit">Add</button>
        </form>
        <ul className={styles.list}>
          {keywords.map((k) => (
            <li key={k.id}>
              <code>{k.keyword}</code>
              {k.reason ? ` — ${k.reason}` : ""}
              <form action={removeBannedKeyword} style={{ display: "inline" }}>
                <input type="hidden" name="id" value={k.id} />
                <button type="submit">Remove</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
