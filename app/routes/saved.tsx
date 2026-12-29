import { Link } from "react-router";
import type { Route } from "./+types/saved";
import { ListingRow, SaveButton } from "~/components/ui";
import { useSaved } from "~/lib/browser";

export const meta: Route.MetaFunction = () => [{ title: "Saved | Juatz" }, { name: "robots", content: "noindex" }];

export default function Saved() {
  const saved = useSaved();
  return (
    <div className="wrap max-w-3xl py-8">
      <h1 className="text-3xl sm:text-4xl">Saved</h1>
      {saved.length === 0
        ? <p className="mt-4">Nothing saved yet. Tap Save on any listing and it stays here, on this device. <Link className="link" to="/search">Browse listings</Link></p>
        : <ul>{saved.map((c) => <div key={c.slug}><ListingRow card={c} /><SaveButton card={c} className="my-3" /></div>)}</ul>}
    </div>
  );
}
