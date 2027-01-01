import { randomBytes } from "node:crypto";

/**
 * Security headers for every answer: pages, files and errors. They live in the
 * app, so they are the same on any hosting company.
 * `https` is true only when SITE_URL is an https address.
 */
export function securityHeaders({ nonce, https }) {
  const policy = [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}'`, // the few scripts inside a page carry this request's own password
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' https: data:", // listing pictures may be on any https site; the kanga border is a data: picture
    "connect-src 'self'",
    "manifest-src 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ];
  return {
    "Content-Security-Policy": policy.join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    // One year, this address only. Add includeSubDomains once every subdomain has https.
    ...(https && { "Strict-Transport-Security": "max-age=31536000" }),
  };
}

export const secure = (https) => (_req, res, next) => {
  res.locals.nonce = randomBytes(16).toString("base64");
  res.set(securityHeaders({ nonce: res.locals.nonce, https }));
  next();
};
