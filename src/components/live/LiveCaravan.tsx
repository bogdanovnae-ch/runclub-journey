"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import YandexMap, { type MapLine, type MapMarker } from "@/components/map/YandexMap";
import { api, errorMessage } from "@/lib/api-client";
import { LIVE_POLL_INTERVAL_MS } from "@/lib/config";
import { bearingDeg, destinationPoint, paceToSpeedMps } from "@/lib/geo";
import { formatDistance, formatEta, formatPace } from "@/lib/format";
import type {
  Coords,
  LiveNearbyItem,
  LiveStateResponse,
  Polyline,
} from "@/types/api";

interface LiveCaravanProps {
  center: Coords;
  defaultPace: number;
  initialState: LiveStateResponse;
  myName: string;
}

type Source = "gps" | "demo";

const RADIUS_OPTIONS = [1000, 2000, 3000];
const DEMO_LOOP_RADIUS_M = 700;

/** Замкнутый демо-маршрут вокруг точки: нужен для показа Live Join без GPS. */
function demoLoop(center: Coords): Polyline {
  const points: Polyline = [];
  for (let angle = 0; angle < 360; angle += 15) {
    const point = destinationPoint(center, angle, DEMO_LOOP_RADIUS_M);
    points.push([point.lat, point.lon]);
  }
  points.push(points[0]);
  return points;
}

export default function LiveCaravan({
  center,
  defaultPace,
  initialState,
  myName,
}: LiveCaravanProps) {
  const [state, setState] = useState(initialState);
  const [source, setSource] = useState<Source | null>(null);
  const [radiusM, setRadiusM] = useState(2000);
  const [paceSecPerKm, setPaceSecPerKm] = useState(defaultPace);
  const [position, setPosition] = useState<Coords | null>(
    initialState.session?.lat != null && initialState.session?.lon != null
      ? { lat: initialState.session.lat, lon: initialState.session.lon }
      : null,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const demoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const demoProgressRef = useRef(0);
  const previousPositionRef = useRef<Coords | null>(null);

  const active = Boolean(state.session?.active);
  const demoPath = useMemo(() => demoLoop(center), [center]);

  const sendHeartbeat = useCallback(
    async (coords: Coords, plannedPolyline?: Polyline | null) => {
      const previous = previousPositionRef.current;
      const heading = previous ? bearingDeg(previous, coords) : null;
      previousPositionRef.current = coords;
      setPosition(coords);

      try {
        const next = await api.patch<LiveStateResponse>("/live/heartbeat", {
          lat: coords.lat,
          lon: coords.lon,
          heading_deg: heading,
          pace_sec_per_km: paceSecPerKm,
          speed_mps: paceToSpeedMps(paceSecPerKm),
          planned_polyline: plannedPolyline ?? undefined,
        });
        setState(next);
        setError(null);
      } catch (caught) {
        setError(errorMessage(caught));
      }
    },
    [paceSecPerKm],
  );

  const stopTracking = useCallback(() => {
    if (watchIdRef.current != null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (demoTimerRef.current) {
      clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
  }, []);

  const startLive = useCallback(
    async (nextSource: Source) => {
      setPending(true);
      setError(null);
      setNote(null);
      previousPositionRef.current = null;

      try {
        await api.post("/live/start", {
          pace_sec_per_km: paceSecPerKm,
          radius_m: radiusM,
          planned_polyline: nextSource === "demo" ? demoPath : null,
        });
        setSource(nextSource);

        if (nextSource === "gps") {
          if (!navigator.geolocation) {
            setError("Браузер не поддерживает геолокацию");
            return;
          }
          watchIdRef.current = navigator.geolocation.watchPosition(
            (geo) => {
              void sendHeartbeat({
                lat: geo.coords.latitude,
                lon: geo.coords.longitude,
              });
            },
            () => {
              setError(
                "Геолокация недоступна. Включите демо-режим, чтобы показать Live Join.",
              );
            },
            { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
          );
        } else {
          demoProgressRef.current = 0;
          setNote(
            "Демо-режим: позиция двигается по кольцу вокруг центра города.",
          );
          const speedMps = paceToSpeedMps(paceSecPerKm);
          const tick = () => {
            demoProgressRef.current += speedMps * 4;
            const index =
              Math.floor(demoProgressRef.current / 60) % demoPath.length;
            const [lat, lon] = demoPath[index];
            void sendHeartbeat({ lat, lon }, demoPath);
          };
          tick();
          demoTimerRef.current = setInterval(tick, 4000);
        }
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setPending(false);
      }
    },
    [demoPath, paceSecPerKm, radiusM, sendHeartbeat],
  );

  const stopLive = useCallback(async () => {
    setPending(true);
    stopTracking();
    try {
      const next = await api.post<LiveStateResponse>("/live/stop");
      setState(next);
      setSource(null);
      setNote("Режим «Я бегу» выключен, координаты больше не передаются.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }, [stopTracking]);

  // Опрос состояния каравана вместо WebSocket (см. docs/CONTEXT.md).
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      api
        .get<LiveStateResponse>("/live/nearby")
        .then(setState)
        .catch(() => undefined);
    }, LIVE_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => stopTracking, [stopTracking]);

  const invite = async (userId: string) => {
    setPending(true);
    try {
      const response = await api.post<{ state: LiveStateResponse }>(
        `/live/match/${userId}/invite`,
      );
      setState(response.state);
      setNote("Приглашение отправлено");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const respond = async (matchId: string, accept: boolean) => {
    setPending(true);
    try {
      const response = await api.post<{ state: LiveStateResponse }>(
        `/live/match/${matchId}/${accept ? "accept" : "decline"}`,
      );
      setState(response.state);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const selected = state.nearby.find((item) => item.user_id === selectedId);

  const markers = useMemo<MapMarker[]>(() => {
    const items: MapMarker[] = [];
    if (position) {
      items.push({
        id: "me",
        lat: position.lat,
        lon: position.lon,
        kind: "me",
        glyph: "Я",
        label: myName,
      });
    }
    state.nearby.forEach((item) =>
      items.push({
        id: item.user_id,
        lat: item.lat,
        lon: item.lon,
        kind: "runner",
        glyph: String(Math.round(item.compatibility * 10)),
        label: `${item.display_name} · ${formatPace(item.pace_sec_per_km)}`,
        onSelect: () => setSelectedId(item.user_id),
      }),
    );
    if (selected?.meet_point) {
      items.push({
        id: "meet",
        lat: selected.meet_point.lat,
        lon: selected.meet_point.lon,
        kind: "meet",
        glyph: "★",
        label: `точка встречи · ${formatEta(selected.eta_meet_sec)}`,
      });
    }
    return items;
  }, [position, state.nearby, selected, myName]);

  const lines = useMemo<MapLine[]>(() => {
    if (source === "demo") {
      return [{ id: "demo", coordinates: demoPath, color: "#4aa8ff", width: 3 }];
    }
    return [];
  }, [source, demoPath]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Живой караван</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Включите «Я бегу» — сервис найдёт бегунов рядом, сравнит темп и
            предложит точку встречи.
          </p>
        </div>
        {active && <span className="badge-live">режим «Я бегу» активен</span>}
      </header>

      <div className="card flex flex-wrap items-end gap-4">
        <div>
          <label className="label" htmlFor="radius">
            Радиус поиска
          </label>
          <select
            id="radius"
            className="input"
            value={radiusM}
            disabled={active}
            onChange={(event) => setRadiusM(Number(event.target.value))}
          >
            {RADIUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatDistance(option)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="pace">
            Мой темп
          </label>
          <select
            id="pace"
            className="input"
            value={paceSecPerKm}
            onChange={(event) => setPaceSecPerKm(Number(event.target.value))}
          >
            {[270, 300, 330, 360, 390, 420].map((option) => (
              <option key={option} value={option}>
                {formatPace(option)}
              </option>
            ))}
          </select>
        </div>

        {active ? (
          <button
            type="button"
            className="btn-danger"
            disabled={pending}
            onClick={() => void stopLive()}
          >
            Остановиться и скрыться
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn-primary"
              disabled={pending}
              onClick={() => void startLive("gps")}
            >
              Я бегу
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={pending}
              onClick={() => void startLive("demo")}
            >
              Демо-режим без GPS
            </button>
          </>
        )}
      </div>

      {(error || note) && (
        <p
          className={
            error
              ? "rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-200"
              : "text-sm text-neutral-400"
          }
        >
          {error ?? note}
        </p>
      )}

      {state.incoming_matches.filter((match) => match.status === "invited")
        .length > 0 && (
        <div className="card border-lime-400/30 bg-lime-400/5">
          <p className="stat-label">Приглашения присоединиться</p>
          <div className="mt-3 space-y-3">
            {state.incoming_matches
              .filter((match) => match.status === "invited")
              .map((match) => (
                <div
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <p className="text-sm">
                    <b>{match.from_user.display_name}</b> предлагает пробежать
                    вместе · совместимость{" "}
                    {Math.round(match.score * 100)}% ·{" "}
                    {formatEta(match.eta_sec)} до встречи
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-primary text-xs"
                      disabled={pending}
                      onClick={() => void respond(match.id, true)}
                    >
                      Принять
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      disabled={pending}
                      onClick={() => void respond(match.id, false)}
                    >
                      Отклонить
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="card h-96 lg:h-[32rem]">
          <YandexMap
            center={position ?? center}
            zoom={14}
            markers={markers}
            lines={lines}
            followCenter={Boolean(position)}
          />
        </div>

        <div className="space-y-3">
          <p className="stat-label">
            Бегуны рядом ({state.nearby.length})
          </p>

          {!active && (
            <p className="card-tight text-sm text-neutral-400">
              Караван показывает бегунов только при активном режиме «Я бегу» —
              так геолокация не передаётся без вашего согласия.
            </p>
          )}

          {active && state.nearby.length === 0 && (
            <p className="card-tight text-sm text-neutral-400">
              Пока никого в радиусе. Расширьте радиус или подождите — данные
              обновляются каждые 4 секунды.
            </p>
          )}

          {state.nearby.map((item) => (
            <CandidateCard
              key={item.user_id}
              item={item}
              selected={item.user_id === selectedId}
              pending={pending}
              onSelect={() => setSelectedId(item.user_id)}
              onInvite={() => void invite(item.user_id)}
            />
          ))}

          {state.outgoing_matches.length > 0 && (
            <div className="card-tight">
              <p className="stat-label">Мои приглашения</p>
              <ul className="mt-2 space-y-1 text-xs text-neutral-400">
                {state.outgoing_matches.map((match) => (
                  <li key={match.id}>
                    {match.to_user.display_name} —{" "}
                    {match.status === "accepted"
                      ? "принято, бегите к точке встречи"
                      : match.status === "declined"
                        ? "отклонено"
                        : "ожидает ответа"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CandidateCard({
  item,
  selected,
  pending,
  onSelect,
  onInvite,
}: {
  item: LiveNearbyItem;
  selected: boolean;
  pending: boolean;
  onSelect: () => void;
  onInvite: () => void;
}) {
  return (
    <article
      className={
        selected
          ? "card-tight border-lime-400/40 bg-lime-400/10"
          : "card-tight cursor-pointer"
      }
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-neutral-50">
            {item.display_name}
          </h3>
          <p className="mt-0.5 text-xs text-neutral-400">
            {formatPace(item.pace_sec_per_km)} ·{" "}
            {formatDistance(item.factors.distance_m)} от вас
          </p>
        </div>
        <span className="badge-live">
          {Math.round(item.compatibility * 100)}%
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1 text-[11px] text-neutral-400">
        <span>Δ темпа: {item.factors.pace_delta_sec} с</span>
        <span>
          пересечение: {Math.round(item.factors.intersection_prob * 100)}%
        </span>
        <span>встреча: {formatEta(item.eta_meet_sec)}</span>
      </div>

      {item.is_demo && (
        <p className="mt-2 text-[11px] text-neutral-500">
          демо-бегун для показа сценария
        </p>
      )}

      <button
        type="button"
        className="btn-primary mt-3 w-full text-xs"
        disabled={pending}
        onClick={(event) => {
          event.stopPropagation();
          onInvite();
        }}
      >
        Позвать пробежать вместе
      </button>
    </article>
  );
}
