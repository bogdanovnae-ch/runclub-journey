"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";

/**
 * Ручная запись тренировки: сценарий «пользователь отслеживает прогресс»
 * из docs/ARCHITECTURE.md без нативного GPS-трекера.
 */
export default function FinishRunForm() {
  const router = useRouter();
  const [distanceKm, setDistanceKm] = useState(5);
  const [durationMin, setDurationMin] = useState(30);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    setError(null);
    setStatus(null);

    const distanceM = Math.round(distanceKm * 1000);
    const durationSec = Math.round(durationMin * 60);

    try {
      const result = await api.post<{
        new_achievements: string[];
      }>("/runs/manual/finish", {
        distance_m: distanceM,
        duration_sec: durationSec,
        avg_pace_sec_per_km: Math.round(durationSec / distanceKm),
      });

      const earned = result.new_achievements;
      setStatus(
        earned.length > 0
          ? `Тренировка записана. Новые достижения: ${earned.join(", ")}`
          : "Тренировка записана",
      );
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="mt-5 space-y-3 border-t border-white/10 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="stat-label">Записать тренировку</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="f_distance">
            Дистанция, км
          </label>
          <input
            id="f_distance"
            type="number"
            min={0.5}
            step={0.5}
            className="input"
            value={distanceKm}
            onChange={(event) => setDistanceKm(Number(event.target.value))}
          />
        </div>
        <div>
          <label className="label" htmlFor="f_duration">
            Время, мин
          </label>
          <input
            id="f_duration"
            type="number"
            min={1}
            className="input"
            value={durationMin}
            onChange={(event) => setDurationMin(Number(event.target.value))}
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-300">{error}</p>}
      {status && !error && <p className="text-xs text-lime-300">{status}</p>}

      <button type="submit" className="btn-ghost text-xs" disabled={pending}>
        Добавить в историю
      </button>
    </form>
  );
}
