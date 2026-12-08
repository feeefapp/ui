"""
Builds the docs' iOS-style glyphs: Framework7 Icons (MIT) where it has the symbol, our own drawing for
the library stack, each fitted to the ink box iOS 26 gives its SF Symbol in the same place (measured
in the light tunnel). Writes
docs/src/blocks/glyphs.tsx and glyphs.dart. Run: python3 docs/scripts/glyphs.py
"""
import math, os, re, urllib.request

def arc(c, r, a0, a1, n=None):
    n = n or max(4, int(abs(a1 - a0) / (math.pi / 14)) + 1)
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

def area(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2

def orient(p, cw=True):  # screen coords: positive area = clockwise
    return p if (area(p) > 0) == cw else p[::-1]

def rounded(vs, rs):
    """A polygon with each vertex rounded by its radius."""
    out = []
    n = len(vs)
    for i in range(n):
        p, v, q = vs[i - 1], vs[i], vs[(i + 1) % n]
        r = rs[i] if isinstance(rs, (list, tuple)) else rs
        if r <= 0:
            out.append(v); continue
        a = math.atan2(p[1] - v[1], p[0] - v[0]); b = math.atan2(q[1] - v[1], q[0] - v[0])
        th = (b - a) % (2 * math.pi)
        if th > math.pi: th = 2 * math.pi - th
        t = r / math.tan(th / 2)
        u = ((p[0] - v[0]) / math.hypot(p[0] - v[0], p[1] - v[1]), (p[1] - v[1]) / math.hypot(p[0] - v[0], p[1] - v[1]))
        w = ((q[0] - v[0]) / math.hypot(q[0] - v[0], q[1] - v[1]), (q[1] - v[1]) / math.hypot(q[0] - v[0], q[1] - v[1]))
        bis = (u[0] + w[0], u[1] + w[1]); bl = math.hypot(*bis); bis = (bis[0] / bl, bis[1] / bl)
        d = r / math.sin(th / 2)
        c = (v[0] + bis[0] * d, v[1] + bis[1] * d)
        p1 = (v[0] + u[0] * t, v[1] + u[1] * t); p2 = (v[0] + w[0] * t, v[1] + w[1] * t)
        a1 = math.atan2(p1[1] - c[1], p1[0] - c[0]); a2 = math.atan2(p2[1] - c[1], p2[0] - c[0])
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        out += arc(c, r, a1, a1 + da)
    return out

def rrect(x, y, w, h, r):
    return rounded([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], r)

def fit(subs, box, ink, center=None):
    """Scale the subpaths so their ink is `ink` (w, h), centred in `box` (w, h)."""
    xs = [x for s, _ in subs for x, _ in s]; ys = [y for s, _ in subs for _, y in s]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    sx, sy = ink[0] / (x1 - x0), ink[1] / (y1 - y0)
    ox, oy = (box[0] - ink[0]) / 2, (box[1] - ink[1]) / 2
    return [([(ox + (x - x0) * sx, oy + (y - y0) * sy) for x, y in s], hole) for s, hole in subs]

def fmt(v):
    t = f'{v:.2f}'.rstrip('0').rstrip('.')
    return '0' if t in ('-0', '') else t

def d(subs):
    out = []
    for s, hole in subs:
        s = orient(s, cw=not hole)
        out.append('M' + ' L'.join(f'{fmt(x)} {fmt(y)}' for x, y in s) + 'Z')
    return ' '.join(out).replace(' L', 'L')

G = {}

# music.note.square.stack.fill-like: a square with a note cut out, two shelves above.
W, H = 19.67, 26
top = 6.7
front = rrect(0, top, W, H - top, 3.0)
shelf1 = rounded([(1.8, 5.5), (2.9, 3.3), (W - 2.9, 3.3), (W - 1.8, 5.5)], [0, 0.8, 0.8, 0])
shelf2 = rounded([(4.3, 1.65), (4.8, 0), (W - 4.8, 0), (W - 4.3, 1.65)], [0, 0.7, 0.7, 0])
# the note (one outline): head, stem and flag
hx, hy, hr = 8.0, top + 13.3, 2.25
t = 1.45
sr = hx + hr - 0.15; sl = sr - t
ftop = top + 4.1; fh = 2.0; fr = W - 5.2; slant = 0.7
y_int = hy - math.sqrt(max(hr * hr - (sl - hx) ** 2, 0))
a_start = math.atan2(hy - hy, sr - hx)  # at (sr, hy)... start of head arc on the right
a_end = math.atan2(y_int - hy, sl - hx)
head = arc((hx, hy), hr, 0, (a_end - 0) % (2 * math.pi))
note = [(sl, ftop + slant), (fr - 0.6, ftop - 0.0), ]
note = rounded([(sl, ftop + slant), (fr, ftop), (fr, ftop + fh), (sr, ftop + fh + slant)], [0.5, 0.6, 0.6, 0]) [:]
note = note + [(sr, hy)] + head[1:] + [(sl, y_int)]
G['library'] = ([(28, 28), (19.67, 26)], [(front, False), (note, True), (shelf1, False), (shelf2, False)])

out = {k: (box, d(fit(subs, box, ink))) for k, ((box, ink), subs) in G.items()}

# Framework7 Icons (MIT, github.com/framework7io/framework7-icons): iOS-style, SF Symbols names.
# Each is scaled uniformly to fit the measured ink box and centred in its box.
F7 = 'https://cdn.jsdelivr.net/npm/framework7-icons@5.0.5/svg/'
F7_GLYPHS = {
    'house': ('house_fill', (28, 28), (27, 24)),
    'grid': ('square_grid_2x2_fill', (28, 28), (21, 21)),
    'radio': ('dot_radiowaves_left_right', (28, 28), (29.33, 20)),
    'search': ('search', (26, 26), (22.67, 22.67)),
    'play': ('play_fill', (12.33, 13.67), (12.33, 13.67)),
    'forward': ('forward_fill', (22.33, 12.67), (22.33, 12.67)),
    'pause': ('pause_fill', (11, 13.67), (11, 13.67)),
}

def f7_path(name):
    svg = urllib.request.urlopen(F7 + name + '.svg').read().decode()
    return re.search(r' d="([^"]+)"', svg).group(1)

def f7_fit(path, box, ink):
    toks = re.findall(r'[MLCZ]|-?(?:\d+\.?\d*|\.\d+)', path)
    cmds, i = [], 0
    while i < len(toks):
        c = toks[i]; i += 1
        n = {'M': 2, 'L': 2, 'C': 6, 'Z': 0}[c]
        while True:
            cmds.append((c, [float(t) for t in toks[i:i + n]])); i += n
            if n == 0 or i >= len(toks) or toks[i] in 'MLCZ': break
    pts, cur = [], (0, 0)
    for c, a in cmds:  # sample curves for the ink box
        if c == 'C':
            p0, p1, p2, p3 = cur, a[0:2], a[2:4], a[4:6]
            for k in range(17):
                t = k / 16; u = 1 - t
                pts.append(tuple(u**3 * p0[j] + 3 * u * u * t * p1[j] + 3 * u * t * t * p2[j] + t**3 * p3[j] for j in (0, 1)))
        if a: cur = tuple(a[-2:]); pts.append(cur)
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    s = min(ink[0] / (x1 - x0), ink[1] / (y1 - y0))
    ox, oy = (box[0] - (x1 - x0) * s) / 2, (box[1] - (y1 - y0) * s) / 2
    xy = lambda v: [fmt(ox + (x - x0) * s) + ' ' + fmt(oy + (y - y0) * s) for x, y in zip(v[0::2], v[1::2])]
    return ''.join(c + ' '.join(xy(a)) for c, a in cmds)

for k, (name, box, ink) in F7_GLYPHS.items():
    out[k] = (box, f7_fit(f7_path(name), box, ink))
ORDER = ['house', 'grid', 'radio', 'library', 'search', 'play', 'forward', 'pause']
out = {k: out[k] for k in ORDER}

def num(v):
    return fmt(v)

blocks = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'blocks')
TS_HEAD = open(os.path.join(blocks, 'glyphs.tsx')).read().split('const GLYPHS = {')[0]
TS_TAIL = open(os.path.join(blocks, 'glyphs.tsx')).read().split('} as const', 1)[1]
rows = ''.join(f"  {k}: [{num(w)}, {num(h)}, '{p}'],\n" for k, ((w, h), p) in out.items())
open(os.path.join(blocks, 'glyphs.tsx'), 'w').write(TS_HEAD + 'const GLYPHS = {\n' + rows + '} as const' + TS_TAIL)

dbl = lambda v: num(v) if '.' in num(v) else num(v) + '.0'
DART = open(os.path.join(blocks, 'glyphs.dart')).read()
DART_HEAD = DART.split('enum GlyphName {')[0]
DART_TAIL = DART.split('\n\n  const GlyphName(', 1)[1]
# dart format's layout: one argument per line.
rows = ',\n'.join(f"  {k}(\n    {dbl(w)},\n    {dbl(h)},\n    '{p}',\n  )" for k, ((w, h), p) in out.items())
open(os.path.join(blocks, 'glyphs.dart'), 'w').write(DART_HEAD + 'enum GlyphName {\n' + rows + ';\n\n  const GlyphName(' + DART_TAIL)
