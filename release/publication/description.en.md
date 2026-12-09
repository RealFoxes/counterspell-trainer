# Counterspell Trainer — RealFoxes

Practice Counterspell locally on Deadlock's stock map.

- Select heroes and toggle their individual ability icons.
- Custom rosters of up to six heroes, random six, or full random.
- Attacks from different sides with adjustable range and pauses.
- Hold Tab to configure; a compact HUD stays visible during practice.
- Timeline with a parry input window and colored press markers.
- Automatic item, health and cooldown resets between attempts.
- Guardian towers and Walkers removed from the training server.

**Both release downloads are required.** The DMM ZIP installs the menu button.
The Server-Windows ZIP runs the local training server. This is not a standalone
gameplay VPK. Requires Windows 10/11 x64, Deadlock and Steam; no Node.js or npm.

## Install

1. Close Deadlock. In DMM, import the DMM ZIP via Mods Library → Add Local Mod; enable its VPK.
2. Extract the entire Server-Windows ZIP to a permanent writable folder.
3. Run Start-Server.cmd and wait for Server ready.
4. In DMM choose Launch Modded. In the hideout: Esc → Counterspell Trainer.
5. Hold Tab, choose a mode, click Start and release Tab.

Leave the training session before running Stop-Server.cmd. The first start may
download the official matching Modlock host.

## Prototype status

44 heroes and 176 main ability slots are listed. Passive and known utility
abilities are locked. Eleven abilities have passed real hit/block tests; others
are marked unverified. Complex abilities may need more work. The timeline window
starts as a prediction and learns from observed impacts. Tested Steam build:
27191891. Deadlock updates may change compatibility.

The VPK replaces the stock Escape menu and can conflict with other Escape menu
mods. QOL Lock and personal settings are not included.

By **RealFoxes**, built with [Modlock](https://github.com/paralin/modlock) 0.1.136 (MIT).
Not affiliated with Valve.
