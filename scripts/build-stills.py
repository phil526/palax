#!/usr/bin/env python3
# The story stills shown inside a mission (0.34), built from the pictures in art/extra/.
#
#   python3 scripts/build-stills.py      writes src/ui/stilldata.ts
#
# Each still is 144 x 64 pixels in up to 36 colours of its own, written as text (one character a pixel),
# so the game draws it without fetching a file and it stays inside the pixel look. The window on the
# flight screen is 128 wide; the spare 16 pixels are what the picture drifts across while it is up.
# Six are the story pictures drawn for the missions; three are cut from the leaders' portraits.
import os
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 144, 64
JOBS = [  # key (world and which of its two moments), picture, the 2.25:1 box cut from it
    ('koran0', 'story-koran', (0, 30, 1368, 638)), ('koran1', 'rixa', (0, 45, 744, 376)),
    ('velta0', 'story-velta', (0, 20, 1368, 628)), ('velta1', 'selaen', (0, 62, 744, 393)),
    ('draxis0', 'story-draxis', (0, 40, 1368, 648)), ('draxis1', 'vorax', (0, 55, 744, 386)),
    ('nexus0', 'story-nexus', (0, 38, 1368, 646)), ('nexus1', 'story-nexus-2', (0, 38, 1368, 646)),
    ('lyria0', 'story-lyria', (0, 60, 1368, 668)),
]
D = '0123456789abcdefghijklmnopqrstuvwxyz'
out = ['// Written by scripts/build-stills.py from art/extra/. Do not edit by hand.\n',
       '// key: [the colours, one character a pixel (%d x %d, row by row)]\n' % (W, H),
       'export const STILL_W = %d, STILL_H = %d;\n' % (W, H),
       'export const STILL_DATA: Record<string, [number[], string]> = {\n']
for key, name, box in JOBS:
    im = Image.open(os.path.join(ROOT, 'art', 'extra', name + '.jpg')).convert('RGB').crop(box).resize((W, H), Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(1.12); im = ImageEnhance.Color(im).enhance(1.1); im = im.filter(ImageFilter.UnsharpMask(1, 40, 2))
    q = im.quantize(colors=36, method=Image.Quantize.MEDIANCUT, kmeans=6, dither=Image.Dither.NONE)
    pal = q.getpalette()[:36 * 3]; idx = list(q.tobytes())
    used = sorted(set(idx)); remap = {v: i for i, v in enumerate(used)}
    cols = [(pal[v * 3] << 16) | (pal[v * 3 + 1] << 8) | pal[v * 3 + 2] for v in used]
    out.append("  %s: [[%s], '%s'],\n" % (key, ', '.join('0x%06x' % c for c in cols), ''.join(D[remap[i]] for i in idx)))
    print(key, len(cols), 'colours')
out.append('};\n')
open(os.path.join(ROOT, 'src', 'ui', 'stilldata.ts'), 'w').write(''.join(out))
