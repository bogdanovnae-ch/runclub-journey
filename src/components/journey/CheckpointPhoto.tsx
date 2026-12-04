"use client";

import { useState } from "react";

function PhotoPlaceholder() {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 px-4 text-center">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-8 w-8 text-neutral-500"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 16l5-4 4 3 3-2 6 5" />
        <path d="M4 4l16 16" />
      </svg>
      <span className="text-sm text-neutral-400">Фото недоступно</span>
    </div>
  );
}

export default function CheckpointPhoto({
  photoUrl,
  alt,
}: {
  photoUrl: string | null;
  alt: string;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const source = photoUrl?.trim() ?? "";
  const showImage = source !== "" && failedSource !== source;

  return (
    <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-white/10 bg-white/5">
      {showImage ? (
        <img
          src={source}
          alt={alt}
          className="h-full w-full object-cover"
          onError={() => setFailedSource(source)}
        />
      ) : (
        <PhotoPlaceholder />
      )}
    </div>
  );
}
