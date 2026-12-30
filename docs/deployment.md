# Release and deployment

## Local release

Use the Windows toolchain described in the README. Back up the database
with scripts/backup.ps1 before an upgrade. Build the web bundle and application
with scripts/release.ps1. The container build copies only the packaged JAR.
Rebuild after every code change. Keep database backups and secrets outside Git.

## Local container preview

Use a running Linux Docker engine with Compose. Supply two distinct,
random passwords as DB_ADMIN_PASSWORD and DB_APP_PASSWORD in the process
environment. Keep them available for subsequent starts. The database
initialization script runs only on a fresh volume. Changing an environment
variable does not rotate an existing database password.

```powershell
docker compose config --quiet
docker compose up --build -d
Invoke-RestMethod http://127.0.0.1:8088/actuator/health
docker compose logs --tail 50 store
docker compose down
```

The preview runs the demo profile on loopback port 8088. It uses a separate
PostgreSQL volume and a non-superuser application role. No accounts or
Firebase settings from the Windows store are imported. The image runs as UID
10001. The database is not exposed on a host port. Keep the volume on shutdown.

## Verification and packaging

The manual GitHub Actions workflow runs only when dispatched. It builds the
frontend and server, runs API and Chromium tests against a disposable
PostgreSQL service, validates Compose, builds an image and archives the JAR.
It never publishes an image or deploys infrastructure. Hosted runner and
artifact use can consume account quotas. For local checks start tests/start.ps1
in one terminal with an isolated rg_test database. In another terminal
load tests/env.ps1 and run the Node checks listed in the workflow.
The tests create accounts and consume fixture inventory. Use a fresh test
database for a full repeat. Restart the isolated test server after the
throttling test to avoid sharing login windows.

## Before an external deployment

The production Spring profile enables secure cookies and compression.
Use a TLS reverse proxy, private database connectivity and managed secrets.
Set SERVER_ADDRESS, SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME and
SPRING_DATASOURCE_PASSWORD explicitly. Provision the pg_trgm extension.
Use HTTPS and authorize the actual hostname in Firebase if enabling Google.
The production profile alone does not seed the demo inventory.
Do not expose the simulator to real purchases. Staff provisioning,
monitoring, secret rotation, backup restoration, real provider integration
and load testing require validation in the chosen hosting environment.
Use one application instance until session storage, rate limiting and
background worker coordination are ready for multiple replicas.

Check /actuator/health, sign-in, listing availability and order visibility
after a release. If an upgrade fails, stop writes and restore the previous
JAR and matching database backup together in an isolated recovery environment.
Verify recovery before switching traffic. Never roll back a live database
by deleting migration records.
