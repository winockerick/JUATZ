import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { login } from "~/lib/db.server";

export async function action({ request }: Route.ActionArgs) {
  const { client, headers } = login(request);
  await client.auth.signOut();
  return redirect("/", { headers });
}
