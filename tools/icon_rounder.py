"""Rounds icon corners with true arcs, used to make js/icons-round.js and the rounded
side menu, page and line icons from the originals (js/mat-icons.js, js/ui-icons.js).
Filled icons: round_path(d, R, R - stroke, step, tolerance). Material uses 160/80 on its
960 grid, Phosphor 42/26 on 256. Line icons: round_line_path(d, 2.75) on the 24 grid.
Every ring is checked (simple, same winding, small area change, stays near the original)
and falls back to the original outline if a check fails. Needs svgpathtools and shapely."""
import math, re
import numpy as np
KCAP = 0.28
PROBLEMS = []
from shapely.geometry import Polygon, LinearRing

def check_ring(P0, newd, ds, R):
    """The rounded ring must be a simple ring, wind the same way, stay within a
    corner's reach of the original outline and change the area only a little."""
    sub = parse_path(newd)
    P1 = _sample(sub, ds / 2)
    if len(P1) < 3: return 'empty'
    r1 = LinearRing(P1)
    if not r1.is_simple and LinearRing(P0).is_simple: return 'self-crossing'
    if np.sign(_area(P1)) != np.sign(_area(P0)): return 'winding flipped'
    a0, a1 = abs(_area(P0)), abs(_area(P1))
    if abs(a1 - a0) > 0.12 * a0 + 0.02 * R * R: return 'area %.1f%%' % (100 * (a1 - a0) / a0)
    h = LinearRing(P0).hausdorff_distance(r1)
    if h > 0.45 * R: return 'drift %.1f' % h
    return None
from svgpathtools import parse_path, Line

def _sample(sub, ds, meta=False, open_=False):
    pts, M = [], []
    for si, seg in enumerate(sub):
        if isinstance(seg, Line):
            n = max(1, math.ceil(seg.length() / ds))
        else:
            n = max(2, math.ceil(seg.length(error=1e-5) / ds))
        for t in np.linspace(0, 1, n + 1)[:-1]:
            pts.append(seg.point(t)); M.append((si, t))
    if open_:
        pts.append(sub[-1].end); M.append((len(sub) - 1, 1.0))
    P = np.array([[p.real, p.imag] for p in pts])
    if open_:
        keep = np.concatenate([np.hypot(*np.diff(P, axis=0).T) > 1e-7, [True]])
    else:
        keep = np.hypot(*(np.roll(P, -1, 0) - P).T) > 1e-7
    P = P[keep]; M = [m for m, k in zip(M, keep) if k]
    return (P, M) if meta else P

def _segcmd(seg, fmt):
    p = lambda z: '%s %s' % (fmt(z.real), fmt(z.imag))
    if isinstance(seg, Line): return 'L' + p(seg.end)
    n = type(seg).__name__
    if n == 'QuadraticBezier': return 'Q%s %s' % (p(seg.control), p(seg.end))
    if n == 'CubicBezier': return 'C%s %s %s' % (p(seg.control1), p(seg.control2), p(seg.end))
    if n == 'Arc': return 'A%s %s %s %d %d %s' % (fmt(seg.radius.real), fmt(seg.radius.imag), fmt(seg.rotation), int(seg.large_arc), int(seg.sweep), p(seg.end))
    raise ValueError(n)

def _area(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)

def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi

def _dp(P, tol):
    if len(P) < 3: return P
    a, b = P[0], P[-1]; ab = b - a; L = np.hypot(*ab)
    if L < 1e-9: d = np.hypot(*(P - a).T)
    else: d = np.abs(ab[0] * (P[:, 1] - a[1]) - ab[1] * (P[:, 0] - a[0])) / L
    i = int(np.argmax(d))
    if d[i] > tol: return np.vstack([_dp(P[:i + 1], tol)[:-1], _dp(P[i:], tol)])
    return np.array([a, b])

def round_ring(P, sgn, Rcx, Rcc, ds, tol, fmt, closed=True, only_soft=False, segs=None, M=None):
    """P closed ring (no repeat). sgn: sign of a convex turn. Returns path string."""
    n = len(P)
    seg = np.roll(P, -1, 0) - P
    h = np.arctan2(seg[:, 1], seg[:, 0])            # heading of segment i (P[i] -> P[i+1])
    tau = np.array([_wrap(h[i] - h[i - 1]) for i in range(n)])  # turn at point i
    if not closed:
        tau[0] = 0.0; tau[n - 1] = 0.0
    Rdet = max(Rcx, Rcc)
    isL = np.array([isinstance(segs[mm[0]], Line) for mm in M]) if segs is not None else np.ones(n, bool)
    hot = np.abs(tau) > (ds / Rdet) * 1.05 + 1e-3
    # runs of hot points with the same turn sign
    runs, i = [], 0
    if hot.all() or not hot.any():
        return None
    # start in the middle of the longest cold (straight or gently curved) stretch, so no
    # corner and no cut ever straddles the ring's start
    best, bi, k0 = 0, 0, None
    for k in range(2 * n):
        if not hot[k % n]:
            if k0 is None: k0 = k
            if k - k0 + 1 > best: best, bi = k - k0 + 1, k0
        else: k0 = None
    start = (bi + best // 2) % n
    if not closed: start = 0
    order = [(start + k) % n for k in range(n)]
    cur = None
    for k in order:
        if hot[k] and (cur is None or np.sign(tau[k]) == np.sign(tau[cur[-1]])):
            if cur is None: cur = [k]
            else: cur.append(k)
        else:
            if cur: runs.append(cur)
            cur = [k] if hot[k] else None
    if cur: runs.append(cur)
    # widen each run over the gentle ends of an existing rounded corner, so the
    # tangents read from the true straight edges either side
    soft = ds / (3 * Rdet)
    taken = set(k for r in runs for k in r)
    for r in runs:
        sg = np.sign(tau[r[0]])
        while True:
            p = (r[0] - 1) % n
            if p in taken or np.sign(tau[p]) != sg or abs(tau[p]) < soft: break
            r.insert(0, p); taken.add(p)
        while True:
            q = (r[-1] + 1) % n
            if q in taken or np.sign(tau[q]) != sg or abs(tau[q]) < soft: break
            r.append(q); taken.add(q)
    pos = {k: j for j, k in enumerate(order)}
    def straight_extent(idx, direction, href):
        # walk from point idx along the ring (-1 back, +1 forward) while it stays straight
        dist, j = 0.0, idx
        for _ in range(n):
            nj = j + direction
            if closed: nj %= n
            elif nj < 0 or nj > n - 1: return dist, False
            sh = h[nj] if direction < 0 else h[j]
            if not (isL[nj] if direction < 0 else isL[j]): return dist, False
            if abs(_wrap(sh - href)) > math.radians(0.75): return dist, False
            dist += np.hypot(*(P[nj] - P[j]))
            if hot[nj] and nj != idx: return dist, True
            j = nj
        return dist, False
    cuts = []
    for r in runs:
        a, b = r[0], r[-1]
        Th = float(sum(tau[k] for k in r))
        if only_soft and len(r) < 3: continue   # a sharp vertex, drawn sharp on purpose
        if not closed and (r[0] == 0 or r[-1] >= n - 1): continue
        if abs(Th) < math.radians(15) or abs(Th) > math.radians(160): continue
        u = np.array([math.cos(h[a - 1]), math.sin(h[a - 1])]); v = np.array([math.cos(h[b]), math.sin(h[b])])
        A, B = P[a], P[b]
        den = u[0] * (-v[1]) - u[1] * (-v[0])
        if abs(den) < 1e-9: continue
        t = ((B - A)[0] * (-v[1]) - (B - A)[1] * (-v[0])) / den
        X = A + u * t
        ea, sa = straight_extent(a, -1, h[a - 1]); eb, sb = straight_extent(b, +1, h[b])
        da0, db0 = np.hypot(*(X - A)), np.hypot(*(X - B))
        availA = da0 + (ea / 2 if sa else ea); availB = db0 + (eb / 2 if sb else eb)
        R = Rcx if np.sign(Th) == sgn else Rcc
        phi = math.pi - abs(Th)              # interior angle at the corner
        if phi < math.pi / 2:                # acute: pull in no further than a right angle would
            R = R * (math.sqrt(2) - 1) / (1 / math.sin(phi / 2) - 1)
        want = R * math.tan(abs(Th) / 2)
        d = min(want, availA, availB, KCAP * (da0 + ea), KCAP * (db0 + eb))
        if d <= max(da0, db0) + 0.02 * R: continue
        Ta, Tb = X - u * d, X + v * d
        rr = d / math.tan(abs(Th) / 2)
        cuts.append((pos[a], pos[b], Ta, Tb, rr, 1 if Th > 0 else 0, d - da0, d - db0))
    if not cuts: return None
    # walk order, emitting points; replace each cut span
    cuts.sort()
    OP = np.array([P[k] for k in order])
    cum = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(OP, axis=0).T))])
    out = []  # list of ('P', pt) or ('A', r, sweep, pt)
    idx = 0
    def span(i0, d_back_from, i_end_excl_dist):
        pass
    # for each cut compute start index (first OP index to drop) and end index
    spans = []
    for (ia, ib, Ta, Tb, rr, sw, ba, fb) in cuts:
        s = ia
        while s > 0 and cum[ia] - cum[s - 1] < ba - 1e-9: s -= 1
        e = ib
        while e < len(OP) - 1 and cum[e + 1] - cum[ib] < fb - 1e-9: e += 1
        spans.append((s, e, Ta, Tb, rr, sw))
    L = len(OP); OM = [M[k] for k in order]; m = len(segs)
    pt = lambda q: '%s %s' % (fmt(q[0]), fmt(q[1]))
    def chunk(X, e, Y, s_):
        """Commands from X (just after sample e) to Y (just before sample s_), reusing the
        original segments in between; X and Y sit on straight segments."""
        if X is None: sx, startfull = OM[0][0], True
        else: sx, startfull = OM[e % L][0], False
        sy = OM[(s_ - 1) % L][0] if Y is not None else None
        cmds = []
        if sy is not None and not isinstance(segs[sy], Line): raise ValueError('end on curve')
        if not startfull and not isinstance(segs[sx], Line): raise ValueError('start on curve')
        if Y is not None and sx == sy and not startfull:
            return ['L' + pt(Y)]
        if not startfull: cmds.append(_segcmd(segs[sx], fmt)); k = (sx + 1) % m if closed else sx + 1
        else: k = sx
        guard = 0
        while (Y is None and k < m) or (Y is not None and k != sy):
            cmds.append(_segcmd(segs[k], fmt)); k = (k + 1) % m if closed else k + 1
            guard += 1
            if guard > m + 1: raise ValueError('runaway')
        if Y is not None: cmds.append('L' + pt(Y))
        return cmds
    d = []
    if closed:
        s0, e0, Ta0, Tb0, _, _ = spans[0]; sl, el, Tal, Tbl, rrl, swl = spans[-1]
        d.append('M' + pt(Tbl))
        d += chunk(Tbl, el, Ta0, s0)
        for i_, (s_, e_, Ta, Tb, rr, sw) in enumerate(spans):
            d.append('A%s %s 0 0 %d %s' % (fmt(rr), fmt(rr), sw, pt(Tb)))
            if i_ + 1 < len(spans):
                ns, ne, nTa, nTb, _, _ = spans[i_ + 1]
                d += chunk(Tb, e_, nTa, ns)
        d.append('Z')
    else:
        d.append('M' + pt(OP[0]))
        prevX, preve = None, None
        for (s_, e_, Ta, Tb, rr, sw) in spans:
            d += chunk(prevX, preve, Ta, s_)
            d.append('A%s %s 0 0 %d %s' % (fmt(rr), fmt(rr), sw, pt(Tb)))
            prevX, preve = Tb, e_
        d += chunk(prevX, preve, None, None)
    return ''.join(d)

def split_subpaths(dstr):
    """One Path per M/m in the source, with relative moves made absolute."""
    pieces = [p for p in re.split(r'(?=[Mm])', dstr.strip()) if p.strip()]
    out, cur = [], 0j
    for p in pieces:
        if p[0] == 'm':
            nums = re.findall(r'-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?', p[1:])
            dx, dy = float(nums[0]), float(nums[1])
            rest = p[1:]
            # strip the first two numbers of the move
            mm = re.match(r'\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)', rest)
            tail = rest[mm.end():]
            # any further pairs after a relative move are relative line-tos
            if re.match(r'\s*,?\s*[-.\d]', tail): tail = 'l' + tail
            p = 'M%r %r%s' % (cur.real + dx, cur.imag + dy, tail)
        path = parse_path(p)
        mv = re.match(r'M\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)', p) if p[0] == 'M' else None
        start = complex(float(mv.group(1)), float(mv.group(2))) if mv else cur
        if len(path):
            out.append(path); cur = path[-1].end
            if re.search(r'[zZ]\s*$', p): cur = path[0].start
        else:
            cur = start   # a bare move (or move + close) still moves the pen
    return out

def round_path(dstr, Rcx, Rcc, ds, tol, prec=1):
    fmt = lambda v: (('%.' + str(prec) + 'f') % v).rstrip('0').rstrip('.') if abs(v) >= 10 ** -prec else '0'
    subs = [s for s in split_subpaths(dstr) if s.length() > 0]
    samp = [_sample(s, ds, meta=True) for s in subs]
    rings = [p for p, _ in samp]
    areas = [_area(R) for R in rings]
    big = max(range(len(rings)), key=lambda i: abs(areas[i]))
    sgnA = np.sign(areas[big])
    out, changed = [], 0
    for s, (R, Mm) in zip(subs, samp):
        # convex turn sign: in the shoelace convention, turns share the sign of a solid ring's area
        if abs(_area(R)) < 1e-6 * max(1.0, abs(areas[big])): out.append(s.d()); continue
        try: r = round_ring(R, sgnA, Rcx, Rcc, ds, tol, fmt, segs=list(s), M=Mm)
        except ValueError as e: PROBLEMS.append('emit: %s' % e); r = None
        if r is not None:
            why = check_ring(R, r, ds, max(Rcx, Rcc))
            if why: PROBLEMS.append(why); r = None
        if r is None: out.append(s.d())
        else: out.append(r); changed += 1
    return ' '.join(out), changed

from shapely.geometry import LineString

def _sample_open(sub, ds):
    pts = []
    for seg in sub:
        n = max(1, math.ceil(seg.length(error=1e-5) / ds)) if not isinstance(seg, Line) else max(1, math.ceil(seg.length() / ds))
        pts += [seg.point(t) for t in np.linspace(0, 1, n + 1)[:-1]]
    pts.append(sub[-1].end)
    P = np.array([[p.real, p.imag] for p in pts])
    keep = np.concatenate([np.hypot(*np.diff(P, axis=0).T) > 1e-7, [True]])
    return P[keep]

def round_line_path(dstr, Rc, ds=0.05, tol=0.01, prec=2):
    """Centre-line paths of stroked icons: existing rounded corners grow to Rc,
    sharp vertices stay sharp (the round join already softens them)."""
    fmt = lambda v: (('%.' + str(prec) + 'f') % v).rstrip('0').rstrip('.') if abs(v) >= 10 ** -prec else '0'
    fmt2 = lambda v: fmt(v).replace('-0.', '-.') if False else fmt(v)
    out, changed = [], 0
    for sub in split_subpaths(dstr):
        if sub.length() <= 0: continue
        closed = sub.isclosed()
        P, Mm = _sample(sub, ds, meta=True, open_=not closed)
        r = None
        if len(P) >= 4:
            try: r = round_ring(P, 1, Rc, Rc, ds, tol, fmt, closed=closed, only_soft=True, segs=list(sub), M=Mm)
            except ValueError as e: PROBLEMS.append('emit: %s' % e); r = None
        if r is not None:
            Q = _sample(parse_path(r), ds / 2) if closed else _sample_open(parse_path(r), ds / 2)
            g0 = LinearRing(P) if closed else LineString(P); g1 = LinearRing(Q) if closed else LineString(Q)
            h = g0.hausdorff_distance(g1)
            if (closed and not g1.is_simple and g0.is_simple) or h > 0.45 * Rc:
                PROBLEMS.append('line drift %.2f' % h); r = None
        if r is None: out.append(sub.d())
        else: out.append(r); changed += 1
    return ' '.join(out), changed
