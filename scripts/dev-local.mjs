// Runs Juatz with a throwaway database inside Node: no Supabase account or
// Docker needed. Data disappears when you stop it. For your computer only.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { addUser, as, createLocalDb } from "./local-db.mjs";

const PORT = Number(process.env.DB_PORT ?? 54399);
const WEB = process.env.PORT ?? "5173";
const ADMIN = { email: "admin@juatz.test", password: "local-only" }; // works only in this throwaway database
const prod = process.argv.includes("--prod");

const db = await createLocalDb();
const adminId = await addUser(db, ADMIN.email, { admin: true });
const user = { id: adminId, email: ADMIN.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = () => {
  const expires_at = Math.floor(Date.now() / 1000) + 86400;
  return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: adminId, exp: expires_at, role: "authenticated" })}.local`, token_type: "bearer", expires_in: 86400, expires_at, refresh_token: "local", user };
};
const signedIn = (req) => {
  try { return JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub ?? null; } catch { return null; }
};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://local");
  const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(body === undefined ? "" : JSON.stringify(body)); };
  let text = "";
  for await (const chunk of req) text += chunk;
  const body = text ? JSON.parse(text) : {};
  if (url.pathname === "/auth/v1/token") {
    const ok = url.searchParams.get("grant_type") === "refresh_token" || (body.email === ADMIN.email && body.password === ADMIN.password);
    return ok ? send(200, session()) : send(400, { code: "invalid_credentials", msg: "Invalid login credentials" });
  }
  if (url.pathname === "/auth/v1/user") return signedIn(req) ? send(200, user) : send(401, { msg: "Not signed in" });
  if (url.pathname === "/auth/v1/logout") return send(204);
  const fn = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1];
  if (!fn) return send(404, { message: "Not found" });
  try {
    const names = Object.keys(body).filter((n) => /^p(_[a-z]+)?$/.test(n));
    const out = await as(db, signedIn(req), (tx) =>
      tx.query(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as out`, names.map((n) => body[n])));
    const value = out.rows[0]?.out;
    send(200, value === "" ? null : value ?? null);
  } catch (error) {
    send(400, { code: error.code, message: error.message, details: null, hint: null });
  }
}).listen(PORT, "127.0.0.1", () => {
  const bin = prod ? ["server.mjs"] : ["node_modules/@react-router/dev/bin.js", "dev", "--port", WEB];
  const app = spawn(process.execPath, bin, {
    stdio: "inherit",
    env: { ...process.env, PORT: WEB, SUPABASE_URL: `http://127.0.0.1:${PORT}`, SUPABASE_ANON_KEY: "local", SITE_URL: process.env.SITE_URL ?? `http://localhost:${WEB}` },
  });
  app.on("exit", (code) => process.exit(code ?? 0));
  process.on("disconnect", () => app.kill()); // the tests close it this way
});
