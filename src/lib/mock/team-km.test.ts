/**
 * Километраж Journey: клуб фиксируется в результате, а не берётся
 * из текущего состава команды.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { JourneyStateResponse } from "@/types/journey";

import { getActiveClub, joinClub, leaveClub } from "./clubs-repo.ts";
import { getJourneyState } from "./journey-repo.ts";
import { createRun, finishRun, saveManualResult } from "./runs-repo.ts";
import { getDb, resetDb } from "./store.ts";
import type { RunResultRecord } from "./types.ts";

function userByEmail(email: string) {
  const user = getDb().users.find((item) => item.email === email);
  if (!user) throw new Error(email);
  return user;
}

function activeJourney(userId: string) {
  const state = getJourneyState(userId);
  assert.equal(state.state, "active");
  if (state.state !== "active") {
    throw new Error("ожидалось активное путешествие");
  }
  return state;
}

function latestResult(userId: string): RunResultRecord {
  const result = [...getDb().runResults]
    .reverse()
    .find((item) => item.userId === userId);
  if (!result) throw new Error(`нет результата у ${userId}`);
  return result;
}

function recordManual(userId: string, distanceM: number) {
  const club = getActiveClub(userId);
  return saveManualResult(
    userId,
    {
      distance_m: distanceM,
      duration_sec: 360,
      avg_pace_sec_per_km: 360,
    },
    club?.id ?? null,
  );
}

function teamDistance(state: JourneyStateResponse): number {
  if (state.state !== "active") throw new Error(state.state);
  return state.progress.distance_m;
}

describe("командный километраж", { concurrency: 1 }, () => {
  it("сохраняет контрольные значения Ольги и Артёма", () => {
    resetDb();
    const olga = activeJourney(userByEmail("olga@runclub.ru").id);
    assert.equal(olga.progress.distance_m, 27_000);
    assert.equal(olga.my_contribution_m, 15_000);

    const artem = activeJourney(userByEmail("artem@runclub.ru").id);
    assert.equal(artem.progress.distance_m, 67_000);
    assert.equal(artem.my_contribution_m, 13_000);
  });

  it("ручная тренировка с одной командой сохраняет её clubId и входит в Journey", () => {
    resetDb();
    const olga = userByEmail("olga@runclub.ru");
    const saved = recordManual(olga.id, 1000);

    assert.equal(saved.run, null);
    assert.equal(latestResult(olga.id).clubId, "club-morning");
    assert.equal(latestResult(olga.id).runId, null);

    const state = activeJourney(olga.id);
    assert.equal(state.progress.distance_m, 28_000);
    assert.equal(state.my_contribution_m, 16_000);
  });

  it("ручная тренировка без команды получает clubId null", () => {
    resetDb();
    const pavel = userByEmail("pavel@runclub.ru");
    assert.equal(getActiveClub(pavel.id), null);

    recordManual(pavel.id, 1000);

    assert.equal(latestResult(pavel.id).clubId, null);
    assert.equal(teamDistance(activeJourney(userByEmail("olga@runclub.ru").id)), 27_000);
    assert.equal(teamDistance(activeJourney(userByEmail("artem@runclub.ru").id)), 67_000);
  });

  it("ручная тренировка при двух членствах получает clubId null", () => {
    resetDb();
    const ekaterina = userByEmail("ekaterina@runclub.ru");
    assert.equal("error" in joinClub("club-morning", ekaterina.id), false);
    assert.equal("error" in joinClub("club-tatyshev", ekaterina.id), false);
    assert.equal(getActiveClub(ekaterina.id), null);

    recordManual(ekaterina.id, 5000);

    assert.equal(latestResult(ekaterina.id).clubId, null);
    assert.equal(getJourneyState(ekaterina.id).state, "no_team");
    assert.equal(teamDistance(activeJourney(userByEmail("olga@runclub.ru").id)), 27_000);
    assert.equal(teamDistance(activeJourney(userByEmail("artem@runclub.ru").id)), 67_000);
  });

  it("обычная пробежка копирует clubId из RunRecord", () => {
    resetDb();
    const olga = userByEmail("olga@runclub.ru");
    const run = createRun(olga.id, {
      title: "Клубная пробежка",
      start: { lat: 56.01, lon: 92.89 },
      distance_m: 2000,
      planned_start_at: new Date().toISOString(),
      pace_sec_per_km: 330,
      visibility: "club",
      club_id: "club-tatyshev",
    });

    const finished = finishRun(run.id, olga.id, {
      distance_m: 2000,
      duration_sec: 700,
      avg_pace_sec_per_km: 350,
    });
    assert.equal("error" in finished, false);

    const result = latestResult(olga.id);
    assert.equal(result.runId, run.id);
    assert.equal(result.clubId, "club-tatyshev");
    assert.equal(teamDistance(activeJourney(olga.id)), 27_000);
    assert.equal(activeJourney(olga.id).my_contribution_m, 15_000);
    assert.equal(teamDistance(activeJourney(userByEmail("artem@runclub.ru").id)), 69_000);
  });

  it("смена команды не переносит старые результаты", () => {
    resetDb();
    const olga = userByEmail("olga@runclub.ru");
    recordManual(olga.id, 1000);
    const before = getDb()
      .runResults.filter((item) => item.userId === olga.id)
      .map((item) => ({ id: item.id, clubId: item.clubId }));

    assert.equal("error" in leaveClub("club-morning", olga.id), false);
    assert.equal("error" in joinClub("club-tatyshev", olga.id), false);

    const after = getDb().runResults.filter((item) => item.userId === olga.id);
    assert.deepEqual(
      after.map((item) => ({ id: item.id, clubId: item.clubId })),
      before,
    );
    assert.ok(after.every((item) => item.clubId === "club-morning"));

    const sergey = activeJourney(userByEmail("sergey@runclub.ru").id);
    assert.equal(sergey.progress.distance_m, 28_000);

    const moved = activeJourney(olga.id);
    assert.equal(moved.team.id, "club-tatyshev");
    assert.equal(moved.progress.distance_m, 67_000);
    assert.equal(moved.my_contribution_m, 0);
  });
});
