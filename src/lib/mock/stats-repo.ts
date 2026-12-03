import type { Achievement, StatsResponse } from "@/types/api";

import { getDb } from "./store";
import type { RunResultRecord } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export type StatsPeriod = "week" | "month" | "all";

function periodStart(period: StatsPeriod): number {
  switch (period) {
    case "week":
      return Date.now() - 7 * DAY_MS;
    case "month":
      return Date.now() - 30 * DAY_MS;
    default:
      return 0;
  }
}

export function resultsForUser(userId: string, fromMs = 0): RunResultRecord[] {
  return getDb()
    .runResults.filter(
      (item) =>
        item.userId === userId && new Date(item.finishedAt).getTime() >= fromMs,
    )
    .sort(
      (a, b) =>
        new Date(b.finishedAt).getTime() - new Date(a.finishedAt).getTime(),
    );
}

/** Серия дней подряд с завершённой тренировкой, считая от сегодня или вчера. */
export function streakDays(userId: string): number {
  const dayKeys = new Set(
    resultsForUser(userId).map((item) =>
      new Date(item.finishedAt).toDateString(),
    ),
  );
  if (dayKeys.size === 0) return 0;

  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!dayKeys.has(cursor.toDateString())) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dayKeys.has(cursor.toDateString())) return 0;
  }

  let streak = 0;
  while (dayKeys.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function buildChart(
  results: RunResultRecord[],
  period: StatsPeriod,
): StatsResponse["chart"] {
  const buckets: StatsResponse["chart"] = [];

  if (period === "week") {
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(Date.now() - i * DAY_MS);
      const distance = results
        .filter(
          (item) =>
            new Date(item.finishedAt).toDateString() === day.toDateString(),
        )
        .reduce((sum, item) => sum + item.distanceM, 0);
      buckets.push({
        label: day.toLocaleDateString("ru-RU", { weekday: "short" }),
        distance_m: distance,
      });
    }
    return buckets;
  }

  const weeks = period === "month" ? 4 : 8;
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const end = Date.now() - i * 7 * DAY_MS;
    const start = end - 7 * DAY_MS;
    const distance = results
      .filter((item) => {
        const ts = new Date(item.finishedAt).getTime();
        return ts >= start && ts < end;
      })
      .reduce((sum, item) => sum + item.distanceM, 0);
    buckets.push({ label: `${weeks - i} нед`, distance_m: distance });
  }
  return buckets;
}

export function getStats(userId: string, period: StatsPeriod): StatsResponse {
  const results = resultsForUser(userId, periodStart(period));
  const totalDistance = results.reduce((sum, item) => sum + item.distanceM, 0);
  const totalDuration = results.reduce((sum, item) => sum + item.durationSec, 0);
  const jointRuns = results.filter((item) => item.withOthers).length;

  return {
    period,
    total_distance_m: totalDistance,
    total_duration_sec: totalDuration,
    runs_count: results.length,
    avg_pace_sec_per_km:
      totalDistance > 0
        ? Math.round(totalDuration / (totalDistance / 1000))
        : null,
    streak_days: streakDays(userId),
    joint_runs_count: jointRuns,
    club_contribution_km: Math.round(totalDistance / 100) / 10,
    chart: buildChart(results, period),
  };
}

export function listAchievements(userId: string): Achievement[] {
  const db = getDb();
  return db.achievements.map((achievement) => {
    const earned = db.userAchievements.find(
      (item) => item.userId === userId && item.achievementId === achievement.id,
    );
    return {
      id: achievement.id,
      code: achievement.code,
      title: achievement.title,
      description: achievement.description,
      earned_at: earned?.earnedAt ?? null,
    };
  });
}

/** Выдать достижение, если его ещё нет. Возвращает true при первом получении. */
export function grantAchievement(userId: string, code: string): boolean {
  const db = getDb();
  const achievement = db.achievements.find((item) => item.code === code);
  if (!achievement) return false;

  const already = db.userAchievements.some(
    (item) => item.userId === userId && item.achievementId === achievement.id,
  );
  if (already) return false;

  db.userAchievements.push({
    userId,
    achievementId: achievement.id,
    earnedAt: new Date().toISOString(),
  });
  return true;
}

export function achievementTitle(code: string): string {
  return getDb().achievements.find((item) => item.code === code)?.title ?? code;
}
