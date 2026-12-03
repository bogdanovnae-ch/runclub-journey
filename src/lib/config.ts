import type { Coords } from "@/types/api";

const toNumber = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Город запуска MVP: используется как центр карты по умолчанию. */
export const DEFAULT_CITY =
  process.env.NEXT_PUBLIC_DEFAULT_CITY ?? "Красноярск";

export const DEFAULT_CENTER: Coords = {
  lat: toNumber(process.env.NEXT_PUBLIC_DEFAULT_LAT, 56.0153),
  lon: toNumber(process.env.NEXT_PUBLIC_DEFAULT_LON, 92.8932),
};

export const DEFAULT_ZOOM = toNumber(process.env.NEXT_PUBLIC_DEFAULT_ZOOM, 12);

/** Интервал опроса live-состояния, мс (WebSocket в веб-MVP заменён на polling). */
export const LIVE_POLL_INTERVAL_MS = 4000;

/** Интервал опроса новых сообщений чата, мс. */
export const CHAT_POLL_INTERVAL_MS = 3000;

/** Радиус поиска по умолчанию, м. */
export const DEFAULT_SEARCH_RADIUS_M = 5000;
