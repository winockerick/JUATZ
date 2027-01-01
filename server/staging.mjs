import { createHash, timingSafeEqual } from "node:crypto";

const OPEN = new Set(["/health", "/health/database"]); // the host and the monitor cannot type a password
const digest = (text) => createHash("sha256").update(text).digest();

/** The test site asks everybody for one shared password and hides from search engines. */
export function stagingGate(password) {
  if (password.trim().length < 16) throw new Error("STAGING_PASSWORD needs at least 16 characters. Leave it out on the live site.");
  const right = digest(password);
  return (req, res, next) => {
    res.set("X-Robots-Tag", "noindex, nofollow");
    if (OPEN.has(req.path)) return next();
    const [kind, code = ""] = (req.headers.authorization ?? "").split(" ");
    const login = kind.toLowerCase() === "basic" ? Buffer.from(code, "base64").toString("utf8") : "";
    const given = login.includes(":") ? login.slice(login.indexOf(":") + 1) : "";
    if (timingSafeEqual(digest(given), right)) return next(); // any user name will do
    res.set({ "WWW-Authenticate": 'Basic realm="Juatz test site", charset="UTF-8"', "Cache-Control": "no-store" });
    res.status(401).type("text").send("This is a private test site.");
  };
}
