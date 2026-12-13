# Research memory and dispatch bridge

OER source inspected at 31c0f932cb38420330b926410292f6609c05f2e0; integration registry does not list this project, ENABLED is empty. OER canonical-generation resolution, claims and fencing remain OER responsibility. EF source f7ae821194c6fb5236b3edd524a7936e3ce93309 uses Core-local CAS/archive with permanent validation retention and small runtime mailbox records. Do not invent EF mailbox messages, modify protected OER registry, or conflate this portable archive with native EF CAS. No live Core/Worker credentials available.

The offline archive contains six named derived JSON files only, no raw source pages or personal scenarios. prepare generates current design, historical series, batch tasks, review summary and task prioritization; store uses content SHA-256 and an immutable manifest keyed by its own digest and exact source commit. Same input/commit is idempotent; new commits retain history, shared bytes deduplicate. Writes install objects before the manifest using exclusive hard links; verification checks content and design receipt; restore checks each object and does not overwrite differing files. Use trusted local disk, not untrusted shared write access. Directory fsync, multi-host replication, native CAS import and disaster backup are not implemented. Hashes establish integrity, not independent authenticity. Validation retention is a requested retention label, not a guarantee from EF until registered.

Example:
node scripts/research-archive.js prepare ./research-run 2026-12-13
node scripts/research-archive.js store /srv/local-research-cas ./research-run $(git rev-parse HEAD)
node scripts/research-archive.js list /srv/local-research-cas
node scripts/research-archive.js restore /srv/local-research-cas RUN_ID ./restored

CI tests actual archive, idempotent replay and blank restore, uploads output archive directory as temporary artifact. On a persistent local volume the same commands do not depend on Actions caches. Native OER/EF task registration remains blocked by absent supported live submit session; stable Release and scheduled discovery unchanged. Dispatch plan distinguishes currently eligible searches from future full-guideline profiles; no actual task submitted by this plan.


## Durable Git staging bridge

After a successful research branch push CI, a separate least-scope contents-write job validates the six derived files, restores them, and retains their CAS objects and immutable manifests in the dedicated research-memory branch. No source or stable-branch mutation, raw public article bodies, candidate personal records, or local private scenario is copied. Non-force push rejects concurrent divergent history; reruns are idempotent for identical source/date bytes. Git branch retention removes the 90-day Actions dependency, but remains GitHub-dependent and is not native EF CAS or independent disaster replication. The Core operator may clone this branch and verify/restore on its persistent volume using the research source code. No runtime credentials in Git.


## EF generic bridge workload

Execution Fabric main 57b75c31c2d66e875c3ed7913c2050adc2d45376 adds ef-oer-handoff with native TLS Worker/CAS integration tests. This project can now prepare a pinned, offline workload for that bridge, using git archive of src/scripts/data/package.json and a pinned runner. Requires Python 3 and Node >=20 on Worker. No Git credential on Worker; no network required by this workload. CI executes the same argv in a blank directory, verifies six output objects and source commit. Production operator supplies actual OER claim identity and selected Worker; example IDs below are placeholders, not a claim.

python3 integrations/prepare-ef-handoff.py --out ./payload --commit "$(git rev-parse HEAD)" --day 2026-12-13 --runtime-id RUNTIME --generation 1 --task-id TASK --work-unit-id UNIT --attempt-id ATTEMPT --worker WORKER

Transfer the three payload files to the trusted Core, then the authorized caller can use ef-oer-handoff submit payload/handoff.json --attachments payload and ef-oer-handoff status MESSAGE_ID. The result artifact is research-memory (six derived files plus CAS and manifest). The generic transport receipt and project-level archive must both be verified before OER reconciliation. No live Core submission, no OER claims, no registration yet. The 1800-second timeout is an explicit example workload execution limit within EF native transport, not a runtime scheduling restriction.
