# Engineering & Architecture Decisions

## 1. Zero-Framework Frontend + Strict Content Security Policy
- **Decision:** Build the portal UI (`public/`) using semantic HTML5, modern CSS Grid, and vanilla ES6+ JavaScript with zero external frontend dependencies.
- **Why:** Eliminates third-party bundle overhead, keeps First Contentful Paint fast, and allows a strict `Content-Security-Policy` (`script-src 'self'`, `style-src 'self'`, zero `unsafe-inline`).
- **Trade-off:** Manual DOM rendering requires careful state management (`render()`), which stays maintainable at this scope via small pure helper functions (`buildCard`, `createMetaItem`) and `.textContent` rendering to prevent XSS.

## 2. Single-Origin Express Static + API Hosting
- **Decision:** Serve `public/` directly from the same Express server that hosts `/api/*` and `/health`.
- **Why:** Avoids cross-origin preflight overhead, simplifies deployment to a single Node service (Render / Railway / Docker), and enforces consistent security headers across HTML, CSS, JS, and JSON responses.
- **Scaling Path:** Static assets already emit `Cache-Control: public, max-age=3600` while `/api/*` emits `no-store`, making it easy to place a CDN in front of static assets later.

## 3. SQLite (`better-sqlite3`) with WAL Mode & Database Constraints
- **Decision:** Use file-backed SQLite in WAL mode (`PRAGMA journal_mode = WAL`) for single-node persistence, with `:memory:` SQLite for isolated automated tests.
- **Why:** Zero external database setup for reviewers, fast synchronous reads, strict `CHECK`, `FOREIGN KEY`, and `UNIQUE (internship_id, applicant_email)` constraints enforced at the database layer.
- **Scaling Path:** All SQL is isolated in controllers behind parameterized queries; migrating to PostgreSQL only requires swapping the DB adapter in `src/db/`.

## 4. Request Tracing (`X-Request-Id`) & Structured JSON Logs
- **Decision:** Attach a UUID `X-Request-Id` to every request/response and emit single-line JSON logs (`timestamp`, `level`, `requestId`, `method`, `path`, `statusCode`, `durationMs`).
- **Why:** Makes debugging production failures straightforward without third-party log agents, and surfaces `requestId` in error envelopes so users/support can correlate errors to server logs.

## 5. Defense-in-Depth Validation & Rate Limiting
- **Decision:** Validate all application fields on both client (immediate inline accessibility feedback) and server (`src/validators/application.validator.js`), enforce URL protocol allow-lists (`http:`/`https:`), and apply stricter rate limits to `POST /api/applications`.
- **Why:** Client validation improves UX, while server validation and rate limits protect data integrity even when attackers bypass the browser UI.
