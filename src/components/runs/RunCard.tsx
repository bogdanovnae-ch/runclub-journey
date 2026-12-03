"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";
import {
  formatDateTime,
  formatDistance,
  formatPace,
} from "@/lib/format";
import type { Run } from "@/types/api";

interface RunCardProps {
  run: Run;
  compact?: boolean;
  joinable?: boolean;
  onChanged?: (run: Run) => void;
}

export default function RunCard({
  run,
  compact = false,
  joinable = false,
  onChanged,
}: RunCardProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState(run);

  const act = async (action: "join" | "leave") => {
    setPending(true);
    setError(null);
    try {
      const updated = await api.post<Run>(`/runs/${state.id}/${action}`);
      setState(updated);
      onChanged?.(updated);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <article className={compact ? "card-tight" : "card"}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-neutral-50">{state.title}</h3>
          <p className="mt-0.5 text-xs text-neutral-400">
            {state.creator.display_name} · {formatDateTime(state.planned_start_at)}
          </p>
        </div>
        {state.joined && <span className="badge-live">вы участвуете</span>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="badge">{formatDistance(state.distance_m)}</span>
        <span className="badge">{formatPace(state.pace_sec_per_km)}</span>
        <span className="badge">
          участников: {state.participants_count}
        </span>
        {state.distance_from_me_m != null && (
          <span className="badge">
            старт в {formatDistance(state.distance_from_me_m)}
          </span>
        )}
        {state.club_id && <span className="badge">клубная</span>}
      </div>

      {!compact && state.participants.length > 0 && (
        <p className="mt-3 text-xs text-neutral-400">
          С кем бежим:{" "}
          {state.participants.map((person) => person.display_name).join(", ")}
        </p>
      )}

      {error && (
        <p className="mt-3 text-xs text-red-300">{error}</p>
      )}

      {joinable && (
        <div className="mt-4 flex gap-2">
          {state.joined ? (
            <button
              type="button"
              className="btn-ghost text-xs"
              disabled={pending}
              onClick={() => void act("leave")}
            >
              Выйти из пробежки
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary text-xs"
              disabled={pending}
              onClick={() => void act("join")}
            >
              Присоединиться
            </button>
          )}
        </div>
      )}
    </article>
  );
}
