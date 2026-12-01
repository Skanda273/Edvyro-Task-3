const express = require("express");
const { version } = require("../../package.json");

function createHealthRouter(db) {
  const router = express.Router();

  router.get("/health", (_req, res) => {
    try {
      const startNs = process.hrtime.bigint();
      const row = db
        .prepare("SELECT COUNT(*) AS totalInternships FROM internships")
        .get();
      const dbLatencyMs = Number(
        (Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2)
      );
      const memoryMb = Number(
        (process.memoryUsage().rss / (1024 * 1024)).toFixed(1)
      );

      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        success: true,
        data: {
          status: "healthy",
          version,
          uptimeSeconds: Math.floor(process.uptime()),
          memoryMb,
          database: {
            status: "connected",
            latencyMs: dbLatencyMs,
            internshipsCount: row.totalInternships,
          },
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({
        success: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Database health check failed.",
        },
      });
    }
  });

  router.get("/ready", (_req, res) => {
    try {
      const tables = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('internships', 'applications')"
        )
        .all()
        .map((r) => r.name);

      const ready =
        tables.includes("internships") && tables.includes("applications");

      res.setHeader("Cache-Control", "no-store");
      if (!ready) {
        return res.status(503).json({
          success: false,
          error: {
            code: "NOT_READY",
            message: "Required database tables are not initialized.",
          },
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          status: "ready",
          tables,
        },
      });
    } catch {
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({
        success: false,
        error: {
          code: "NOT_READY",
          message: "Readiness check failed.",
        },
      });
    }
  });

  return router;
}

module.exports = {
  createHealthRouter,
};
