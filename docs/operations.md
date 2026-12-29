# Running RekindGrid locally

The Windows launchers use the project copies of Java 25, Node 24 and PostgreSQL 17 on D. Run commands from D:\RekindGrid. Never publish data, local credentials, logs or the tool directories.

## Start and stop

Run `.\scripts\start.ps1` for the packaged app. It starts the local database when needed, checks the JAR checksum and serves both UI and API on http://127.0.0.1:8080/. The demo profile inserts missing synthetic devices. Stop the foreground app with Ctrl+C. Stop PostgreSQL with `.\scripts\pg-stop.ps1` after all local clients exit. Sessions expire after 30 idle minutes and after a server restart.

For development, use `.\scripts\server.ps1 -Rebuild` and `.\scripts\web.ps1` in two windows. The Vite frontend on port 5173 proxies the API to 8080. Stop the packaged instance before starting another server on that port.

## Build

Run `.\scripts\release.ps1` after stopping the app. This installs the locked client dependencies, type-checks, builds static assets, and packages the React app in the Spring Boot JAR. Use `-UseInstalledPackages` with an already installed matching client dependency tree. The output and SHA-256 file are in release. Release checks run separately against an isolated database.

## Demo

1. Visit /planner and find a three-laptop kit at ₹80,000. Use Edit requirements to lower the budget to ₹70,000, then restore the budget.
2. Add the kit to the cart and create a fictional buyer account. Sign in and confirm the merge. Review all exact IDs before choosing a demo campus.
3. Reserve the kit, simulate a decline, then approve before the ten-minute deadline. Use My orders to revisit the receipt. A paid device remains assigned through delivery.
4. In a separate private window, sign in with the local operator from the ignored file data/operator.txt. For a new installation, run `.\scripts\create-operator.ps1` once while the packaged app is running. To promote an existing fictional account instead, run `.\scripts\grant-staff.ps1 -Email operator@example.test` and sign in again.
5. In the queue, confirm the IDs and mark the order packed, shipped and delivered in sequence. Refresh the buyer timeline and the operations report.

## Recovering work

- A stock conflict keeps the cart. Remove unavailable rows, accept updated prices or reopen the saved lab requirements. Retry a lost reservation response via Recover reservation. The same key is sent again.
- For an unknown payment outcome, use Check status before another attempt. A decline leaves the hold open. Expiry cleanup runs on startup and every 15 seconds. Reopen My orders after a restart.
- Report delivery polls every 1.5 seconds. Check the timestamp and pending counter. After five failed attempts an event is parked. Inspect the underlying error before replaying. In PowerShell load `. .\scripts\dev-env.ps1 -WithDatabase`, set `$env:PGPASSWORD=$env:SPRING_DATASOURCE_PASSWORD`, and run `psql.exe -X -U rg_dev -d rg_dev -c "SELECT event_id,tries FROM outbox WHERE available_at IS NULL AND sent_at IS NULL"`. Close that shell when done. Use `.\scripts\replay.ps1 -EventId <UUID>` to requeue a parked event. The worker ignores duplicate events and older sequence numbers.
- Before migrations run `.\scripts\backup.ps1`. Backups are custom-format pg_dump archives under data/backups. Restore to an empty database on a separate loopback cluster. Use `pg_restore.exe --exit-on-error -h 127.0.0.1 -p <isolated-port> -U <owner> -d <empty-database> --no-owner <archive>`. Compare the inventory and order history before changing the live connection.
