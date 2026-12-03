"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";

function isoDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export default function ClubGoalForm({ clubId }: { clubId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [targetKm, setTargetKm] = useState(500);
  const [periodStart, setPeriodStart] = useState(isoDate(0));
  const [periodEnd, setPeriodEnd] = useState(isoDate(7));
  const [rewardNote, setRewardNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await api.post(`/clubs/${clubId}/goals`, {
        title,
        target_km: targetKm,
        period_start: periodStart,
        period_end: periodEnd,
        reward_note: rewardNote || null,
      });
      setTitle("");
      setRewardNote("");
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div>
        <label className="label" htmlFor="goal_title">
          Название
        </label>
        <input
          id="goal_title"
          className="input"
          value={title}
          placeholder="500 км клубом за неделю"
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="goal_target">
          Цель, км
        </label>
        <input
          id="goal_target"
          type="number"
          min={10}
          className="input"
          value={targetKm}
          onChange={(event) => setTargetKm(Number(event.target.value))}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="goal_from">
            С
          </label>
          <input
            id="goal_from"
            type="date"
            className="input"
            value={periodStart}
            onChange={(event) => setPeriodStart(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="goal_to">
            По
          </label>
          <input
            id="goal_to"
            type="date"
            className="input"
            value={periodEnd}
            onChange={(event) => setPeriodEnd(event.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="goal_reward">
          Награда от партнёра
        </label>
        <input
          id="goal_reward"
          className="input"
          value={rewardNote}
          placeholder="Скидка 50% на раф в кофейне"
          onChange={(event) => setRewardNote(event.target.value)}
        />
      </div>

      {error && <p className="text-xs text-red-300">{error}</p>}

      <button type="submit" className="btn-primary w-full text-xs" disabled={pending}>
        Поставить цель
      </button>
    </form>
  );
}
