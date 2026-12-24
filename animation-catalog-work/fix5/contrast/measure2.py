#!/usr/bin/env python3
"""Glyph-targeted contrast: mean color of pixels near a reference text color vs
mean of the bright background pixels in the same rectangle.

Usage: python3 -I measure2.py IMG.bmp TEXTREF_R,G,B X0 Y0 X1 Y1 [...]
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


def main():
    img = sys.argv[1]
    rows, w, h = load_bmp(img)
    ref = tuple(int(v) for v in sys.argv[2].split(','))
    rest = sys.argv[3:]
    args = []
    for a in rest:
        args.extend(int(v) for v in a.split(','))
    print('%s  text ref #%02x%02x%02x' % (img, *ref))
    for i in range(0, len(args), 4):
        x0, y0, x1, y1 = args[i:i + 4]
        glyphs, bright = [], []
        for y in range(max(0, y0), min(h, y1)):
            for x in range(max(0, x0), min(w, x1)):
                p = rows[y][x]
                d = sum((p[k] - ref[k]) ** 2 for k in range(3)) ** 0.5
                if d < 60:
                    glyphs.append(p)
                elif lum(p) > 0.28:
                    bright.append(p)
        if not glyphs or not bright:
            print('  region %4d,%4d-%4d,%4d  glyphs=%d bright=%d (insufficient)'
                  % (x0, y0, x1, y1, len(glyphs), len(bright)))
            continue
        mean = lambda ps: tuple(round(sum(c[k] for c in ps) / len(ps)) for k in range(3))
        gm, bm = mean(glyphs), mean(bright)
        print('  region %4d,%4d-%4d,%4d  glyph~#%02x%02x%02x (%4d px)  bg~#%02x%02x%02x  contrast %.2f:1'
              % (x0, y0, x1, y1, gm[0], gm[1], gm[2], len(glyphs), bm[0], bm[1], bm[2], ratio(gm, bm)))


main()
