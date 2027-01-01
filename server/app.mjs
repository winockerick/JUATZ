import compression from "compression";
import express from "express";
import morgan from "morgan";
import { secure } from "./security.mjs";
import { stagingGate } from "./staging.mjs";
import { visitorIp } from "./visitor.mjs";

/**
 * The web server: what `react-router-serve` does, plus security headers
 * and the visitor's address.
 * `handler(getLoadContext)` returns the React Router request handler.
 */
export function createApp({ handler, clientDir, clientIpHeader, https = false, stagingPassword, log = true }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(secure(https));
  if (stagingPassword) app.use(stagingGate(stagingPassword));
  app.use(compression());
  app.use("/assets", express.static(`${clientDir}/assets`, { immutable: true, maxAge: "1y" }));
  app.use(express.static(clientDir));
  if (log) app.use(morgan("tiny"));
  app.all("*", handler((req, res) => ({ visitorIp: visitorIp(req, clientIpHeader), nonce: res.locals.nonce })));
  return app;
}
