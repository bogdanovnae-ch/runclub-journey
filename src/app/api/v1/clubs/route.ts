import { badRequest, ok, readJson, stringParam, unauthorized } from "@/lib/http";
import { createClub, listClubs, listMyClubs } from "@/lib/mock/clubs-repo";
import { currentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const params = new URL(request.url).searchParams;
  return ok({
    items: listClubs(user.id, stringParam(params, "search")),
    my: listMyClubs(user.id),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const body = await readJson<{
    name?: string;
    city?: string;
    description?: string;
  }>(request);
  if (!body?.name?.trim()) return badRequest("Укажите название клуба");

  return ok(createClub(user.id, { name: body.name, city: body.city, description: body.description }), {
    status: 201,
  });
}
