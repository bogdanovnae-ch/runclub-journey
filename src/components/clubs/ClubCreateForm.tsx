"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";

export default function ClubCreateForm({
  defaultCity,
}: {
  defaultCity: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [city, setCity] = useState(defaultCity);
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await api.post("/clubs", { name, city, description });
      setName("");
      setDescription("");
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
        <label className="label" htmlFor="club_name">
          Название
        </label>
        <input
          id="club_name"
          className="input"
          value={name}
          placeholder="Утренний клуб 6:30"
          onChange={(event) => setName(event.target.value)}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="club_city">
          Город
        </label>
        <input
          id="club_city"
          className="input"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
      </div>

      <div>
        <label className="label" htmlFor="club_description">
          Описание
        </label>
        <textarea
          id="club_description"
          className="input"
          rows={3}
          value={description}
          placeholder="Когда и где бегаем, какой темп"
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      {error && <p className="text-xs text-red-300">{error}</p>}

      <button type="submit" className="btn-primary w-full text-xs" disabled={pending}>
        Создать клуб
      </button>
    </form>
  );
}
