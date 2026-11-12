# CampusBook Render deployment

Astro frontend and Node 24/SQLite request server. School-project prototype, not PAS SSO or official room authorization.

Build: npm ci && npm run build
Start: npm start
Health: /healthz
Persistent disk: /var/data
Environment: NODE_ENV=production, CAMPUSBOOK_DATA_DIR=/var/data. Render supplies PORT and RENDER_EXTERNAL_URL.

One instance and a persistent disk are required. No local users, requests, credentials, research PDFs or unrelated projects are included. The first reviewer login is generated privately on the persistent disk outside the served frontend.

Tests: npm run test:reservation
