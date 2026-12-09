# Development

The source and code build are self-contained after `npm ci`. Launchers and
native integration probes target Windows and require an installed Deadlock.

## Setup

```powershell
npm ci
npm run build
npm run typecheck
npm test
```

`npm run dev` runs the normal Modlock development loop. The root Windows
launchers additionally support the custom Escape menu button and an unattended
local server. They locate Steam and Deadlock through the local Steam registry
entry and library list. No developer-specific paths belong in the repository.

Run the first build before invoking TypeScript directly: Modlock prepares its
SDK declarations in the ignored `node_modules/modlock` directory during that
build. A plain `npm ci` installs the CLI but does not generate that SDK link.

## Files

| File | Purpose |
| --- | --- |
| `main.ts` | Modlock lifecycle, player input and native probe entry points |
| `trainer.ts` | Opponents, attempts, cooldowns and observed results |
| `catalog.ts` | Generated hero and ability data from the installed game |
| `core.ts` | Scoring, selection and timeline calculations |
| `menu.tsx`, `timeline.tsx` | Native Modlock interface |
| `data/hero-index.json` | Hero identifiers and portrait metadata from the pinned SDK |
| `data/validation.json` | Verified ability keys tied to a game build |
| `tools/Build-Menu.ps1` | Local or stock Escape menu compilation |
| `tools/Build-Release.ps1` | Public DMM and server companion packages |
| `release/` | Player launchers, instructions and store description templates |

## Refresh game data

Python 3.10+ is needed only for catalog and archive maintenance. With the game
and npm dependencies installed:

```powershell
python tools/generate-catalog.py
```

The generator discovers Deadlock through Steam. To select another installation,
pass `--game` with its directory or set `DEADLOCK_DIR`. It uses
`data/hero-index.json`; when adding new heroes, update that index from the
matching Modlock SDK as well. It does not need a sibling SDK checkout.

The checked-in catalog is enough to build the mod. Regeneration is a separate
maintenance operation. Verified labels are cleared when the game build changes.

## Native integration probes

These probes start a real local game server. Stop the regular trainer first
when using the default port, or pass a separate port as in the map example:

```powershell
node test/integration.mjs
node test/integration.mjs citadel_ability_psychic_lift
node test/integration.mjs roster
node test/integration.mjs map --port=27167
```

The default checks three original drills. An ability probe first observes a
real hit, then attempts to block it with Counterspell. The roster probe loads
six opponents and checks variation and observed blocks. Raw output is written
to ignored `logs/`; review and redact it before sharing.

After reviewing passing logs, `python tools/refresh-validation.py` updates
`data/validation.json`. With no passing logs it leaves the existing file alone.

The `map` probe checks that stock Guardian towers and Walkers are removed,
spawns another tower after startup, and verifies that the periodic cleanup
removes it too. `--port=27167` runs on a separate game port. Native probes leave
the interface relay off, so they do not replace a running client's UI package.

## Release checks

```powershell
npm run release:dmm
python tools/verify-release.py dist/0.2.1
powershell -NoProfile -ExecutionPolicy Bypass -File test/release-smoke.ps1
```

The last command requires the regular trainer to be stopped. It extracts the
server ZIP into a path containing spaces, removes Node/npm from its test PATH,
and checks startup, repeated start, control handling and graceful shutdown.
Generated packages and local staging stay in ignored `dist/` and `.runtime/`.
