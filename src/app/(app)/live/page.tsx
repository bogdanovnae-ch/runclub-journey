import LiveCaravan from "@/components/live/LiveCaravan";
import { DEFAULT_CENTER } from "@/lib/config";
import { liveStateFor } from "@/lib/mock/live-repo";
import { currentUser } from "@/lib/session";

export default async function LivePage() {
  const user = await currentUser();
  if (!user) return null;

  return (
    <LiveCaravan
      center={user.home ?? DEFAULT_CENTER}
      defaultPace={user.preferredPaceSecPerKm}
      initialState={liveStateFor(user.id)}
      myName={user.displayName}
    />
  );
}
