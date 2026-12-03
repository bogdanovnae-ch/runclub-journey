import { ok, unauthorized } from "@/lib/http";
import {
  listFriends,
  listIncomingRequests,
  listOutgoingRequests,
} from "@/lib/mock/friends-repo";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return ok({
    friends: listFriends(user.id),
    incoming_requests: listIncomingRequests(user.id),
    outgoing_requests: listOutgoingRequests(user.id),
  });
}
