# RekindGrid 1.0.0 · Local release

28 December 2026 · [Open the app](http://127.0.0.1:8080/) · [Screen gallery](../release/Review.html) · [Buyer walkthrough](../release/Walkthrough.webm)

The packaged React and Spring Boot app passed the 36 scenarios in the supplied acceptance matrix on the local test installation. [Completed matrix](../release/evidence/Acceptance.csv) · [Execution log](../release/evidence/checks.log) · [Build output](../release/evidence/build.log) · [Dependency inventory](../release/evidence/dependencies.txt)

## Measured results

| Check | Result |
| --- | --- |
| Planner | #111, #112 and #103 cost ₹77,000. The ₹70,000 budget showed a ₹7,000 shortfall. The same-model limit was two. |
| Reservation contention | 25 rounds × 20 independent authenticated buyers. Each round committed one hold and returned 19 stock conflicts. No partial orders. |
| Deadline | A payment that waited on a locked order past its deadline returned 409 and released the device. |
| Recovery | Duplicate approval returned one attempt. A lost approval response was recovered from order status. Startup expired a stale hold once. |
| Staff | Two operators submitted the same version. Only one packed the order. The buyer saw the recorded timeline through delivery. |
| Report | Replay and out-of-order delivery left the paid value unchanged. Five injected failures parked an event. Successful replay followed repair. |
| Keyboard and layouts | Browser checkout reached the campus and reservation action by keyboard at 320 px. All 20 screens fit at 320, 390, 768 and 1440 px. |
| Restore | A fresh second PostgreSQL cluster matched all recorded totals, status counts, 24 devices, 32 orders, 70 events and four migrations. |

## Performance

The test used Windows, an Intel Core i7-8650U with 8 logical processors and approximately 8 GB RAM. PostgreSQL 17.12, the Java 25 server and k6 2.4.0 ran on this machine. The isolated server used a 24-connection pool. The standard local launcher uses five. Load results apply to this setup.

The [seed](../release/evidence/seed-load.sql) added 9,976 synthetic rows to the 24 fixtures. Ten virtual users ran a 30-second warm-up and a separate two-minute measurement. Each iteration requested a catalogue page and a three-device plan, alternating mixed and same-model selection, with a 250 ms pause. The completed run sent 6,036 HTTP requests including session acquisition.

| Metric | Target | Measured |
| --- | ---: | ---: |
| Catalogue p95 | < 500 ms | 83.08 ms |
| Planner p95 | < 800 ms | 215.43 ms |
| Unexpected errors | < 1% | 0 of 6,026 catalogue and plan requests |

[Load summary](../release/evidence/load.txt) · [Raw metrics](../release/evidence/load.json.gz) · [Restore comparison](../release/evidence/restore.txt) · [Layout results](../release/evidence/layout.json)

The browser ran through Playwright using locally installed Chrome. The automated accessibility scan covered contrast, button names, form labels, link names and image alternatives at desktop width. It does not establish full accessibility conformance. The reporting failure check accelerated retry waits. The browser video captures the buyer window. Staff screens are included in the gallery. No cloud deployment, payment credentials or real shipments are involved.

## Repeating the checks

Use an isolated, empty rg_test database with the restricted rg_test role. The retained database contains the orders from this run. Use a new test installation for a complete repeat since the scenarios depend on initial stock. The test helpers never need a development password.

1. Start the packaged JAR with `tests/start.ps1` on port 8091. Use a second PowerShell window and dot-source `. .\tests\env.ps1` from the project root. It changes to the tests directory. Install the locked dependencies with `npm.cmd ci` and install Playwright video support with `node.exe node_modules/playwright/cli.js install ffmpeg`.
2. Run `node.exe api.mjs`. Stop the test server only, run `node.exe restart.mjs --prepare`, then restart it and run `node.exe restart.mjs`.
3. Run `node.exe race.mjs` and `node.exe park.mjs`. Allow the one-minute login window to reset before running `node.exe browser.mjs`. Keep the new buyer recording as release/Walkthrough.webm.
4. Run `.\load.ps1` using tools/k6-v2.4.0-windows-amd64/k6.exe. Run `node.exe deadline.mjs`, wait for reporting to drain, then run `.\restore.ps1` and `node.exe security.mjs`. The restore script uses an independent cluster on port 55439 and shuts it down afterward.
5. Keep packaging stdout and stderr in .cache/pack.log and .cache/pack-err.log. Save the packaged library list and npm dependency trees in tests/results/dependencies.txt. Run `node.exe evidence.mjs` to compile the local review gallery and matrix. Raw results and compiled binaries stay outside Git.
