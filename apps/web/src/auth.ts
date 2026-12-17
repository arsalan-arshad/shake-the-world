import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import type { Adapter } from "next-auth/adapters";
import Resend from "next-auth/providers/resend";
import { eq } from "drizzle-orm";
import {
  accounts,
  authenticators,
  createDb,
  resolveDatabaseUrl,
  sessions,
  users,
  verificationTokens,
} from "@stw/db";
import { getDb } from "@/lib/db";
import { authConfig } from "./auth.config";
import type { JWT } from "next-auth/jwt";

// Ensure JWT module augmentation resolves under tsc.
export type { JWT };

/**
 * Build a real adapter object (not a Proxy). Auth.js wraps adapters with
 * `Object.keys(adapter).reduce(...)` — a Proxy with an empty target yields
 * zero methods and email sign-in throws → Configuration.
 */
function createDrizzleAuthAdapter(): Adapter | undefined {
  // Bracket access avoids some bundlers inlining an empty build-time value.
  const url = resolveDatabaseUrl();
  if (!url) return undefined;
  return DrizzleAdapter(createDb(url), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
    authenticatorsTable: authenticators,
  }) as Adapter;
}

const adapter = createDrizzleAuthAdapter();

const emailProviders =
  process.env["AUTH_RESEND_KEY"] && adapter
    ? [
        Resend({
          apiKey: process.env["AUTH_RESEND_KEY"],
          from: process.env["AUTH_EMAIL_FROM"] ?? "noreply@stw.arsalandev.studio",
        }),
      ]
    : [];

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [...authConfig.providers, ...emailProviders],
  ...(adapter ? { adapter } : {}),
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "player";
      }

      // Keep ageGateOk / role fresh from DB (Node runtime only).
      if (resolveDatabaseUrl() && token.id) {
        try {
          const db = getDb();
          const [row] = await db
            .select({
              role: users.role,
              ageGateOk: users.ageGateOk,
            })
            .from(users)
            .where(eq(users.id, String(token.id)))
            .limit(1);
          if (row) {
            token.role = row.role;
            token.ageGateOk = row.ageGateOk;
          }
        } catch {
          // DB unavailable — keep token claims from sign-in.
        }
      } else if (user) {
        token.ageGateOk = Boolean(
          (user as { ageGateOk?: boolean }).ageGateOk,
        );
      }

      if (trigger === "update") {
        // no-op beyond DB refresh above
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.role = String(token.role ?? "player");
        session.user.ageGateOk = Boolean(token.ageGateOk);
      }
      return session;
    },
  },
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      ageGateOk?: boolean;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }

  interface User {
    role?: string;
    ageGateOk?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    ageGateOk?: boolean;
  }
}
