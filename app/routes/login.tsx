import { data, Form, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/login";
import { Text } from "~/components/fields";
import { login } from "~/lib/db.server";

export const meta: Route.MetaFunction = () => [{ title: "Team sign in | Juatz" }, { name: "robots", content: "noindex" }];
export const loader = ({ request }: Route.LoaderArgs) => ({ denied: new URL(request.url).searchParams.has("denied") });

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const { client, headers } = login(request);
  const { error } = await client.auth.signInWithPassword({ email: String(form.get("email")), password: String(form.get("password")) });
  if (error) return data({ error: "That email and password do not match." }, { status: 400, headers });
  return redirect("/admin", { headers });
}

export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const busy = useNavigation().formMethod === "POST";
  const problem = actionData?.error ?? (loaderData.denied ? "This account is not an admin." : null);
  return (
    <div className="wrap max-w-md py-12">
      <h1 className="text-3xl">Team sign in</h1>
      <Form method="post" className="mt-6 space-y-5">
        {problem && <p role="alert" className="font-semibold text-bad">{problem}</p>}
        <Text name="email" label="Email" type="email" autoComplete="username" required />
        <Text name="password" label="Password" type="password" autoComplete="current-password" required />
        <button className="btn btn-blue w-full" disabled={busy}>Sign in</button>
      </Form>
    </div>
  );
}
