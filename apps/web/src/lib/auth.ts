import NextAuth from "next-auth";
import { buildAuthConfig } from "@continuum/api";
import { db } from "./db";

const nextAuth = NextAuth(buildAuthConfig(db));

export const handlers: typeof nextAuth.handlers = nextAuth.handlers;
export const auth: typeof nextAuth.auth = nextAuth.auth;
export const signIn: typeof nextAuth.signIn = nextAuth.signIn;
export const signOut: typeof nextAuth.signOut = nextAuth.signOut;
