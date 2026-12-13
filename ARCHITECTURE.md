# 0.3 architecture

The local HTTP process serves a fixed asset list. ui.js and operations.js handle browser navigation. SQLite schema version 1 is retained for backup compatibility. Startup adds tables using CREATE IF NOT EXISTS. Test databases are disposable.

1. A browser request authenticates using a local session. The server checks origin, account, optional maintenance, ownership, quota and version. On disk the operator ID must already exist when the process starts.
2. The provider client sends a brief only on opt-in. vault.js stores AES-GCM ciphertext with owner/provider/model associated data. cloud.js selects a fixed host. A monthly external attempt is reserved before network I/O, including tests, retries and failures. Token totals include only reported usage from successful saved builds or connection tests.
3. workflow.js coordinates 13 bounded stages. AI returns display data and typed fields. records.js normalizes them before the compiler builds fixed sources. refine.js supports narrow text and style changes. Imported source never goes to inference or containers.
4. A permission-restricted node worker runs static analysis and optional repair. A second process checks the reviewed digest, npm declarations, selected markup and optional exact advisory matches. OS sandboxing is still unproven. sandbox.js can submit only freshly reconstructed matching Tasks and Records to a local Docker daemon with QA_IMAGE configured.
5. The studio checks the live session and version again and signs the snapshot report. Each version stores artifacts and a Passport. Signature verification checks the local issuer, source digest and project/version. The gate and the unconditional production refusal are separate. Export is owner-only and has no production authority.
6. billing.js has an optional Stripe test checkout. Verification retrieves a matching test session from the fixed provider server. SQLite changes an outstanding order once and ends earlier entitlements atomically. Expired test plans default to Free without deleting projects.

## Original 0.2 architecture

server.js serves an allowlist of assets and JSON POST /api. schema.sql initializes schema v1 in SQLite. users own projects, tickets, ledger and sessions. projects own immutable versions. Source, brief and report are saved together. Version conflicts return 409. Hard limits 100 versions, 25 files and 150 KB per snapshot.

workflow.js orchestrates 13 bounded software stages from product analysis through version comparison. One optional inference request designs a constrained specification. engine.js and records.js compile fixed sources. pipeline.js uses a time-limited permission-restricted Node subprocess (worker.js) for text analysis. review.js adds baseline markup repair and separately implemented postcondition checks. sandbox.js is an optional operator-only Docker fixture path. ZIP export and flat ZIP ingestion use zip.js and archive.js. No arbitrary application execution or unattended deploy path.
server.js rechecks sessions, quotas and version conflicts after asynchronous processing. Events retain up to 250 entries per user. Audit data is local and mutable. Changes to individual projects create new snapshots. Previous passports are historical records. ui.js renders allowlisted markup in a sandbox frame. backup.js snapshots SQLite. Production remains unavailable.
