import { densifyPath, polylineLengthM } from "@/lib/geo";
import type { Coords, MapsRouteResponse, Polyline } from "@/types/api";

/** Темп бега для оценки времени в фолбэке, сек/км. */
const FALLBACK_PACE_SEC_PER_KM = 360;

const ROUTER_ENDPOINT = "https://api.routing.yandex.net/v2/route";

/** Публичный OSRM: пешеходный маршрут по дорогам OpenStreetMap (бесплатно). */
const OSRM_FOOT_ENDPOINT = "https://router.project-osrm.org/route/v1/foot";

export interface BuildRouteInput {
  from: Coords;
  to: Coords;
  waypoints?: Coords[];
  mode?: "pedestrian";
}

/**
 * Геодезический фолбэк: маршрут строится по точкам напрямую.
 * Последний запасной вариант, если Яндекс Router и OSRM недоступны.
 */
export function geodesicRoute(
  input: BuildRouteInput,
  note: string | null = null,
): MapsRouteResponse {
  const points = [input.from, ...(input.waypoints ?? []), input.to];
  const polyline = densifyPath(points, 80);
  const distanceM = polylineLengthM(polyline);

  return {
    distance_m: distanceM,
    duration_sec: Math.round((distanceM / 1000) * FALLBACK_PACE_SEC_PER_KM),
    polyline,
    provider: "geodesic_fallback",
    note,
  };
}

function parseYandexGeometry(payload: unknown): Polyline | null {
  // Router API возвращает геометрию в разных обёртках в зависимости от версии,
  // поэтому ищем первую пригодную последовательность координат.
  const visit = (node: unknown, depth = 0): Polyline | null => {
    if (depth > 6 || node == null) return null;

    if (Array.isArray(node)) {
      const pairs = node.filter(
        (item): item is [number, number] =>
          Array.isArray(item) &&
          item.length >= 2 &&
          typeof item[0] === "number" &&
          typeof item[1] === "number",
      );
      if (pairs.length >= 2) {
        return pairs.map(([a, b]) =>
          // Yandex отдаёт [lon, lat]; внутренний формат — [lat, lon].
          Math.abs(a) > 90 ? [b, a] : [a, b],
        );
      }
      for (const item of node) {
        const found = visit(item, depth + 1);
        if (found) return found;
      }
      return null;
    }

    if (typeof node === "object") {
      for (const value of Object.values(node as Record<string, unknown>)) {
        const found = visit(value, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };

  return visit(payload);
}

function extractSummary(payload: unknown): {
  distanceM: number | null;
  durationSec: number | null;
} {
  const findNumber = (
    node: unknown,
    keys: string[],
    depth = 0,
  ): number | null => {
    if (depth > 6 || node == null || typeof node !== "object") return null;

    const record = node as Record<string, unknown>;
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "number") return value;
      if (
        value &&
        typeof value === "object" &&
        typeof (value as { value?: unknown }).value === "number"
      ) {
        return (value as { value: number }).value;
      }
    }

    for (const value of Object.values(record)) {
      const found = findNumber(value, keys, depth + 1);
      if (found != null) return found;
    }
    return null;
  };

  return {
    distanceM: findNumber(payload, ["distance", "length"]),
    durationSec: findNumber(payload, ["duration", "time"]),
  };
}

function refererHeaders(): HeadersInit {
  return {
    Referer: process.env.YANDEX_API_REFERER ?? "https://runclub-au.ru/",
  };
}

/**
 * Пешеходный маршрут по дорогам через публичный OSRM (данные OpenStreetMap).
 * Нужен, потому что Яндекс Router — только платный продукт.
 */
async function osrmFootRoute(
  input: BuildRouteInput,
  note: string,
): Promise<MapsRouteResponse | null> {
  const points = [input.from, ...(input.waypoints ?? []), input.to];
  const path = points.map((p) => `${p.lon},${p.lat}`).join(";");
  const url = `${OSRM_FOOT_ENDPOINT}/${path}?overview=full&geometries=geojson`;

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      headers: {
        "User-Agent": "RUNCLUB-school-demo/1.0 (https://runclub-au.ru)",
      },
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      code?: string;
      routes?: {
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: [number, number][] };
      }[];
    };

    const route = payload.routes?.[0];
    const coordinates = route?.geometry?.coordinates;
    if (!route || !coordinates || coordinates.length < 2) return null;

    // GeoJSON: [lon, lat] → внутренний [lat, lon].
    const polyline: Polyline = coordinates.map(([lon, lat]) => [lat, lon]);
    const distanceM = route.distance ?? polylineLengthM(polyline);
    const durationSec =
      route.duration != null
        ? Math.round(route.duration)
        : Math.round((distanceM / 1000) * FALLBACK_PACE_SEC_PER_KM);

    return {
      distance_m: Math.round(distanceM),
      duration_sec: durationSec,
      polyline,
      provider: "osrm_foot",
      note,
    };
  } catch {
    return null;
  }
}

async function fallbackAfterYandex(
  input: BuildRouteInput,
  why: string,
): Promise<MapsRouteResponse> {
  const osrm = await osrmFootRoute(
    input,
    `${why} Маршрут по улицам построен через OpenStreetMap (OSRM).`,
  );
  if (osrm) return osrm;
  return geodesicRoute(
    input,
    `${why} Запасной OpenStreetMap тоже недоступен — показана прямая.`,
  );
}

/**
 * Построение маршрута: сначала Яндекс Router (если ключ принят),
 * иначе бесплатный OSRM по дорогам, иначе прямые между точками.
 */
export async function buildRoute(
  input: BuildRouteInput,
): Promise<MapsRouteResponse> {
  const apiKey = process.env.YANDEX_ROUTING_API_KEY;
  if (!apiKey) {
    return fallbackAfterYandex(
      input,
      "Яндекс Router не настроен (YANDEX_ROUTING_API_KEY).",
    );
  }

  const points = [input.from, ...(input.waypoints ?? []), input.to];
  const waypoints = points.map((p) => `${p.lat},${p.lon}`).join("|");
  // Router API называет пешеходный режим walking.
  const url = `${ROUTER_ENDPOINT}?apikey=${encodeURIComponent(apiKey)}&waypoints=${encodeURIComponent(waypoints)}&mode=walking&lang=ru_RU`;

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
      headers: refererHeaders(),
    });

    if (!response.ok) {
      // У «API получения деталей маршрута» нет бесплатного тарифа —
      // активный ключ в кабинете часто всё равно отвечает Invalid key.
      return fallbackAfterYandex(
        input,
        response.status === 403 || response.status === 401
          ? "Яндекс Router платный и отклонил ключ."
          : `Яндекс Router вернул ${response.status}.`,
      );
    }

    const payload: unknown = await response.json();
    const polyline = parseYandexGeometry(payload);
    if (!polyline) {
      return fallbackAfterYandex(
        input,
        "Яндекс Router не вернул геометрию маршрута.",
      );
    }

    const summary = extractSummary(payload);
    const fallbackDuration = Math.round(
      (polylineLengthM(polyline) / 1000) * FALLBACK_PACE_SEC_PER_KM,
    );

    return {
      distance_m: summary.distanceM ?? polylineLengthM(polyline),
      duration_sec: summary.durationSec ?? fallbackDuration,
      polyline,
      provider: "yandex_routing",
      note: null,
    };
  } catch {
    return fallbackAfterYandex(input, "Яндекс Router недоступен.");
  }
}
