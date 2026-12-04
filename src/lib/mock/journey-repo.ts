import seriesJson from "@/lib/journey/moscow-series.json";
import {
  computeProgress,
  parseDemoKm,
  validateRoute,
} from "@/lib/journey/progress";
import type { Club } from "@/types/api";
import type {
  JourneyCheckpointCardResponse,
  JourneyCheckpointLink,
  JourneyCheckpointView,
  JourneyRouteData,
  JourneyRouteInfo,
  JourneyStateResponse,
  JourneyTeam,
} from "@/types/journey";

import { listMyClubs } from "./clubs-repo";
import { getDb } from "./store";
import type { RunResultRecord } from "./types";

const ROUTE = seriesJson as JourneyRouteData;

const routeErrors = validateRoute(ROUTE);
if (routeErrors.length > 0) {
  throw new Error(
    `Маршрут «${ROUTE.title}» нельзя использовать: ${routeErrors.join("; ")}`,
  );
}

/**
 * Назначение серии на команду. startsAt не хранится числом: сиды
 * получают абсолютное время в момент создания хранилища, поэтому начало
 * окна каждый раз читается из этих результатов.
 */
const ASSIGNMENTS: readonly { clubId: string; routeId: string }[] = [
  { clubId: "club-tatyshev", routeId: ROUTE.id },
  { clubId: "club-morning", routeId: ROUTE.id },
];

// Сидовые результаты имеют id вида result-1…result-23; у новых id длиннее.
const SEED_RESULT_ID = /^result-\d{1,2}$/;

function seedAssignmentStart(): number {
  const seed = getDb().runResults.filter((result) =>
    SEED_RESULT_ID.test(result.id),
  );
  const latest = Math.max(
    ...seed.map((result) => new Date(result.finishedAt).getTime()),
  );
  return latest - 35 * 3600 * 1000;
}

function toTeam(club: Club): JourneyTeam {
  return {
    id: club.id,
    name: club.name,
    members_count: club.members_count,
  };
}

function toRouteInfo(): JourneyRouteInfo {
  return {
    id: ROUTE.id,
    title: ROUTE.title,
    city: ROUTE.city,
    length_m: ROUTE.length_m,
  };
}

function memberIds(clubId: string): Set<string> {
  return new Set(
    getDb()
      .clubMembers.filter((member) => member.clubId === clubId)
      .map((member) => member.userId),
  );
}

function resultsInWindow(
  userIds: ReadonlySet<string>,
  startsAtMs: number,
): RunResultRecord[] {
  return getDb().runResults.filter((result) => {
    if (!userIds.has(result.userId)) return false;
    return new Date(result.finishedAt).getTime() >= startsAtMs;
  });
}

function sumDistance(results: RunResultRecord[]): number {
  return results.reduce((total, result) => total + result.distanceM, 0);
}

function wholeMeters(distanceM: number): number {
  return Number.isFinite(distanceM) ? Math.max(0, Math.floor(distanceM)) : 0;
}

function neighbor(
  point: JourneyCheckpointView | undefined,
): JourneyCheckpointLink | null {
  if (!point) return null;
  return { id: point.id, title: point.title, status: point.status };
}

/** Разбирает ?demo_km. В рабочей сборке (NODE_ENV === "production") всегда null. */
export function demoDistanceFromParam(
  raw: string | string[] | undefined,
): number | null {
  if (process.env.NODE_ENV === "production") return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return parseDemoKm(value);
}

export function getJourneyState(
  userId: string,
  opts?: { demoDistanceM?: number | null },
): JourneyStateResponse {
  const club = listMyClubs(userId)[0];
  if (!club) return { state: "no_team" };

  const team = toTeam(club);
  const assignment = ASSIGNMENTS.find((item) => item.clubId === club.id);
  if (!assignment || assignment.routeId !== ROUTE.id) {
    return { state: "no_route", team };
  }

  const startsAt = seedAssignmentStart();
  const members = memberIds(club.id);
  const teamDistance = sumDistance(resultsInWindow(members, startsAt));
  const myDistance = members.has(userId)
    ? sumDistance(resultsInWindow(new Set([userId]), startsAt))
    : 0;

  const demoDistanceM = opts?.demoDistanceM;
  const isDemo = typeof demoDistanceM === "number";

  return {
    state: "active",
    team,
    route: toRouteInfo(),
    progress: computeProgress(ROUTE, isDemo ? demoDistanceM : teamDistance),
    my_contribution_m: wholeMeters(myDistance),
    is_demo: isDemo,
  };
}

export function getCheckpointCard(
  userId: string,
  checkpointId: string,
  opts?: { demoDistanceM?: number | null },
): JourneyCheckpointCardResponse | null {
  const state = getJourneyState(userId, opts);
  if (state.state !== "active") return null;

  const points = state.progress.checkpoints;
  const index = points.findIndex((point) => point.id === checkpointId);
  if (index < 0) return null;

  return {
    checkpoint: points[index],
    route: state.route,
    distance_m: state.progress.distance_m,
    prev: neighbor(points[index - 1]),
    next: neighbor(points[index + 1]),
    is_demo: state.is_demo,
  };
}
