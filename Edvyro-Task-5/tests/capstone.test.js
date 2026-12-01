const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { initDatabase } = require("../src/db/database");
const { createApp } = require("../src/app");

let db;
let server;
let baseUrl;

async function jsonRequest(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();
  return { status: response.status, headers: response.headers, body };
}

describe("Task 5 — Production-Ready Capstone Regression Suite", () => {
  before(async () => {
    db = initDatabase({ dbPath: ":memory:", autoSeed: true });
    const app = createApp(db, {
      enableLogging: false,
      rateLimitMaxApi: 150,
      rateLimitMaxApply: 20,
    });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (db) {
      db.close();
    }
  });

  it("Health and readiness probes return 200 with DB telemetry and X-Request-Id", async () => {
    const health = await jsonRequest("/health");
    assert.equal(health.status, 200);
    assert.ok(health.headers.get("x-request-id"));
    assert.equal(health.body.data.status, "healthy");
    assert.equal(health.body.data.database.status, "connected");
    assert.equal(health.body.data.database.internshipsCount, 12);

    const ready = await jsonRequest("/ready");
    assert.equal(ready.status, 200);
    assert.equal(ready.body.data.status, "ready");
    assert.ok(ready.body.data.tables.includes("internships"));
    assert.ok(ready.body.data.tables.includes("applications"));
  });

  it("Sets strict security headers and cache-control policies", async () => {
    const apiRes = await jsonRequest("/api/internships");
    assert.equal(apiRes.status, 200);
    assert.equal(apiRes.headers.get("x-powered-by"), null);
    assert.equal(apiRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(apiRes.headers.get("x-frame-options"), "DENY");
    assert.equal(apiRes.headers.get("cache-control"), "no-store");
    const csp = apiRes.headers.get("content-security-policy") || "";
    assert.ok(csp.includes("script-src 'self'"));
    assert.ok(!csp.includes("unsafe-inline"));

    const staticCss = await jsonRequest("/css/styles.css");
    assert.equal(staticCss.status, 200);
    assert.equal(staticCss.headers.get("cache-control"), "public, max-age=3600");
  });

  it("Supports pagination, domain filtering, and full internship CRUD", async () => {
    const page1 = await jsonRequest("/api/internships?page=1&limit=5");
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 5);
    assert.equal(page1.body.meta.total, 12);
    assert.equal(page1.body.meta.totalPages, 3);

    // Create
    const created = await jsonRequest("/api/internships", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Platform Reliability Intern",
        company: "Helios Cloud",
        domain: "Engineering",
        workMode: "Remote",
        location: "Remote (India)",
        stipend: 29000,
        durationMonths: 4,
        deadline: "2027-03-01",
        featured: true,
        skills: ["Node.js", "SQLite"],
        responsibilities: ["Monitor API latency and health endpoints."],
        requirements: ["Strong JavaScript and HTTP fundamentals."],
        summary: "Improve API observability, structured logging, and deployment reliability.",
      }),
    });
    assert.equal(created.status, 201);
    const createdId = created.body.data.id;

    // Patch
    const patched = await jsonRequest(`/api/internships/${createdId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stipend: 31000 }),
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.data.stipend, 31000);

    // Delete
    const deleted = await jsonRequest(`/api/internships/${createdId}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.deleted, true);
  });

  it("Validates applications on server, prevents duplicates, and blocks closed roles", async () => {
    const invalid = await jsonRequest("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internshipId: 1,
        applicantName: "X",
        applicantEmail: "bad",
        phone: "12",
        portfolioUrl: "javascript:alert(1)",
        coverNote: "short",
        consentAccepted: false,
      }),
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "VALIDATION_ERROR");

    const valid = await jsonRequest("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internshipId: 1,
        applicantName: "Meera Krishnan",
        applicantEmail: "meera@example.com",
        phone: "+91 98765 00000",
        portfolioUrl: "https://github.com/meera-k",
        coverNote:
          "Built full-stack Node.js applications with SQLite, CSP headers, and automated tests.",
        consentAccepted: true,
      }),
    });
    assert.equal(valid.status, 201);
    assert.ok(Number.isInteger(valid.body.data.applicationId));

    // Duplicate email for same internship -> 409
    const dup = await jsonRequest("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internshipId: 1,
        applicantName: "Meera Krishnan",
        applicantEmail: "MEERA@example.com",
        phone: "+91 98765 00000",
        portfolioUrl: "https://github.com/meera-k",
        coverNote:
          "Duplicate submission test for same internship and normalized email.",
        consentAccepted: true,
      }),
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, "DUPLICATE_APPLICATION");

    // Closed internship (id 12 in seed-internships.json) -> 409
    const closed = await jsonRequest("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internshipId: 12,
        applicantName: "Meera Krishnan",
        applicantEmail: "meera@example.com",
        phone: "+91 98765 00000",
        portfolioUrl: "https://github.com/meera-k",
        coverNote:
          "Attempting to apply to a closed role should return 409 ROLE_CLOSED.",
        consentAccepted: true,
      }),
    });
    assert.equal(closed.status, 409);
    assert.equal(closed.body.error.code, "ROLE_CLOSED");
  });

  it("Enforces rate limiting on application submissions", async () => {
    const limitedDb = initDatabase({ dbPath: ":memory:", autoSeed: true });
    const limitedApp = createApp(limitedDb, {
      enableLogging: false,
      rateLimitWindowMs: 60_000,
      rateLimitMaxApi: 100,
      rateLimitMaxApply: 1,
    });

    let limitedServer;
    await new Promise((resolve) => {
      limitedServer = limitedApp.listen(0, resolve);
    });

    try {
      const { port } = limitedServer.address();
      const postApp = (idx) =>
        fetch(`http://127.0.0.1:${port}/api/applications`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            internshipId: 1,
            applicantName: `Applicant ${idx}`,
            applicantEmail: `app${idx}@example.com`,
            phone: "+91 90000 11111",
            portfolioUrl: "https://github.com/applicant",
            coverNote:
              "Testing strict rate limit threshold on POST /api/applications.",
            consentAccepted: true,
          }),
        });

      const first = await postApp(1);
      const second = await postApp(2);
      assert.equal(first.status, 201);
      assert.equal(second.status, 429);
      assert.ok(second.headers.get("retry-after"));
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
      limitedDb.close();
    }
  });
});
