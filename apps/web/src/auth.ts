import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import type { Adapter } from "next-auth/adapters";
import Resend from "next-auth/providers/resend";
import { eq } from "drizzle-orm";
import {
  accounts,
  authenticators,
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
 * Lazy Drizzle adapter so DATABASE_URL is read at first auth use (runtime),
 * not baked from a missing build-time env. Auth.js assertConfig needs a
 * truthy adapter object whenever an email provider is registered.
 */
function createLazyDrizzleAdapter(): Adapter {
  let inner: Adapter | null = null;

  const resolve = (): Adapter => {
    if (inner) return inner;
    inner = DrizzleAdapter(getDb(), {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
      authenticatorsTable: authenticators,
    }) as Adapter;
    return inner;
  };

  return new Proxy({} as Adapter, {
    get(_target, prop, receiver) {
      const value = Reflect.get(resolve() as object, prop, receiver);
      return typeof value === "function"
        ? (value as (...args: unknown[]) => unknown).bind(inner)
        : value;
    },
    has(_target, prop) {
      return prop in (resolve() as object);
    },
  });
}

const emailProviders = process.env.AUTH_RESEND_KEY
  ? [
      Resend({
        apiKey: process.env.AUTH_RESEND_KEY,
        from: process.env.AUTH_EMAIL_FROM ?? "noreply@stw.arsalandev.studio",
      }),
    ]
  : [];

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [...authConfig.providers, ...emailProviders],
  // Always register adapter when email is enabled; lazy so env is runtime.
  ...(emailProviders.length > 0 ? { adapter: createLazyDrizzleAdapter() } : {}),
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "player";
      }

      // Keep ageGateOk / role fresh from DB (Node runtime only).
      const url =
        process.env["DATABASE_URL"] ?? process.env["DATABASE_PRIVATE_URL"];
      if (url && token.id) {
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
