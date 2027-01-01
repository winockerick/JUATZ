import "react-router";

declare module "react-router" {
  /** What server/app.mjs tells the pages about each request. Empty under `npm run dev`. */
  interface AppLoadContext {
    visitorIp?: string | null;
    nonce?: string;
  }
}
