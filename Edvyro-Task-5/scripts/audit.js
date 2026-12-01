const fs = require("fs");
const path = require("path");
const assert = require("node:assert/strict");
const { initDatabase } = require("../src/db/database");
const { createApp } = require("../src/app");

const ROOT_DIR = path.resolve(__dirname, "..");

function checkStaticAccessibilityAndSecurity() {
  const html = fs.readFileSync(
    path.join(ROOT_DIR, "public", "index.html"),
    "utf8"
  );
  const css = fs.readFileSync(
    path.join(ROOT_DIR, "public", "css", "styles.css"),
    "utf8"
  );
  const js = fs.readFileSync(
    path.join(ROOT_DIR, "public", "js", "app.js"),
    "utf8"
  );

  // Accessibility checks
  assert.ok(html.includes('<html lang="en">'), "Missing lang attribute on html");
  assert.ok(html.includes('class="skip-link"'), "Missing skip-to-content link");
  assert.ok(html.includes('aria-live="polite"'), "Missing polite live region");
  assert.ok(html.includes('role="alert"'), "Missing alert live region");
  assert.ok(
    css.includes("prefers-reduced-motion"),
    "Missing prefers-reduced-motion media query"
  );
  assert.ok(css.includes(":focus-visible"), "Missing :focus-visible styling");

  // CSP & XSS hygiene checks
  assert.ok(!/<script[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(html), "Inline script found in HTML");
  assert.ok(!/<style[^>]*>/i.test(html), "Inline <style> found in HTML");
  assert.ok(!/\son(click|submit|change|input)=/i.test(html), "Inline event handler found in HTML");
  assert.ok(!js.includes("innerHTML"), "Avoid innerHTML in frontend JS");

  console.log("PASS: Static accessibility & CSP/XSS checks passed.");
}

async function checkPerformanceAndHealth() {
  const db = initDatabase({ dbPath: ":memory:", autoSeed: true });
  const app = createApp(db, { enableLogging: false });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const start = performance.now();
    const res = await fetch(`http://127.0.0.1:${port}/api/internships?page=1&limit=6`);
    const elapsedMs = performance.now() - start;
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.data.length, 6);
    assert.ok(elapsedMs < 200, `Expected API latency < 200ms, got ${elapsedMs.toFixed(2)}ms`);

    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);

    console.log(
      `PASS: Runtime health & latency check passed (${elapsedMs.toFixed(2)}ms).`
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
}

async function main() {
  checkStaticAccessibilityAndSecurity();
  await checkPerformanceAndHealth();
}

main().catch((err) => {
  console.error("QA Audit failed:", err);
  process.exit(1);
});
