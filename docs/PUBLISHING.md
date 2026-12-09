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

1. Sign in at [Hyperline Creators](https://hyperline.gg/creators) with Steam
   and apply to publish mods. Publishing needs creator access.
2. From the project directory, run:

```powershell
npx modlock login
npx modlock publish --prerelease --notes "Counterspell Trainer test release"
```

3. Open the returned page and test its Draft game through Hyperline. Add real
   gameplay screenshots and review the mode's description and solo use.
4. Promote the tested Draft through Hyperline when ready for a public release.

The first upload establishes the owner, so sign in with the intended author's
account. Each published version is unique; increase `version` before publishing
an update. See the current [Modlock publishing guide](https://paralin.github.io/modlock/reference/publishing).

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
