import type { JourneyCheckpointView } from "@/types/journey";

import CheckpointRow from "./CheckpointRow";

function groupChapters(checkpoints: JourneyCheckpointView[]) {
  const groups: {
    id: string;
    title: string;
    points: JourneyCheckpointView[];
  }[] = [];

  for (const point of checkpoints) {
    const last = groups[groups.length - 1];
    if (!last || last.id !== point.chapter_id) {
      groups.push({
        id: point.chapter_id,
        title: point.chapter_title,
        points: [point],
      });
      continue;
    }
    last.points.push(point);
  }

  return groups;
}

export default function ChapterList({
  checkpoints,
  demoKm,
}: {
  checkpoints: JourneyCheckpointView[];
  demoKm?: string;
}) {
  const chapters = groupChapters(checkpoints);

  return (
    <div className="space-y-6">
      {chapters.map((chapter) => {
        const opened = chapter.points.filter(
          (point) => point.status === "opened",
        ).length;

        return (
          <section key={chapter.id} className="min-w-0">
            <div className="flex min-w-0 items-baseline justify-between gap-3">
              <h2 className="min-w-0 text-lg font-semibold break-words">
                {chapter.title}
              </h2>
              <p className="shrink-0 text-xs text-neutral-400">
                {opened} из {chapter.points.length} открыто
              </p>
            </div>
            <div className="mt-2 space-y-1">
              {chapter.points.map((point) => (
                <CheckpointRow
                  key={point.id}
                  checkpoint={point}
                  demoKm={demoKm}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
