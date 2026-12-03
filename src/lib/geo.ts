import type { Coords, Polyline } from "@/types/api";

const EARTH_RADIUS_M = 6_371_000;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Расстояние между точками по большому кругу, метры. */
export function haversineM(a: Coords, b: Coords): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Азимут из точки a в точку b, градусы 0..360. */
export function bearingDeg(a: Coords, b: Coords): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLon = toRad(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Наименьшая разница между двумя азимутами, 0..180. */
export function headingDeltaDeg(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

/** Точка на расстоянии distanceM по азимуту bearing. */
export function destinationPoint(
  origin: Coords,
  bearing: number,
  distanceM: number,
): Coords {
  const angular = distanceM / EARTH_RADIUS_M;
  const brg = toRad(bearing);
  const lat1 = toRad(origin.lat);
  const lon1 = toRad(origin.lon);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) +
      Math.cos(lat1) * Math.sin(angular) * Math.cos(brg),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brg) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: toDeg(lat2), lon: ((toDeg(lon2) + 540) % 360) - 180 };
}

/** Промежуточная точка на отрезке a→b, fraction 0..1. */
export function interpolate(a: Coords, b: Coords, fraction: number): Coords {
  const d = haversineM(a, b);
  if (d === 0) return { ...a };
  return destinationPoint(a, bearingDeg(a, b), d * fraction);
}

/** Длина полилинии в метрах. */
export function polylineLengthM(polyline: Polyline): number {
  let total = 0;
  for (let i = 1; i < polyline.length; i += 1) {
    total += haversineM(
      { lat: polyline[i - 1][0], lon: polyline[i - 1][1] },
      { lat: polyline[i][0], lon: polyline[i][1] },
    );
  }
  return Math.round(total);
}

/** Уплотнение ломаной: между точками добавляются промежуточные каждые ~stepM. */
export function densifyPath(points: Coords[], stepM = 120): Polyline {
  const result: Polyline = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i];
    const to = points[i + 1];
    const segment = haversineM(from, to);
    const steps = Math.max(1, Math.round(segment / stepM));
    for (let s = 0; s < steps; s += 1) {
      const point = interpolate(from, to, s / steps);
      result.push([round6(point.lat), round6(point.lon)]);
    }
  }
  const last = points[points.length - 1];
  result.push([round6(last.lat), round6(last.lon)]);
  return result;
}

/** Позиция на полилинии по пройденной дистанции, метры от начала. */
export function pointAtDistance(
  polyline: Polyline,
  distanceM: number,
): { point: Coords; heading: number } {
  if (polyline.length === 0) {
    return { point: { lat: 0, lon: 0 }, heading: 0 };
  }
  if (polyline.length === 1) {
    return {
      point: { lat: polyline[0][0], lon: polyline[0][1] },
      heading: 0,
    };
  }

  const total = polylineLengthM(polyline);
  const target = total === 0 ? 0 : mod(distanceM, total);

  let travelled = 0;
  for (let i = 1; i < polyline.length; i += 1) {
    const from = { lat: polyline[i - 1][0], lon: polyline[i - 1][1] };
    const to = { lat: polyline[i][0], lon: polyline[i][1] };
    const segment = haversineM(from, to);
    if (travelled + segment >= target) {
      const fraction = segment === 0 ? 0 : (target - travelled) / segment;
      return {
        point: interpolate(from, to, fraction),
        heading: bearingDeg(from, to),
      };
    }
    travelled += segment;
  }

  const lastFrom = {
    lat: polyline[polyline.length - 2][0],
    lon: polyline[polyline.length - 2][1],
  };
  const lastTo = {
    lat: polyline[polyline.length - 1][0],
    lon: polyline[polyline.length - 1][1],
  };
  return { point: lastTo, heading: bearingDeg(lastFrom, lastTo) };
}

/**
 * Ближайшее сближение двух бегунов, движущихся по прямой с текущим курсом.
 * Решается аналитически в локальной плоской системе координат.
 */
export function closestApproach(
  a: { position: Coords; heading: number; speedMps: number },
  b: { position: Coords; heading: number; speedMps: number },
  horizonSec = 900,
): { timeSec: number; distanceM: number; meetPoint: Coords } {
  const originLat = (a.position.lat + b.position.lat) / 2;
  const metersPerDegLat = 111_320;
  const metersPerDegLon = 111_320 * Math.cos(toRad(originLat));

  const toXY = (c: Coords) => ({
    x: (c.lon - a.position.lon) * metersPerDegLon,
    y: (c.lat - a.position.lat) * metersPerDegLat,
  });
  const toCoords = (p: { x: number; y: number }): Coords => ({
    lat: a.position.lat + p.y / metersPerDegLat,
    lon: a.position.lon + p.x / metersPerDegLon,
  });

  const velocity = (heading: number, speed: number) => ({
    x: Math.sin(toRad(heading)) * speed,
    y: Math.cos(toRad(heading)) * speed,
  });

  const pA = toXY(a.position);
  const pB = toXY(b.position);
  const vA = velocity(a.heading, a.speedMps);
  const vB = velocity(b.heading, b.speedMps);

  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dvx = vB.x - vA.x;
  const dvy = vB.y - vA.y;

  const relSpeedSq = dvx * dvx + dvy * dvy;
  let t = relSpeedSq === 0 ? 0 : -(dx * dvx + dy * dvy) / relSpeedSq;
  t = Math.max(0, Math.min(horizonSec, t));

  const sepX = dx + dvx * t;
  const sepY = dy + dvy * t;
  const distanceM = Math.sqrt(sepX * sepX + sepY * sepY);

  const meetX = (pA.x + vA.x * t + (pB.x + vB.x * t)) / 2;
  const meetY = (pA.y + vA.y * t + (pB.y + vB.y * t)) / 2;

  return {
    timeSec: Math.round(t),
    distanceM: Math.round(distanceM),
    meetPoint: toCoords({ x: meetX, y: meetY }),
  };
}

/** Минимальное расстояние между двумя полилиниями (грубая оценка по вершинам). */
export function minPolylineDistanceM(a: Polyline, b: Polyline): number {
  let min = Number.POSITIVE_INFINITY;
  const stepA = Math.max(1, Math.floor(a.length / 40));
  const stepB = Math.max(1, Math.floor(b.length / 40));
  for (let i = 0; i < a.length; i += stepA) {
    for (let j = 0; j < b.length; j += stepB) {
      const d = haversineM(
        { lat: a[i][0], lon: a[i][1] },
        { lat: b[j][0], lon: b[j][1] },
      );
      if (d < min) min = d;
    }
  }
  return Number.isFinite(min) ? Math.round(min) : Number.POSITIVE_INFINITY;
}

/** Темп (сек/км) в скорость (м/с). */
export function paceToSpeedMps(paceSecPerKm: number): number {
  if (paceSecPerKm <= 0) return 0;
  return 1000 / paceSecPerKm;
}

/** Скорость (м/с) в темп (сек/км). */
export function speedToPaceSecPerKm(speedMps: number): number {
  if (speedMps <= 0) return 0;
  return Math.round(1000 / speedMps);
}

export function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function mod(value: number, m: number): number {
  return ((value % m) + m) % m;
}

/** Уменьшение точности координат для приватной выдачи (~300 м). */
export function coarsen(coords: Coords, precision = 3): Coords {
  const factor = 10 ** precision;
  return {
    lat: Math.round(coords.lat * factor) / factor,
    lon: Math.round(coords.lon * factor) / factor,
  };
}
