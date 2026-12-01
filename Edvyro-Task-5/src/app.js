const path = require("path");
const express = require("express");
const { createHealthRouter } = require("./routes/health.routes");
const { createInternshipsRouter } = require("./routes/internships.routes");
const { createApplicationsRouter } = require("./routes/applications.routes");
const { createApplicationsController } = require("./controllers/applications.controller");
const { securityHeadersMiddleware } = require("./middleware/securityHeaders");
const { createRateLimiter } = require("./middleware/rateLimiter");
const {
  attachRequestId,
  createRequestLogger,
} = require("./middleware/requestLogger");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function createApp(
  db,
  {
    enableLogging = process.env.NODE_ENV !== "test",
    rateLimitWindowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    rateLimitMaxApi = Number(process.env.RATE_LIMIT_MAX_API) || 150,
    rateLimitMaxApply = Number(process.env.RATE_LIMIT_MAX_APPLY) || 15,
  } = {}
) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(attachRequestId);
  app.use(securityHeadersMiddleware);
  app.use(createRequestLogger({ enabled: enableLogging }));
  app.use(express.json({ limit: "64kb" }));

  // Liveness & readiness probes
  app.use(createHealthRouter(db));

  const apiLimiter = createRateLimiter({
    windowMs: rateLimitWindowMs,
    max: rateLimitMaxApi,
    code: "RATE_LIMIT_EXCEEDED",
    message: "API rate limit exceeded. Please wait before sending more requests.",
  });

  const applyLimiter = createRateLimiter({
    windowMs: rateLimitWindowMs,
    max: rateLimitMaxApply,
    code: "APPLICATION_RATE_LIMIT_EXCEEDED",
    message:
      "Too many application submissions from this client. Please try again later.",
  });

  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  app.use("/api", apiLimiter);

  const applicationsController = createApplicationsController(db);
  app.post(
    "/api/internships/:id/applications",
    applyLimiter,
    applicationsController.submitApplication
  );
  app.use("/api/internships", createInternshipsRouter(db));
  app.use("/api/applications", createApplicationsRouter(db, applyLimiter));

  // Unmatched API endpoints return JSON 404
  app.use("/api", notFoundHandler);

  // Serve static frontend assets with cache-control tuning
  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache");
        } else {
          res.setHeader("Cache-Control", "public, max-age=3600");
        }
      },
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
