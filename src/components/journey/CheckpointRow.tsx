import Link from "next/link";

import { formatKm } from "@/lib/journey/format";
import type { JourneyCheckpointView } from "@/types/journey";

function checkpointHref(id: string, demoKm?: string): string {
  if (!demoKm) return `/journey/${id}`;
  return `/journey/${id}?demo_km=${encodeURIComponent(demoKm)}`;
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 text-lime-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 text-neutral-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-neutral-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export default function CheckpointRow({
  checkpoint,
  demoKm,
}: {
  checkpoint: JourneyCheckpointView;
  demoKm?: string;
}) {
  const title = (
    <span className="min-w-0 flex-1 break-words">
      <span className="block font-medium">{checkpoint.title}</span>
      <span className="mt-0.5 block text-xs text-neutral-500">
        № {checkpoint.order}
      </span>
    </span>
  );

  if (checkpoint.status === "opened") {
    return (
      <Link
        href={checkpointHref(checkpoint.id, demoKm)}
        className="flex min-h-10 min-w-0 items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5"
      >
        <CheckIcon />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium text-neutral-50">
            {checkpoint.title}
          </span>
          <span className="mt-0.5 block break-words text-xs text-neutral-400">
            № {checkpoint.order} · {formatKm(checkpoint.threshold_m)} от старта
            · открыто
          </span>
        </span>
        <ArrowIcon />
      </Link>
    );
  }

  if (checkpoint.status === "next") {
    return (
      <div className="flex min-h-10 min-w-0 items-center gap-3 rounded-xl border border-lime-400/40 bg-lime-400/10 px-2 py-2">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-lime-400"
        />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium text-neutral-50">
            {checkpoint.title}
          </span>
          <span className="mt-0.5 block break-words text-xs text-neutral-300">
            № {checkpoint.order} · через {formatKm(checkpoint.remaining_m)} ·{" "}
            {formatKm(checkpoint.threshold_m)} от старта
          </span>
        </span>
        <span className="badge-live shrink-0">Следующая</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-10 min-w-0 items-center gap-3 px-2 py-2 text-neutral-500">
      <LockIcon />
      {title}
      <span className="min-w-0 text-right text-xs break-words">
        <span className="block">закрыто · осталось {formatKm(checkpoint.remaining_m)}</span>
        <span className="mt-0.5 block text-neutral-500">
          {formatKm(checkpoint.threshold_m)}
        </span>
      </span>
    </div>
  );
}
