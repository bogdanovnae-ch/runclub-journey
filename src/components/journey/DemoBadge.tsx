import { formatKm } from "@/lib/journey/format";

export default function DemoBadge({
  isDemo,
  meters,
}: {
  isDemo: boolean;
  meters: number;
}) {
  if (!isDemo) return null;

  return <span className="badge-live">Демо: {formatKm(meters)}</span>;
}
