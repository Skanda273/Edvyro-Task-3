const { initDatabase, seedDatabase } = require("./database");

function run() {
  const db = initDatabase({ autoSeed: false });
  try {
    const inserted = seedDatabase(db, { reset: true });
    console.log(
      JSON.stringify({
        level: "info",
        event: "database_seeded",
        recordsInserted: inserted,
        timestamp: new Date().toISOString(),
      })
    );
  } finally {
    db.close();
  }
}

run();
