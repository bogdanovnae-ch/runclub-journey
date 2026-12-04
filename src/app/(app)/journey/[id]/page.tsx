import Link from "next/link";
import { notFound } from "next/navigation";

import CheckpointPhoto from "@/components/journey/CheckpointPhoto";
import DemoBadge from "@/components/journey/DemoBadge";
import { formatKm } from "@/lib/journey/format";
import { safeExternalUrl } from "@/lib/journey/progress";
import {
  demoDistanceFromParam,
  getCheckpointCard,
} from "@/lib/mock/journey-repo";
import { currentUser } from "@/lib/session";
import type {
  JourneyCheckpointLink,
  JourneyCheckpointView,
} from "@/types/journey";

function withDemo(path: string, demoKm?: string): string {
  if (!demoKm) return path;
  return `${path}?demo_km=${encodeURIComponent(demoKm)}`;
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-8 w-8 text-neutral-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function NeighborControl({
  label,
  point,
  currentId,
  demoKm,
}: {
  label: string;
  point: JourneyCheckpointLink | null;
  currentId: string;
  demoKm?: string;
}) {
  if (!point || point.id === currentId) return null;

  const body = (
    <span className="min-w-0 text-left break-words">
      <span className="block text-xs font-medium text-neutral-400">{label}</span>
      <span className="mt-0.5 block">{point.title}</span>
      {point.status !== "opened" && (
        <span className="mt-0.5 block text-xs text-neutral-500">закрыто</span>
      )}
    </span>
  );

  if (point.status !== "opened") {
    return (
      <div
        aria-disabled="true"
        className="btn-ghost min-h-10 w-full min-w-0 cursor-not-allowed opacity-60 sm:flex-1"
      >
        {body}
      </div>
    );
  }

  return (
    <Link
      href={withDemo(`/journey/${point.id}`, demoKm)}
      className="btn-ghost min-h-10 w-full min-w-0 sm:flex-1"
    >
      {body}
    </Link>
  );
}

function OpenedCheckpoint({ point }: { point: JourneyCheckpointView }) {
  const source = safeExternalUrl(point.source_url);

  return (
    <>
      <CheckpointPhoto photoUrl={point.photo_url} alt={point.title} />

      <div className="flex min-w-0 flex-wrap gap-2">
        <span className="badge max-w-full break-words">
          Глава: {point.chapter_title}
        </span>
        <span className="badge">№ {point.order}</span>
        <span className="badge-live">Открыто на {formatKm(point.threshold_m)}</span>
      </div>

      <div className="min-w-0">
        <h1 className="text-2xl font-bold break-words">{point.title}</h1>
        {point.theme && (
          <p className="mt-2 text-sm break-words text-neutral-300">{point.theme}</p>
        )}
      </div>

      <section className="min-w-0">
        <h2 className="text-lg font-semibold">Факт</h2>
        <p className="mt-2 text-sm break-words text-neutral-300">
          {point.fact ?? "Описание места скоро появится."}
        </p>
      </section>

      {source && (
        <p className="min-w-0 text-sm break-words">
          Источник:{" "}
          <a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            className="text-lime-400 hover:underline"
          >
            ссылка
          </a>
        </p>
      )}
    </>
  );
}

function ClosedCheckpoint({
  title,
  order,
  chapterTitle,
  thresholdM,
  remainingM,
  distanceM,
}: {
  title: string;
  order: number;
  chapterTitle: string;
  thresholdM: number;
  remainingM: number;
  distanceM: number;
}) {
  const percent =
    thresholdM > 0
      ? Math.min(100, Math.floor((distanceM * 100) / thresholdM))
      : 0;

  return (
    <>
      <div className="flex aspect-[16/10] min-h-40 w-full min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/10 bg-white/5 px-4 text-center">
        <LockIcon />
        <p className="text-sm break-words text-neutral-200">
          Карточка откроется на {formatKm(thresholdM)} маршрута
        </p>
        <p className="text-sm break-words text-neutral-400">
          Команде осталось {formatKm(remainingM)}
        </p>
      </div>

      <div className="flex min-w-0 flex-wrap gap-2">
        <span className="badge max-w-full break-words">Глава: {chapterTitle}</span>
        <span className="badge">№ {order}</span>
        <span className="badge">Закрыто</span>
      </div>

      <h1 className="text-2xl font-bold break-words">{title}</h1>

      <section className="card min-w-0">
        <h2 className="text-lg font-semibold">Прогресс команды</h2>
        <p className="stat-value mt-2 break-words">
          {formatKm(distanceM)} из {formatKm(thresholdM)}
        </p>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-lime-400"
            style={{ width: `${percent}%` }}
          />
        </div>
      </section>
    </>
  );
}

export default async function JourneyCheckpointPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ demo_km?: string | string[] }>;
}) {
  const user = await currentUser();
  if (!user) return null;

  const { id } = await params;
  const query = await searchParams;
  const demoKm = Array.isArray(query.demo_km) ? query.demo_km[0] : query.demo_km;
  const card = getCheckpointCard(user.id, id, {
    demoDistanceM: demoDistanceFromParam(demoKm),
  });
  if (!card) notFound();

  const point = card.checkpoint;

  return (
    <div className="mx-auto min-w-0 max-w-3xl space-y-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <Link
          href={withDemo("/journey", demoKm)}
          className="text-sm break-words text-lime-400 hover:underline"
        >
          ← К маршруту
        </Link>
        {card.is_demo && <DemoBadge isDemo meters={card.distance_m} />}
      </div>

      {point.status === "opened" ? (
        <OpenedCheckpoint point={point} />
      ) : (
        <ClosedCheckpoint
          title={point.title}
          order={point.order}
          chapterTitle={point.chapter_title}
          thresholdM={point.threshold_m}
          remainingM={point.remaining_m}
          distanceM={card.distance_m}
        />
      )}

      <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
        <NeighborControl
          label="Предыдущая"
          point={card.prev}
          currentId={point.id}
          demoKm={demoKm}
        />
        <NeighborControl
          label="Следующая"
          point={card.next}
          currentId={point.id}
          demoKm={demoKm}
        />
      </div>
    </div>
  );
}
