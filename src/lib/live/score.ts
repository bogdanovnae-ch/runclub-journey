import {
  closestApproach,
  haversineM,
  headingDeltaDeg,
  minPolylineDistanceM,
  paceToSpeedMps,
} from "@/lib/geo";
import type { Coords, Polyline } from "@/types/api";

/**
 * Скоринг совместимости Live Join.
 *
 * compatibility = w1*proximity + w2*pace_match + w3*route_intersection + w4*time_window
 *
 * Веса подобраны по приоритетам из docs/RESEARCH.md: пользователи при выборе
 * партнёра в первую очередь смотрят на темп, время и местоположение.
 */
export const WEIGHTS = {
  proximity: 0.35,
  pace: 0.25,
  route: 0.3,
  freshness: 0.1,
} as const;

/** Максимальная разница темпа, при которой совместимость ещё не нулевая. */
export const MAX_PACE_DELTA_SEC = 90;

/** Порог, ниже которого маршруты считаются пересекающимися. */
export const ROUTE_MATCH_DISTANCE_M = 150;

/** Свежесть heartbeat: старше этого значения — сессия считается протухшей. */
export const LIVE_TTL_SEC = 60;

export interface RunnerState {
  position: Coords;
  headingDeg: number | null;
  paceSecPerKm: number;
  speedMps?: number | null;
  plannedPolyline?: Polyline | null;
  lastSeenAt?: string;
}

export interface ScoreResult {
  compatibility: number;
  etaMeetSec: number | null;
  meetPoint: Coords | null;
  factors: {
    distance_m: number;
    pace_delta_sec: number;
    intersection_prob: number;
    freshness: number;
  };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function speedOf(runner: RunnerState): number {
  if (runner.speedMps && runner.speedMps > 0) return runner.speedMps;
  return paceToSpeedMps(runner.paceSecPerKm);
}

function freshnessOf(runner: RunnerState): number {
  if (!runner.lastSeenAt) return 1;
  const ageSec = (Date.now() - new Date(runner.lastSeenAt).getTime()) / 1000;
  return clamp01(1 - ageSec / LIVE_TTL_SEC);
}

/**
 * Вероятность пересечения маршрутов.
 * Если у обоих есть планируемая полилиния — сравниваем геометрию,
 * иначе прогнозируем движение по текущему курсу и ищем ближайшее сближение.
 */
function routeIntersection(
  me: RunnerState,
  other: RunnerState,
  approachDistanceM: number,
): number {
  if (me.plannedPolyline?.length && other.plannedPolyline?.length) {
    const minDistance = minPolylineDistanceM(
      me.plannedPolyline,
      other.plannedPolyline,
    );
    return clamp01(1 - minDistance / (ROUTE_MATCH_DISTANCE_M * 4));
  }

  const geometric = clamp01(1 - approachDistanceM / 400);

  if (me.headingDeg == null || other.headingDeg == null) {
    return geometric * 0.7;
  }

  // Встречные и сонаправленные курсы дают шанс пересечься,
  // расходящиеся под прямым углом — почти нет.
  const delta = headingDeltaDeg(me.headingDeg, other.headingDeg);
  const headingFactor = delta <= 45 || delta >= 135 ? 1 : 0.5;
  return clamp01(geometric * headingFactor);
}

export function scoreCandidate(
  me: RunnerState,
  other: RunnerState,
  radiusM: number,
): ScoreResult {
  const distanceM = Math.round(haversineM(me.position, other.position));
  const paceDelta = Math.abs(me.paceSecPerKm - other.paceSecPerKm);

  const approach = closestApproach(
    {
      position: me.position,
      heading: me.headingDeg ?? 0,
      speedMps: speedOf(me),
    },
    {
      position: other.position,
      heading: other.headingDeg ?? 0,
      speedMps: speedOf(other),
    },
  );

  const proximity = clamp01(1 - distanceM / Math.max(1, radiusM));
  const paceMatch = clamp01(1 - paceDelta / MAX_PACE_DELTA_SEC);
  const intersection = routeIntersection(me, other, approach.distanceM);
  const freshness = freshnessOf(other);

  const compatibility =
    WEIGHTS.proximity * proximity +
    WEIGHTS.pace * paceMatch +
    WEIGHTS.route * intersection +
    WEIGHTS.freshness * freshness;

  const canMeet = approach.distanceM <= ROUTE_MATCH_DISTANCE_M * 2;

  return {
    compatibility: Math.round(clamp01(compatibility) * 100) / 100,
    etaMeetSec: canMeet ? approach.timeSec : null,
    meetPoint: canMeet ? approach.meetPoint : null,
    factors: {
      distance_m: distanceM,
      pace_delta_sec: paceDelta,
      intersection_prob: Math.round(intersection * 100) / 100,
      freshness: Math.round(freshness * 100) / 100,
    },
  };
}
