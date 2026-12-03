import { badRequest, ok, readJson, unauthorized } from "@/lib/http";
import { mapMyProfile } from "@/lib/mock/mappers";
import { updateProfile, type ProfilePatch } from "@/lib/mock/users-repo";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  return ok(mapMyProfile(user));
}

export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<ProfilePatch>(request);
  if (!body) return badRequest("Пустое тело запроса");

  const profile = updateProfile(user.id, body);
  if (!profile) return unauthorized();
  return ok(profile);
}
