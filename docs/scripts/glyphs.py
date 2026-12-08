"""
Draws the docs' iOS-style glyphs (our own shapes: rounded polygons, bands and arcs) and fits each to
the ink box iOS 26 gives its SF Symbol in the same place (measured in the light tunnel). Writes
docs/src/blocks/glyphs.tsx and glyphs.dart. Run: python3 docs/scripts/glyphs.py
"""
import math, os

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

def band(pts, r):
    """The outline of a polyline stroked with width 2r, round caps and joins (convex chevron only)."""
    def off(a, b, s):
        dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy); nx, ny = -dy / l * s, dx / l * s
        return (a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny)
    def isect(p1, p2, p3, p4):
        x1, y1 = p1; x2, y2 = p2; x3, y3 = p3; x4, y4 = p4
        d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
        t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
    L, P, R = pts
    o1 = off(L, P, r); o2 = off(P, R, r); i1 = off(L, P, -r); i2 = off(P, R, -r)
    ang = lambda c, p: math.atan2(p[1] - c[1], p[0] - c[0])
    out = []
    # left cap from inner to outer, going around the outside
    a0, a1 = ang(L, i1[0]), ang(L, o1[0])
    out += arc(L, r, a0, a0 + ((a1 - a0) % (2 * math.pi)))
    # outer join round around P
    b0, b1 = ang(P, o1[1]), ang(P, o2[0])
    out += arc(P, r, b0, b0 + ((b1 - b0) % (2 * math.pi)))
    c0, c1 = ang(R, o2[1]), ang(R, i2[1])
    out += arc(R, r, c0, c0 + ((c1 - c0) % (2 * math.pi)))
    out.append(isect(i1[0], i1[1], i2[0], i2[1]))
    return out

def sector(c, rm, half, a0, a1):
    """An arc stroked 2·half wide with round caps (an annular sector)."""
    p = arc(c, rm + half, a0, a1)
    p += arc((c[0] + rm * math.cos(a1), c[1] + rm * math.sin(a1)), half, a1, a1 + math.pi)
    p += arc(c, rm - half, a1, a0)
    p += arc((c[0] + rm * math.cos(a0), c[1] + rm * math.sin(a0)), half, a0 + math.pi, a0 + 2 * math.pi)
    return p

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

# house.fill-like: a roof band over a body with a gable top and a door.
W, H = 27, 24
r = 1.04
roof = band([(r, 0.49 * H), (W / 2, r), (W - r, 0.49 * H)], r)
slope = (0.49 * H - r) / (W / 2 - r)
gap = r + 1.1  # from the roof's centre line to the body's top
side = 0.135 * W
def gable(x):  # body top under the roof
    return r + slope * abs(W / 2 - x) * 1.0 + gap / math.cos(math.atan(slope))
body = rounded([(side, H), (side, gable(side)), (W / 2, gable(W / 2)), (W - side, gable(W - side)), (W - side, H)], [1.9, 0.35, 0.9, 0.35, 1.9])
dw = 0.22 * W
door = rounded([(W / 2 - dw / 2, H - 1.95), (W / 2 - dw / 2, 0.62 * H), (W / 2 + dw / 2, 0.62 * H), (W / 2 + dw / 2, H - 1.95)], [0, 0.6, 0.6, 0])
G['house'] = ([(28, 28), (27, 24)], [(roof, False), (body, False), (door, True)])

# square.grid.2x2.fill-like
gp, cell = 1.87, (21 - 1.87) / 2
G['grid'] = ([(28, 28), (21, 21)], [(rrect(x, y, cell, cell, 2.2), False) for x in (0, cell + gp) for y in (0, cell + gp)])

# dot.radiowaves.left.and.right-like
c = (0, 0); half = 0.87
subs = [(arc(c, 2.1, 0, 2 * math.pi, 28)[:-1], False)]
for rm, deg in ((6.0, 44), (10.1, 42.5), (13.7, 42)):
    a = math.radians(deg)
    subs.append((sector(c, rm, half, -a, a), False))
    subs.append((sector(c, rm, half, math.pi - a, math.pi + a), False))
G['radio'] = ([(28, 28), (29.33, 20)], subs)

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

# magnifyingglass-like
Ro, Ri = 9.3, 7.03
c = (Ro, Ro)
ring_o = arc(c, Ro, 0, 2 * math.pi, 40)[:-1]
ring_i = arc(c, Ri, 0, 2 * math.pi, 40)[:-1]
hr2 = 1.28; d0 = Ri + 0.25
end = 22.67 - hr2
u = (1 / math.sqrt(2), 1 / math.sqrt(2)); n = (-u[1], u[0])
s = (c[0] + u[0] * d0, c[1] + u[1] * d0)
handle = [(s[0] + n[0] * hr2, s[1] + n[1] * hr2), (s[0] - n[0] * hr2, s[1] - n[1] * hr2)]
handle += arc((end, end), hr2, math.atan2(-n[1], -n[0]), math.atan2(-n[1], -n[0]) + math.pi)
G['search'] = ([(26, 26), (22.67, 22.67)], [(ring_o, False), (ring_i, True), (handle, False)])

# play.fill / forward.fill / pause.fill-like
tri = lambda x0, w, h: rounded([(x0, 0), (x0 + w, h / 2), (x0, h)], [2.2, 1.7, 2.2])
G['play'] = ([(12.33, 13.67), (12.33, 13.67)], [(tri(0, 12.33 * 1.08, 13.67 * 1.12), False)])
G['forward'] = ([(22.33, 12.67), (22.33, 12.67)], [(tri(0, 12.2, 13.6), False), (tri(10.4, 12.2, 13.6), False)])
G['pause'] = ([(11, 13.67), (11, 13.67)], [(rrect(0, 0, 3.9, 13.67, 1.2), False), (rrect(11 - 3.9, 0, 3.9, 13.67, 1.2), False)])

out = {k: (box, d(fit(subs, box, ink))) for k, ((box, ink), subs) in G.items()}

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
