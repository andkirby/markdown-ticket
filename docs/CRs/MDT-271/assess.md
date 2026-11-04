# MDT-271 system fit

Decision: integrate through existing capability boundaries. No prerequisite refactor or new dependency is needed.

The common HTTP graph in `server/app.ts` owns auth and composition; `server/bootstrap/createRuntime.ts` owns activation and disposal. `server/modules/system/` owns operational endpoints. Configuration mutations remain with `ConfigApplicationService` and `GlobalConfigStorageAdapter`; the selector registry and configuration exposure matrix own inspection. Build identity comes from MDT-270, never the running checkout. Stable publication comes from MDT-276.

New shared release-discovery policy, provider, store and service own comparison, request budgeting and metadata. Domain contracts own sanitized DTOs. No frontend, CLI, MCP, cloud coordinator or project watcher owns a timer. No credentials are needed for the public feed. Docker and installation/rollback are outside this ticket.

The official feed may have no published stable release (404 observed during MDT-276 acceptance). This is an unavailable discovery outcome, never proof that the installation is current. Existing ticket operations must remain independent of discovery.

Most consequential risk: two local backend processes can share CONFIG_DIR. A process-local Promise alone is insufficient. The on-disk lease and durable reservation must guard the actual upstream request; cache corruption must not reset that reservation.
