"""Check the exact public artifacts, their VPK tree, hashes and private-file exclusions."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import re
import struct
import sys
import zipfile
import zlib

version = json.loads((Path(__file__).resolve().parents[1] / 'mod.json').read_text(encoding='utf-8'))['version']
root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('dist') / version
release = json.loads((root / 'release.json').read_text(encoding='utf-8'))
assert release['author'] == 'RealFoxes'
assert release['requiresNode'] is False
assert release['automaticServerStartFromDmm'] is False
private = ('node_modules/', '.runtime/', 'logs/', '.codex/', '.git/', '.vscode/')
for artifact in release['files']:
    path = root / artifact['name']
    raw = path.read_bytes()
    assert len(raw) == artifact['bytes'], path
    assert hashlib.sha256(raw).hexdigest() == artifact['sha256'], path
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        names = [n for n in archive.namelist() if not n.endswith('/')]
        for name in names:
            normalized = name.replace('\\', '/')
            p = PurePosixPath(normalized)
            assert not p.is_absolute() and '..' not in p.parts and ':' not in normalized, name
            assert not any(part in normalized.lower() for part in private), name
            assert not normalized.endswith(('.map', '.ts', '.tsx', '.pid', '.jsonl')), name
            if not normalized.endswith(('.exe', '.vpk')):
                text = archive.read(name).decode('utf-8-sig')
                assert not re.search(r'[A-Za-z]:[\\/]+(?:Users|Projects)[\\/]', text, re.I), name
        if artifact['name'].endswith('-Server-Windows.zip'):
            expected = {'Start-Server.cmd', 'Stop-Server.cmd', 'Start-Server.ps1', 'Stop-Server.ps1', 'README.txt', 'release.json', 'runtime/modlock.exe', 'mod/mod.json', 'mod/mod.js', 'licenses/MODLOCK-LICENSE.txt', 'licenses/TRAINER-LICENSE.txt', 'tools/Common.ps1', 'tools/ServerHost.ps1'}
            assert {n.replace('\\', '/').removeprefix('Counterspell-Trainer/') for n in names} == expected
            command = archive.read('Counterspell-Trainer/runtime/modlock.exe')
            assert hashlib.sha256(command).hexdigest() == release['modlock']['sha256']
            mod = json.loads(archive.read('Counterspell-Trainer/mod/mod.json'))
            assert mod['version'] == release['version'] and mod['map'] == 'dl_midtown'
            continue
        assert set(names) == {'counterspell_trainer_menu.vpk', 'README.txt', 'licenses/MODLOCK-LICENSE.txt', 'licenses/TRAINER-LICENSE.txt'}, names
        vpk = archive.read('counterspell_trainer_menu.vpk')
        magic, version, tree_size = struct.unpack_from('<III', vpk)
        assert magic == 0x55AA1234 and version in (1, 2)
        header_size = 12 if version == 1 else 28
        cursor = header_size
        def cstring():
            global cursor
            end = vpk.index(b'\x00', cursor)
            result = vpk[cursor:end].decode('utf-8')
            cursor = end + 1
            return result
        entries = set()
        while ext := cstring():
            while folder := cstring():
                while name := cstring():
                    crc, preload, segment, offset, length, terminator = struct.unpack_from('<IHHIIH', vpk, cursor)
                    cursor += 18
                    assert terminator == 0xFFFF and segment == 0x7FFF
                    data = vpk[cursor:cursor + preload]
                    cursor += preload
                    start = header_size + tree_size + offset
                    data += vpk[start:start + length]
                    assert zlib.crc32(data) & 0xFFFFFFFF == crc
                    assert b'QOLLock' not in data and b'ModSettingsBtn' not in data
                    entries.add(f'{folder}/{name}.{ext}')
        assert entries == {
            'panorama/layout/hud_escape_menu.vxml_c',
            'panorama/scripts/counterspell_trainer_menu.vjs_c',
            'panorama/layout/modlock/ui.vxml_c',
            'panorama/scripts/modlock/ui.vjs_c',
            'panorama/scripts/modlock/layout.vjs_c',
        }, entries
print(f"Release verification PASS: {release['version']}, two archives, hashes, clean file allowlists, stock menu + official renderer, VPK CRCs.")
