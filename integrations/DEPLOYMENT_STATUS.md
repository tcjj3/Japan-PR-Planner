# OER / Execution Fabric deployment status

Verified current OER integration registry and protocol: integrations default disabled; ENABLED.yaml currently empty. OER requires explicit integration opt-in, supported dispatcher mode, canonical-generation resolution and lease/claim protocol. Existing model-behavior offload mode is project-specific and cannot be reused as an arbitrary shell task.

Execution Fabric source documents describe a Core mailbox, private TLS, permanent Worker token, and separate private runtime repository; no live Core session or Worker enrollment credentials are present in this execution context. Do not write fabricated runtime receipts or enqueue unsupported mailbox records.

Use the already provided portable collector-task.json and execute the extraction command on a retained run directory. For the next native adapter implementation: verify Core submit/runner schema, network-enabled job support and retained artifact/state contract; register a real task via the supported control plane; confirm claim, successful run, partial failure and result retrieval before claiming integration complete. Do not change OER protected integrations/ENABLED.yaml until the new dispatch mode and canonical runtime checks are satisfied.

The scheduled GitHub monitor remains independently functional. This release does not mutate OER or EF runtime state.
