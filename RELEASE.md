# Render release — 12 November 2026

Live URL: https://campusbook-render.onrender.com/

Render Free service uses a dedicated Supabase Free CampusBook project in the Gmail account's organization. User approved the US$0 quote and private credential transfer to Render. Render's paid disk was removed before service creation. The workspace has no card on file; no paid upgrade was selected.

The private deployment repository contains only CampusBook source, public assets, and safe deployment notes. Local users, SQLite databases, student research documents, and credentials were excluded. The database uses a private schema, RLS on four tables, a scoped server role, TLS certificate/hostname validation, unique retry keys, transaction locks, and a PostgreSQL exclusion constraint for approved reservations. The security advisor reported no findings.

Observed tests passed:

- Cloud PostgreSQL API: 12 simultaneous identical retries, one durable request ID; distinct accounts; private lists; concurrent conflicting approvals produce one success and one 409; stale versions; cancellation; decline reasons; invalid dates; room eligibility; reconnect persistence and logout.
- Browser flows against shared PostgreSQL at 1280px and 320px: pending/approved distinction, review-before-send, cross-user isolation, reviewer decisions, offline account-scoped drafts, lost-response retry, no overflow or page errors.
- Live Render HTTPS: secure cookie attributes, HSTS, protected files, registration role enforcement, 12 retries, concurrent conflicts, refresh persistence, PWA manifest and service-worker delivery.
- Render restart was triggered, followed by a successful read using the same session cookie; the approved synthetic request remained present.
- Database-failure injection returns 500 without a false saved request or internal error disclosure.
- Local SQLite regression, clean dependency installation, production build, and production origin/configuration checks passed.

The live mobile-size map, paired stair navigation, and installation instructions were inspected. Physical iPhone/Android installation and genuine student usability tests remain unverified. School eligibility, capacity, official reviewer identity, and policies remain pending. The service is a project prototype.

ChatGPT reviewed the migration and recommended a stricter Render startup guard. I accepted that recommendation: Render now refuses startup without an external DATABASE_URL even if a local directory is supplied. A prototype reviewer was provisioned once, outside startup; the private credential is held locally and not in Render logs or source.

Tests used synthetic accounts. Scoped cleanup removes only known generated test account prefixes and their linked records, retaining the prototype reviewer and other accounts.
