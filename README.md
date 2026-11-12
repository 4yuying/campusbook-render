# CampusBook

An interactive Astro PWA with a Node 24 reservation API. The hosted version uses a private Supabase PostgreSQL database; local development can use SQLite. This is a school-project prototype, with PAS booking rules and official reviewer authorization still pending.

Build with `npm ci && npm run build`, then start with `npm start`. Render Free supplies the public HTTPS URL and port. Set DATABASE_URL privately in Render; do not attach a disk or choose paid compute. See [deployment and verification](DEPLOYMENT.md).

The package excludes local users, credentials, research documents, and unrelated projects. Reviewer provisioning is a separate one-time local administrative step, never a public registration choice or startup password reset.
