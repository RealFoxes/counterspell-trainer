"""Locate the installed game without storing a developer's machine paths."""
from pathlib import Path
import re


def find_deadlock(explicit=None):
    if explicit:
        candidate = Path(explicit).expanduser().resolve()
        if not (candidate / 'game/citadel/pak01_dir.vpk').is_file():
            raise FileNotFoundError('The supplied directory does not contain game/citadel/pak01_dir.vpk.')
        return candidate
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Valve\Steam') as key:
            steam = Path(winreg.QueryValueEx(key, 'SteamPath')[0])
    except (ImportError, OSError):
        raise FileNotFoundError('Deadlock not found. Pass --game or set DEADLOCK_DIR.') from None
    libraries = [steam]
    library_file = steam / 'steamapps/libraryfolders.vdf'
    if library_file.is_file():
        text = library_file.read_text(encoding='utf-8-sig')
        libraries.extend(Path(p.replace('\\\\', '\\')) for p in re.findall(r'"path"\s+"([^"]+)"', text))
    for library in libraries:
        candidate = library / 'steamapps/common/Deadlock'
        if (candidate / 'game/citadel/pak01_dir.vpk').is_file():
            return candidate.resolve()
    raise FileNotFoundError('Deadlock not found in Steam libraries. Pass --game or set DEADLOCK_DIR.')
