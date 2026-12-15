import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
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
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }

  interface User {
    role?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
  }
}
