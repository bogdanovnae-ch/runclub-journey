import Link from "next/link";

import ChapterList from "@/components/journey/ChapterList";
import DemoBadge from "@/components/journey/DemoBadge";
import JourneySummary from "@/components/journey/JourneySummary";
import {
  demoDistanceFromParam,
  getJourneyState,
} from "@/lib/mock/journey-repo";
import { currentUser } from "@/lib/session";

export default async function JourneyPage({
  searchParams,
}: {
  searchParams: Promise<{ demo_km?: string | string[] }>;
}) {
  const user = await currentUser();
  if (!user) return null;

  const query = await searchParams;
  const demoKm = Array.isArray(query.demo_km) ? query.demo_km[0] : query.demo_km;
  const state = getJourneyState(user.id, {
    demoDistanceM: demoDistanceFromParam(demoKm),
  });

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold break-words">Путешествие</h1>
          {state.state === "active" && (
            <p className="mt-1 text-sm break-words text-neutral-400">
              Километры команды двигают её по виртуальному маршруту.
            </p>
          )}
        </div>
        {state.state === "active" && state.is_demo && (
          <DemoBadge isDemo meters={state.progress.distance_m} />
        )}
      </header>

      {state.state === "no_team" && (
        <section className="card min-w-0">
          <h2 className="text-lg font-semibold break-words">
            Вы пока не состоите в команде
          </h2>
          <p className="mt-2 text-sm break-words text-neutral-300">
            Путешествие открывается, когда вы вступаете в школьную команду по
            приглашению куратора.
          </p>
          <Link href="/clubs" className="btn-primary mt-4">
            Найти команду
          </Link>
        </section>
      )}

      {state.state === "no_route" && (
        <section className="card min-w-0">
          <p className="text-sm break-words text-neutral-400">
            Команда · {state.team.name}
          </p>
          <h2 className="mt-2 text-lg font-semibold break-words">
            Маршрут пока не назначен
          </h2>
          <p className="mt-2 text-sm break-words text-neutral-300">
            Как только организатор выберет маршрут для вашей команды, он
            появится здесь.
          </p>
        </section>
      )}

      {state.state === "active" && (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_20rem]">
          <section className="min-w-0 lg:order-2">
            <JourneySummary
              team={state.team}
              route={state.route}
              progress={state.progress}
              myContributionM={state.my_contribution_m}
            />
          </section>
          <section className="min-w-0 lg:order-1">
            <ChapterList
              checkpoints={state.progress.checkpoints}
              demoKm={demoKm}
            />
          </section>
        </div>
      )}
    </div>
  );
}
