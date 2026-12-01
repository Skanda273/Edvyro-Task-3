const { initDatabase } = require("./db/database");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT) || 3000;

const db = initDatabase();
const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "info",
      event: "server_started",
      port: PORT,
      env: process.env.NODE_ENV || "development",
    })
  );
});

function shutdown(signal) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "info",
      event: "server_stopping",
      signal,
    })
  );
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
