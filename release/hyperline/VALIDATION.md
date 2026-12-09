# Hyperline preview 0.3.0-pre.2 — validation

Prepared on 2026-12-09 with Modlock 0.1.136 and Steam build 27191891.

## Checked locally

- The official `modlock publish --to archive` release build and publish checker
  pass without uploading to a service.
- Strict TypeScript checks and all 15 unit tests pass.
- The minified build retains the Hyperline game metadata and dedicatedAllowed
  placement for solo local hosting managed by Hyperline.
- The review snapshot has four files: mod.json, mod.js, data/hero-index.json and
  data/validation.json. SHA256SUMS.txt records their hashes. No local menu,
  launcher, VPK, source map or runtime log is part of that snapshot.
- Modlock's real sandbox starts the snapshot, sends the HUD and hold-Tab menu
  on player join, and handles the trainer command to open settings without the
  local Escape menu addon. This checks generated UI messages, not client rendering.
- A real Deadlock server starts the same snapshot on a separate port. The map
  probe removes the stock Guardians and Walkers and a tower spawned later
  (13 removals, zero remaining). The Haze probe observes a baseline hit followed
  by a confirmed Counterspell block. The pre.2 snapshot passed these probes on
  Hyperline's cached host runtime 158 on 2026-12-09.

The other previously verified abilities remain recorded in data/validation.json;
this packaging check does not revalidate the whole catalog.

## Hyperline upload

Version 0.3.0-pre.2 was uploaded successfully as a prerelease on 2026-12-09.
Hyperline returned reviewState 4 (REVIEW_STATE_APPROVED_FOR_SERVERS) and the
review note: "Plays on Hyperline's game servers until a reviewer approves it
for players' PCs". The manifest permits local hosting, but this response is not
approval for execution on players' PCs. Local-code approval must come from
Hyperline; changing placement does not grant it.

## Still to check in Hyperline Draft

- Hyperline approval for execution on players' PCs.
- A fresh solo lobby running on the PC through Hyperline's Play flow.
- HUD, hold-Tab settings and timeline in a client without the local menu addon.
- Solo practice, three roster modes, casts, Counterspell blocks and reconnects.
- Timing feedback with real client/server latency.
- Page copy, screenshots and promotion to Live.

The `players` page label is informational. Multiplayer practice is unsupported;
start the preview with one human. No Hyperline deployment is claimed by local tests.
