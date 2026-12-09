# Third-party notices

This project uses [Modlock](https://github.com/paralin/modlock), pinned to
version 0.1.136. Its SDK supplies the generated hero index and its native UI
renderer is included in built DMM menu packages. The server companion bundles
the matching Modlock command line. The upstream license is preserved in
[MODLOCK-LICENSE.txt](MODLOCK-LICENSE.txt).

Game definitions and resource paths in `catalog.ts` are derived from the user's
installed Deadlock build. Deadlock and its built-in game assets belong to Valve.
The source repository contains no game VPKs, models, textures or sounds.

QOL Lock and Hyperline's own UI resources are not redistributed here. The local
menu installer may read installed layouts to preserve the user's existing menu;
the public release builder uses the stock game layout instead.
