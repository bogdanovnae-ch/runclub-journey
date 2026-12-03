import type { Chat, FeedEvent, FeedEventType, Message } from "@/types/api";

import { mapPublicProfile, publicProfilesByIds, userById } from "./mappers";
import { newId } from "./seed";
import { getDb } from "./store";
import type { ChatRecord, FeedEventRecord, MessageRecord } from "./types";

export function addFeedEvent(input: {
  type: FeedEventType;
  actorId: string | null;
  text: string;
  payload?: Record<string, unknown>;
  audience?: FeedEventRecord["audience"];
  clubId?: string | null;
}): FeedEventRecord {
  const record: FeedEventRecord = {
    id: newId("feed"),
    type: input.type,
    actorId: input.actorId,
    text: input.text,
    payload: input.payload ?? {},
    audience: input.audience ?? "public",
    clubId: input.clubId ?? null,
    createdAt: new Date().toISOString(),
  };
  getDb().feed.unshift(record);
  return record;
}

function mapFeedEvent(record: FeedEventRecord): FeedEvent {
  const actor = record.actorId ? userById(record.actorId) : null;
  return {
    id: record.id,
    type: record.type,
    actor: actor ? mapPublicProfile(actor) : null,
    text: record.text,
    payload: record.payload,
    created_at: record.createdAt,
  };
}

export function listFeed(viewerId: string, limit = 40): FeedEvent[] {
  const db = getDb();
  const myClubIds = new Set(
    db.clubMembers
      .filter((item) => item.userId === viewerId)
      .map((item) => item.clubId),
  );

  return db.feed
    .filter((event) => {
      if (event.audience === "club") {
        return event.clubId ? myClubIds.has(event.clubId) : false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, limit)
    .map(mapFeedEvent);
}

function lastMessageOf(chatId: string): Message | null {
  const db = getDb();
  const records = db.messages
    .filter((item) => item.chatId === chatId)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  const last = records[records.length - 1];
  return last ? mapMessage(last) : null;
}

function mapMessage(record: MessageRecord): Message {
  const sender = userById(record.senderId);
  return {
    id: record.id,
    chat_id: record.chatId,
    sender: sender
      ? mapPublicProfile(sender)
      : {
          id: record.senderId,
          display_name: "Пользователь",
          city: "",
          avatar_url: null,
          preferred_pace_sec_per_km: 0,
          preferred_distance_m: 0,
          level: "beginner",
        },
    text: record.text,
    created_at: record.createdAt,
  };
}

function mapChat(record: ChatRecord, viewerId: string): Chat {
  const others = record.memberIds.filter((id) => id !== viewerId);
  const title =
    record.type === "direct"
      ? (userById(others[0])?.displayName ?? record.title)
      : record.title;

  return {
    id: record.id,
    type: record.type,
    title,
    ref_id: record.refId,
    members: publicProfilesByIds(record.memberIds),
    last_message: lastMessageOf(record.id),
    created_at: record.createdAt,
  };
}

export function listChats(viewerId: string): Chat[] {
  return getDb()
    .chats.filter((chat) => chat.memberIds.includes(viewerId))
    .map((chat) => mapChat(chat, viewerId))
    .sort((a, b) => {
      const aTime = new Date(a.last_message?.created_at ?? a.created_at).getTime();
      const bTime = new Date(b.last_message?.created_at ?? b.created_at).getTime();
      return bTime - aTime;
    });
}

export function getChat(chatId: string, viewerId: string): Chat | null {
  const record = getDb().chats.find((chat) => chat.id === chatId);
  if (!record || !record.memberIds.includes(viewerId)) return null;
  return mapChat(record, viewerId);
}

export function listMessages(
  chatId: string,
  viewerId: string,
  afterId?: string,
): Message[] | null {
  const db = getDb();
  const chat = db.chats.find((item) => item.id === chatId);
  if (!chat || !chat.memberIds.includes(viewerId)) return null;

  const sorted = db.messages
    .filter((item) => item.chatId === chatId)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

  if (!afterId) return sorted.map(mapMessage);

  const index = sorted.findIndex((item) => item.id === afterId);
  return sorted.slice(index + 1).map(mapMessage);
}

export function postMessage(
  chatId: string,
  senderId: string,
  text: string,
): Message | null {
  const db = getDb();
  const chat = db.chats.find((item) => item.id === chatId);
  if (!chat || !chat.memberIds.includes(senderId)) return null;

  const record: MessageRecord = {
    id: newId("message"),
    chatId,
    senderId,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  db.messages.push(record);
  return mapMessage(record);
}

/** Найти или создать личный диалог между двумя пользователями. */
export function ensureDirectChat(
  viewerId: string,
  otherUserId: string,
): Chat | null {
  const db = getDb();
  const other = userById(otherUserId);
  if (!other || viewerId === otherUserId) return null;

  const existing = db.chats.find(
    (chat) =>
      chat.type === "direct" &&
      chat.memberIds.length === 2 &&
      chat.memberIds.includes(viewerId) &&
      chat.memberIds.includes(otherUserId),
  );
  if (existing) return mapChat(existing, viewerId);

  const record: ChatRecord = {
    id: newId("chat"),
    type: "direct",
    title: other.displayName,
    refId: null,
    memberIds: [viewerId, otherUserId],
    createdAt: new Date().toISOString(),
  };
  db.chats.push(record);
  return mapChat(record, viewerId);
}

/** Чат пробежки: создаётся при необходимости, участники синхронизируются. */
export function ensureRunChat(
  runId: string,
  title: string,
  memberIds: string[],
  viewerId: string,
): Chat {
  const db = getDb();
  const existing = db.chats.find(
    (chat) => chat.type === "run" && chat.refId === runId,
  );

  if (existing) {
    memberIds.forEach((id) => {
      if (!existing.memberIds.includes(id)) existing.memberIds.push(id);
    });
    return mapChat(existing, viewerId);
  }

  const record: ChatRecord = {
    id: newId("chat"),
    type: "run",
    title,
    refId: runId,
    memberIds: [...memberIds],
    createdAt: new Date().toISOString(),
  };
  db.chats.push(record);
  return mapChat(record, viewerId);
}
