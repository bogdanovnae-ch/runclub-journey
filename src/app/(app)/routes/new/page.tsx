import RouteBuilder from "@/components/routes/RouteBuilder";
import { DEFAULT_CENTER } from "@/lib/config";
import { listMyClubs } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export default async function NewRoutePage() {
  const user = await currentUser();
  if (!user) return null;

  return (
    <RouteBuilder
      center={user.home ?? DEFAULT_CENTER}
      defaultPace={user.preferredPaceSecPerKm}
      clubs={listMyClubs(user.id)}
    />
  );
}
