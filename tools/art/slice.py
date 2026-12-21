"""Slice generated sheets at game resolution: python3 tools/art/slice.py [idPrefix ...]"""

import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'art/raw'
ASSETS = ROOT / 'assets'
ATLAS = ASSETS / 'atlas.json'
HEROES = dict(alan=84, malena=84, tano=92, facon=84, mateo=70)
ENEMIES = dict(trooper=74, sniper=82, drone=44, bat=70, turret=60, shield=82,
               buggy=86, yeti=88, worker=84, mutant=90, jelly=66, elite=84, mine=34)
BOSSES = dict(b1=140, b2=165, b3=200, b4=200, b5=230, b6=200, b7=230,
              b8=165, b9=210, b10a=220, b10b=165, b10c=220, b11=180)
SHOTS = [26, 14, 54, 24, 38, 54, 40, 26, 18, 18, 40, 20]
IMAGES = ['ui_title', 'ui_logo', 'story_1', 'story_2', 'story_3', 'story_4', 'ending', 'gameover']
TILES = ['ground', 'fill', 'plat', 'crate', 'hazard', 'prop']


def sheets():
    for hero in HEROES:
        for pose in ('a', 'b', 'spin'):
            yield f'hero_{hero}_{pose}', (3, 1) if pose == 'spin' else (4, 3)
    for enemy in ENEMIES:
        yield f'enemy_{enemy}', (4, 2)
    for boss in BOSSES:
        yield f'boss_{boss}', (3, 2)
    yield 'ui_portraits', (3, 2)
    for name in ('ui_pickups', 'ui_fx', 'ui_shots'):
        yield name, (4, 3)


def load(name):
    path = RAW / f'{name}.png'
    try:
        with Image.open(path) as im:
            return im.convert('RGBA')
    except OSError as exc:
        print(f'Warning: skipping {name}: {exc}', file=sys.stderr)


def seam(alpha, center, radius):
    # Prefer a straight empty gutter. If silhouettes interlock, trace the least
    # opaque path through the gutter with a one-pixel horizontal step per row.
    start = center - radius
    band = alpha[:, start:center + radius + 1]
    distance = np.abs(np.arange(band.shape[1]) - radius)
    empty = band.max(axis=0) == 0
    if empty.any():
        return np.full(len(band), start + np.argmin(distance + (~empty) * len(distance)))
    cost = band.astype(float) + distance / radius * 0.1
    steps = np.zeros_like(band, dtype=np.int8)
    for i in range(1, len(cost)):
        prev = np.pad(cost[i - 1], 1, constant_values=np.inf)
        choices = np.stack((prev[:-2], prev[1:-1], prev[2:]))
        steps[i] = choices.argmin(axis=0) - 1
        cost[i] += choices.min(axis=0)
    path = np.empty(len(cost), dtype=int)
    path[-1] = cost[-1].argmin()
    for i in range(len(cost) - 1, 0, -1):
        path[i - 1] = path[i] + steps[i, path[i]]
    return path + start


# Detached effects belong to the following pose, not the nearest cell center.
# (sheet, zero-based row, boundary) -> preferred x, independent of anchors.
GUTTERS = {('enemy_bat', 1, 1): 340, ('boss_b11', 0, 2): 955}


def split(pixels, count, name=None, row=None):
    width = pixels.shape[1]
    left = np.zeros(len(pixels), dtype=int)
    for i in range(1, count + 1):
        center = GUTTERS.get((name, row, i), round(i * width / count))
        right = (seam(pixels[:, :, 3], center, width // (3 * count))
                 if i < count else np.full(len(pixels), width))
        x, end = left.min(), right.max()
        part = pixels[:, x:end].copy()
        cols = np.arange(x, end)
        part[(cols < left[:, None]) | (cols >= right[:, None])] = 0
        yield int(x), part
        left = right


def cells(im, grid, name=None):
    cols, rows = grid
    pixels = np.array(im)
    alpha = pixels[:, :, 3]
    alpha[alpha < (16 if name == 'ui_fx' else 96)] = 0
    # Remove isolated dust without eroding one-pixel outlines.
    mask = np.pad(alpha > 0, 1)
    neighbors = sum(mask[y:y + im.height, x:x + im.width].astype('uint8')
                    for y in range(3) for x in range(3))
    alpha[neighbors < 4] = 0
    result = []
    for index, (_, row) in enumerate(split(pixels.transpose(1, 0, 2), rows)):
        for col, (x, part) in enumerate(split(row.transpose(1, 0, 2), cols, name, index)):
            frame = Image.fromarray(part)
            box = frame.getbbox()
            if not box:
                raise ValueError(f'empty cell {len(result) + 1}')
            ax = (col + 0.5) * im.width / cols - x - box[0]
            result.append((frame.crop(box), ax))
    return result


def resize(im, size, soft=False):
    # Pillow's RGBa mode premultiplies before averaging transparent pixels.
    out = im.convert('RGBa').resize(size, Image.Resampling.BOX).convert('RGBA')
    if not soft:
        out.putalpha(out.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return out


def scaled(im, factor, soft=False):
    return resize(im, tuple(max(1, round(d * factor)) for d in im.size), soft)


def pack(frames, cols):
    rows = [frames[i:i + cols] for i in range(0, len(frames), cols)]
    width = max(sum(im.width for im in row) for row in rows)
    height = sum(max(im.height for im in row) for row in rows)
    out = Image.new('RGBA', (width, height))
    rects = []
    y = 0
    for row in rows:
        x = 0
        for im in row:
            out.paste(im, (x, y))
            rects.append(dict(x=x, y=y, w=im.width, h=im.height))
            x += im.width
        y += max(im.height for im in row)
    return out, rects


def scales(name, frames):
    kind, key, *pose = name.split('_')
    if pose == ['spin']:
        factor = 54 / max(frames[0].size)
    elif kind == 'hero':
        idle = frames[6] if pose == ['a'] else cells(load(f'hero_{key}_a'), (4, 3))[6][0]
        factor = HEROES[key] / idle.height
    elif kind == 'enemy':
        reference = frames[2] if key in ('bat', 'turret') else frames[0]
        factor = ENEMIES[key] / (reference.width if key == 'bat' else reference.height)
    elif kind == 'boss':
        # Measured compensation for thin crown tips lost at the alpha threshold.
        extra = {'b10a': 1, 'b10b': 2, 'b10c': 0.5}.get(key, 0)
        factor = (BOSSES[key] + extra) / frames[0].height
    elif key == 'shots':
        return [w / im.width for im, w in zip(frames, SHOTS)]
    elif key == 'fx':
        blast = 130 / max(max(im.size) for im in frames[:6])
        return [blast] * 6 + [w / im.width for im, w in zip(frames[6:], [34, 26, 100, 130, 34, 50])]
    else:
        factor = (190 if key == 'portraits' else 44) / np.median([im.height for im in frames])
    return [factor] * len(frames)


def sprites(name, im, grid):
    soft = name == 'ui_fx'
    parts = cells(im, grid, name)
    if name.endswith('_spin'):
        parts = parts[:1]  # The engine rotates the first tuck, not the other variants.
    factors = scales(name, [frame for frame, _ in parts])
    frames, anchors = [], []
    for i, ((frame, ax), factor) in enumerate(zip(parts, factors)):
        out = scaled(frame, factor, soft)
        box = out.getbbox()
        out = out.crop(box)
        if name.startswith('ui_') or name.endswith('_spin') or (name.endswith('_a') and i == 11):
            anchors.append((out.width // 2, out.height // 2))
        else:
            anchors.append((round(ax * factor) - box[0], out.height))
        frames.append(out)
    sheet, rects = pack(frames, grid[0])
    for rect, (ax, ay) in zip(rects, anchors):
        rect.update(ax=ax, ay=ay)
    return sheet, dict(frames=rects)


def wrap(im, overlap):
    # Overlap the two ends in premultiplied space, leaving adjacent source
    # columns on either side of the new repeat boundary.
    w, h = im.size
    left = im.crop((0, 0, overlap, h)).convert('RGBa')
    right = im.crop((w - overlap, 0, w, h)).convert('RGBa')
    ramp = Image.fromarray(np.linspace(0, 255, overlap, dtype='uint8')[None, :]).resize((overlap, h))
    out = im.crop((0, 0, w - overlap, h))
    out.paste(Image.composite(left, right, ramp).convert('RGBA'))
    return out


def terrain(im):
    ground, fill, plat, crate, hazard, prop = [part for part, _ in cells(im, (3, 2))]
    pieces = []
    for part in (ground, plat):
        alpha = np.asarray(part)[:, :, 3] >= 128
        top = int(np.argmax(alpha.sum(axis=1) >= part.width * 0.8))
        strip = part.crop((0, top, part.width, part.height))
        if part is ground:
            inset = strip.width // 20
            strip = strip.crop((inset, 0, strip.width - inset, strip.height))
            pieces.append(resize(wrap(strip, strip.width // 9), (192, 72)))
        else:
            pieces.append(scaled(strip, 160 / strip.width))
    # Sample the texture inside its decorative outline, not the transparent corners.
    dx, dy = fill.width // 10, fill.height // 10
    fill = fill.crop((dx, dy, fill.width - dx, fill.height - dy))
    base = fill.resize((1, 1), Image.Resampling.BOX).convert('RGB').getpixel((0, 0))
    fill = Image.alpha_composite(Image.new('RGBA', fill.size, base), fill)
    fill = wrap(resize(fill, (144, 144)), 16)
    fill = wrap(fill.transpose(Image.Transpose.TRANSPOSE), 16).transpose(Image.Transpose.TRANSPOSE)
    pieces.insert(1, fill)
    pieces.extend([resize(crate, (52, 52)), scaled(hazard, 72 / hazard.width), scaled(prop, 150 / prop.height)])
    sheet, rects = pack(pieces, 3)
    return sheet, dict(zip(TILES, rects))


def main(prefixes):
    atlas = {key: {} for key in ('sheets', 'layers', 'tiles', 'images')}
    if prefixes and ATLAS.exists():
        atlas.update(json.loads(ATLAS.read_text()))
    (ASSETS / 'img').mkdir(parents=True, exist_ok=True)
    grids = dict(sheets())
    levels = [f'l{i}_{kind}' for i in range(1, 12) for kind in ('far', 'mid', 'near', 'fg', 'tiles')]
    for name in [*grids, *levels, *IMAGES]:
        if prefixes and not name.startswith(tuple(prefixes)):
            continue
        im = load(name)
        if im is None:
            continue
        key = name
        if name in grids:
            if name.startswith('hero_') and name.endswith('_b') and not (RAW / f'{name[:-1]}a.png').exists():
                print(f'Warning: skipping {name}: missing idle sheet', file=sys.stderr)
                continue
            group = 'sheets'
            out, info = sprites(name, im, grids[name])
        elif name.endswith('_tiles'):
            group, key = 'tiles', name.split('_')[0]
            out, info = terrain(im)
        else:
            if name in IMAGES:
                group = 'images'
                if name == 'ui_logo':
                    box = im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
                    im = im.crop(box)
                    out = scaled(im, 430 / im.width)
                    out = out.crop(out.getbbox())
                else:
                    out = resize(im, (960, 640))
            else:
                group = 'layers'
                out = wrap(resize(im, (1152, 768), True), 96)
                if name.endswith('_far'):
                    out = out.convert('RGB')
            info = dict(w=out.width, h=out.height)
        src = f'img/{name}.webp'
        # Sprites and terrain stay pixel exact; big paintings are lossy to keep the download small.
        painting = group == 'layers' or (group == 'images' and name != 'ui_logo')
        out.save(ASSETS / src, lossless=not painting, quality=86, method=6)
        atlas[group][key] = dict(src=src, **info)
    ATLAS.write_text(json.dumps(atlas, indent=2) + '\n')


if __name__ == '__main__':
    main(sys.argv[1:])
