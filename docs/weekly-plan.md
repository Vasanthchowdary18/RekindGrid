# RekindGrid delivery by week

The local 1.0.0 release passed all 36 acceptance scenarios on 28 December 2026. The weeks below group the work by roadmap milestone. The results come from the final packaged application.

[Release report](release.md) · [Acceptance results](../release/evidence/Acceptance.csv) · [Screen gallery](../release/Review.html)

| Week | Delivered | Evidence |
| --- | --- | --- |
| 1 | Installed the portable toolchain on D and separated development and test databases. | [Toolchain](toolchain.md) and [build log](../release/evidence/build.log) |
| 2 | Added accounts, sessions, buyer and staff access, 24 synthetic devices and device passports. | RG-01–08 |
| 3 | Built mixed and same-model planning with budget gaps and printable quotes. The original three-device kit costs ₹77,000. | RG-08–12 |
| 4 | Added cart version checks, explicit guest handoff and stock conflict recovery. | RG-13–15 |
| 5 | Added atomic reservations, cancellation, expiry and restart recovery. Each of 25 rounds had one winner among 20 buyers. | RG-16–21 |
| 6 | Added simulated approvals and declines, duplicate request handling, receipts and buyer history. | RG-22–25 and RG-28 |
| 7 | Added the staff queue, packing through delivery, audit history, report retries and replay. | RG-26–31 |
| 8 | Checked ownership, request validation, session handling and recovery after failures. | [Check log](../release/evidence/checks.log) |
| 9 | Checked 20 screens at four widths and measured catalogue and planner performance with 10,000 devices. | [Layouts](../release/evidence/layout.json) and [load results](../release/evidence/load.txt) |
| 10 | Packaged the client and server together, verified direct routes and restored a backup in a second database cluster. | [Restore comparison](../release/evidence/restore.txt) and [walkthrough](../release/Walkthrough.webm) |

Use the [local setup guide](../README.md) to start the demo and the [operations guide](operations.md) for maintenance. The original design kit remains in [spec](../spec/).
