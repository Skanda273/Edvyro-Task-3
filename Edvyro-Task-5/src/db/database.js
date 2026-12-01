const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const ROOT_DIR = path.resolve(__dirname, "..", "..");
const SCHEMA_PATH = path.join(ROOT_DIR, "db", "schema.sql");
const SEED_JSON_PATH = path.join(ROOT_DIR, "data", "seed-internships.json");
const DEFAULT_DB_PATH = path.join(ROOT_DIR, "data", "internships.db");

function safeParseJsonArray(rawValue) {
  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRowToInternship(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    domain: row.domain,
    workMode: row.work_mode,
    location: row.location,
    stipend: row.stipend,
    durationMonths: row.duration_months,
    deadline: row.deadline,
    status: row.status,
    featured: Boolean(row.featured),
    skills: safeParseJsonArray(row.skills),
    responsibilities: safeParseJsonArray(row.responsibilities),
    requirements: safeParseJsonArray(row.requirements),
    summary: row.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function seedDatabase(db, { reset = false } = {}) {
  const seedRecords = JSON.parse(fs.readFileSync(SEED_JSON_PATH, "utf8"));

  const insertStmt = db.prepare(`
    INSERT INTO internships (
      title, company, domain, work_mode, location, stipend,
      duration_months, deadline, status, featured,
      skills, responsibilities, requirements, summary
    ) VALUES (
      @title, @company, @domain, @workMode, @location, @stipend,
      @durationMonths, @deadline, @status, @featured,
      @skills, @responsibilities, @requirements, @summary
    )
  `);

  const runSeed = db.transaction(() => {
    if (reset) {
      db.exec("DELETE FROM applications;");
      db.exec("DELETE FROM internships;");
      db.exec(
        "DELETE FROM sqlite_sequence WHERE name IN ('internships', 'applications');"
      );
    }

    for (const item of seedRecords) {
      insertStmt.run({
        title: item.title,
        company: item.company,
        domain: item.domain,
        workMode: item.workMode,
        location: item.location,
        stipend: item.stipend,
        durationMonths: item.durationMonths,
        deadline: item.deadline,
        status: item.status || "open",
        featured: item.featured ? 1 : 0,
        skills: JSON.stringify(item.skills || []),
        responsibilities: JSON.stringify(item.responsibilities || []),
        requirements: JSON.stringify(item.requirements || []),
        summary: item.summary,
      });
    }
  });

  runSeed();
  return seedRecords.length;
}

function initDatabase({
  dbPath = process.env.DB_PATH || DEFAULT_DB_PATH,
  autoSeed = true,
} = {}) {
  const isMemory = dbPath === ":memory:";
  const resolvedPath = isMemory ? dbPath : path.resolve(ROOT_DIR, dbPath);

  if (!isMemory) {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new Database(resolvedPath);
  if (!isMemory) {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON");

  const schemaSql = fs.readFileSync(SCHEMA_PATH, "utf8");
  db.exec(schemaSql);

  if (autoSeed) {
    const { count } = db
      .prepare("SELECT COUNT(*) AS count FROM internships")
      .get();
    if (count === 0) {
      seedDatabase(db);
    }
  }

  return db;
}

module.exports = {
  initDatabase,
  seedDatabase,
  mapRowToInternship,
  DEFAULT_DB_PATH,
};
