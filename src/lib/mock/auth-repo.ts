import { randomBytes } from "node:crypto";

import { hashPassword, verifyPassword } from "@/lib/password";

import { CITY, CITY_CENTER, newId } from "./seed";
import { getDb } from "./store";
import type { UserRecord } from "./types";

export interface RegisterInput {
  email: string;
  password: string;
  display_name: string;
  city?: string;
  preferred_pace_sec_per_km?: number;
  preferred_distance_m?: number;
}

export function findUserByEmail(email: string): UserRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return getDb().users.find((user) => user.email.toLowerCase() === normalized);
}

export function registerUser(input: RegisterInput): UserRecord {
  const db = getDb();
  const user: UserRecord = {
    id: newId("user"),
    email: input.email.trim().toLowerCase(),
    passwordHash: hashPassword(input.password),
    displayName: input.display_name.trim(),
    city: input.city?.trim() || CITY,
    avatarUrl: null,
    preferredPaceSecPerKm: input.preferred_pace_sec_per_km ?? 360,
    preferredDistanceM: input.preferred_distance_m ?? 5000,
    level: "beginner",
    bio: "",
    shareLocation: "live_only",
    home: CITY_CENTER,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  return user;
}

export function authenticate(email: string, password: string): UserRecord | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  return verifyPassword(password, user.passwordHash) ? user : null;
}

export function createSession(userId: string): string {
  const db = getDb();
  const token = randomBytes(24).toString("hex");
  db.sessions.push({
    token,
    userId,
    createdAt: new Date().toISOString(),
  });
  return token;
}

export function getUserByToken(token: string | undefined): UserRecord | null {
  if (!token) return null;
  const db = getDb();
  const session = db.sessions.find((item) => item.token === token);
  if (!session) return null;
  return db.users.find((user) => user.id === session.userId) ?? null;
}

export function deleteSession(token: string | undefined): void {
  if (!token) return;
  const db = getDb();
  const index = db.sessions.findIndex((item) => item.token === token);
  if (index >= 0) db.sessions.splice(index, 1);
}

/** Обновление токена: старая сессия закрывается, выдаётся новая. */
export function rotateSession(token: string | undefined): string | null {
  const user = getUserByToken(token);
  if (!user) return null;
  deleteSession(token);
  return createSession(user.id);
}
