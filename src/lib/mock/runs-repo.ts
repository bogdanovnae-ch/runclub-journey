import { haversineM, polylineLengthM } from "@/lib/geo";
import { formatDistance, formatDuration, formatPace } from "@/lib/format";
import type {
  Coords,
  CreateRunBody,
  FinishRunBody,
  Polyline,
  Run,
  RouteDoc,
} from "@/types/api";

import { mapPublicProfile, publicProfilesByIds, userById } from "./mappers";
import { newId } from "./seed";
import { addFeedEvent, ensureRunChat } from "./social-repo";
import { grantAchievement, resultsForUser } from "./stats-repo";
import { getDb } from "./store";
import type { RouteRecord, RunRecord } from "./types";

export interface CreateRouteInput {
  title: string;
  start: Coords;
  waypoints?: Coords[];
  end?: Coords | null;
  distance_m?: number;
  yandex_route?: {
    provider?: "yandex_routing" | "osrm_foot" | "geodesic_fallback";
    mode?: "pedestrian";
    polyline: Polyline;
    raw_meta?: Record<string, unknown>;
  };
}

function mapRoute(record: RouteRecord): RouteDoc {
  return {
    id: record.id,
    owner_id: record.ownerId,
    title: record.title,
    start: record.start,
    waypoints: record.waypoints,
    end: record.end,
    distance_m: record.distanceM,
    yandex_route: {
      provider: record.provider,
      mode: record.mode,
      polyline: record.polyline,
      raw_meta: record.rawMeta,
    },
    created_at: record.createdAt,
  };
}

export function createRoute(
  ownerId: string,
  input: CreateRouteInput,
): RouteDoc {
  const db = getDb();
  const polyline = input.yandex_route?.polyline ?? [
    [input.start.lat, input.start.lon],
  ];

  const record: RouteRecord = {
    id: newId("route"),
    ownerId,
    title: input.title.trim() || "Маршрут",
    start: input.start,
    waypoints: input.waypoints ?? [],
    end: input.end ?? null,
    distanceM: input.distance_m ?? polylineLengthM(polyline),
    polyline,
    provider: input.yandex_route?.provider ?? "geodesic_fallback",
    mode: input.yandex_route?.mode ?? "pedestrian",
    rawMeta: input.yandex_route?.raw_meta ?? {},
    createdAt: new Date().toISOString(),
  };
  db.routes.push(record);
  return mapRoute(record);
}

export function getRoute(routeId: string): RouteDoc | null {
  const record = getDb().routes.find((item) => item.id === routeId);
  return record ? mapRoute(record) : null;
}

export function mapRun(
  record: RunRecord,
  viewerId: string,
  origin?: Coords,
): Run {
  const creator = userById(record.creatorId);
  return {
    id: record.id,
    creator: creator
      ? mapPublicProfile(creator)
      : {
          id: record.creatorId,
          display_name: "Пользователь",
          city: "",
          avatar_url: null,
          preferred_pace_sec_per_km: 0,
          preferred_distance_m: 0,
          level: "beginner",
        },
    route_id: record.routeId,
    title: record.title,
    start: record.start,
    distance_m: record.distanceM,
    planned_start_at: record.plannedStartAt,
    pace_sec_per_km: record.paceSecPerKm,
    visibility: record.visibility,
    club_id: record.clubId,
    status: record.status,
    polyline: record.polyline,
    participants: publicProfilesByIds(record.participantIds),
    participants_count: record.participantIds.length,
    joined: record.participantIds.includes(viewerId),
    distance_from_me_m: origin
      ? Math.round(haversineM(origin, record.start))
      : undefined,
    created_at: record.createdAt,
  };
}

export interface RunsQuery {
  viewerId: string;
  lat?: number;
  lon?: number;
  radiusM?: number;
  from?: string;
  to?: string;
  paceMin?: number;
  paceMax?: number;
  clubId?: string;
  onlyMine?: boolean;
}

function isVisibleTo(record: RunRecord, viewerId: string): boolean {
  if (record.visibility === "public") return true;
  if (record.participantIds.includes(viewerId)) return true;

  if (record.visibility === "club" && record.clubId) {
    return getDb().clubMembers.some(
      (item) => item.clubId === record.clubId && item.userId === viewerId,
    );
  }

  if (record.visibility === "friends") {
    return getDb().friendships.some(
      (item) =>
        item.status === "accepted" &&
        ((item.fromUserId === viewerId && item.toUserId === record.creatorId) ||
          (item.fromUserId === record.creatorId && item.toUserId === viewerId)),
    );
  }

  return false;
}

export function listRuns(query: RunsQuery): Run[] {
  const db = getDb();
  const origin =
    query.lat != null && query.lon != null
      ? { lat: query.lat, lon: query.lon }
      : undefined;

  return db.runs
    .filter((record) => isVisibleTo(record, query.viewerId))
    .filter((record) =>
      query.onlyMine ? record.participantIds.includes(query.viewerId) : true,
    )
    .filter((record) => (query.clubId ? record.clubId === query.clubId : true))
    .filter((record) => {
      if (query.paceMin && record.paceSecPerKm < query.paceMin) return false;
      if (query.paceMax && record.paceSecPerKm > query.paceMax) return false;
      return true;
    })
    .filter((record) => {
      const startsAt = new Date(record.plannedStartAt).getTime();
      if (query.from && startsAt < new Date(query.from).getTime()) return false;
      if (query.to && startsAt > new Date(query.to).getTime()) return false;
      return true;
    })
    .filter((record) => {
      if (!origin || query.radiusM == null) return true;
      return haversineM(origin, record.start) <= query.radiusM;
    })
    .map((record) => mapRun(record, query.viewerId, origin))
    .sort(
      (a, b) =>
        new Date(a.planned_start_at).getTime() -
        new Date(b.planned_start_at).getTime(),
    );
}

export function getRun(runId: string, viewerId: string): Run | null {
  const record = getDb().runs.find((item) => item.id === runId);
  if (!record) return null;
  if (!isVisibleTo(record, viewerId)) return null;
  return mapRun(record, viewerId);
}

export function createRun(creatorId: string, body: CreateRunBody): Run {
  const db = getDb();
  const polyline = body.yandex_route?.polyline ?? null;

  const record: RunRecord = {
    id: newId("run"),
    creatorId,
    routeId: body.route_id ?? null,
    title: body.title.trim() || "Совместная пробежка",
    start: body.start,
    distanceM:
      body.distance_m || (polyline ? polylineLengthM(polyline) : 0),
    plannedStartAt: body.planned_start_at,
    paceSecPerKm: body.pace_sec_per_km,
    visibility: body.visibility ?? "public",
    clubId: body.club_id ?? null,
    status: "scheduled",
    polyline,
    participantIds: [creatorId],
    createdAt: new Date().toISOString(),
  };
  db.runs.push(record);

  const creator = userById(creatorId);
  addFeedEvent({
    type: "run_created",
    actorId: creatorId,
    text: `${creator?.displayName ?? "Бегун"} создал пробежку «${record.title}» — ${formatDistance(record.distanceM)}, темп ${formatPace(record.paceSecPerKm)}`,
    payload: { run_id: record.id },
    audience: record.visibility === "club" ? "club" : "public",
    clubId: record.clubId,
  });

  ensureRunChat(record.id, record.title, record.participantIds, creatorId);

  return mapRun(record, creatorId);
}

export type RunActionError = "NOT_FOUND" | "FORBIDDEN" | "ALREADY_JOINED";

export function joinRun(
  runId: string,
  userId: string,
): { run: Run } | { error: RunActionError } {
  const record = getDb().runs.find((item) => item.id === runId);
  if (!record) return { error: "NOT_FOUND" };
  if (!isVisibleTo(record, userId)) return { error: "FORBIDDEN" };
  if (record.participantIds.includes(userId)) return { error: "ALREADY_JOINED" };

  record.participantIds.push(userId);
  ensureRunChat(record.id, record.title, record.participantIds, userId);

  const user = userById(userId);
  addFeedEvent({
    type: "run_joined",
    actorId: userId,
    text: `${user?.displayName ?? "Бегун"} присоединился к пробежке «${record.title}»`,
    payload: { run_id: record.id },
    audience: record.visibility === "club" ? "club" : "public",
    clubId: record.clubId,
  });

  return { run: mapRun(record, userId) };
}

export function leaveRun(
  runId: string,
  userId: string,
): { run: Run } | { error: RunActionError } {
  const record = getDb().runs.find((item) => item.id === runId);
  if (!record) return { error: "NOT_FOUND" };

  record.participantIds = record.participantIds.filter((id) => id !== userId);
  return { run: mapRun(record, userId) };
}

export function finishRun(
  runId: string | null,
  userId: string,
  body: FinishRunBody,
): { run: Run | null; new_achievements: string[] } | { error: RunActionError } {
  const record = runId
    ? (getDb().runs.find((item) => item.id === runId) ?? null)
    : null;
  if (runId && !record) return { error: "NOT_FOUND" };

  return recordWorkout(userId, body, record, record?.clubId ?? null);
}

/**
 * Ручная тренировка без пробежки. clubId уже выбран снаружи
 * (один раз, на момент записи) и здесь не пересчитывается.
 */
export function saveManualResult(
  userId: string,
  body: FinishRunBody,
  clubId: string | null,
): { run: null; new_achievements: string[] } {
  const saved = recordWorkout(userId, body, null, clubId);
  return { run: null, new_achievements: saved.new_achievements };
}

function recordWorkout(
  userId: string,
  body: FinishRunBody,
  record: RunRecord | null,
  clubId: string | null,
): { run: Run | null; new_achievements: string[] } {
  const db = getDb();
  const withOthers = record ? record.participantIds.length > 1 : false;

  db.runResults.push({
    id: newId("result"),
    runId: record?.id ?? null,
    userId,
    clubId,
    distanceM: Math.round(body.distance_m),
    durationSec: Math.round(body.duration_sec),
    avgPaceSecPerKm: Math.round(body.avg_pace_sec_per_km),
    withOthers,
    finishedAt: new Date().toISOString(),
  });

  if (record) {
    const allFinished = record.participantIds.every((participantId) =>
      db.runResults.some(
        (result) => result.runId === record.id && result.userId === participantId,
      ),
    );
    if (allFinished) record.status = "finished";
  }

  const newAchievements: string[] = [];
  const grant = (code: string) => {
    if (grantAchievement(userId, code)) newAchievements.push(code);
  };

  const myResults = resultsForUser(userId);
  grant("first_run");
  if (withOthers) grant("first_joint_run");
  const totalKm =
    myResults.reduce((sum, item) => sum + item.distanceM, 0) / 1000;
  if (totalKm >= 50) grant("distance_50");
  if (isInClub(userId)) grant("club_goal");

  const user = userById(userId);
  addFeedEvent({
    type: "run_finished",
    actorId: userId,
    text: `${user?.displayName ?? "Бегун"} завершил тренировку: ${formatDistance(body.distance_m)} за ${formatDuration(body.duration_sec)}, темп ${formatPace(body.avg_pace_sec_per_km)}`,
    payload: { run_id: record?.id ?? null },
  });

  return {
    run: record ? mapRun(record, userId) : null,
    new_achievements: newAchievements,
  };
}

function isInClub(userId: string): boolean {
  return getDb().clubMembers.some((item) => item.userId === userId);
}
