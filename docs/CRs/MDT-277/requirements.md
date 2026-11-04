# MDT-277 requirements

- BR-1: Stopping rejects new dispatch and settles all admitted foreground work, including work whose client disconnected.
- BR-2: SIGTERM and SIGINT use one idempotent executable stop path; repeated signals and startup races cannot skip disposal.
- BR-3: HTTP/SSE/session/stdio resources close after work settles; protocol output and existing background disposal remain intact.
- BR-4: Deadline or disposal failure is distinguishable non-success; native acceptance proves actual persisted mutation outcomes and an unrelated process survives.
- Constraints: no updater UI, Docker, cloud migration, data-format change, broad kills or active-user restarts.
