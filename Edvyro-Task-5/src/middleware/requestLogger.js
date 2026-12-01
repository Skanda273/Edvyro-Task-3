const crypto = require("crypto");

function attachRequestId(req, res, next) {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)
      ? incoming
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

function createRequestLogger({ enabled = true } = {}) {
  return function requestLogger(req, res, next) {
    if (!enabled) return next();

    const startNs = process.hrtime.bigint();
    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      const status = res.statusCode;
      const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";

      const logEntry = {
        timestamp: new Date().toISOString(),
        level,
        event: "http_request",
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: status,
        durationMs: Number(durationMs.toFixed(2)),
        ip: req.ip || req.socket?.remoteAddress || "unknown",
      };

      console.log(JSON.stringify(logEntry));
    });

    return next();
  };
}

module.exports = {
  attachRequestId,
  createRequestLogger,
};
