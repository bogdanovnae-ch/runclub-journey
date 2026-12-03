"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";

const DEMO_ACCOUNTS = [
  { email: "artem@runclub.ru", label: "Артём · 5:00 /км" },
  { email: "marina@runclub.ru", label: "Марина · 6:00 /км" },
  { email: "denis@runclub.ru", label: "Денис · 4:45 /км" },
];

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [paceMinutes, setPaceMinutes] = useState(6);
  const [paceSeconds, setPaceSeconds] = useState(0);
  const [distanceKm, setDistanceKm] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (
    credentials?: { email: string; password: string },
  ) => {
    setPending(true);
    setError(null);

    try {
      if (mode === "register" && !credentials) {
        await api.post("/auth/register", {
          email,
          password,
          display_name: displayName,
          preferred_pace_sec_per_km: paceMinutes * 60 + paceSeconds,
          preferred_distance_m: Math.round(distanceKm * 1000),
        });
      } else {
        await api.post("/auth/login", credentials ?? { email, password });
      }
      router.replace("/feed");
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {mode === "register" && (
        <div>
          <label className="label" htmlFor="display_name">
            Имя
          </label>
          <input
            id="display_name"
            className="input"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Как вас звать в клубе"
            required
          />
        </div>
      )}

      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="password">
          Пароль
        </label>
        <input
          id="password"
          type="password"
          className="input"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Минимум 6 символов"
          required
          minLength={6}
        />
      </div>

      {mode === "register" && (
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label" htmlFor="pace_min">
              Темп, мин
            </label>
            <input
              id="pace_min"
              type="number"
              min={3}
              max={12}
              className="input"
              value={paceMinutes}
              onChange={(event) => setPaceMinutes(Number(event.target.value))}
            />
          </div>
          <div>
            <label className="label" htmlFor="pace_sec">
              сек
            </label>
            <input
              id="pace_sec"
              type="number"
              min={0}
              max={59}
              step={5}
              className="input"
              value={paceSeconds}
              onChange={(event) => setPaceSeconds(Number(event.target.value))}
            />
          </div>
          <div>
            <label className="label" htmlFor="distance">
              Дистанция, км
            </label>
            <input
              id="distance"
              type="number"
              min={1}
              max={42}
              className="input"
              value={distanceKm}
              onChange={(event) => setDistanceKm(Number(event.target.value))}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending
          ? "Подождите…"
          : mode === "login"
            ? "Войти"
            : "Создать аккаунт"}
      </button>

      {mode === "login" && (
        <div className="border-t border-white/10 pt-4">
          <p className="stat-label mb-2">Быстрый вход для демо</p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                className="btn-ghost text-xs"
                disabled={pending}
                onClick={() =>
                  void submit({ email: account.email, password: "runclub" })
                }
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
