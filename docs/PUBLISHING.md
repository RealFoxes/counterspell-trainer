# Publishing

The source, DMM menu addon and Modlock game mode are different distributions.
This repository includes tools to prepare them; no publish command is run by CI.

## Public GitHub repository

Create an empty repository in your GitHub account. From this project's root,
review `git status`, then commit the source and push it to your chosen remote.
Use your actual repository address; none is hardcoded in this project.

Keep `node_modules/`, `.runtime/`, `build/`, `dist/`, logs, Steam configuration,
credentials and large binaries out of commits. The project `.gitignore`
excludes them. Upload built player ZIPs and `SHA256SUMS.txt` as GitHub Release
assets when the release has been reviewed.

The source is licensed under MIT by RealFoxes. Preserve the trainer license and
the Modlock notices when redistributing a built player package.

## Hyperline

The preview is **0.3.0-pre.2**, by **RealFoxes**. It uses Hyperline's session
startup and Modlock's interface. Hyperline starts a solo lobby on its leader's
PC, like Freestyle. Players enter from the game's Hyperline page;
they do not install the local Escape menu addon or run Start-Trainer.cmd.

1. Sign in at [Hyperline Creators](https://hyperline.gg/creators) with the
   intended owner's Steam account. Publishing needs creator access.
2. From the source project directory, prepare and inspect the release:

```powershell
npm ci
npm run release:hyperline
```

This builds with the official publisher's **local archive** destination, runs
TypeScript, unit tests and a sandbox smoke check, and prepares
`dist/hyperline/0.3.0-pre.2`. Nothing is uploaded or installed into the game.
The `mod/` snapshot contains only the release bundle, manifest and data; source
maps, local launchers, menu VPKs and logs stay out. SHA256SUMS.txt lists its hashes.

3. Upload the preview from the source project:

```powershell
npm run publish:hyperline
```

The CLI rebuilds current source, signs in through Steam if needed, and publishes
with `--prerelease`. Use the link it returns to open the Draft game. Do not use
Upload a map for this mode, and do not upload the DMM packages.

4. Test the Draft with **one human** through Hyperline, with the local trainer
   stopped and its Escape menu addon uninstalled. Confirm the HUD, hold-Tab
   settings, attacks, blocks, timeline, cleared objectives and reconnects. Local
   sandbox/server checks do not verify deployment on Hyperline.
5. Promote the tested Draft through Hyperline when ready for a public release.

`mod.json` supplies the stable game ID `mod-counterspell-trainer`, English page
copy, rules and the two existing gameplay screenshots. The interface itself is
currently Russian. Screenshot links use an immutable GitHub commit; they can
also be replaced on the game's page without a release.

The manifest sets `placement: dedicatedAllowed`, so a solo lobby runs on its
leader's PC and a Draft always runs locally. Hyperline manages that local
server; a loopback address such as 127.0.0.1:27067 is expected. Open a **new**
lobby after publishing the update: an existing dedicated session keeps its
placement. Hyperline may require review before a code release can run on PCs;
creator access alone does not grant trusted-creator status. If the release is
approved for servers only, request local-code approval through Hyperline.

`GAME_SEATING_ROTATION` leaves teams to the script and
`GAME_HEROES_MOD` leaves hero selection to the trainer. The `players` text is
informational, not a lobby limit; multiplayer training is unsupported in this
preview. Test alone. Server ticks and connection latency affect timing feedback.

The Russian step-by-step guide and release notes are in
[`release/hyperline`](../release/hyperline/README.ru.md).

The first upload establishes the owner, so sign in with the intended author's
account. Each published version is unique; increase `version` in mod.json,
package.json and package-lock.json and update the release notes before uploading
an update. See the current [Modlock publishing guide](https://paralin.github.io/modlock/reference/publishing)
and [manifest reference](https://paralin.github.io/modlock/reference/manifest#games).

## DMM packages

Run `npm run release:dmm` on Windows with the game installed and Modlock's
renderer prepared. The builder uses the stock Escape menu and copies license
notices from this repository; it does not require another source checkout.

The output is a menu ZIP for DMM and a separate required local server ZIP.
Players do not need Node/npm, but they must start the server companion before
launching the DMM-installed menu. This is not a complete one-click DMM install.

Store descriptions and the detailed DMM publishing instructions are in
[`release/publication`](../release/publication/PUBLISHING.md). Add actual
screenshots and verify the final install flow before publishing a listing.
