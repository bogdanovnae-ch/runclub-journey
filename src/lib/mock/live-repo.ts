import {
  haversineM,
  paceToSpeedMps,
  pointAtDistance,
  polylineLengthM,
} from "@/lib/geo";
import { LIVE_TTL_SEC, scoreCandidate, type RunnerState } from "@/lib/live/score";
import type {
  LiveMatch,
  LiveNearbyItem,
  LiveSession,
  LiveStartBody,
  LiveStateResponse,
} from "@/types/api";

import { mapPublicProfile, userById } from "./mappers";
import { newId } from "./seed";
import { addFeedEvent, ensureDirectChat, postMessage } from "./social-repo";
import { grantAchievement } from "./stats-repo";
import { getDb } from "./store";
import type { LiveMatchRecord, LiveSessionRecord, UserRecord } from "./types";

/** Rate-limit heartbeat: не чаще 40 обновлений в минуту. */
export const HEARTBEAT_WINDOW_MS = 60_000;
export const HEARTBEAT_MAX_IN_WINDOW = 40;

/** Фильтр GPS-скачков: 12 м/с ≈ 43 км/ч, для бега недостижимо. */
export const MAX_PLAUSIBLE_SPEED_MPS = 12;

export const DEFAULT_RADIUS_M = 2000;
export const MAX_RADIUS_M = 5000;

function isFresh(session: LiveSessionRecord): boolean {
  const ageSec = (Date.now() - new Date(session.lastSeenAt).getTime()) / 1000;
  return session.active && ageSec <= LIVE_TTL_SEC;
}

function mapSession(session: LiveSessionRecord): LiveSession {
  return {
    id: session.id,
    user_id: session.userId,
    radius_m: session.radiusM,
    pace_sec_per_km: session.paceSecPerKm,
    lat: session.lat,
    lon: session.lon,
    heading_deg: session.headingDeg,
    speed_mps: session.speedMps,
    planned_polyline: session.plannedPolyline,
    started_at: session.startedAt,
    last_seen_at: session.lastSeenAt,
    active: isFresh(session),
  };
}

export function findSession(userId: string): LiveSessionRecord | undefined {
  return getDb().liveSessions.find((item) => item.userId === userId);
}

export function getActiveSession(userId: string): LiveSessionRecord | null {
  const session = findSession(userId);
  return session && isFresh(session) ? session : null;
}

/**
 * Позиция демо-бегуна: считается от текущего времени по замкнутому маршруту,
 * поэтому боты «двигаются» без фонового таймера на сервере.
 */
export function demoRunnerState(user: UserRecord): RunnerState | null {
  if (!user.demo) return null;

  const { path, paceSecPerKm, offsetM } = user.demo;
  const totalM = polylineLengthM(path);
  if (totalM === 0) return null;

  const speedMps = paceToSpeedMps(paceSecPerKm);
  const travelled = offsetM + (Date.now() / 1000) * speedMps;
  const { point, heading } = pointAtDistance(path, travelled % totalM);

  return {
    position: point,
    headingDeg: Math.round(heading),
    paceSecPerKm,
    speedMps,
    plannedPolyline: path,
    lastSeenAt: new Date().toISOString(),
  };
}

/** Текущее живое состояние бегуна: своя сессия либо демо-движение. */
export function runnerLiveState(user: UserRecord): RunnerState | null {
  const session = getActiveSession(user.id);
  if (session && session.lat != null && session.lon != null) {
    return {
      position: { lat: session.lat, lon: session.lon },
      headingDeg: session.headingDeg,
      paceSecPerKm: session.paceSecPerKm,
      speedMps: session.speedMps,
      plannedPolyline: session.plannedPolyline,
      lastSeenAt: session.lastSeenAt,
    };
  }
  return demoRunnerState(user);
}

export function startLive(userId: string, body: LiveStartBody): LiveSession {
  const db = getDb();
  const user = userById(userId);
  const now = new Date().toISOString();

  const radiusM = Math.min(
    MAX_RADIUS_M,
    Math.max(200, body.radius_m ?? DEFAULT_RADIUS_M),
  );
  const paceSecPerKm =
    body.pace_sec_per_km ?? user?.preferredPaceSecPerKm ?? 360;

  const existing = findSession(userId);
  if (existing) {
    existing.active = true;
    existing.radiusM = radiusM;
    existing.paceSecPerKm = paceSecPerKm;
    existing.plannedPolyline = body.planned_polyline ?? null;
    existing.startedAt = now;
    existing.lastSeenAt = now;
    existing.heartbeatLog = [];
    return mapSession(existing);
  }

  const session: LiveSessionRecord = {
    id: newId("live"),
    userId,
    radiusM,
    paceSecPerKm,
    lat: null,
    lon: null,
    headingDeg: null,
    speedMps: null,
    plannedPolyline: body.planned_polyline ?? null,
    startedAt: now,
    lastSeenAt: now,
    active: true,
    heartbeatLog: [],
  };
  db.liveSessions.push(session);
  return mapSession(session);
}

export type HeartbeatError =
  | "LIVE_SESSION_REQUIRED"
  | "HEARTBEAT_RATE_LIMIT"
  | "GPS_JUMP_REJECTED";

export function heartbeat(
  userId: string,
  body: {
    lat: number;
    lon: number;
    heading_deg?: number | null;
    pace_sec_per_km?: number;
    speed_mps?: number | null;
    planned_polyline?: [number, number][] | null;
  },
): { session: LiveSession } | { error: HeartbeatError } {
  const session = findSession(userId);
  if (!session || !session.active) return { error: "LIVE_SESSION_REQUIRED" };

  const now = Date.now();
  session.heartbeatLog = session.heartbeatLog.filter(
    (ts) => now - ts < HEARTBEAT_WINDOW_MS,
  );
  if (session.heartbeatLog.length >= HEARTBEAT_MAX_IN_WINDOW) {
    return { error: "HEARTBEAT_RATE_LIMIT" };
  }

  if (session.lat != null && session.lon != null) {
    const elapsedSec = Math.max(
      1,
      (now - new Date(session.lastSeenAt).getTime()) / 1000,
    );
    const jumpM = haversineM(
      { lat: session.lat, lon: session.lon },
      { lat: body.lat, lon: body.lon },
    );
    if (jumpM / elapsedSec > MAX_PLAUSIBLE_SPEED_MPS) {
      return { error: "GPS_JUMP_REJECTED" };
    }
  }

  session.heartbeatLog.push(now);
  session.lat = body.lat;
  session.lon = body.lon;
  session.headingDeg = body.heading_deg ?? session.headingDeg;
  session.speedMps = body.speed_mps ?? session.speedMps;
  if (body.pace_sec_per_km) session.paceSecPerKm = body.pace_sec_per_km;
  if (body.planned_polyline !== undefined) {
    session.plannedPolyline = body.planned_polyline;
  }
  session.lastSeenAt = new Date(now).toISOString();

  return { session: mapSession(session) };
}

export function stopLive(userId: string): void {
  const session = findSession(userId);
  if (!session) return;
  session.active = false;
  session.lat = null;
  session.lon = null;
  session.headingDeg = null;
  session.speedMps = null;
  session.heartbeatLog = [];

  const db = getDb();
  db.liveMatches
    .filter(
      (match) =>
        match.status === "invited" &&
        (match.fromUserId === userId || match.toUserId === userId),
    )
    .forEach((match) => {
      match.status = "expired";
    });
}

export function listNearby(userId: string): LiveNearbyItem[] {
  const db = getDb();
  const me = getActiveSession(userId);
  if (!me || me.lat == null || me.lon == null) return [];

  const myState: RunnerState = {
    position: { lat: me.lat, lon: me.lon },
    headingDeg: me.headingDeg,
    paceSecPerKm: me.paceSecPerKm,
    speedMps: me.speedMps,
    plannedPolyline: me.plannedPolyline,
    lastSeenAt: me.lastSeenAt,
  };

  const candidates: { user: UserRecord; state: RunnerState; isDemo: boolean }[] =
    [];

  db.users.forEach((user) => {
    if (user.id === userId) return;

    const session = getActiveSession(user.id);
    if (session && session.lat != null && session.lon != null) {
      candidates.push({
        user,
        isDemo: false,
        state: {
          position: { lat: session.lat, lon: session.lon },
          headingDeg: session.headingDeg,
          paceSecPerKm: session.paceSecPerKm,
          speedMps: session.speedMps,
          plannedPolyline: session.plannedPolyline,
          lastSeenAt: session.lastSeenAt,
        },
      });
      return;
    }

    // Демо-бегуны нужны, чтобы «Живой караван» работал без второго устройства.
    const demo = demoRunnerState(user);
    if (demo) candidates.push({ user, state: demo, isDemo: true });
  });

  return candidates
    .map(({ user, state, isDemo }) => {
      const score = scoreCandidate(myState, state, me.radiusM);
      return {
        user_id: user.id,
        display_name: user.displayName,
        avatar_url: user.avatarUrl,
        lat: state.position.lat,
        lon: state.position.lon,
        pace_sec_per_km: state.paceSecPerKm,
        heading_deg: state.headingDeg,
        eta_meet_sec: score.etaMeetSec,
        meet_point: score.meetPoint,
        compatibility: score.compatibility,
        is_demo: isDemo,
        factors: score.factors,
      } satisfies LiveNearbyItem;
    })
    .filter((item) => item.factors.distance_m <= me.radiusM)
    .sort((a, b) => b.compatibility - a.compatibility);
}

function mapMatch(record: LiveMatchRecord): LiveMatch | null {
  const from = userById(record.fromUserId);
  const to = userById(record.toUserId);
  if (!from || !to) return null;
  return {
    id: record.id,
    from_user: mapPublicProfile(from),
    to_user: mapPublicProfile(to),
    score: record.score,
    meet_point: record.meetPoint,
    eta_sec: record.etaSec,
    status: record.status,
    created_at: record.createdAt,
  };
}

export type InviteError =
  | "LIVE_SESSION_REQUIRED"
  | "USER_NOT_FOUND"
  | "TARGET_NOT_LIVE"
  | "INVITE_EXISTS";

export function inviteMatch(
  fromUserId: string,
  toUserId: string,
): { match: LiveMatch } | { error: InviteError } {
  const db = getDb();
  const me = getActiveSession(fromUserId);
  if (!me || me.lat == null || me.lon == null) {
    return { error: "LIVE_SESSION_REQUIRED" };
  }

  const target = userById(toUserId);
  if (!target) return { error: "USER_NOT_FOUND" };

  const nearby = listNearby(fromUserId).find(
    (item) => item.user_id === toUserId,
  );
  if (!nearby) return { error: "TARGET_NOT_LIVE" };

  const duplicate = db.liveMatches.find(
    (match) =>
      match.status === "invited" &&
      match.fromUserId === fromUserId &&
      match.toUserId === toUserId,
  );
  if (duplicate) return { error: "INVITE_EXISTS" };

  const record: LiveMatchRecord = {
    id: newId("match"),
    fromUserId,
    toUserId,
    score: nearby.compatibility,
    meetPoint: nearby.meet_point,
    etaSec: nearby.eta_meet_sec,
    status: "invited",
    createdAt: new Date().toISOString(),
  };
  db.liveMatches.push(record);

  // Демо-бегуны принимают приглашение сразу: сценарий защиты проекта.
  if (target.demo) {
    record.status = "accepted";
    onMatchAccepted(record);
  }

  const mapped = mapMatch(record);
  return mapped ? { match: mapped } : { error: "USER_NOT_FOUND" };
}

function onMatchAccepted(record: LiveMatchRecord): void {
  const from = userById(record.fromUserId);
  const to = userById(record.toUserId);
  if (!from || !to) return;

  grantAchievement(record.fromUserId, "live_join");
  grantAchievement(record.toUserId, "live_join");

  const chat = ensureDirectChat(record.fromUserId, record.toUserId);
  if (chat) {
    const eta = record.etaSec != null ? Math.round(record.etaSec / 60) : null;
    postMessage(
      chat.id,
      record.toUserId,
      eta != null
        ? `Бегу к точке встречи, буду примерно через ${eta} мин.`
        : "Принимаю приглашение, встречаемся на маршруте.",
    );
  }

  addFeedEvent({
    type: "run_joined",
    actorId: record.toUserId,
    text: `${to.displayName} присоединился к пробежке ${from.displayName} через «Живой караван»`,
  });
}

export function respondMatch(
  matchId: string,
  userId: string,
  accept: boolean,
): { match: LiveMatch } | { error: "NOT_FOUND" | "FORBIDDEN" } {
  const db = getDb();
  const record = db.liveMatches.find((item) => item.id === matchId);
  if (!record) return { error: "NOT_FOUND" };
  if (record.toUserId !== userId) return { error: "FORBIDDEN" };

  record.status = accept ? "accepted" : "declined";
  if (accept) onMatchAccepted(record);

  const mapped = mapMatch(record);
  return mapped ? { match: mapped } : { error: "NOT_FOUND" };
}

export function listMatches(userId: string): {
  incoming: LiveMatch[];
  outgoing: LiveMatch[];
} {
  const db = getDb();
  const mapAll = (records: LiveMatchRecord[]) =>
    records
      .map(mapMatch)
      .filter((item): item is LiveMatch => item !== null)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

  return {
    incoming: mapAll(
      db.liveMatches.filter(
        (match) => match.toUserId === userId && match.status !== "expired",
      ),
    ),
    outgoing: mapAll(
      db.liveMatches.filter(
        (match) => match.fromUserId === userId && match.status !== "expired",
      ),
    ),
  };
}

export function liveStateFor(userId: string): LiveStateResponse {
  const session = findSession(userId);
  const matches = listMatches(userId);
  return {
    session: session ? mapSession(session) : null,
    nearby: listNearby(userId),
    incoming_matches: matches.incoming,
    outgoing_matches: matches.outgoing,
  };
}
