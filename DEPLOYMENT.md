# CampusBook on Render Free

A Node 24 service serves the Astro PWA and same-origin API. Shared accounts, hashed sessions, requests, and audit events live in the isolated CampusBook Supabase Free PostgreSQL project. Render's temporary filesystem holds no reservation data. No paid disk or paid service is configured.

Use the checked-in `render.yaml`. Set DATABASE_URL as a private Render environment variable, using the CampusBook-only database role and shared session pooler. Never put this value in a PUBLIC_ variable, source, build output, or a browser. The server verifies the pooler certificate and hostname with the official Supabase CA in `server/supabase-ca.crt`. The URL must not override SSL settings.

The private schema is not exposed through the Data API. Anonymous and Supabase-authenticated roles have no schema access; RLS is enabled on all application tables. The application database role has only required table privileges and cannot administer other projects. Runtime registration always creates students. Reviewer roles are provisioned once with `server/provision-reviewer.mjs`, outside Render startup. It saves the random prototype reviewer password in a private local file and refuses to overwrite it. School authorization remains pending.

`server/postgres-schema.sql` records the initial schema applied through the project migration tool. Do not re-run it on an initialized database. Database migrations must be reviewed separately from application deployments. Existing local users and research documents are not uploaded.

Local SQLite remains available without DATABASE_URL. Production fails without either an external database or an explicitly configured persistent directory. The free Render configuration uses only the external database.

## Verification

The SQLite and PostgreSQL API suites verify separate accounts, private records, direct-API authorization, origin checks, malformed/restricted times, 12 concurrent identical retries, concurrent approval conflicts, stale versions, cancellation, decline reasons, adjacent slots, reconnect persistence, and logout. The PostgreSQL adapter additionally tests independent pools against the same database. Tests use synthetic accounts only.

## Free-tier limits

Render Free can sleep after inactivity; the first visit may take about a minute. Supabase Free can pause inactive projects. If a connection fails, a request is not reported as confirmed; the user can refresh and retry using the same request key. No paid upgrades or persistent disks are authorized. Do not attach a payment method or upgrade resources to work around limits.

Prototype room eligibility, capacity, and school reviewer authorization still require school confirmation. A public prototype URL is not an official PAS booking service.
