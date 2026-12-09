"""Generate the four-slot hero catalog from this installation's own definitions."""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path
from game_paths import find_deadlock

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--game', help='Deadlock installation directory; otherwise use DEADLOCK_DIR or Steam discovery')
args = parser.parse_args()
try:
    game = find_deadlock(args.game or os.environ.get('DEADLOCK_DIR'))
except FileNotFoundError as error:
    parser.error(str(error))
tool = ROOT / 'node_modules/@modlock/win32-x64/bin/modlock.exe'
archive = game / 'game/citadel/pak01_dir.vpk'

def extract(resource):
    output = subprocess.check_output([str(tool), 'kv3', '--archive', str(archive), resource])
    return json.loads(output.decode('utf-8-sig'))

abilities = extract('scripts/abilities.vdata_c')
heroes = extract('scripts/heroes.vdata_c')
hero_index = json.loads((ROOT / 'data/hero-index.json').read_text(encoding='utf8'))
sdk = [(h['name'], h['id'], h['title'], h['portrait']) for h in hero_index['heroes']]
localization = game / 'game/citadel/resource/localization/citadel_heroes/citadel_heroes_english.txt'
raw = localization.read_bytes()
strings = raw.decode('utf-16' if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig')
tokens = dict(re.findall(r'^\s*"([^"\n]+)"\s+"((?:\\.|[^"\\])*)"', strings, re.M))

def merge(a, b):
    result = dict(a)
    for k, v in b.items():
        result[k] = merge(result[k], v) if isinstance(v, dict) and isinstance(result.get(k), dict) else v
    return result

def definition(name, seen=()):
    if name in seen:
        return {}
    value = abilities.get(name, {})
    result = {}
    for base in value.get('_multibase', []):
        result = merge(result, definition(base, (*seen, name)))
    return merge(result, value)

def number(value, default=0):
    if isinstance(value, dict):
        value = value.get('m_strValue', default)
    try:
        text = str(value)
        return float(text[:-1]) * 39.37007874 if text.endswith('m') else float(text)
    except (ValueError, TypeError):
        return default

# No independent hostile spell is produced by these buttons. They remain visible.
non_hostile = {
    'ability_fencer_riposte', 'ability_punkgoat_blasted', 'ability_nano_catform',
    'citadel_ability_void_sphere', 'citadel_ability_nikuman', 'ability_smoke_bomb',
    'citadel_ability_tangotether', 'ability_icepath', 'ability_ice_dome',
    'citadel_ability_mobile_resupply', 'mirage_teleport', 'ability_nurse_adrenaline_rush',
    'ability_bookworm_knightbarrier', 'ability_ratking_ratarmor', 'ability_familiar_attach',
    'citadel_ability_shiv_defer_damage', 'ability_chessmaster_knightbuff',
    'citadel_ability_hornet_leap', 'viscous_restorative_goo', 'ability_warden_high_alert',
    'citadel_ability_projectmind', 'citadel_ability_wraith_rapidfire', 'citadel_ability_infinity_slash',
    'ability_vampirebat_batblink', 'ability_familiar_helpinghands', 'citadel_ability_lash',
    'ability_nurse_healing_needles', 'ability_werewolf_transformation',
    'ability_priest_weaponswap', 'ability_magician_copyult',
}
build_match = re.search(r'"buildid"\s+"(\d+)"', (game.parent.parent / 'appmanifest_1422450.acf').read_text(encoding='utf8'))
game_build = build_match.group(1) if build_match else 'unknown'
validation_path = ROOT / 'data/validation.json'
validation = json.loads(validation_path.read_text(encoding='utf8')) if validation_path.exists() else {}
verified = set(validation.get('abilities', [])) if validation.get('gameBuild') == game_build else set()
close_range = {'citadel_ability_uppercut', 'ability_ult_combo', 'ability_health_swap', 'ability_life_drain', 'citadel_ability_healing_slash', 'ability_intimidate', 'ability_lash_flog', 'ability_ratking_ratnibble', 'citadel_ability_self_vacuum'}
moving = {'citadel_ability_bull_charge', 'ability_nano_dash', 'ability_flame_dash', 'mirage_tornado', 'citadel_ability_shiv_dash', 'viscous_goo_bowling_ball', 'ability_punkgoat_goatflip', 'ability_doorman_luggage_cart', 'ability_fencer_lunge', 'ability_fencer_ultimate'}
airborne = {'citadel_ability_lash_down_strike', 'citadel_ability_lash_ultimate'}
special_second = {'ability_burrow', 'synth_pulse', 'ability_bounce_pad', 'ability_explosive_barrel', 'ability_frank_selfzap'}
weapon_followup = {'citadel_ability_chrono_kinetic_carbine', 'ability_power_surge', 'ability_priest_weaponswap', 'ability_werewolf_transformation', 'ability_nurse_healing_needles'}

catalog = []
for hero_name, hero_id, title, portrait in sdk:
    data = heroes.get(hero_name)
    if not data:
        continue
    slots = []
    for slot in range(4):
        name = data.get('m_mapBoundAbilities', {}).get('ESlot_Signature_' + str(slot + 1), '')
        d = definition(name)
        props = d.get('m_mapAbilityProperties', {})
        activation = d.get('m_eAbilityActivation', '').replace('CITADEL_ABILITY_ACTIVATION_', '')
        target = d.get('m_eAbilityTargetingLocation', '').replace('CITADEL_ABILITY_TARGETING_LOCATION_', '')
        flags = d.get('m_AbilityBehaviorsBits', '')
        lock = 'Пассивная способность' if activation == 'PASSIVE' else ''
        if name in non_hostile:
            lock = 'Защита, усиление или перемещение без отдельного вражеского заклинания'
        if 'DONT_TRIGGER_SPELL_BLOCK' in flags:
            lock = 'В игровых данных отключено блокирование заклинаний'
        if not name:
            lock = 'Слот отсутствует в этой сборке'
        range_units = number(props.get('AbilityCastRange'))
        effect_range = max((number(props.get(k)) for k in ['Radius', 'AOERadius', 'StompRange', 'Range', 'DamageRadius', 'AbilityRange']), default=0)
        max_distance = min(18, range_units / 39.37007874 * .8) if range_units > 0 else 16
        if effect_range > 0:
            max_distance = min(max_distance, effect_range / 39.37007874 * .75)
        if name in close_range:
            max_distance = min(max_distance, 2.5)
        max_distance = max(1, round(max_distance, 1))
        projectile = d.get('m_mapProjectileInfos', {}).get('primary', {})
        speed = number(projectile.get('m_flSpeed'))
        cast_delay = max(0, number(props.get('AbilityCastDelay')))
        effect_delay = max(0, *(number(props.get(k)) for k in ['ExplodeDelay', 'DetonateDelay', 'StunDelay', 'Delay', 'ArmingDelay', 'DebuffDelay']))
        if name == 'ability_fire_bomb':
            effect_delay = number(props.get('ExplodeDelay'), 3.25)
        duration = max(number(props.get(k)) for k in ['AbilityChannelTime', 'AbilityDuration', 'SleepDuration', 'StunDuration', 'DebuffDuration', 'BurnDuration'])
        hold = .65 if activation in ['HOLD_TOGGLE', 'ON_BUTTON_RELEASE', 'ON_BUTTON_IS_DOWN', 'HOLD'] else 0
        confirm = activation == 'PRESS'
        ability_title = tokens.get(name, name.removeprefix('citadel_ability_').removeprefix('ability_').replace('_', ' ').title()).replace('\\"', '"')
        slots.append(dict(
            key=name, hero=hero_name, heroTitle=title, slot=slot, title=ability_title,
            icon=d.get('m_strAbilityImage', ''), lock=lock, activation=activation,
            target=target, confirm=confirm, hold=hold, castDelay=cast_delay,
            effectDelay=min(effect_delay, 8), projectileSpeed=speed,
            duration=min(max(0, duration), 10), maxDistance=max_distance,
            elevation=260 if name in airborne else 0,
            move=name in moving, secondPress=name in special_second,
            shoot=name in weapon_followup, verified=name in verified,
        ))
    catalog.append(dict(name=hero_name, id=int(hero_id), title=title, portrait=portrait, development=bool(data.get('m_bInDevelopment')), abilities=slots))

counterspell = definition('upgrade_counterspell')
window = number(counterspell.get('m_mapAbilityProperties', {}).get('SpellParryDuration'), .8)
text = '''// Generated from the installed game. Run tools/generate-catalog.py after a game update.\nexport interface AbilitySpec {\n  key: string; hero: string; heroTitle: string; slot: number; title: string; icon: string; lock: string\n  activation: string; target: string; confirm: boolean; hold: number; castDelay: number\n  effectDelay: number; projectileSpeed: number; duration: number; maxDistance: number\n  elevation: number; move: boolean; secondPress: boolean; shoot: boolean; verified: boolean\n}\nexport interface HeroSpec { name: string; id: number; title: string; portrait: string; development: boolean; abilities: readonly AbilitySpec[] }\n'''
text += 'export const spellParrySeconds = ' + str(window) + '\n'
text += 'export const gameBuild = ' + json.dumps(game_build) + '\n'
text += 'export const heroes: readonly HeroSpec[] = ' + json.dumps(catalog, ensure_ascii=False, indent=2) + '\n'
text += "export const abilities = heroes.flatMap(h => h.abilities)\nexport const abilityByKey = new Map(abilities.map(a => [a.key, a]))\nexport const heroByName = new Map(heroes.map(h => [h.name, h]))\n"
(ROOT / 'catalog.ts').write_text(text, encoding='utf8')
print(json.dumps({'heroes': len(catalog), 'abilities': sum(len(h['abilities']) for h in catalog), 'locked': sum(bool(a['lock']) for h in catalog for a in h['abilities']), 'parryWindow': window}))
