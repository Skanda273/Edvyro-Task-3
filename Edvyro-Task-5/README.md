# InternBoard — Production-Ready Capstone

A polished, full-stack internship portal built with **semantic HTML5, responsive CSS3, vanilla JavaScript, Node.js, Express, and SQLite**, complete with structured logging, health/readiness checks, security hardening, QA audits, and automated regression tests.

- **GitHub Repository:** https://github.com/Skanda273/Edvyro-Task-5
- **Live Application URL:** *(Add your Render / Railway / Fly.io deployed URL here after deploying)*
- **Walkthrough Video:** *(Add your Loom / YouTube / Drive walkthrough link here)*

---

## Key Features

1. **Polished Full-Stack User Journey (`public/`)**
   - **Browse Roles, Saved Roles, and My Applications** tabs with `localStorage` bookmarks and submitted receipt tracking.
   - Instant debounced search, quick domain chips + dropdown, work mode filter, sorting, and API-backed pagination.
   - Skeleton loading cards, empty state, and resilient failure/retry UI (testable via **Test error state** in the footer).
   - Unified accessible `<dialog>` modal with role overview and validated application form.
   - Mobile-first responsive layout (`< 640px`, `640px–1023px`, `>= 1024px`) with 44px+ touch targets and keyboard navigation (`/` to search, `Escape` to close).

2. **Production Observability & Health Checks (`src/`)**
   - **Structured JSON Logging** (`src/middleware/requestLogger.js`) with unique `X-Request-Id` tracing across logs and error responses.
   - **`GET /health`** (database latency, uptime, RSS memory, version, internship count) and **`GET /ready`** (schema readiness).
   - Graceful `SIGINT`/`SIGTERM` shutdown closing the HTTP server and SQLite connection cleanly.

3. **Security, Performance & Quality Assurance**
   - Strict `Content-Security-Policy` (no `unsafe-inline`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
   - Rate limiting on `/api/*` and stricter rate limiting on `POST /api/applications`.
   - 100% parameterized SQLite queries with WAL mode, foreign keys, `CHECK` constraints, and unique `(internship_id, applicant_email)` guard.
   - Cache-control tuning (`public, max-age=3600` for static JS/CSS, `no-store` for API/health).

---

## Engineering Decisions & QA Docs

- **Architecture & Trade-offs:** [`docs/ARCHITECTURE_DECISIONS.md`](docs/ARCHITECTURE_DECISIONS.md)
- **QA Evidence & Checklist:** [`docs/QA_AND_CHECKLIST.md`](docs/QA_AND_CHECKLIST.md)

---

## Local Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Reset & seed SQLite database
npm run seed

# 3. Run regression tests & QA audit
npm test
npm run audit:qa

# 4. Start the application
npm start
```

Open `http://localhost:3000` in your browser.

---

## Deployment Options

### Option A: Render (Free Tier Blueprint)
1. Push this repository to GitHub (`Skanda273/Edvyro-Task-5`).
2. In Render, click **New +** → **Blueprint** (or **Web Service**) and select this repository.
3. Render automatically reads [`render.yaml`](render.yaml), installs dependencies, runs `npm start`, and monitors `/health`.

### Option B: Docker
```bash
docker build -t internboard-capstone .
docker run -p 3000:3000 internboard-capstone
```

---

## Project Structure

```text
Edvyro-Task-5/
├── data/
│   └── seed-internships.json
├── db/
│   └── schema.sql
├── docs/
│   ├── ARCHITECTURE_DECISIONS.md
│   └── QA_AND_CHECKLIST.md
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/app.js
├── scripts/
│   └── audit.js
├── src/
│   ├── app.js
│   ├── server.js
│   ├── controllers/
│   ├── db/
│   ├── middleware/
│   ├── routes/
│   └── validators/
├── tests/
│   └── capstone.test.js
├── Dockerfile
├── render.yaml
├── .env.example
├── .gitignore
└── package.json
```
