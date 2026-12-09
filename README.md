# Counterspell Trainer

A configurable Counterspell practice mode for **Deadlock**, by **RealFoxes**.
Built with [Modlock](https://github.com/paralin/modlock), using the stock
`dl_midtown` map.

[Русская инструкция](docs/README.ru.md) · [Development](docs/DEVELOPMENT.md) ·
[Publishing](docs/PUBLISHING.md) · [MIT license](LICENSE)

## Features

- Hold **Tab** to configure; release it to return to practice.
- Choose heroes and toggle individual ability icons.
- Custom rosters of up to six heroes, random six, or full random.
- Adjust attack direction, distance and pauses.
- Review a timeline with a parry input window and colored press markers.
- Automatic Counterspell item, health and cooldown resets between attempts.
- Guardian towers and Walkers are removed from the training map without kill rewards.

## Screenshots

Hero selection and ability settings while holding Tab:

![Counterspell Trainer settings with hero and ability selection](docs/images/settings.png)

A successful Counterspell with the timing window and press markers:

![Successful Counterspell and confirmed timing timeline](docs/images/training.png)

**Prototype status:** the catalog lists 44 heroes and 176 main ability slots
from Steam build **27191891**. Passive and known utility abilities are locked.
Eleven abilities have passed actual hit/block checks; the others are explicitly
marked unverified. Complex abilities may need additional handling. The timeline
starts with a predicted impact time and learns from observed impacts.

## Hyperline preview

Version **0.3.0-pre.2** lets Hyperline start solo training on your PC, like
Freestyle. Enter from its Hyperline game page after publication; Hyperline
starts the local server and connects Deadlock. The preview is for **one human**,
with a Russian interface. The old Escape menu addon and Start-Trainer.cmd are
not needed for this path. The local Hyperline join and UI still need to be
checked in a fresh Draft lobby before Live.

To prepare the creator's release from source:

```powershell
npm ci
npm run release:hyperline
```

The result is in `dist/hyperline/0.3.0-pre.2`. Preparation runs release checks
without uploading. See [publishing instructions](docs/PUBLISHING.md#hyperline)
for the Draft upload and test steps.

## Local run from source

Requires **Windows 10/11 x64**, Deadlock installed through Steam, and
**Node.js 22 or newer** with npm. Modlock is pinned to **0.1.136**.

From the repository directory:

```powershell
npm ci
npm run build
npm test
```

Close Deadlock, then run `Start-Trainer.cmd`. It prepares a local server,
installs the menu button and launches Deadlock through Steam. In the hideout,
choose **Esc → Counterspell Trainer**. Hold **Tab**, choose your settings,
click **Начать / Start**, and release Tab.

`Start-Trainer.cmd` is needed for each training session. `Stop-Trainer.cmd`
stops the local server. With Deadlock closed, `Uninstall-Trainer.cmd` removes
the trainer's marked menu search path from `gameinfo.gi`.

The installer adds its own menu addon and backs up `gameinfo.gi` under
`.runtime/`. Training rules run on the local training server. Other mods that
replace the same Escape menu can conflict; game updates can require a rebuild.
The trainer removes Guardian towers and Walkers only in its training server;
the stock map files remain unchanged. Late-spawning objectives are removed too.

## Distribution

- **GitHub:** this repository contains source and build tools. Binary player
  packages belong in GitHub Releases, not in the source tree.
- **Hyperline:** publish the Modlock project after obtaining creator access.
  See [publishing instructions](docs/PUBLISHING.md#hyperline).
- **DMM:** the release builder produces a menu ZIP and a separate required
  Windows server companion. DMM does not start that companion automatically.

```powershell
npm run release:dmm
python tools/verify-release.py dist/0.3.0-pre.2
```

Building DMM packages requires the installed game and a prepared Modlock
renderer. Run `Start-Trainer.cmd` once to prepare it, then close the game before
building the public package. This path uses the stock Escape menu and includes
no QOL Lock assets or personal settings.

## Development and checks

```powershell
npm run typecheck
npm test
npm run build
```

The tests cover result scoring, roster selection, Tab behavior, timeline
markers and the menu handler. Native game probes require Deadlock and are
documented in [DEVELOPMENT.md](docs/DEVELOPMENT.md). The CI workflow runs static
checks, unit tests and the code build; it does not exercise a game client.

Generated output, dependencies, logs and credentials are excluded by
`.gitignore`. No installation paths or local game configuration need to be
committed.

## License and credits

Trainer source: **MIT**, copyright **2026 RealFoxes**. Modlock and its notices
are documented in [third_party](third_party/README.md). Deadlock and its game
assets belong to Valve. This project is not affiliated with Valve.
