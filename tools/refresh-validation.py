import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = (root / 'catalog.ts').read_text(encoding='utf8')
build = re.search(r'export const gameBuild = "([^"]+)"', catalog)
if not build:
    # Catalogs generated before the build field was added were tested on this build.
    build_id = '27191891'
else:
    build_id = build.group(1)
verified = set()
for path in (root / 'logs').glob('probe-*.jsonl'):
    text = path.read_text(encoding='utf8')
    if 'TRAINER PROBE FAIL' in text:
        continue
    for key in re.findall(r'TRAINER PROBE PASS ([a-zA-Z0-9_]+)', text):
        if key.startswith(('ability_', 'citadel_', 'synth_', 'drifter_', 'mirage_', 'viscous_')):
            verified.add(key)
if not verified:
    raise SystemExit('No passing probe logs found; data/validation.json was not changed.')
(root / 'data').mkdir(exist_ok=True)
(root / 'data/validation.json').write_text(json.dumps({'gameBuild': build_id, 'abilities': sorted(verified)}, indent=2) + '\n', encoding='utf8')
print(json.dumps({'gameBuild': build_id, 'verified': len(verified)}))
