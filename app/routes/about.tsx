import { Link } from "react-router";
import type { Route } from "./+types/about";
import { pageMeta } from "~/lib/format";

export const meta: Route.MetaFunction = () => pageMeta("How Juatz works", "What verified means, how listings are checked, and what we do with your details.");

export default function About() {
  return (
    <div className="wrap py-8 [&_h2]:mt-8 [&_h2]:text-2xl [&_p]:mt-3 [&_p]:max-w-prose">
      <h1 className="text-3xl sm:text-4xl">How Juatz works</h1>
      <p className="text-lg">Jua Tanzania means Know Tanzania. Juatz helps you find places, businesses, opportunities and skilled people, then contact them directly.</p>
      <h2>Verified and not verified</h2>
      <p>A person reads every listing before it goes live. That alone does not make it verified. We show the Verified mark only after we have confirmed the details ourselves, for example by calling the number. If the name, a number, the website or the email changes, the mark is removed until we check again.</p>
      <h2>Jobs and other opportunities</h2>
      <p>We publish them only with an official link and a closing date, and they disappear after that date. Never pay to apply for a job.</p>
      <h2>Wrong information</h2>
      <p>Open the listing and choose “Report wrong information”. You do not need an account.</p>
      <h2>Your details</h2>
      <p>When you add a listing, your own name and number are kept private and used only to check it. The contacts inside the listing are public. We count searches, views and taps as daily totals, without recording who you are. Saved listings stay on your device.</p>
      <h2 id="photo">Home page photo</h2>
      <p><a className="link" href="https://www.flickr.com/photos/andryn2006/25698031785/" target="_blank" rel="noopener">“Morning Dhow”</a> by Andrew Moore, taken at Bahari Beach, Dar es Salaam. Used under the <a className="link" href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a> licence. Made smaller, and shown behind a blue fade.</p>
      <p><Link to="/add" className="btn btn-main mt-4">Add a listing</Link></p>
    </div>
  );
}
