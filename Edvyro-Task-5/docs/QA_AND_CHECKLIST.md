# QA Evidence, Security & Accessibility Checklist

## 1. Automated Verification Commands

Run both commands locally after `npm install` and paste your observed output in the **Test Evidence** section below:

```bash
npm test
npm run audit:qa
```

### Regression Suite (`tests/capstone.test.js`)
- `/health` and `/ready` probes return `200 OK` with DB latency, uptime, and `X-Request-Id`.
- Security headers (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, no `X-Powered-By`) and `Cache-Control` policies verified.
- Full internship CRUD + pagination + filtering verified.
- Server-side application validation (`400`), duplicate email prevention (`409`), closed role enforcement (`409`), and rate limiting (`429` + `Retry-After`) verified.

### QA Audit Script (`scripts/audit.js`)
- Checks `<html lang="en">`, skip link, `aria-live="polite"`, `role="alert"`, `:focus-visible`, and `prefers-reduced-motion`.
- Confirms zero inline `<script>`, zero inline `<style>`, zero `on*=` attributes, and zero `innerHTML` usage.
- Verifies live `/api/internships` response latency (`< 200ms`) and `/health`.

---

## 2. Manual Browser Checks (Complete Before Submission)

- [ ] **Accessibility:** Navigate from top to bottom using `Tab` / `Shift+Tab`, test `/` search shortcut, open Role Details modal, switch to Apply form, submit invalid inputs to verify inline `aria-invalid` + error focus, and press `Escape` to confirm focus returns to the card button.
- [ ] **Mobile Responsiveness:** Test in Chrome/Edge DevTools at `375px` (mobile), `768px` (tablet), and `1280px` (desktop) with zero horizontal scroll.
- [ ] **Failure & Retry Recovery:** Click **Test error state** in the footer, verify the error banner (`role="alert"`), and click **Retry loading** to restore listings.
- [ ] **Performance (Lighthouse):** Run Chrome DevTools Lighthouse on the deployed URL for Performance, Accessibility, Best Practices, and SEO.

---

## 3. Test Evidence Log

```text
# Paste output of `npm test` and `npm run audit:qa` here
```

---

## 4. Walkthrough Video Outline (2–3 Minutes)

1. **Live Portal Demo (45s):** Show the live URL, API health pill, search/domain filtering, Saved Roles tab, and mobile responsive view (`375px`).
2. **Application & Validation Flow (45s):** Trigger client-side & server-side validation, submit a valid application, show the Receipt in **My Applications**, and show duplicate prevention (`409`).
3. **Resilience, Logging & Security (45s):** Show `/health`, structured JSON logs with `X-Request-Id`, **Test error state** + Retry recovery, and run `npm test` + `npm run audit:qa`.
4. **Engineering Decisions (30s):** Briefly summarize `docs/ARCHITECTURE_DECISIONS.md`.
