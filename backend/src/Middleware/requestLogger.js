// Prints one line per request once the answer has been sent, e.g. "PATCH /api/gigs/abc 403 12ms".
export default function requestLogger(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
}
