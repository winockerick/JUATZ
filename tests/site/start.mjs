import { spawn } from "node:child_process";

/** Runs the built website with a throwaway database, on ports of its own. */
export async function startSite({ port, env = {}, script = ["scripts/dev-local.mjs", "--prod"] }) {
  const child = spawn(process.execPath, script, { env: { ...process.env, PORT: String(port), DB_PORT: String(port + 1000), ...env }, stdio: ["ignore", "pipe", "pipe", "ipc"] });
  let out = "";
  const ready = new Promise((resolve, reject) => {
    const read = (chunk) => { out += chunk; if (out.includes("Juatz is running")) resolve(); };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("exit", () => reject(new Error(`The site stopped. Did you run "npm run build"?\n${out}`)));
  });
  ready.catch(() => undefined);
  await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error(`Too slow to start\n${out}`)), 40_000).unref())]);
  const url = `http://localhost:${port}`;
  return {
    url, get: (path, init) => fetch(url + path, { redirect: "manual", ...init }), log: () => out,
    stop: () => new Promise((done) => { child.once("exit", done); if (script[0] === "server.mjs") child.kill(); else child.disconnect(); }),
  };
}
