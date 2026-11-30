#!/usr/bin/env python3
"""Builds the game's runtime artwork from the approved art pack.

  python3 -I scripts/build-assets.py

Reads art/originals/ (the pack as supplied, kept untouched) and writes public/assets/palax/.
Three things happen here and nowhere else:
  * the full-size screens are saved as WebP for the game;
  * the main menu gets a clean plate: its painted buttons and its 'A SELECT / B BACK' are painted
    out, because the game draws working buttons there itself and must not show them twice;
  * the panels on the three composite boards are cut out again along their real borders. The
    separate crops that came in the pack are offset (several show a neighbouring panel), so they are
    not used; see docs/ART_ASSETS.md.
"""
import os, sys
from PIL import Image, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'originals')
OUT = os.path.join(ROOT, 'public', 'assets', 'palax')

def src(p): return Image.open(os.path.join(SRC, p)).convert('RGB')
def save(im, rel, q=88):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, 'WEBP', quality=q, method=6)
    return os.path.getsize(p)

report = []
def put(im, rel, q=88): report.append((rel, im.size, save(im, rel, q)))

# ---- full-size screens ------------------------------------------------------------------------
title = src('01_Full_Screens/title_screen_16x9.png')
put(title, 'menus/title.webp', 90)
put(title.crop((120, 118, 470, 468)).resize((360, 360), Image.LANCZOS), 'characters/nero-portrait.webp', 90)

menu = src('01_Full_Screens/main_menu_16x9.png')
a = np.asarray(menu).copy()
rng = np.random.default_rng(7)
# The panel's right border leans: x of its inner edge at height y.
def edge(y): return 497 - (y - 215) * 0.1915 - 7
BAND0, BANDH = 742, 28          # a clean strip of panel under the last button, repeated upwards
for y in range(236, BAND0):
    sy = BAND0 + ((BAND0 - 1 - y) % BANDH)
    a[y, 0:372] = a[sy, 0:372]
    x1 = int(edge(y))
    if x1 > 372:
        n = x1 - 372
        a[y, 372:x1] = a[sy, 120 + (np.arange(n) + (y * 37) % 200) % 240]
# 'A SELECT' and 'B BACK' in the bottom strip
for y in range(868, 930):
    a[y, 1255:1668] = a[y, 840:1253][::-1] if False else a[y, 842:1255]
clean = Image.fromarray(a)
# smooth the repeated strip so that no seams show, then give it the painting's grain back
mask = Image.new('L', clean.size, 0); mp = mask.load()
for y in range(240, BAND0 - 2):
    for x in range(30, int(edge(y)) - 3): mp[x, y] = 255
soft = clean.filter(ImageFilter.GaussianBlur(9))
g = np.asarray(soft).astype(float) + rng.normal(0, 2.2, (clean.size[1], clean.size[0], 1))
soft = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8))
clean = Image.composite(soft, clean, mask.filter(ImageFilter.GaussianBlur(2)))
put(clean, 'menus/hangar.webp', 90)
put(menu.crop((40, 22, 560, 182)), 'branding/logo-on-panel.webp', 92)

kit = src('02_UI_Kit/ui_kit_full_16x9.png')
put(kit, 'reference/ui-kit.webp', 86)

# ---- medals and icons from the UI kit, with the navy behind them made clear -------------------
def keyed(im, tol=26, soft=22):
    b = np.asarray(im).astype(float)
    bg = np.median(np.concatenate([b[0], b[-1], b[:, 0], b[:, -1]]), axis=0)
    d = np.sqrt(((b - bg) ** 2).sum(-1))
    al = np.clip((d - tol) / soft, 0, 1)
    # only the navy that is joined to the outside is cleared, so dark parts inside a medal stay
    from collections import deque
    h, w = al.shape; seen = np.zeros((h, w), bool); q = deque()
    for x in range(w): q.append((0, x)); q.append((h - 1, x))
    for y in range(h): q.append((y, 0)); q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or al[y, x] >= 1: continue
        seen[y, x] = True; q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    alpha = np.where(seen, al, 1.0)
    out = np.dstack([b, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')
def put_a(im, rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, 'WEBP', quality=92, method=6); report.append((rel, im.size, os.path.getsize(p)))
medals = src('02_UI_Kit/Elements/rank_medals_S_A_B_C_D.png')
mw = medals.size[0] / 5
for i, r in enumerate('sabcd'):
    m = np.asarray(keyed(medals.crop((int(i * mw), 0, int((i + 1) * mw), medals.size[1])))).copy()
    # keep only what is joined to the middle: the wing tips of the medals either side are cut away
    from collections import deque
    hh, ww = m.shape[:2]; keep = np.zeros((hh, ww), bool); dq = deque([(hh // 2, ww // 2)])
    while dq:
        y, x = dq.popleft()
        if y < 0 or x < 0 or y >= hh or x >= ww or keep[y, x] or m[y, x, 3] < 40: continue
        keep[y, x] = True; dq.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    near = np.asarray(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    m[~near, 3] = 0
    put_a(Image.fromarray(m, 'RGBA'), f'ui/medal-{r}.webp')
# the six icon tiles, found by their cyan frames (the pack's own icon crops carry a slice of the next tile)
k = np.asarray(kit).astype(int)
band = k[20:180, 900:]
cy = ((band[..., 2] > 150) & (band[..., 0] < 110) & (band[..., 1] > 110)).sum(0) > 2
xs = [i for i in range(len(cy)) if cy[i]]
tiles = []; s0 = xs[0]; prev = xs[0]
for x in xs[1:] + [10 ** 6]:
    if x - prev > 8: tiles.append((s0 + 900, prev + 900)); s0 = x
    prev = x
assert len(tiles) == 6, tiles
for (x0, x1), n in zip(tiles, ['missile', 'bomb', 'shield', 'repair', 'wing', 'star']):
    rows = np.where(((k[20:180, x0:x1 + 1, 2] > 150) & (k[20:180, x0:x1 + 1, 0] < 110)).sum(1) > 2)[0]
    put_a(keyed(kit.crop((x0 - 3, 20 + rows[0] - 3, x1 + 4, 20 + rows[-1] + 4))), f'ui/icon-{n}.webp')

# ---- panels cut from the composite boards along their real borders ----------------------------
B1, B2, B3 = '00_Source_Boards/artboard_01.png', '00_Source_Boards/artboard_02.png', '00_Source_Boards/artboard_03.png'
C3 = [(0, 416), (419, 834), (837, 1253), (1257, 1671)]
R3 = [(0, 230), (234, 439), (443, 609), (612, 767), (771, 940)]
def b3(r, c): return (C3[c][0], R3[r][0], C3[c][1] + 1, R3[r][1] + 1)
PANELS = [
    # (board, box, output)
    (B3, b3(2, 0), 'planets/system-map.webp'), (B3, b3(2, 1), 'planets/koran.webp'), (B3, b3(2, 2), 'planets/velta.webp'),
    (B3, b3(2, 3), 'planets/draxis.webp'), (B3, b3(3, 0), 'planets/lyria.webp'), (B3, b3(3, 1), 'planets/nexus.webp'),
    (B3, b3(3, 2), 'characters/faction-leaders.webp'), (B3, b3(3, 3), 'enemies/lineup-blueprint.webp'),
    (B3, b3(4, 0), 'bosses/magma-titan.webp'), (B3, b3(4, 1), 'bosses/scrap-hauler.webp'),
    (B3, b3(4, 2), 'cutscenes/flight-formation.webp'), (B3, b3(1, 2), 'cutscenes/nero-hangar.webp'),
    (B3, b3(1, 3), 'cutscenes/crew-hangar.webp'), (B3, b3(1, 1), 'cutscenes/radio-window.webp'),
    (B3, b3(1, 0), 'reference/mission-briefing.webp'), (B3, b3(0, 3), 'reference/mission-select.webp'), (B3, b3(4, 3), 'reference/mission-complete.webp'),
    (B1, (6, 466, 433, 680), 'characters/nero-sheet.webp'), (B1, (440, 466, 891, 680), 'ships/sunlance-sheet.webp'),
    (B1, (898, 466, 1256, 680), 'enemies/koran-lineup.webp'), (B1, (1263, 466, 1667, 680), 'characters/factions.webp'),
    (B1, (6, 239, 477, 453), 'reference/hud-example.webp'), (B1, (489, 239, 856, 453), 'reference/pause-menu.webp'),
    (B1, (870, 239, 1262, 453), 'reference/mission-results.webp'), (B1, (1280, 239, 1667, 453), 'reference/mission-failed.webp'),
    (B1, (6, 823, 233, 935), 'cutscenes/nero-cockpit.webp'), (B1, (239, 823, 444, 935), 'cutscenes/formation-small.webp'),
    (B1, (451, 823, 613, 935), 'characters/rixa.webp'), (B1, (620, 823, 842, 935), 'enemies/legion-walkers.webp'),
    (B1, (849, 823, 1037, 935), 'characters/selaen.webp'), (B1, (1044, 823, 1254, 935), 'bosses/magma-titan-small.webp'),
    (B1, (1261, 823, 1441, 935), 'bosses/dreadnought.webp'), (B1, (1447, 823, 1667, 935), 'cutscenes/nero-sunset.webp'),
    (B2, (0, 657, 454, 878), 'characters/nero-sheet-2.webp'), (B2, (457, 657, 815, 878), 'ships/sunlance-sheet-2.webp'),
    (B2, (819, 657, 1218, 878), 'enemies/koran-lineup-2.webp'), (B2, (1221, 657, 1535, 878), 'characters/leaders-named.webp'),
    (B2, (4, 885, 256, 1020), 'planets/solaris.webp'),
]
cache = {}
for board, box, rel in PANELS:
    im = cache.setdefault(board, src(board))
    put(im.crop(box), rel, 90)

# ---- 0.32 and 0.33: pictures that are not in the pack -------------------------------------------
# art/extra/ holds pictures drawn in Philip's ChatGPT concept chat at his request on 30 November 2026
# ("make a proper portrait for her", "Use ChatGPT", "do all the outstanding art"): portraits of EMBER,
# ANVIL, Nero, Vorax, Rixa and Selaen, and the pack's world panels and cutscene keyframes redrawn at
# full size from the small crops above (which this block replaces). They are captures of the screen:
# portraits about 743 pixels square, the rest 1368 wide. The story-*.jpg stills are used from 0.34.
def extra(name): return Image.open(os.path.join(ROOT, 'art', 'extra', name + '.jpg')).convert('RGB')
def face(name, rel):  # a portrait as a 3:2 gallery picture, cut from the top of the square
    im = extra(name); w = im.size[0]; put(im.crop((0, 0, w, round(w * 2 / 3))).resize((600, 400), Image.LANCZOS), rel, 90)
face('ember-portrait', 'characters/ember.webp'); face('anvil', 'characters/anvil.webp'); face('vorax', 'characters/vorax.webp')
face('rixa', 'characters/rixa.webp'); face('selaen', 'characters/selaen.webp')
put(extra('nero').resize((600, 600), Image.LANCZOS), 'characters/nero-portrait.webp', 90)
for name in ['koran', 'velta', 'draxis', 'nexus', 'lyria', 'system-map']: put(extra(name), 'planets/' + name + '.webp', 86)
for name in ['nero-hangar', 'crew-hangar', 'flight-formation', 'nero-cockpit', 'nero-sunset', 'formation-small']: put(extra(name), 'cutscenes/' + name + '.webp', 86)

total = sum(r[2] for r in report)
for rel, size, n in report: print(f'{rel:38s} {size[0]:5d}x{size[1]:<5d} {n // 1024:5d} KB')
print(f'{len(report)} files, {total // 1024} KB')
