#!/usr/bin/env python3
"""Measure text-vs-background contrast in a rectangle of a BMP image.

Usage: python3 -I measure.py IMG.bmp X0 Y0 X1 Y1 [more regions...]
Each region: X0 Y0 X1 Y1 (inclusive-exclusive, 1280x720 space).
Reports the dark cluster (10th percentile lum) and light cluster (90th)
mean colors and the WCAG contrast ratio between them.
"""
import sys
import struct


def load_bmp(path):
    with open(path, 'rb') as f:
        data = f.read()
    off = struct.unpack_from('<I', data, 10)[0]
    w = struct.unpack_from('<i', data, 18)[0]
    h = struct.unpack_from('<i', data, 22)[0]
    bpp = struct.unpack_from('<H', data, 28)[0]
    bottom_up = h > 0
    h = abs(h)
    rows = []
    bpr = ((w * bpp // 8) + 3) & ~3
    for y in range(h):
        src = off + (h - 1 - y) * bpr if bottom_up else off + y * bpr
        row = []
        if bpp == 24:
            for x in range(w):
                b, g, r = data[src + x * 3:src + x * 3 + 3]
                row.append((r, g, b))
        elif bpp == 32:
            for x in range(w):
                b, g, r, _a = data[src + x * 4:src + x * 4 + 4]
                row.append((r, g, b))
        else:
            raise SystemExit('unsupported bpp %d' % bpp)
        rows.append(row)
    return rows, w, h


def srgb_to_lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lum(rgb):
    r, g, b = rgb
    return 0.2126 * srgb_to_lin(r) + 0.7152 * srgb_to_lin(g) + 0.0722 * srgb_to_lin(b)


def ratio(a, b):
    la, lb = lum(a), lum(b)
    if la < lb:
        la, lb = lb, la
    return (la + 0.05) / (lb + 0.05)


def pct(vals, p):
    vals = sorted(vals)
    i = min(len(vals) - 1, max(0, int(round((len(vals) - 1) * p))))
    return vals[i]


def measure(rows, w, h, x0, y0, x1, y1):
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(w, x1), min(h, y1)
    px = [rows[y][x] for y in range(y0, y1) for x in range(x0, x1)]
    lums = [lum(p) for p in px]
    dark_cut, light_cut = pct(lums, 0.10), pct(lums, 0.90)
    darks = [p for p, l in zip(px, lums) if l <= dark_cut]
    lights = [p for p, l in zip(px, lums) if l >= light_cut]
    mean = lambda ps: tuple(round(sum(c[i] for c in ps) / len(ps)) for i in range(3))
    dm, lm_ = mean(darks), mean(lights)
    return dm, lm_, ratio(dm, lm_)


def main():
    img = sys.argv[1]
    rows, w, h = load_bmp(img)
    args = sys.argv[2:]
    print('%s (%dx%d)' % (img, w, h))
    for i in range(0, len(args), 4):
        x0, y0, x1, y1 = map(int, args[i:i + 4])
        dm, lm_, r = measure(rows, w, h, x0, y0, x1, y1)
        print('  region %4d,%4d-%4d,%4d  dark~#%02x%02x%02x  light~#%02x%02x%02x  contrast %.2f:1'
              % (x0, y0, x1, y1, dm[0], dm[1], dm[2], lm_[0], lm_[1], lm_[2], r))


main()
