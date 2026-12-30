# RekindGrid RG-1.0

RekindGrid is a local demo store for choosing exact refurbished laptops, planning low-cost lab kits, reserving devices, simulating payment, and tracking staff fulfilment.

The project follows the supplied RG-1.0 design kit in [`spec/`](spec/). It is a new Java and React application. The Flask prototype is a read-only reference and must remain untouched. The app combines historical catalog data with simulated inventory and payments; it must never accept real payment credentials or real delivery addresses.

## Open RekindGrid

Double-click **Open RekindGrid.cmd** on this Windows installation, or visit
[the running app](http://127.0.0.1:8080/). To stop the background server use
`.\scripts\stop.ps1`. PostgreSQL stays available for development. To stop
the database separately run `.\scripts\pg-stop.ps1`.

1. Open [the planner](http://127.0.0.1:8080/planner), then choose Find kit.
   The original demo inventory offers three qualifying devices for ₹77,000.
2. Add the kit to the cart. Create a fictional account and sign in.
   Confirm the guest selection, choose a campus and reserve the exact laptops.
3. Select a simulation outcome. A decline keeps the hold active. Approval
   creates a receipt. [My orders](http://127.0.0.1:8080/orders) shows the timeline.
4. Use a separate private window to sign in with the staff credentials in
   the local file `data/operator.txt`. Confirm the device IDs and move the
   order through packing, shipment and delivery. Refresh the buyer timeline.

[Release results](docs/release.md) · [Screen gallery](release/Review.html) · [Walkthrough](release/Walkthrough.webm) · [Operations](docs/operations.md)

## Fresh Windows installation

Extract the ZIP into a new folder on D with no spaces in its path. Use a
clean installation with local ports 5432 and 8080 available. Run these
commands from that folder in PowerShell. The first setup downloads the
pinned portable tools. The packaged JAR runs locally after installation.

~~~powershell
.\scripts\install-tools.ps1
.\scripts\pg-init.ps1
.\scripts\open.ps1 -NoBrowser
.\scripts\create-operator.ps1
~~~

Use `.\scripts\release.ps1` to rebuild from source. The ZIP deliberately
excludes passwords, existing users, database contents and tool caches.
[Toolchain](docs/toolchain.md) lists the runtime versions.

## Working rules

- Keep the repository, project caches, database installation, and database data on `D:`.
- Keep secrets out of Git and use invented accounts and locations only.
- Follow the API and acceptance contracts in `spec/`.
- Work in small vertical slices and record evidence for completed acceptance IDs.
- Resolve dependency versions once at the setup gate, then commit lockfiles and use reproducible installs.

## Indian laptop catalogue

The demo imports all 6,934 rows of the cleaned laptops.csv from
[2025 Laptops in Indian Market](https://www.kaggle.com/datasets/kiiroisenkoxx/2025-laptops-in-indian-market-datasets)
(CC0) alongside the 24 original devices. The projected fields are bundled
in server/src/main/resources/laptops.json. IDs start at 2000000 in source
order. Historical rupee prices are stored as paise. Hardware descriptions
are unverified. Stock, cosmetic grade and battery condition are simulated.
The isolated acceptance launcher uses --fixture-only for the original test data.

Use 523001 for Ongole or pick another listed PIN. Choose shop pickup or
enter a fictional flat number at Demo Residency. Independent Google Maps
results are for discovery only. No shipment or real payment is made.

## Discovery and local shops

Sign in as a buyer to use /wishlist. Save up to 100 devices. The most
recent 12 device visits are stored per buyer and can be cleared. Suggested
items prioritize brand, memory and price using the latest saved device,
falling back to the latest view. Search supports multiple terms across
model, CPU, GPU, brand and OS, plus shop and condition filters.

Open /shops to browse inventory by exact PIN. The ten sample shops use
simulated assignments, independent of the Google Maps results.
At /seller, a buyer can create one public demo shop and publish individual
laptops. Use fictional names only. Only the owner can change prices or
pause and relist available units. Pickup uses the existing area hubs.
There is no seller verification, payment settlement or live delivery.

With the isolated fixture server on port 8091, run the following from the
repository root in PowerShell. These checks create test accounts and shops
in rg_test and leave their new inventory paused.

```powershell
. .\tests\env.ps1
node marketplace.mjs
node marketplace-browser.mjs
```

## Simulated payments and tracking

Choose UPI, card or net banking during a hold. Simulate a decline to retry
or approve to open a printable demo receipt. Payment attempts retain their
method and reference. No card numbers, bank information or UPI IDs are needed.

Staff advance orders manually. Home deliveries move from packed to in
transit to delivered. Pickup orders move from packed to ready for pickup
to collected. The 1-day pickup and 4-day delivery estimates are illustrative.
Open order details refresh every 15 seconds while visible.

Run `node fulfilment.mjs` from the isolated test environment above to exercise
payment retries, privacy and both fulfilment paths. This consumes two units
in the test database.

## Staff operations and after-sales support

Sign in as staff and open [Admin](http://127.0.0.1:8080/staff/admin).
The local operator file is private and must stay out of source control.
Existing shops retain approval. New shops remain private until approved.
Rejection is final in this demo. Staff can hide public reviews and process
whole-order returns. Only a buyer with a delivered order can leave one
review per unit or request one return for that order. Product pages show
the latest 30 visible reviews for the model and processor.

Approve a request before confirming physical receipt and simulating the
refund. The original gross sale stays in the report. The dashboard shows
refunded totals separately. Returned units remain unavailable. No money moves.
The dashboard shows up to 100 entries per queue.

See [Release and container instructions](docs/deployment.md) for the
manual verification workflow, local container setup and operating limits.

## Optional Google sign-in

Enable Google in Firebase Authentication and authorize `localhost` and
`127.0.0.1`. Copy the following fields from the Firebase web app settings
into `data/firebase.json` on your machine and restart the server.

```json
{
  "projectId": "your-project-id",
  "appId": "your-web-app-id",
  "apiKey": "your-web-api-key"
}
```

The launcher reads this Git-ignored file at startup. Use the web app
configuration only. Keep service account credentials out of this file.
Without the file, buyers can still use email and password. For an existing password account, sign in with the password first.
Open My profile, enter the current password, click Link Google account,
and select the matching verified Google email. Both sign-in methods then
use the same buyer record. My profile also stores up to five fictional
delivery or pickup destinations. The first is the default at checkout.

## Folders

- `web/` React and TypeScript client
- `server/` Spring Boot API
- `tests/` cross-application and acceptance evidence
- `spec/` source design kit (copied for local reference)
- `docs/` decisions, setup notes, and weekly progress
- `.cache/` local project caches; ignored by Git

See [`docs/weekly-plan.md`](docs/weekly-plan.md) for the delivery history.
