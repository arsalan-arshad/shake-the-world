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
import { resolveDatabaseUrl } from "@stw/db";
import { authConfig } from "./auth.config";
import type { JWT } from "next-auth/jwt";

// Ensure JWT module augmentation resolves under tsc.
export type { JWT };

/**
 * Auth.js wraps adapters with `Object.keys(adapter).reduce(...)`.
 * Build a plain object with own enumerable method keys that lazy-bind to
 * DrizzleAdapter(getDb()) on first call — request-time env + shared DB pool.
 */
function createDrizzleAuthAdapter(): Adapter | undefined {
  if (!resolveDatabaseUrl()) return undefined;

  let real: Adapter | null = null;
  const getReal = (): Adapter => {
    if (!real) {
      real = DrizzleAdapter(getDb(), {
        usersTable: users,
        accountsTable: accounts,
        sessionsTable: sessions,
        verificationTokensTable: verificationTokens,
        authenticatorsTable: authenticators,
      }) as Adapter;
    }
    return real;
  };

  // Own enumerable keys required — see @auth/core adapterErrorHandler.
  const methodNames = [
    "createUser",
    "getUser",
    "getUserByEmail",
    "getUserByAccount",
    "updateUser",
    "deleteUser",
    "linkAccount",
    "unlinkAccount",
    "createSession",
    "getSessionAndUser",
    "updateSession",
    "deleteSession",
    "createVerificationToken",
    "useVerificationToken",
    "getAccount",
    "createAuthenticator",
    "getAuthenticator",
    "listAuthenticatorsByUserId",
    "updateAuthenticatorCounter",
  ] as const;

  const shell = {} as Adapter;
  for (const name of methodNames) {
    Object.defineProperty(shell, name, {
      enumerable: true,
      configurable: true,
      writable: true,
      value: async (...args: never[]) => {
        const adapter = getReal() as Record<string, unknown>;
        const fn = adapter[name];
        if (typeof fn !== "function") return undefined;
        return (fn as (...a: never[]) => unknown).apply(adapter, args);
      },
    });
  }
  return shell;
}

const adapter = createDrizzleAuthAdapter();

function buildEmailProviders() {
  const apiKey = process.env["AUTH_RESEND_KEY"];
  if (!apiKey || !adapter) return [];
  const from =
    process.env["AUTH_EMAIL_FROM"] ?? "noreply@stw.arsalandev.studio";
  return [
    Resend({
      apiKey,
      from,
      async sendVerificationRequest(params) {
        const { identifier: to, provider, url, theme } = params;
        const { host } = new URL(url);
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: provider.from ?? from,
            to,
            subject: `Sign in to ${host}`,
            html: `
              <body style="background:#0b0f14;color:#e8eef5;font-family:sans-serif;padding:24px">
                <h1 style="font-size:18px">Shake the World</h1>
                <p><a href="${url}" style="color:#7dd3fc">Sign in</a></p>
                <p style="opacity:.7;font-size:12px">${host}</p>
              </body>
            `,
            text: `Sign in to Shake the World (${host}): ${url}`,
          }),
        });
        if (!res.ok) {
          const body = await res.text();
          console.error(
            `[@stw/web] Resend send failed status=${res.status} body=${body.slice(0, 500)}`,
          );
          throw new Error(`Resend error ${res.status}: ${body.slice(0, 300)}`);
        }
      },
    }),
  ];
}

const emailProviders = buildEmailProviders();

/** Ops probe — no secrets; used by /api/health. */
export async function probeAuthAdapter(): Promise<{
  hasAdapter: boolean;
  adapterMethodCount: number;
  getUserByEmailOk: boolean;
  error?: string;
}> {
  if (!adapter) {
    return {
      hasAdapter: false,
      adapterMethodCount: 0,
      getUserByEmailOk: false,
      error: "no_adapter",
    };
  }
  const adapterMethodCount = Object.keys(adapter).length;
  try {
    await adapter.getUserByEmail?.("auth-probe@stw.invalid");
    return {
      hasAdapter: true,
      adapterMethodCount,
      getUserByEmailOk: true,
    };
  } catch (e) {
    return {
      hasAdapter: true,
      adapterMethodCount,
      getUserByEmailOk: false,
      error: e instanceof Error ? e.message.slice(0, 200) : "unknown",
    };
  }
}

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
