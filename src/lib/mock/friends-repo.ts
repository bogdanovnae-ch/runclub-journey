import type { FriendRequest, PublicProfile } from "@/types/api";

import { mapPublicProfile, userById } from "./mappers";
import { newId } from "./seed";
import { getDb } from "./store";
import type { FriendshipRecord } from "./types";

export function areFriends(a: string, b: string): boolean {
  return getDb().friendships.some(
    (item) =>
      item.status === "accepted" &&
      ((item.fromUserId === a && item.toUserId === b) ||
        (item.fromUserId === b && item.toUserId === a)),
  );
}

export function listFriends(userId: string): PublicProfile[] {
  const db = getDb();
  return db.friendships
    .filter(
      (item) =>
        item.status === "accepted" &&
        (item.fromUserId === userId || item.toUserId === userId),
    )
    .map((item) => (item.fromUserId === userId ? item.toUserId : item.fromUserId))
    .map((id) => userById(id))
    .filter((user): user is NonNullable<typeof user> => Boolean(user))
    .map(mapPublicProfile);
}

function mapRequest(record: FriendshipRecord): FriendRequest | null {
  const from = userById(record.fromUserId);
  const to = userById(record.toUserId);
  if (!from || !to) return null;
  return {
    id: record.id,
    from_user: mapPublicProfile(from),
    to_user: mapPublicProfile(to),
    status: record.status,
    created_at: record.createdAt,
  };
}

export function listIncomingRequests(userId: string): FriendRequest[] {
  return getDb()
    .friendships.filter(
      (item) => item.toUserId === userId && item.status === "pending",
    )
    .map(mapRequest)
    .filter((item): item is FriendRequest => item !== null);
}

export function listOutgoingRequests(userId: string): FriendRequest[] {
  return getDb()
    .friendships.filter(
      (item) => item.fromUserId === userId && item.status === "pending",
    )
    .map(mapRequest)
    .filter((item): item is FriendRequest => item !== null);
}

export type FriendRequestError =
  | "USER_NOT_FOUND"
  | "SELF_REQUEST"
  | "ALREADY_FRIENDS"
  | "REQUEST_EXISTS";

export function createFriendRequest(
  fromUserId: string,
  toUserId: string,
): { request: FriendRequest } | { error: FriendRequestError } {
  if (fromUserId === toUserId) return { error: "SELF_REQUEST" };
  if (!userById(toUserId)) return { error: "USER_NOT_FOUND" };
  if (areFriends(fromUserId, toUserId)) return { error: "ALREADY_FRIENDS" };

  const db = getDb();
  const existing = db.friendships.find(
    (item) =>
      item.status === "pending" &&
      ((item.fromUserId === fromUserId && item.toUserId === toUserId) ||
        (item.fromUserId === toUserId && item.toUserId === fromUserId)),
  );
  if (existing) return { error: "REQUEST_EXISTS" };

  const record: FriendshipRecord = {
    id: newId("friendship"),
    fromUserId,
    toUserId,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  db.friendships.push(record);

  const mapped = mapRequest(record);
  return mapped ? { request: mapped } : { error: "USER_NOT_FOUND" };
}

export function respondToRequest(
  requestId: string,
  userId: string,
  accept: boolean,
): { request: FriendRequest } | { error: "NOT_FOUND" | "FORBIDDEN" } {
  const db = getDb();
  const record = db.friendships.find((item) => item.id === requestId);
  if (!record) return { error: "NOT_FOUND" };
  if (record.toUserId !== userId) return { error: "FORBIDDEN" };

  record.status = accept ? "accepted" : "declined";
  const mapped = mapRequest(record);
  return mapped ? { request: mapped } : { error: "NOT_FOUND" };
}

export function removeFriend(userId: string, otherUserId: string): boolean {
  const db = getDb();
  const index = db.friendships.findIndex(
    (item) =>
      (item.fromUserId === userId && item.toUserId === otherUserId) ||
      (item.fromUserId === otherUserId && item.toUserId === userId),
  );
  if (index < 0) return false;
  db.friendships.splice(index, 1);
  return true;
}
