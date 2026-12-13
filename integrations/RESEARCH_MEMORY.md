# Research memory and dispatch bridge

OER source inspected at 31c0f932cb38420330b926410292f6609c05f2e0; integration registry does not list this project, ENABLED is empty. OER canonical-generation resolution, claims and fencing remain OER responsibility. EF source f7ae821194c6fb5236b3edd524a7936e3ce93309 uses Core-local CAS/archive with permanent validation retention and small runtime mailbox records. Do not invent EF mailbox messages, modify protected OER registry, or conflate this portable archive with native EF CAS. No live Core/Worker credentials available.

The offline archive contains six named derived JSON files only, no raw source pages or personal scenarios. prepare generates current design, historical series, batch tasks, review summary and task prioritization; store uses content SHA-256 and an immutable manifest keyed by its own digest and exact source commit. Same input/commit is idempotent; new commits retain history, shared bytes deduplicate. Writes install objects before the manifest using exclusive hard links; verification checks content and design receipt; restore checks each object and does not overwrite differing files. Use trusted local disk, not untrusted shared write access. Directory fsync, multi-host replication, native CAS import and disaster backup are not implemented. Hashes establish integrity, not independent authenticity. Validation retention is a requested retention label, not a guarantee from EF until registered.

Example:
node scripts/research-archive.js prepare ./research-run 2026-12-13
node scripts/research-archive.js store /srv/local-research-cas ./research-run $(git rev-parse HEAD)
node scripts/research-archive.js list /srv/local-research-cas
node scripts/research-archive.js restore /srv/local-research-cas RUN_ID ./restored

CI tests actual archive, idempotent replay and blank restore, uploads output archive directory as temporary artifact. On a persistent local volume the same commands do not depend on Actions caches. Native OER/EF task registration remains blocked by absent supported live submit session; stable Release and scheduled discovery unchanged. Dispatch plan distinguishes currently eligible searches from future full-guideline profiles; no actual task submitted by this plan.
