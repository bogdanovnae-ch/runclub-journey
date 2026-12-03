"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";
import { shareLocationLabel } from "@/lib/format";
import type { MyProfile, RunnerLevel, ShareLocation } from "@/types/api";

const SHARE_OPTIONS: ShareLocation[] = ["off", "friends", "club", "live_only"];
const LEVELS: { value: RunnerLevel; label: string }[] = [
  { value: "beginner", label: "начинающий" },
  { value: "intermediate", label: "любитель" },
  { value: "advanced", label: "продвинутый" },
];

export default function ProfileForm({ profile }: { profile: MyProfile }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [city, setCity] = useState(profile.city);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [paceMinutes, setPaceMinutes] = useState(
    Math.floor(profile.preferred_pace_sec_per_km / 60),
  );
  const [paceSeconds, setPaceSeconds] = useState(
    profile.preferred_pace_sec_per_km % 60,
  );
  const [distanceKm, setDistanceKm] = useState(
    Math.round(profile.preferred_distance_m / 100) / 10,
  );
  const [level, setLevel] = useState<RunnerLevel>(profile.level);
  const [shareLocation, setShareLocation] = useState<ShareLocation>(
    profile.privacy.share_location,
  );
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    setError(null);
    setStatus(null);
    try {
      await api.patch("/users/me", {
        display_name: displayName,
        city,
        bio,
        preferred_pace_sec_per_km: paceMinutes * 60 + paceSeconds,
        preferred_distance_m: Math.round(distanceKm * 1000),
        level,
        privacy: { share_location: shareLocation },
      });
      setStatus("Профиль сохранён");
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="mt-3 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div>
        <label className="label" htmlFor="p_name">
          Имя
        </label>
        <input
          id="p_name"
          className="input"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </div>

      <div>
        <label className="label" htmlFor="p_city">
          Город
        </label>
        <input
          id="p_city"
          className="input"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
      </div>

      <div>
        <label className="label" htmlFor="p_bio">
          О себе
        </label>
        <textarea
          id="p_bio"
          className="input"
          rows={2}
          value={bio}
          placeholder="Когда и где обычно бегаете"
          onChange={(event) => setBio(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label" htmlFor="p_pace_min">
            Темп, мин
          </label>
          <input
            id="p_pace_min"
            type="number"
            min={3}
            max={12}
            className="input"
            value={paceMinutes}
            onChange={(event) => setPaceMinutes(Number(event.target.value))}
          />
        </div>
        <div>
          <label className="label" htmlFor="p_pace_sec">
            сек
          </label>
          <input
            id="p_pace_sec"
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
          <label className="label" htmlFor="p_distance">
            Дистанция, км
          </label>
          <input
            id="p_distance"
            type="number"
            min={1}
            max={42}
            step={0.5}
            className="input"
            value={distanceKm}
            onChange={(event) => setDistanceKm(Number(event.target.value))}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p_level">
            Уровень
          </label>
          <select
            id="p_level"
            className="input"
            value={level}
            onChange={(event) => setLevel(event.target.value as RunnerLevel)}
          >
            {LEVELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="p_share">
            Кому видна геолокация
          </label>
          <select
            id="p_share"
            className="input"
            value={shareLocation}
            onChange={(event) =>
              setShareLocation(event.target.value as ShareLocation)
            }
          >
            {SHARE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {shareLocationLabel(option)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-neutral-500">
        Точные координаты передаются только при активном режиме «Я бегу» и по
        выбранному правилу приватности.
      </p>

      {error && <p className="text-xs text-red-300">{error}</p>}
      {status && !error && (
        <p className="text-xs text-lime-300">{status}</p>
      )}

      <button type="submit" className="btn-primary text-xs" disabled={pending}>
        Сохранить
      </button>
    </form>
  );
}
