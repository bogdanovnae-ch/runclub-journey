import Link from "next/link";
import { redirect } from "next/navigation";

import { currentUser } from "@/lib/session";

const FEATURES = [
  {
    title: "Живой караван",
    text: "Нажмите «Я бегу» — RUNCLUB покажет бегунов рядом, сравнит темп и предложит точку встречи на маршруте.",
  },
  {
    title: "Поиск компании",
    text: "Пробежки рядом с фильтрами по темпу, времени и дистанции. Присоединиться можно в один клик.",
  },
  {
    title: "Маршруты на Яндекс.Картах",
    text: "Постройте маршрут по точкам, задайте время и темп — и пригласите клуб на совместную тренировку.",
  },
  {
    title: "Общий котёл",
    text: "Клубные цели вместо личных рекордов: клуб набирает километры, партнёры дают бонусы всем участникам.",
  },
];

const PROBLEM = [
  "Бегать одному скучно, и большинство бросает через неделю.",
  "Сложно совпасть с друзьями по времени и темпу.",
  "Непонятно, где искать беговую компанию рядом.",
];

export default async function LandingPage() {
  const user = await currentUser();
  if (user) redirect("/feed");

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <header className="flex items-center justify-between">
        <span className="text-lg font-black tracking-tight text-lime-400">
          RUNCLUB
        </span>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="btn-ghost">
            Войти
          </Link>
          <Link href="/register" className="btn-primary">
            Создать аккаунт
          </Link>
        </nav>
      </header>

      <section className="mt-20">
        <p className="badge">Красноярск · локальные беговые сообщества</p>
        <h1 className="mt-5 text-5xl leading-tight font-black tracking-tight sm:text-6xl">
          Не трекер, а <span className="text-lime-400">беговой клуб</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-neutral-300">
          RUNCLUB решает не задачу подсчёта километров, а проблему одиночества и
          мотивации: находит людей рядом, помогает договориться и присоединиться
          к пробежке в реальном времени.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="btn-primary">
            Начать бегать вместе
          </Link>
          <Link href="/login" className="btn-ghost">
            Демо-вход
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {PROBLEM.map((item) => (
          <p key={item} className="card text-sm text-neutral-300">
            {item}
          </p>
        ))}
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="card">
            <h2 className="text-lg font-semibold text-neutral-50">
              {feature.title}
            </h2>
            <p className="mt-2 text-sm text-neutral-300">{feature.text}</p>
          </article>
        ))}
      </section>

      <section className="card mt-16">
        <h2 className="text-lg font-semibold">Как работает Live Join</h2>
        <ol className="mt-4 grid gap-3 text-sm text-neutral-300 sm:grid-cols-4">
          <li>
            <span className="stat-label">Шаг 1</span>
            <p className="mt-1">Включаете режим «Я бегу»</p>
          </li>
          <li>
            <span className="stat-label">Шаг 2</span>
            <p className="mt-1">Сервис ищет бегунов в радиусе 1–2 км</p>
          </li>
          <li>
            <span className="stat-label">Шаг 3</span>
            <p className="mt-1">Считает совместимость по темпу и маршруту</p>
          </li>
          <li>
            <span className="stat-label">Шаг 4</span>
            <p className="mt-1">Предлагает точку встречи и время до неё</p>
          </li>
        </ol>
      </section>

      <footer className="mt-16 text-xs text-neutral-500">
        RUNCLUB · веб-версия MVP · карты и маршруты на Яндекс.Картах
      </footer>
    </main>
  );
}
