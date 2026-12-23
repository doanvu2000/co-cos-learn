import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/resources/ui'
SS = 4
SIZE = 1024
PAD = 4


def rgb(value):
    return tuple(int(value[i:i + 2], 16) for i in (1, 3, 5))


def layer(w, h, color, alpha, paint):
    mask = Image.new('L', (w * SS, h * SS), 0)
    paint(ImageDraw.Draw(mask))
    mask = mask.resize((w, h), Image.LANCZOS)
    a = np.asarray(mask, np.float32) / 255 * alpha
    out = np.zeros((h, w, 4), np.float32)
    out[..., :3] = np.asarray(color, np.float32) / 255
    out[..., 3] = a
    return out


def blurred(src, sigma):
    a = Image.fromarray((src[..., 3] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))
    out = src.copy()
    out[..., 3] = np.asarray(a, np.float32) / 255
    return out


def over(*layers):
    acc = np.zeros_like(layers[0])
    for top in layers:
        a = top[..., 3:4]
        acc[..., :3] = top[..., :3] * a + acc[..., :3] * (1 - a)
        acc[..., 3:4] = a + acc[..., 3:4] * (1 - a)
    a = acc[..., 3:4]
    acc[..., :3] = np.where(a > 0.002, acc[..., :3] / np.maximum(a, 0.002), 0)
    return acc


def rounded(x0, y0, x1, y1, r):
    return lambda d: d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1], r * SS, fill=255)


def frame(x0, y0, x1, y1, r, width):
    def paint(d):
        d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1], r * SS, outline=255, width=int(width * SS))
    return paint


def disc(cx, cy, r, width=0):
    box = [(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS]
    if width:
        return lambda d: d.ellipse(box, outline=255, width=int(width * SS))
    return lambda d: d.ellipse(box, fill=255)


def clip(src, mask):
    out = src.copy()
    out[..., 3] *= mask[..., 3]
    return out


def face(top, bottom, line, shine):
    w, h = 128, 192
    body = layer(w, h, (255, 255, 255), 1, rounded(0, 0, w, h, 36))
    k = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    body[..., :3] = (np.asarray(rgb(top)) * (1 - k) + np.asarray(rgb(bottom)) * k) / 255
    parts = [body]
    if shine:
        parts.append(clip(layer(w, h, (255, 255, 255), 0.22, lambda d: d.rectangle([0, 0, w * SS, 6 * SS], fill=255)), body))
    parts.append(layer(w, h, rgb(line), 1, frame(16, 16, w - 16, h - 16, 24, 6)))
    parts.append(layer(w, h, rgb(line), 0.65, frame(28, 28, w - 28, h - 28, 16, 3)))
    return over(*parts)


def base(lip):
    w, h = 192, 256
    shadow = blurred(layer(w, h, rgb('#28140A'), 0.38, rounded(32, 40, 160, 232, 36)), 9)
    return over(shadow, layer(w, h, rgb(lip), 1, rounded(32, 24, 160, 216, 36)))


def round_face(flat):
    n = 200
    body = layer(n, n, (255, 255, 255), 1, disc(100, 100, 99.5))
    if flat:
        body[..., :3] = np.asarray(rgb('#E9DEC6')) / 255
        return body
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    k = np.clip(np.hypot(x - 72, y - 60) / 150, 0, 1)[..., None]
    body[..., :3] = (np.asarray(rgb('#FFFAF0')) * (1 - k) + np.asarray(rgb('#F3E6C9')) * k) / 255
    dark = layer(n, n, rgb('#A06E3C'), 1, disc(100, 100, 99.5))
    hole = blurred(layer(n, n, (0, 0, 0), 1, disc(100, 84, 98)), 8)
    dark[..., 3] *= (1 - hole[..., 3]) * 0.32
    return over(body, dark, layer(n, n, (255, 255, 255), 0.75, disc(100, 100, 96, 5)))


def round_base():
    n = 264
    shadow = blurred(layer(n, n, rgb('#28140A'), 0.36, disc(132, 146, 100)), 7)
    return over(shadow, layer(n, n, rgb('#CDB08A'), 1, disc(132, 134, 99.5)))


def paper(color):
    n = 96
    shadow = blurred(layer(n, n, rgb('#28140A'), 0.36, rounded(20, 30, 76, 86, 6)), 6)
    return over(shadow, layer(n, n, rgb(color), 1, rounded(20, 20, 76, 76, 6)))


def radial(stops, spots, n=128):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) + 0.5
    keep = np.ones((n, n), np.float32)
    for px, py, r in spots:
        t = np.clip(np.hypot(x - px, y - py) / r, 0, 1)
        keep *= 1 - np.interp(t, [s[0] for s in stops], [s[1] for s in stops]).astype(np.float32)
    out = np.ones((n, n, 4), np.float32)
    out[..., 3] = 1 - keep
    return out


def bezier(*p, steps=40):
    out = []
    for i in range(steps + 1):
        t = i / steps
        pts = list(p)
        while len(pts) > 1:
            pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(pts, pts[1:])]
        out.append(pts[0])
    return out


def shape(points):
    return layer(128, 128, (255, 255, 255), 1, lambda d: d.polygon([(x * SS, y * SS) for x, y in points], fill=255))


def stroke(paths, width):
    def paint(d):
        for path in paths:
            pts = [(x * SS, y * SS) for x, y in path]
            r = width * SS / 2
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                steps = max(1, int(math.hypot(bx - ax, by - ay)))
                for i in range(steps + 1):
                    x, y = ax + (bx - ax) * i / steps, ay + (by - ay) * i / steps
                    d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return layer(128, 128, (255, 255, 255), 1, paint)


def arc(cx, cy, r, a0, a1):
    return [(cx + math.cos(math.radians(a)) * r, cy + math.sin(math.radians(a)) * r) for a in range(a0, a1 + 1, 3)]


def petal():
    body = shape(bezier((64, 120), (8, 84), (16, 20), (50, 14)) + [(64, 28), (78, 14)] + bezier((78, 14), (112, 20), (120, 84), (64, 120)))
    y = np.linspace(0, 1, 128, dtype=np.float32)[:, None]
    body[..., :3] *= (0.86 + 0.14 * (1 - y))[..., None]
    veins = [bezier((64, 114), (62, 80), (64, 44)), bezier((62, 104), (44, 78), (40, 46)), bezier((66, 104), (84, 78), (88, 46))]
    lines = stroke(veins, 2.5)
    lines[..., :3] = 0.72
    lines[..., 3] *= 0.5
    return over(body, clip(lines, body))


def speaker(waves):
    body = shape([(16, 50), (34, 50), (60, 26), (60, 102), (34, 78), (16, 78)])
    return over(stroke([[(16, 50), (34, 50), (60, 26), (60, 102), (34, 78), (16, 78), (16, 50)]], 8), body, stroke(waves, 12))


def picture(path, size):
    src = Image.open(path).convert('RGBA')
    data = np.asarray(src, np.float32) / 255
    data = data.copy()
    data[..., :3] *= data[..., 3:4]
    parts = [Image.fromarray(data[..., c]).resize((size, size), Image.LANCZOS) for c in range(4)]
    out = np.stack([np.asarray(p) for p in parts], -1).clip(0, 1)
    out[..., :3] = np.where(out[..., 3:4] > 0.002, out[..., :3] / np.maximum(out[..., 3:4], 0.002), 0).clip(0, 1)
    return out


def cut_fish(path):
    out = picture(path, 192)
    spread = out[..., :3].max(-1) - out[..., :3].min(-1)
    out[..., 3] *= np.clip((spread - 0.10) / 0.12, 0, 1)
    eye = np.clip((0.55 - out[..., :3].max(-1)) / 0.1, 0, 1)
    y, x = np.mgrid[0:192, 0:192].astype(np.float32) - 95.5
    out[..., 3] = np.maximum(out[..., 3], eye) * (np.hypot(x, y) < 88)
    solid = Image.fromarray((out[..., 3] * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))
    out[..., 3] = np.asarray(solid.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    return out


def bleed(img):
    out = img.copy()
    known = out[..., 3] > 0.01
    for _ in range(6):
        total = np.zeros_like(out[..., :3])
        count = np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            k = np.roll(known, (dy, dx), (0, 1))
            total += np.roll(out[..., :3], (dy, dx), (0, 1)) * k[..., None]
            count += k
        grow = ~known & (count > 0)
        out[grow, :3] = total[grow] / count[grow][:, None]
        known |= grow
    return out


def main(icons):
    icons = Path(icons)
    nine = [60, 0, 60, 0]
    nine_base = [92, 0, 92, 0]
    items = {
        'btn_primary_face': (face('#CB3A30', '#B92D26', '#F5CF86', True), nine),
        'btn_secondary_face': (face('#FFFAF0', '#F6EAD0', '#C3342B', False), nine),
        'btn_off_face': (face('#D8CAAF', '#D8CAAF', '#A8967A', False), nine),
        'btn_primary_base': (base('#8E1F1B'), nine_base),
        'btn_secondary_base': (base('#CDB487'), nine_base),
        'btn_off_base': (base('#B5A583'), nine_base),
        'btn_round_face': (round_face(False), None),
        'btn_round_face_off': (round_face(True), None),
        'btn_round_base': (round_base(), None),
        'tile_paper': (paper('#FDFAF2'), [34, 34, 34, 34]),
        'tile_paper_lock': (paper('#E8DCC0'), [34, 34, 34, 34]),
        'fx_puff': (radial([(0, 0.4), (1, 0)], [(64, 64, 34)] + [(64 + math.cos(i * math.pi / 4) * 26, 64 + math.sin(i * math.pi / 4) * 26, 34) for i in range(8)]), None),
        'fx_glow': (radial([(0, 0.9), (0.4, 0.4), (1, 0)], [(64, 64, 64)]), None),
        'fx_thread': (stroke([bezier((12, 76), (64, 36), (116, 70))], 9), None),
        'fx_spark': (shape(bezier((64, 4), (72, 56), (124, 64)) + bezier((124, 64), (72, 72), (64, 124)) + bezier((64, 124), (56, 72), (4, 64)) + bezier((4, 64), (56, 56), (64, 4))), None),
        'fx_heart': (shape(bezier((64, 112), (-20, 54), (24, -2), (64, 36)) + bezier((64, 36), (104, -2), (148, 54), (64, 112))), None),
        'fx_petal': (petal(), None),
        'icon_sound': (speaker([arc(62, 64, 24, -42, 42), arc(62, 64, 46, -42, 42)]), None),
        'icon_mute': (speaker([[(84, 48), (114, 80)], [(114, 48), (84, 80)]]), None),
        'icon_fish': (cut_fish(icons / 'fish.png'), None),
        'icon_stamp': (picture(icons / 'stamp.png', 160), None),
        'white': (np.ones((16, 16, 4), np.float32), None),
    }
    for name in ('back', 'undo', 'reset', 'lock'):
        items[f'icon_{name}'] = (picture(icons / f'{name}.png', 128), None)
        items[f'icon_{name}'][0][..., :3] = 1
    sheet = np.zeros((SIZE, SIZE, 4), np.float32)
    table = {}
    x = y = PAD
    row = 0
    for name, (img, inset) in sorted(items.items(), key=lambda kv: -kv[1][0].shape[0]):
        h, w = img.shape[:2]
        if x + w + PAD > SIZE:
            x, y, row = PAD, y + row + PAD * 2, 0
        if y + h + PAD > SIZE:
            raise SystemExit(f'atlas đầy ở {name}')
        sheet[y:y + h, x:x + w] = img
        table[name] = {'x': x, 'y': y, 'w': w, 'h': h}
        if name == 'white':
            table[name] = {'x': x + 4, 'y': y + 4, 'w': 8, 'h': 8}
        if inset:
            table[name]['inset'] = inset
        x += w + PAD * 2
        row = max(row, h)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray((bleed(sheet).clip(0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / 'atlas.png', optimize=True)
    (OUT / 'atlas_map.json').write_text(json.dumps(table, indent=1) + '\n', encoding='utf-8')
    print('ok', len(table), y + row)


main(sys.argv[1])
