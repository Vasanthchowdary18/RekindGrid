# Local toolchain

All project-specific tools, caches, and database files live under `D:\RekindGrid`.

| Tool | Version | Project path | Source verification |
| --- | --- | --- | --- |
| Node.js | 24.24.0 | `tools/node-v24.24.0/` | SHA-256 matched Node.js `SHASUMS256.txt` |
| npm | 11.21.3 | bundled with Node.js | bundled distribution |
| Maven | 3.9.16 | `.cache/maven-wrapper/` | SHA-256 pinned in wrapper properties |
| Amazon Corretto JDK | 25.0.5.1 | `tools/corretto-25/` | SHA-256 matched Amazon Corretto checksum endpoint |
| PostgreSQL | 17.12 | `tools/postgresql-17.12/pgsql/` | SHA-256 matched EDB `.sha256` file |

Archives and extracted tools are ignored by Git. The user or another contributor can recreate the tool folder from the vendor URLs and checksums recorded during setup. Never put a database password in tracked files.

## Load the environment

From PowerShell in the repository root:

```powershell
. .\scripts\dev-env.ps1
```

This selects the project-local JDK, Node, and PostgreSQL binaries and directs npm and Maven caches to `.cache/` on D. It does not change the machine-wide PATH or environment.

The cluster is already initialized on this machine. For a fresh setup with the same tools, run `.\scripts\pg-init.ps1` once. It starts PostgreSQL and stores generated credentials in ignored `data/local-env.ps1`. Only the server launcher requests the development credentials. The two database owners have separate connection grants.

Start and stop an existing cluster with the following commands.

```powershell
.\scripts\pg-start.ps1
.\scripts\pg-stop.ps1
```

The database binds to `127.0.0.1:5432`; its files and logs are kept under `data/` on D.
