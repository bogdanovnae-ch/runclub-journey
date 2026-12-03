"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, errorMessage } from "@/lib/api-client";

export default function ClubMembershipButton({
  clubId,
  isMember,
}: {
  clubId: string;
  isMember: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    setPending(true);
    setError(null);
    try {
      await api.post(`/clubs/${clubId}/${isMember ? "leave" : "join"}`);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="text-right">
      <button
        type="button"
        className={isMember ? "btn-ghost text-xs" : "btn-primary text-xs"}
        disabled={pending}
        onClick={() => void toggle()}
      >
        {isMember ? "Выйти из клуба" : "Вступить"}
      </button>
      {error && <p className="mt-1 text-xs text-red-300">{error}</p>}
    </div>
  );
}
