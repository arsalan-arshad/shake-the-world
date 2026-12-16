import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import {
  accounts,
  authenticators,
  createDb,
  sessions,
  users,
  verificationTokens,
} from "@stw/db";
import { authConfig } from "./auth.config";
import type { JWT } from "next-auth/jwt";

// Ensure JWT module augmentation resolves under tsc.
export type { JWT };

const db = process.env.DATABASE_URL ? createDb() : null;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: db
    ? DrizzleAdapter(db, {
        usersTable: users,
        accountsTable: accounts,
        sessionsTable: sessions,
        verificationTokensTable: verificationTokens,
        authenticatorsTable: authenticators,
      })
    : undefined,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "player";
      }

      // Keep ageGateOk / role fresh from DB (Node runtime only).
      if (db && token.id) {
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
