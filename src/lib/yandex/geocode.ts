import type { GeocodeResult } from "@/types/api";

const GEOCODER_ENDPOINT = "https://geocode-maps.yandex.ru/1.x/";

/** Причина, по которой геокодер не вернул результатов. */
export type GeocoderStatus =
  | "ok"
  | "empty"
  | "no_key"
  | "forbidden"
  | "http_error"
  | "network_error";

export interface GeocodeOutcome {
  items: GeocodeResult[];
  status: GeocoderStatus;
  /** Человекочитаемая подсказка для интерфейса. */
  hint: string | null;
}

interface GeoObject {
  name?: string;
  description?: string;
  Point?: { pos?: string };
}

function parseResults(payload: unknown): GeocodeResult[] {
  const members = (
    payload as {
      response?: {
        GeoObjectCollection?: {
          featureMember?: { GeoObject?: GeoObject }[];
        };
      };
    }
  )?.response?.GeoObjectCollection?.featureMember;

  if (!Array.isArray(members)) return [];

  return members
    .map((member) => member.GeoObject)
    .filter((item): item is GeoObject => Boolean(item?.Point?.pos))
    .map((item) => {
      // Яндекс отдаёт "lon lat".
      const [lon, lat] = (item.Point?.pos ?? "").split(" ").map(Number);
      return {
        name: item.name ?? "",
        description: item.description ?? "",
        lat,
        lon,
        provider: "yandex_geocoder" as const,
      };
    })
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
}

function hintFor(status: GeocoderStatus): string | null {
  switch (status) {
    case "no_key":
      return "Не задан YANDEX_GEOCODER_API_KEY в .env.local";
    case "forbidden":
      return "Ключ не подходит для HTTP Геокодера: включите API «Геокодер» в кабинете разработчика Яндекса";
    case "http_error":
      return "Сервис геокодирования вернул ошибку, попробуйте позже";
    case "network_error":
      return "Не удалось связаться с геокодером Яндекса";
    case "empty":
      return "Адрес не найден";
    default:
      return null;
  }
}

async function request(params: URLSearchParams): Promise<GeocodeOutcome> {
  const apiKey = process.env.YANDEX_GEOCODER_API_KEY;
  if (!apiKey) {
    return { items: [], status: "no_key", hint: hintFor("no_key") };
  }

  params.set("apikey", apiKey);
  params.set("format", "json");
  params.set("lang", "ru_RU");

  try {
    // В кабинете Яндекса часто стоит ограничение по HTTP Referer.
    // Браузер его шлёт сам, а серверный fetch — нет; без заголовка ключ
    // отвечает 403 Invalid api key, хотя в кабинете Геокодер «Активен».
    const response = await fetch(`${GEOCODER_ENDPOINT}?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
      headers: {
        Referer: process.env.YANDEX_API_REFERER ?? "https://runclub-au.ru/",
      },
    });

    if (response.status === 403 || response.status === 401) {
      return {
        items: [],
        status: "forbidden",
        hint: hintFor("forbidden"),
      };
    }
    if (!response.ok) {
      return { items: [], status: "http_error", hint: hintFor("http_error") };
    }

    const items = parseResults(await response.json());
    return items.length > 0
      ? { items, status: "ok", hint: null }
      : { items: [], status: "empty", hint: hintFor("empty") };
  } catch {
    return { items: [], status: "network_error", hint: hintFor("network_error") };
  }
}

/** Прямое геокодирование: текст → координаты. */
export function geocode(
  text: string,
  options?: { limit?: number; near?: { lat: number; lon: number } },
): Promise<GeocodeOutcome> {
  const params = new URLSearchParams({
    geocode: text,
    results: String(options?.limit ?? 5),
  });
  if (options?.near) {
    params.set("ll", `${options.near.lon},${options.near.lat}`);
    params.set("spn", "0.6,0.6");
  }
  return request(params);
}

/** Обратное геокодирование: координаты → адрес. */
export async function reverseGeocode(
  lat: number,
  lon: number,
): Promise<GeocodeOutcome> {
  return request(
    new URLSearchParams({
      geocode: `${lon},${lat}`,
      sco: "longlat",
      kind: "house",
      results: "1",
    }),
  );
}

export function geocoderConfigured(): boolean {
  return Boolean(process.env.YANDEX_GEOCODER_API_KEY);
}
