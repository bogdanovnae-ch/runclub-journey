import { cookies } from "next/headers";

import { SESSION_COOKIE } from "@/lib/http";
import { getUserByToken } from "@/lib/mock/auth-repo";
import type { UserRecord } from "@/lib/mock/types";

const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 30;

/** Текущий пользователь по httpOnly cookie сессии. */
export async function currentUser(): Promise<UserRecord | null> {
  const store = await cookies();
  return getUserByToken(store.get(SESSION_COOKIE)?.value);
}

export async function currentToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SEC,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
