"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import YandexMap, { type MapLine, type MapMarker } from "@/components/map/YandexMap";
import RunCard from "@/components/runs/RunCard";
import { api, errorMessage } from "@/lib/api-client";
import { DEFAULT_SEARCH_RADIUS_M, DEFAULT_ZOOM } from "@/lib/config";
import { formatDistance, formatPace, levelLabel } from "@/lib/format";
import type { Coords, NearbyUser, Run } from "@/types/api";

type Tab = "runs" | "runners";

interface SearchExplorerProps {
  center: Coords;
  initialRuns: Run[];
  initialRunners: NearbyUser[];
  myPace: number;
}

const RADIUS_OPTIONS = [1000, 2000, 5000, 15000];

export default function SearchExplorer({
  center,
  initialRuns,
  initialRunners,
  myPace,
}: SearchExplorerProps) {
  const [tab, setTab] = useState<Tab>("runs");
  const [origin, setOrigin] = useState<Coords>(center);
  const [radiusM, setRadiusM] = useState(DEFAULT_SEARCH_RADIUS_M);
  const [paceWindow, setPaceWindow] = useState(0);
  const [onlyToday, setOnlyToday] = useState(false);
  const [runs, setRuns] = useState(initialRuns);
  const [runners, setRunners] = useState(initialRunners);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPending(true);
    setError(null);

    const paceParams =
      paceWindow > 0
        ? `&pace_min=${myPace - paceWindow}&pace_max=${myPace + paceWindow}`
        : "";

    const timeParams = onlyToday
      ? `&from=${new Date().toISOString()}&to=${new Date(
          new Date().setHours(23, 59, 59, 999),
        ).toISOString()}`
      : "";

    try {
      const [runsResponse, runnersResponse] = await Promise.all([
        api.get<{ items: Run[] }>(
          `/runs?lat=${origin.lat}&lon=${origin.lon}&radius_m=${radiusM}${paceParams}${timeParams}`,
        ),
        api.get<{ items: NearbyUser[] }>(
          `/users/nearby?lat=${origin.lat}&lon=${origin.lon}&radius_m=${radiusM}${paceParams}`,
        ),
      ]);
      setRuns(runsResponse.items);
      setRunners(runnersResponse.items);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }, [origin, radiusM, paceWindow, onlyToday, myPace]);

  useEffect(() => {
    void load();
  }, [load]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoNote("Браузер не поддерживает геолокацию");
      return;
    }
    setGeoNote("Определяем ваше местоположение…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
        setGeoNote(null);
      },
      () => setGeoNote("Не удалось получить геолокацию — используем центр города"),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const markers = useMemo<MapMarker[]>(() => {
    const items: MapMarker[] = [
      { id: "origin", lat: origin.lat, lon: origin.lon, kind: "me", glyph: "Я" },
    ];

    if (tab === "runs") {
      runs.forEach((run) =>
        items.push({
          id: run.id,
          lat: run.start.lat,
          lon: run.start.lon,
          kind: "run",
          label: run.title,
          onSelect: () => setSelectedId(run.id),
        }),
      );
    } else {
      runners
        .filter((runner) => runner.lat != null && runner.lon != null)
        .forEach((runner) =>
          items.push({
            id: runner.id,
            lat: runner.lat as number,
            lon: runner.lon as number,
            kind: "runner",
            label: runner.display_name,
            onSelect: () => setSelectedId(runner.id),
          }),
        );
    }

    return items;
  }, [origin, runs, runners, tab]);

  const lines = useMemo<MapLine[]>(() => {
    if (tab !== "runs") return [];
    const selected = runs.find((run) => run.id === selectedId);
    if (!selected?.polyline) return [];
    return [{ id: selected.id, coordinates: selected.polyline }];
  }, [runs, selectedId, tab]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Поиск компании</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Пробежки и бегуны рядом с фильтрами по темпу и времени.
        </p>
      </header>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="label">Показать</span>
            <div className="flex gap-1">
              <button
                type="button"
                className={tab === "runs" ? "nav-link-active" : "nav-link"}
                onClick={() => setTab("runs")}
              >
                Пробежки ({runs.length})
              </button>
              <button
                type="button"
                className={tab === "runners" ? "nav-link-active" : "nav-link"}
                onClick={() => setTab("runners")}
              >
                Бегуны ({runners.length})
              </button>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="radius">
              Радиус
            </label>
            <select
              id="radius"
              className="input"
              value={radiusM}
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
              Разница темпа
            </label>
            <select
              id="pace"
              className="input"
              value={paceWindow}
              onChange={(event) => setPaceWindow(Number(event.target.value))}
            >
              <option value={0}>любой</option>
              <option value={20}>±20 с/км</option>
              <option value={45}>±45 с/км</option>
              <option value={90}>±1:30 /км</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-300">
            <input
              type="checkbox"
              checked={onlyToday}
              onChange={(event) => setOnlyToday(event.target.checked)}
              className="size-4 accent-lime-400"
            />
            Только сегодня
          </label>

          <button type="button" className="btn-ghost text-xs" onClick={useMyLocation}>
            Искать вокруг меня
          </button>
        </div>

        {(geoNote || error || pending) && (
          <p className="text-xs text-neutral-400">
            {error ?? geoNote ?? "Обновляем результаты…"}
          </p>
        )}

        <div className="h-80 sm:h-96">
          <YandexMap
            center={origin}
            zoom={radiusM > 6000 ? DEFAULT_ZOOM - 1 : DEFAULT_ZOOM + 1}
            markers={markers}
            lines={lines}
            followCenter
          />
        </div>
      </div>

      {tab === "runs" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {runs.length === 0 && (
            <p className="card text-sm text-neutral-400">
              В этом радиусе пробежек нет. Расширьте радиус или создайте свою.
            </p>
          )}
          {runs.map((run) => (
            <RunCard key={run.id} run={run} joinable />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {runners.length === 0 && (
            <p className="card text-sm text-neutral-400">
              Рядом никого не найдено. Попробуйте увеличить радиус.
            </p>
          )}
          {runners.map((runner) => (
            <RunnerCard key={runner.id} runner={runner} />
          ))}
        </div>
      )}
    </div>
  );
}

function RunnerCard({ runner }: { runner: NearbyUser }) {
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const addFriend = async () => {
    setPending(true);
    try {
      await api.post("/friends/requests", { user_id: runner.id });
      setStatus("Заявка отправлена");
    } catch (caught) {
      setStatus(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const openChat = async () => {
    setPending(true);
    try {
      const chat = await api.post<{ id: string }>("/chats", {
        user_id: runner.id,
      });
      window.location.href = `/chats/${chat.id}`;
    } catch (caught) {
      setStatus(errorMessage(caught));
      setPending(false);
    }
  };

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-neutral-50">
            {runner.display_name}
          </h3>
          <p className="mt-0.5 text-xs text-neutral-400">
            {runner.city} · {levelLabel(runner.level)}
          </p>
        </div>
        {runner.is_live && <span className="badge-live">бежит сейчас</span>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="badge">{formatPace(runner.preferred_pace_sec_per_km)}</span>
        <span className="badge">
          обычно {formatDistance(runner.preferred_distance_m)}
        </span>
        <span className="badge">в {formatDistance(runner.distance_m)}</span>
      </div>

      {runner.bio && (
        <p className="mt-3 text-sm text-neutral-300">{runner.bio}</p>
      )}

      {status && <p className="mt-3 text-xs text-neutral-400">{status}</p>}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className="btn-primary text-xs"
          disabled={pending}
          onClick={() => void openChat()}
        >
          Написать
        </button>
        <button
          type="button"
          className="btn-ghost text-xs"
          disabled={pending}
          onClick={() => void addFriend()}
        >
          В друзья
        </button>
      </div>
    </article>
  );
}
