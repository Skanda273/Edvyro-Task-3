function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 150,
  code = "RATE_LIMIT_EXCEEDED",
  message = "Too many requests. Please wait before trying again.",
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || "unknown",
} = {}) {
  const buckets = new Map();

  function pruneExpired(now) {
    if (buckets.size < 500) return;
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) {
        buckets.delete(key);
      }
    }
  }

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    pruneExpired(now);

    const key = keyGenerator(req);
    let entry = buckets.get(key);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(Math.max(1, resetSeconds)));
      return res.status(429).json({
        success: false,
        error: {
          code,
          message,
          retryAfterSeconds: Math.max(1, resetSeconds),
          requestId: req.requestId,
        },
      });
    }

    return next();
  };
}

module.exports = {
  createRateLimiter,
};
