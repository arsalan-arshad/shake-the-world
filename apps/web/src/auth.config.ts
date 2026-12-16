import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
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

if (process.env.AUTH_RESEND_KEY) {
  providers.push(
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY,
      from: process.env.AUTH_EMAIL_FROM ?? "noreply@stw.arsalandev.studio",
    }),
  );
}

/**
 * Edge-safe Auth.js config (no DB imports). JWT sessions keep middleware light.
 * Full adapter wiring lives in auth.ts.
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
