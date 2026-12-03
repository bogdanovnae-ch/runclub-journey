"use client";

import { useState } from "react";

import { api } from "@/lib/api-client";
import { formatDistance, formatDuration, formatPace } from "@/lib/format";
import type { StatsResponse } from "@/types/api";

const PERIODS: { value: StatsResponse["period"]; label: string }[] = [
  { value: "week", label: "Неделя" },
  { value: "month", label: "Месяц" },
  { value: "all", label: "Всё время" },
];

export default function StatsPanel({
  initialStats,
}: {
  initialStats: StatsResponse;
}) {
  const [stats, setStats] = useState(initialStats);
  const [pending, setPending] = useState(false);

  const load = async (period: StatsResponse["period"]) => {
    setPending(true);
    try {
      setStats(await api.get<StatsResponse>(`/stats/me?period=${period}`));
    } finally {
      setPending(false);
    }
  };

  const maxDistance = Math.max(
    1,
    ...stats.chart.map((bucket) => bucket.distance_m),
  );

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="stat-label">Статистика</p>
        <div className="flex gap-1">
          {PERIODS.map((period) => (
            <button
              key={period.value}
              type="button"
              className={
                stats.period === period.value ? "nav-link-active" : "nav-link"
              }
              disabled={pending}
              onClick={() => void load(period.value)}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <p className="stat-value">{formatDistance(stats.total_distance_m)}</p>
          <p className="stat-label">дистанция</p>
        </div>
        <div>
          <p className="stat-value">{stats.runs_count}</p>
          <p className="stat-label">тренировок</p>
        </div>
        <div>
          <p className="stat-value">{formatPace(stats.avg_pace_sec_per_km)}</p>
          <p className="stat-label">средний темп</p>
        </div>
        <div>
          <p className="stat-value">{stats.streak_days}</p>
          <p className="stat-label">серия, дней</p>
        </div>
      </div>

      <div className="mt-6 flex h-32 items-end gap-2">
        {stats.chart.map((bucket) => (
          <div key={bucket.label} className="flex flex-1 flex-col items-center gap-2">
            <div
              className="w-full rounded-t-md bg-lime-400/70"
              style={{
                height: `${Math.max(2, (bucket.distance_m / maxDistance) * 100)}%`,
              }}
              title={formatDistance(bucket.distance_m)}
            />
            <span className="text-[11px] text-neutral-500">{bucket.label}</span>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-neutral-400">
        Общее время: {formatDuration(stats.total_duration_sec)} · совместных
        тренировок: {stats.joint_runs_count} · вклад в клубные цели:{" "}
        {stats.club_contribution_km} км
      </p>
    </section>
  );
}
