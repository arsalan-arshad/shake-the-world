import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";

const providers: Provider[] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  );
}

/**
 * Edge-safe Auth.js config (no DB, no email provider).
 * Resend/email requires a database adapter and must live only in auth.ts
 * (Node runtime) — including it here makes assertConfig throw MissingAdapter
 * in middleware/edge bundles. See next-auth#10632.
 */
export const authConfig = {
  providers,
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  trustHost: true,
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      if (!path.startsWith("/admin")) return true;
      const role = (auth?.user as { role?: string } | undefined)?.role;
      return Boolean(auth && (role === "admin" || role === "moderator"));
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "player";
        token.ageGateOk = Boolean(
          (user as { ageGateOk?: boolean }).ageGateOk,
        );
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
} satisfies NextAuthConfig;
