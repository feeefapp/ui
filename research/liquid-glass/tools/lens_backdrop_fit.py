#!/usr/bin/env python3
"""Fits the selection lens's backdrop ring to iOS 26's held tab bar (SELECTION-LENS.md, "Edge").

Every band pixel at the left end of reference/lens-tabbar-ios-{dark,light}-held.png is compared
with the stripe it would read along the capsule's normal, for a ring inset that is a two-sided
parabola of the depth (omin px at dm px in, rising by k_out toward the rim and k_in toward the inner
edge). Prints the best parabola per scheme in 3x px and pt. Needs numpy, scipy and pillow:
    python3 research/liquid-glass/tools/lens_backdrop_fit.py
"""
import os
import numpy as np
from PIL import Image
from scipy.optimize import minimize

R = os.path.join(os.path.dirname(__file__), '..', 'reference')
B = 24  # band depth fitted (3x px)
top, bot = 57, 267.5  # the lens's outer top and bottom edge in the 3x crop
r = (bot - top) / 2
cy = (top + bot) / 2
cx = 28.5 + r  # left end's apex at 28.5


def load(th):
    ios = Image.open(os.path.join(R, f'lens-tabbar-ios-{th}-held.png')).convert('L')
    s = 3 / 3.08
    ios = ios.resize((round(ios.width * s), round(ios.height * s)), Image.LANCZOS).crop((0, 0, 400, 314))
    return np.asarray(ios, float)


sets = {}
for th in ('dark', 'light'):
    A = load(th)
    prof = A[3:12].mean(0)  # the stripes above the lens
    ys, xs = np.mgrid[57:268, 0:int(cx)]
    dist = np.hypot(xs + 0.5 - cx, ys + 0.5 - cy)
    d = r - dist
    m = (d > 1.5) & (d < B) & (xs < cx - 20)
    sets[th] = (prof, xs[m] + 0.5, d[m], dist[m], A[ys[m], xs[m]])


def inset(p, D):
    omin, dm, k_out, k_in = p
    return omin + np.where(D < dm, k_out, k_in) * (D - dm) ** 2


def corr(p, s):
    prof, X, D, DI, T = s
    rho = r - inset(p, D)
    S = np.interp(cx + rho * (X - cx) / DI, np.arange(400), prof)
    S, t = S - S.mean(), T - T.mean()
    return np.dot(S, t) / np.sqrt(np.dot(S, S) * np.dot(t, t) + 1e-9)


for which in (['dark'], ['light'], ['dark', 'light']):
    best = None
    for omin in (2, 4, 6):
        for dm in (8, 12, 16):
            for k in (0.02, 0.05, 0.1):
                res = minimize(lambda p: -sum(corr(p, sets[t]) for t in which), [omin, dm, k, k], method='Nelder-Mead',
                               options={'maxiter': 4000, 'xatol': 1e-3, 'fatol': 1e-6})
                if best is None or res.fun < best.fun:
                    best = res
    p = best.x
    print(which, 'corr', [round(corr(p, sets[t]), 3) for t in sets], 'omin %.2f dm %.2f k_out %.4f k_in %.4f (3x px)' % tuple(p))
    print('   inset (pt) at 0, 0.67 … 8 pt deep:', np.round(inset(p, np.arange(0, 25, 2)) / 3, 2))
