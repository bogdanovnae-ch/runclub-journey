"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import YandexMap, { type MapMarker } from "@/components/map/YandexMap";
import { api, errorMessage } from "@/lib/api-client";
import { DEFAULT_ZOOM } from "@/lib/config";
import { formatDistance, formatDuration, formatPace } from "@/lib/format";
import { searchAddressViaJsApi } from "@/lib/yandex/search";
import type {
  Club,
  Coords,
  MapsRouteResponse,
  Polyline,
  Run,
  RunVisibility,
} from "@/types/api";

interface RouteBuilderProps {
  center: Coords;
  defaultPace: number;
  clubs: Club[];
}

function defaultStartValue(): string {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function RouteBuilder({
  center,
  defaultPace,
  clubs,
}: RouteBuilderProps) {
  const router = useRouter();

  const [points, setPoints] = useState<Coords[]>([]);
  const [route, setRoute] = useState<MapsRouteResponse | null>(null);
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState(defaultStartValue());
  const [paceMinutes, setPaceMinutes] = useState(Math.floor(defaultPace / 60));
  const [paceSeconds, setPaceSeconds] = useState(defaultPace % 60);
  const [visibility, setVisibility] = useState<RunVisibility>("public");
  const [clubId, setClubId] = useState<string>("");
  const [addressQuery, setAddressQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [createdRun, setCreatedRun] = useState<Run | null>(null);

  const paceSecPerKm = paceMinutes * 60 + paceSeconds;

  const markers = useMemo<MapMarker[]>(
    () =>
      points.map((point, index) => ({
        id: `point-${index}`,
        lat: point.lat,
        lon: point.lon,
        kind: index === 0 ? "me" : "point",
        glyph: String(index + 1),
      })),
    [points],
  );

  const polyline: Polyline = route?.polyline ?? [];

  const addPoint = (coords: Coords) => {
    setPoints((previous) => [...previous, coords]);
    setRoute(null);
    setCreatedRun(null);
  };

  const undoPoint = () => {
    setPoints((previous) => previous.slice(0, -1));
    setRoute(null);
  };

  const clearPoints = () => {
    setPoints([]);
    setRoute(null);
    setCreatedRun(null);
  };

  const findAddress = async () => {
    if (!addressQuery.trim()) return;
    setPending(true);
    setError(null);
    try {
      // Сначала поиск через JS API (тот же ключ, что и у карты),
      // затем серверный прокси на HTTP Геокодер.
      const viaJsApi = await searchAddressViaJsApi(addressQuery, center, 1);
      const jsHit = viaJsApi?.[0];
      if (jsHit) {
        addPoint({ lat: jsHit.lat, lon: jsHit.lon });
        setStatus(`Добавлена точка: ${jsHit.name}`);
        setAddressQuery("");
        return;
      }

      const response = await api.get<{
        items: { name: string; lat: number; lon: number }[];
        hint: string | null;
      }>(
        `/maps/geocode?text=${encodeURIComponent(addressQuery)}&lat=${center.lat}&lon=${center.lon}&limit=1`,
      );
      const first = response.items[0];
      if (!first) {
        setStatus(
          response.hint ??
            "Адрес не найден — поставьте точку кликом по карте",
        );
        return;
      }
      addPoint({ lat: first.lat, lon: first.lon });
      setStatus(`Добавлена точка: ${first.name}`);
      setAddressQuery("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const buildRoute = async () => {
    if (points.length < 2) {
      setError("Поставьте минимум две точки на карте");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api.post<MapsRouteResponse>("/maps/route", {
        from: points[0],
        to: points[points.length - 1],
        waypoints: points.slice(1, -1),
        mode: "pedestrian",
      });
      setRoute(result);
      setStatus(
        result.provider === "yandex_routing"
          ? "Маршрут построен через Яндекс Routing"
          : result.provider === "osrm_foot"
            ? "Маршрут по улицам через OpenStreetMap (Яндекс Router платный — ключ не принял запрос)"
            : `Маршрут по прямым между точками. ${result.note ?? ""}`.trim(),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const createRun = async () => {
    if (!route) {
      setError("Сначала постройте маршрут");
      return;
    }
    if (!title.trim()) {
      setError("Укажите название пробежки");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const savedRoute = await api.post<{ id: string }>("/routes", {
        title: title.trim(),
        start: points[0],
        waypoints: points.slice(1, -1),
        end: points[points.length - 1],
        distance_m: route.distance_m,
        yandex_route: {
          provider: route.provider,
          mode: "pedestrian",
          polyline: route.polyline,
        },
      });

      const run = await api.post<Run>("/runs", {
        route_id: savedRoute.id,
        title: title.trim(),
        start: points[0],
        distance_m: route.distance_m,
        planned_start_at: new Date(startAt).toISOString(),
        pace_sec_per_km: paceSecPerKm,
        visibility: clubId ? "club" : visibility,
        club_id: clubId || null,
        yandex_route: {
          provider: route.provider,
          polyline: route.polyline,
          mode: "pedestrian",
        },
      });

      setCreatedRun(run);
      setStatus("Пробежка создана — теперь её видно в поиске компании");
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Создать маршрут</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Кликайте по карте, чтобы поставить точки маршрута, затем задайте время
          и темп и пригласите клуб.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="card space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="grow">
              <label className="label" htmlFor="address">
                Найти точку по адресу
              </label>
              <input
                id="address"
                className="input"
                value={addressQuery}
                placeholder="Остров Татышев, главный вход"
                onChange={(event) => setAddressQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void findAddress();
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="btn-ghost text-xs"
              disabled={pending}
              onClick={() => void findAddress()}
            >
              Добавить точку
            </button>
          </div>

          <div className="h-96">
            <YandexMap
              center={points[0] ?? center}
              zoom={DEFAULT_ZOOM + 2}
              markers={markers}
              lines={
                polyline.length > 1
                  ? [{ id: "route", coordinates: polyline }]
                  : []
              }
              onMapClick={addPoint}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="badge">точек: {points.length}</span>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={undoPoint}
              disabled={points.length === 0}
            >
              Убрать последнюю
            </button>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={clearPoints}
              disabled={points.length === 0}
            >
              Очистить
            </button>
            <button
              type="button"
              className="btn-primary text-xs"
              onClick={() => void buildRoute()}
              disabled={pending || points.length < 2}
            >
              Построить маршрут
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {route && (
            <div className="card">
              <p className="stat-label">Маршрут</p>
              <p className="stat-value mt-1">
                {formatDistance(route.distance_m)}
              </p>
              <p className="mt-2 text-xs text-neutral-400">
                Ожидаемое время: {formatDuration(route.duration_sec)} · источник:{" "}
                {route.provider === "yandex_routing"
                  ? "Яндекс Routing"
                  : route.provider === "osrm_foot"
                    ? "OpenStreetMap (OSRM)"
                    : "геодезический фолбэк"}
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                В темпе {formatPace(paceSecPerKm)} это{" "}
                {formatDuration((route.distance_m / 1000) * paceSecPerKm)}
              </p>
            </div>
          )}

          <div className="card space-y-4">
            <div>
              <label className="label" htmlFor="title">
                Название пробежки
              </label>
              <input
                id="title"
                className="input"
                value={title}
                placeholder="Вечерний круг по Татышеву"
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>

            <div>
              <label className="label" htmlFor="start_at">
                Старт
              </label>
              <input
                id="start_at"
                type="datetime-local"
                className="input"
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="pace_min">
                  Темп, мин
                </label>
                <input
                  id="pace_min"
                  type="number"
                  min={3}
                  max={12}
                  className="input"
                  value={paceMinutes}
                  onChange={(event) =>
                    setPaceMinutes(Number(event.target.value))
                  }
                />
              </div>
              <div>
                <label className="label" htmlFor="pace_sec">
                  сек
                </label>
                <input
                  id="pace_sec"
                  type="number"
                  min={0}
                  max={59}
                  step={5}
                  className="input"
                  value={paceSeconds}
                  onChange={(event) =>
                    setPaceSeconds(Number(event.target.value))
                  }
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="visibility">
                Кто видит пробежку
              </label>
              <select
                id="visibility"
                className="input"
                value={clubId ? "club" : visibility}
                disabled={Boolean(clubId)}
                onChange={(event) =>
                  setVisibility(event.target.value as RunVisibility)
                }
              >
                <option value="public">Все в городе</option>
                <option value="friends">Только друзья</option>
              </select>
            </div>

            {clubs.length > 0 && (
              <div>
                <label className="label" htmlFor="club">
                  Пригласить клуб
                </label>
                <select
                  id="club"
                  className="input"
                  value={clubId}
                  onChange={(event) => setClubId(event.target.value)}
                >
                  <option value="">Без клуба</option>
                  {clubs.map((club) => (
                    <option key={club.id} value={club.id}>
                      {club.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">
                {error}
              </p>
            )}
            {status && !error && (
              <p className="text-xs text-neutral-400">{status}</p>
            )}

            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => void createRun()}
              disabled={pending || !route}
            >
              Создать совместную пробежку
            </button>

            {createdRun && (
              <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 p-3 text-xs text-lime-200">
                «{createdRun.title}» создана.{" "}
                <a href="/search" className="underline">
                  Открыть поиск компании
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
