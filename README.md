# RekindGrid RG-1.0

RekindGrid is a local demo store for choosing exact refurbished laptops, planning low-cost lab kits, reserving devices, simulating payment, and tracking staff fulfilment.

The project follows the supplied RG-1.0 design kit in [`spec/`](spec/). It is a new Java and React application. The Flask prototype is a read-only reference and must remain untouched. The app uses synthetic inventory and simulated payments; it must never accept real payment credentials or real delivery addresses.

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
Without the file, buyers can still use email and password. Existing
password accounts must use their original sign-in method.

## Folders

- `web/` React and TypeScript client
- `server/` Spring Boot API
- `tests/` cross-application and acceptance evidence
- `spec/` source design kit (copied for local reference)
- `docs/` decisions, setup notes, and weekly progress
- `.cache/` local project caches; ignored by Git

See [`docs/weekly-plan.md`](docs/weekly-plan.md) for the delivery history.
