"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";
import { formatPace } from "@/lib/format";
import type { FriendRequest, PublicProfile } from "@/types/api";

interface FriendsPanelProps {
  friends: PublicProfile[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export default function FriendsPanel({
  friends,
  incoming,
  outgoing,
}: FriendsPanelProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const respond = async (requestId: string, accept: boolean) => {
    setPending(true);
    setError(null);
    try {
      await api.post(
        `/friends/requests/${requestId}/${accept ? "accept" : "decline"}`,
      );
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const remove = async (userId: string) => {
    setPending(true);
    setError(null);
    try {
      await api.delete(`/friends/${userId}`);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="card">
      <p className="stat-label">Друзья ({friends.length})</p>

      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}

      {incoming.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-lime-300">
            Заявки в друзья: {incoming.length}
          </p>
          {incoming.map((request) => (
            <div
              key={request.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-lime-400/30 bg-lime-400/5 px-3 py-2"
            >
              <span className="text-sm">
                {request.from_user.display_name} ·{" "}
                {formatPace(request.from_user.preferred_pace_sec_per_km)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-primary text-xs"
                  disabled={pending}
                  onClick={() => void respond(request.id, true)}
                >
                  Принять
                </button>
                <button
                  type="button"
                  className="btn-ghost text-xs"
                  disabled={pending}
                  onClick={() => void respond(request.id, false)}
                >
                  Отклонить
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ul className="mt-4 space-y-2 text-sm">
        {friends.length === 0 && (
          <li className="text-neutral-400">
            Пока никого. Найдите бегунов рядом в поиске компании.
          </li>
        )}
        {friends.map((friend) => (
          <li
            key={friend.id}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2 last:border-0"
          >
            <span className="text-neutral-200">
              {friend.display_name}
              <span className="ml-2 text-xs text-neutral-500">
                {formatPace(friend.preferred_pace_sec_per_km)}
              </span>
            </span>
            <button
              type="button"
              className="text-xs text-neutral-500 hover:text-red-300"
              disabled={pending}
              onClick={() => void remove(friend.id)}
            >
              удалить
            </button>
          </li>
        ))}
      </ul>

      {outgoing.length > 0 && (
        <p className="mt-3 text-xs text-neutral-500">
          Отправленные заявки:{" "}
          {outgoing.map((request) => request.to_user.display_name).join(", ")}
        </p>
      )}
    </section>
  );
}
