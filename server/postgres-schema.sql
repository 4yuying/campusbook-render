CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
CREATE SCHEMA campusbook;
REVOKE ALL ON SCHEMA campusbook FROM PUBLIC,anon,authenticated;
CREATE ROLE campusbook_app NOLOGIN NOINHERIT;
GRANT USAGE ON SCHEMA campusbook TO campusbook_app;
CREATE TABLE campusbook.users(id text PRIMARY KEY,username text NOT NULL UNIQUE,password_hash text NOT NULL,role text NOT NULL CHECK(role IN ('student','reviewer')));
CREATE TABLE campusbook.sessions(token_hash text PRIMARY KEY,user_id text NOT NULL REFERENCES campusbook.users(id),expires bigint NOT NULL);
CREATE TABLE campusbook.requests(
 id text PRIMARY KEY,user_id text NOT NULL REFERENCES campusbook.users(id),room text NOT NULL,date date NOT NULL,start time NOT NULL,"end" time NOT NULL,
 size integer NOT NULL CHECK(size BETWEEN 1 AND 100),purpose text NOT NULL CHECK(length(purpose) BETWEEN 1 AND 200),
 status text NOT NULL CHECK(status IN ('pending','approved','declined','cancelled')),reason text NOT NULL DEFAULT '',version integer NOT NULL DEFAULT 1,
 created_at text NOT NULL,updated_at text NOT NULL,retry_key text NOT NULL,fingerprint text NOT NULL,
 UNIQUE(user_id,retry_key),CHECK(start<"end"),
 CONSTRAINT no_approved_overlap EXCLUDE USING gist(room WITH =,tsrange(date+start,date+"end",'[)') WITH &&) WHERE(status='approved'));
CREATE INDEX reservation_lookup ON campusbook.requests(room,date,status,start,"end");
CREATE TABLE campusbook.events(id text PRIMARY KEY,request_id text NOT NULL REFERENCES campusbook.requests(id),actor text NOT NULL REFERENCES campusbook.users(id),status text NOT NULL,at text NOT NULL);
ALTER TABLE campusbook.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE campusbook.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE campusbook.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE campusbook.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON campusbook.users TO campusbook_app USING(true) WITH CHECK(true);
CREATE POLICY server_only ON campusbook.sessions TO campusbook_app USING(true) WITH CHECK(true);
CREATE POLICY server_only ON campusbook.requests TO campusbook_app USING(true) WITH CHECK(true);
CREATE POLICY server_only ON campusbook.events TO campusbook_app USING(true) WITH CHECK(true);
REVOKE ALL ON ALL TABLES IN SCHEMA campusbook FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON campusbook.users TO campusbook_app;
GRANT SELECT,INSERT,DELETE ON campusbook.sessions TO campusbook_app;
GRANT SELECT,INSERT,UPDATE ON campusbook.requests TO campusbook_app;
GRANT SELECT,INSERT ON campusbook.events TO campusbook_app;
ALTER ROLE campusbook_app SET search_path=campusbook,pg_catalog;
ALTER ROLE campusbook_app SET statement_timeout='10s';
