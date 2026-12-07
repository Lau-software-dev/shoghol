import { fail } from "../utils/httpError.js";

// Writes that carry a body must be JSON. A plain HTML form on another site always sends a body that
// isn't JSON, so together with the SameSite cookie this blocks cross-site form posts riding on
// someone's session (CSRF). A write with no body at all (DELETE /api/gigs/:id, POST …/cancel) has
// nothing to check, so it goes on to verifyToken and the owner check: 401 or 403, never 415.
export default function requireJson(req, _res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const hasBody = Number(req.headers["content-length"]) > 0 || req.headers["transfer-encoding"] !== undefined;
  if (hasBody && !req.is("application/json")) fail(415, "bad_type", "Send JSON.");
  next();
}
