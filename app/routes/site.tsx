import { Link, NavLink, Outlet, useNavigation } from "react-router";
import { Logo } from "~/components/ui";
import { useSaved } from "~/lib/browser";

export default function Site() {
  const saved = useSaved().length;
  const busy = useNavigation().state !== "idle";
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
      <header className="no-print bg-deep text-white">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <Link to="/" aria-label="Juatz home"><Logo /></Link>
          <nav className="flex items-center gap-1 sm:gap-3">
            <NavLink to="/saved" className="flex min-h-11 items-center px-2 hover:underline">Saved{saved > 0 && ` (${saved})`}</NavLink>
            <Link to="/add" className="btn btn-main">Add a listing</Link>
          </nav>
        </div>
      </header>
      {busy && <div role="status" className="no-print fixed inset-x-0 top-0 h-1 animate-pulse bg-gold"><span className="sr-only">Loading</span></div>}
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="no-print mt-16 bg-deep text-white">
        <div className="kanga" aria-hidden="true" />
        <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8">
          <p className="font-display text-lg font-bold">Jua Tanzania. Know Tanzania.</p>
          <nav className="flex gap-5"><Link to="/about" className="py-2 underline">How Juatz works</Link><Link to="/add" className="py-2 underline">Add a listing</Link></nav>
        </div>
      </footer>
    </div>
  );
}
