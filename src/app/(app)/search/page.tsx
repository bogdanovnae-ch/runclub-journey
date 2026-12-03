import SearchExplorer from "@/components/search/SearchExplorer";
import { DEFAULT_CENTER, DEFAULT_SEARCH_RADIUS_M } from "@/lib/config";
import { listRuns } from "@/lib/mock/runs-repo";
import { listNearbyUsers } from "@/lib/mock/users-repo";
import { currentUser } from "@/lib/session";

export default async function SearchPage() {
  const user = await currentUser();
  if (!user) return null;

  const center = user.home ?? DEFAULT_CENTER;

  const initialRuns = listRuns({
    viewerId: user.id,
    lat: center.lat,
    lon: center.lon,
    radiusM: DEFAULT_SEARCH_RADIUS_M,
  });

  const initialRunners = listNearbyUsers({
    viewerId: user.id,
    lat: center.lat,
    lon: center.lon,
    radiusM: DEFAULT_SEARCH_RADIUS_M,
  });

  return (
    <SearchExplorer
      center={center}
      initialRuns={initialRuns}
      initialRunners={initialRunners}
      myPace={user.preferredPaceSecPerKm}
    />
  );
}
