import { compareSync } from "bcryptjs";
import { eq } from "drizzle-orm";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import type { NextAuthConfig } from "next-auth";
import type { Database } from "@continuum/db";
import { users } from "@continuum/db";

/**
 * Build the Auth.js config. Requires a DB instance so it can be
 * called from each Next.js app with its own database connection.
 *
 * Session shape after callbacks:
 *   session.user.id        — DB user id
 *   session.user.tenantId  — tenant the user belongs to
 *   session.user.role      — admin | csr | warehouse | finance | customer
 *   session.user.email
 *   session.user.name
 */
export function buildAuthConfig(db: Database): NextAuthConfig {
  return {
    providers: [
      Google({
        clientId: process.env.AUTH_GOOGLE_ID,
        clientSecret: process.env.AUTH_GOOGLE_SECRET,
      }),
      Credentials({
        name: "credentials",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials) {
          const email = credentials?.email as string | undefined;
          const password = credentials?.password as string | undefined;
          if (!email || !password) return null;

          const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, email));

          if (!user || !user.passwordHash) return null;
          if (!compareSync(password, user.passwordHash)) return null;

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            tenantId: user.tenantId,
            role: user.role,
          };
        },
      }),
    ],

    session: { strategy: "jwt" },

    callbacks: {
      async signIn({ user, account }) {
        // For OAuth: look up user in DB, reject if not found
        if (account?.provider === "google" && user.email) {
          const [dbUser] = await db
            .select()
            .from(users)
            .where(eq(users.email, user.email));

          if (!dbUser) return false;

          // Attach DB fields to the user object for the jwt callback
          const u = user as unknown as Record<string, unknown>;
          u.id = dbUser.id;
          u.tenantId = dbUser.tenantId;
          u.role = dbUser.role;
          u.name = dbUser.name;
        }
        return true;
      },

      async jwt({ token, user }) {
        // On initial sign-in, `user` is populated
        if (user) {
          const u = user as unknown as Record<string, unknown>;
          token.id = u.id as string;
          token.tenantId = u.tenantId as string;
          token.role = u.role as string;
        }
        return token;
      },

      async session({ session, token }) {
        if (session.user) {
          const s = session.user as unknown as Record<string, unknown>;
          s.id = token.id as string;
          s.tenantId = token.tenantId as string;
          s.role = token.role as string;
        }
        return session;
      },
    },

    pages: {
      signIn: "/auth/signin",
    },
  };
}

/**
 * Type augmentation for consuming apps.
 * Import this file (or re-export) in your Next.js app's auth setup
 * so TypeScript knows about the extra session fields.
 */
export interface ContinuumSession {
  user: {
    id: string;
    email: string;
    name: string | null;
    tenantId: string;
    role: string;
  };
}
