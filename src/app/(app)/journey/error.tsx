"use client";

export default function JourneyError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="card min-w-0">
      <h1 className="text-2xl font-bold break-words">Путешествие</h1>
      <p className="mt-2 text-sm break-words text-neutral-300">
        Не удалось загрузить путешествие
      </p>
      <button type="button" className="btn-primary mt-4" onClick={() => retry()}>
        Повторить
      </button>
    </div>
  );
}
