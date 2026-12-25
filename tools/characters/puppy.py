"""The white puppy with the purple collar that carries a framed chart. See studio.py for the commands.

One smooth skin: a signed distance field (round shapes, softly joined) becomes one mesh in the standing pose; a small
skeleton with smooth weights moves it, and short fur (hair curves) is laid on the moved skin in every pose.
The puppy faces -Y; x>0 is its left side. Lengths are in units of its height.
"""
import bpy, math, os, sys, hashlib
import numpy as np
from mathutils import Matrix, Vector
import studio

A = lambda *v: np.array(v, dtype=np.float64)
def smooth(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def unit(v): return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ------------------------------------------------------------------ distance fields
def smin(a, b, k):
    h = np.maximum(k-np.abs(a-b), 0)/k
    return np.minimum(a, b)-h*h*k*.25
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r, rx=0.):
    """Ellipsoid, turned by rx degrees about the x axis."""
    q = P-A(*c)
    if rx:
        s, co = math.sin(math.radians(rx)), math.cos(math.radians(rx)); q = np.stack([q[:, 0], q[:, 1]*co+q[:, 2]*s, -q[:, 1]*s+q[:, 2]*co], 1)
    r = A(*r); k0 = np.linalg.norm(q/r, axis=1); k1 = np.linalg.norm(q/(r*r), axis=1)
    return np.where(k0 < 1e-4, -r.min(), k0*(k0-1)/np.maximum(k1, 1e-9))
def cap(P, a, b, ra, rb):
    a, b = A(*a), A(*b); d = b-a; t = np.clip(((P-a)@d)/(d@d), 0, 1); return np.linalg.norm(P-a-t[:, None]*d, axis=1)-(ra+(rb-ra)*t)

# joints of the standing pose (left side; the right side is mirrored)
J = dict(shoulder=(.115, -.125, .42), elbow=(.135, -.075, .255), wrist=(.142, -.100, .085), fpaw=(.146, -.138, .035),
         hip=(.105, .335, .43), knee=(.136, .325, .270), hock=(.149, .428, .165), ankle=(.153, .412, .076), hpaw=(.156, .395, .035))
TAIL = [A(0, .425, .50), A(0, .485, .555), A(0, .533, .640), A(0, .552, .725), A(0, .541, .795)]
TAILR = [.058, .057, .052, .043, .026]
def _spline(pts, m):
    P = np.array(pts, float); P = np.concatenate([2*P[:1]-P[1:2], P, 2*P[-1:]-P[-2:-1]]); out = []
    for i in range(1, len(P)-2):
        t = np.linspace(0, 1, m, endpoint=False)[:, None]; a, b, c, d = P[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.concatenate(out+[P[-2:-1]])
TAILP = _spline([(*p, q) for p, q in zip(TAIL, TAILR)], 7)

def ear_sheet(nu=56, nv=36):
    """The folded ear as a curved sheet: rows from the base over the fold to the tip, each row from front to back."""
    rows = np.array([[(.195, -.268, .872), (.205, -.180, .855), (.200, -.095, .832)],
                     [(.150, -.262, .965), (.222, -.175, .953), (.258, -.085, .875)],
                     [(.172, -.248, 1.048), (.258, -.170, 1.034), (.338, -.068, .945)],
                     [(.222, -.268, 1.028), (.308, -.196, 1.004), (.364, -.095, .938)],
                     [(.254, -.286, .945), (.314, -.243, .930), (.348, -.158, .892)],
                     [(.264, -.290, .875), (.304, -.272, .862), (.329, -.220, .848)],
                     [(.276, -.278, .824), (.298, -.272, .818), (.315, -.250, .824)]])
    n = len(rows); u = np.linspace(0, 1, nu); s = u*(n-1); i = np.minimum(s.astype(int), n-2); t = (s-i)[:, None, None]
    pad = np.concatenate([2*rows[:1]-rows[1:2], rows, 2*rows[-1:]-rows[-2:-1]])
    a, b, c, d = pad[i], pad[i+1], pad[i+2], pad[i+3]
    R = ((1-t)**3*a+(3*t**3-6*t**2+4)*b+(-3*t**3+3*t**2+3*t+1)*c+t**3*d)/6
    v = np.linspace(0, 1, nv); q0, q1, q2 = R[:, 0], R[:, 1], R[:, 2]; q1 = 2*q1-(q0+q2)/2
    V = v[None, :, None]; S = (1-V)**2*q0[:, None]+2*V*(1-V)*q1[:, None]+V*V*q2[:, None]
    N = unit(np.cross(np.gradient(S, axis=0), np.gradient(S, axis=1)))
    U, VV = np.meshgrid(u, v, indexing='ij')
    return S.reshape(-1, 3), N.reshape(-1, 3), U.ravel(), VV.ravel()
EAR = ear_sheet()
def ear_near(Q):
    """For points with x>0: distance to the ear's middle sheet, and the nearest sample."""
    S = EAR[0].astype(np.float32); d = np.full(len(Q), 9., np.float32); j = np.zeros(len(Q), int)
    box = np.all((Q > S.min(0)-.05) & (Q < S.max(0)+.05), axis=1); I = np.nonzero(box)[0]
    for k in range(0, len(I), 4000):
        q = Q[I[k:k+4000]].astype(np.float32); D = ((q*q).sum(1)[:, None]+(S*S).sum(1)[None]-2*q@S.T); m = D.argmin(1)
        j[I[k:k+4000]] = m; d[I[k:k+4000]] = np.sqrt(np.maximum(D[np.arange(len(q)), m], 0))
    return d, j
def ear_field(Q):
    d, j = ear_near(Q); u = EAR[2][j]; return np.where(d > 8, .2, d-(.0165-.005*smooth(.5, 1, u))), .065-.041*smooth(.20, .42, u)

def trunk(P):
    f = ell(P, (0, -.075, .405), (.192, .205, .190), -12)                 # rib cage
    f = smin(f, ell(P, (0, .13, .435), (.190, .24, .165)), .08)           # waist
    f = smin(f, ell(P, (0, .325, .435), (.212, .165, .160), 10), .07)      # rump
    f = smin(f, ell(P, (0, -.185, .44), (.128, .10, .15), 20), .06)        # breast
    return f
def neck(P): return cap(P, (0, -.085, .50), (0, -.20, .68), .160, .165)
def boxy(P, c, r, p):
    """An ellipsoid that is squarer seen from the front (power p in x and z)."""
    q = np.abs(P-A(*c))/A(*r)+1e-6; g = q[:, 0]**p+q[:, 2]**p; k = np.sqrt(g**(2/p)+q[:, 1]**2); h = g**(2/p-1)
    d = np.stack([h*q[:, 0]**(p-1)/r[0], q[:, 1]/r[1], h*q[:, 2]**(p-1)/r[2]], 1); return (k-1)*k/np.maximum(np.linalg.norm(d, axis=1), 1e-9)
# the eye: an oval opening in the plane across 'axis'; skin and ball follow one gentle dome there
EYE = dict(c=A(.123, -.413, .796), axis=unit(A(.57, -.82, .05)), a=.0600, b=.0535)
def eye_frame():
    f = EYE['axis']; up = unit(A(0, 0, 1)-f*f[2]); side = np.cross(up, f); return np.stack([side, f, up])
def eye_at(Q):
    """Height over the dome, and the place in the oval (1 on the rim)."""
    q = (Q-EYE['c'])@eye_frame().T; return q[:, 1]+q[:, 0]**2/.24+q[:, 2]**2/.26, np.hypot(q[:, 0]/EYE['a'], q[:, 2]/EYE['b'])
def head(P, Q):
    f = boxy(P, (0, -.235, .800), (.226, .200, .197), 2.7)                   # skull: broad, flat on top
    f = smin(f, ell(P, (0, -.330, .862), (.135, .134, .114)), .09)           # forehead
    f = smin(f, boxy(P, (0, -.225, .668), (.238, .165, .145), 2.4), .06)     # cheeks and jaw
    f = smin(f, cap(P*A(.90, 1, 1), (0, -.34, .710), (0, -.520, .692), .130, .078), .07)   # muzzle
    f = smin(f, boxy(P, (0, -.358, .592), (.154, .122, .062), 2.6), .035)    # chin
    f = smin(f, ell(Q, (.146, -.318, .660), (.070, .068, .070)), .070)       # smiling cheeks
    f = smin(f, ell(Q, (.061, -.486, .658), (.078, .095, .075)), .038)       # upper lips
    h, o = eye_at(Q); w = smooth(2.3, 1.08, o)*(h > -.09); return f*(1-w)+h*w
def on_head(P): return head(P, np.abs(P)*A(1, 0, 0)+P*A(0, 1, 1))
# the gap between lip and jaw, (y, z, half height), and the crease that ends it
MOUTH = [(-.520, 0.590, .008), (-.490, 0.594, .0095), (-.460, 0.602, .0115), (-.435, 0.612, .0105), (-.415, 0.624, .0070), (-.400, 0.636, .0025)]
CREASE = [(-.430, 0.614, .006), (-.412, 0.626, .008), (-.399, 0.638, .0085), (-.391, 0.649, .0075), (-.387, 0.661, .005), (-.387, 0.673, .001)]
def eye_field(Q):
    h, o = eye_at(Q); return np.maximum((o-1)*.055, -h-.020)
def leg_parts(Q):
    j = J; return dict(arm=ell(Q, (.112, -.105, .385), (.074, .092, .130), 10), fore=cap(Q, j['elbow'], j['wrist'], .074, .063), fpaw=paw(Q, j['fpaw']),
        thigh=ell(Q, (.108, .350, .385), (.090, .120, .160), 10), shin=cap(Q*A(1.16, 1, 1), A(*j['knee'])*A(1.16, 1, 1), A(*j['hock'])*A(1.16, 1, 1), .094, .064), foot=cap(Q, j['hock'], j['ankle'], .060, .057), hpaw=paw(Q, j['hpaw']))
def legs(Q):
    p = leg_parts(Q); return smin(smin(p['arm'], p['fore'], .06), p['fpaw'], .030), smin(smin(smin(p['thigh'], p['shin'], .085), p['foot'], .07), p['hpaw'], .030)
TOES = [(-.0545, .012, -.002, .93), (-.0188, -.016, .002, 1.), (.0188, -.016, .002, 1.), (.0545, .012, -.002, .93)]
def paw(Q, c):
    x, y, z = c; f = ell(Q, (x, y+.004, .042), (.072, .076, .050)); t = None
    for dx, dy, dz, r in TOES:
        e = ell(Q, (x+dx, y-.040+dy, .042+dz), (.0255*r, .044*r, .044*r)); t = e if t is None else smin(t, e, .005)
    f = smin(f, t, .008); return smax(f, .004-Q[:, 2], .012)
def tail(P):
    f = None
    for a, b in zip(TAILP, TAILP[1:]):
        e = cap(P, a[:3], b[:3], a[3], b[3]); f = e if f is None else np.minimum(f, e)
    return f

COLLAR = dict(c=A(0, -.150, .571), n=unit(A(0, -.534, .845)), w=.0255)
_bed = None
def collar_bed(P):
    """The skin under the band is pressed into an even band of its own; returns the radius there, the distance from the axis and the height."""
    global _bed; n, w, c = COLLAR['n'], COLLAR['w'], COLLAR['c']; d = np.cross(n, A(1, 0, 0))
    if _bed is None:
        t = np.linspace(0, 2*math.pi, 121)[:-1]; D = np.cos(t)[:, None]*A(1, 0, 0)+np.sin(t)[:, None]*d; f = lambda P: smin(trunk(P), neck(P), .07); x = np.linspace(0, .3, 900)[:, None]; R = []
        for s in (-w, 0, w): r = np.array([x[np.nonzero(f(c+n*s+x*q) > 0)[0][0], 0] for q in D]); R.append(np.mean([np.roll(r, i) for i in range(-3, 4)], axis=0))
        m = R[1]-.002; _bed = t, np.stack([m+np.clip(R[0]-R[1], -.006, .010), m, m+np.clip(R[2]-R[1], -.010, .006)], 1)
    q = P-c; s = q@n; q = q-s[:, None]*n; a = np.arctan2(q@d, q[:, 0]) % (2*math.pi); t, R = _bed; r = [np.interp(a, np.append(t, 2*math.pi), np.append(R[:, i], R[0, i])) for i in range(3)]; k = np.clip(s/w, -1, 1)
    return r[1]*(1-np.abs(k))+r[0]*np.maximum(-k, 0)+r[2]*np.maximum(k, 0), np.linalg.norm(q, axis=1), s
def body_field(P, carve=True):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0])
    f = smin(trunk(P), neck(P), .07); a, b = legs(Q)
    r, q, h_ = collar_bed(P); bed = (q-r-np.maximum(np.abs(h_)-COLLAR['w']-.003, 0)*np.where(h_ > 0, 3.2, 1.6))*np.where(h_ > 0, .4, .7)
    f = smin(f, a, .055); f = smin(f, b, .055); f = smin(f, tail(P), .05)
    h = head(P, Q); h = smin(h, *ear_field(Q)); f = smax(smin(f, h, .05), np.where(q < .3, bed, -1), .006)
    if carve:
        f = smax(f, -eye_field(Q), .003)
        f = smax(f, -crease_field(Q), .012); f = smax(f, -mouth_field(Q), .005)
    return f

def ray(f, o, d, hi=1.):
    """The last point outward from o along d that is still inside f."""
    t = np.linspace(0, hi, 1500); o = np.broadcast_to(o, (len(d), 3)); out = []
    for a, b in zip(o, d):
        v = f(a+t[:, None]*b); i = np.nonzero(v < 0)[0]; i = i[-1] if len(i) else 0
        out.append(t[i]-v[i]/(v[min(i+1, 1499)]-v[i]+1e-12)*(t[1]-t[0]) if i < 1499 else hi)
    return np.array(out)
_crease = None
def crease_field(Q):
    global _crease
    if _crease is None:
        M = np.array(CREASE); x = ray(on_head, np.stack([M[:, 0]*0, M[:, 0], M[:, 1]], 1), np.tile(A(1, 0, 0), (len(M), 1)), .3); _crease = np.stack([x+.002, *M.T], 1)
    m = _crease; f = np.full(len(Q), 1.); I = np.nonzero(np.all((Q > A(-.1, -.55, .5)) & (Q < A(.25, -.33, .70)), axis=1))[0]
    for a, b in zip(m, m[1:]): f[I] = np.minimum(f[I], cap(Q[I], a[:3], b[:3], a[3], b[3]))
    return f
def mouth_field(Q):
    f = np.full(len(Q), 1.); I = np.nonzero(np.all((Q > A(-.1, -.62, .5)) & (Q < A(.25, -.33, .70)), axis=1))[0]; q = Q[I]*A(0, 1, 1)
    for a, b in zip(MOUTH, MOUTH[1:]): f[I] = np.minimum(f[I], cap(q, (0, *a[:2]), (0, *b[:2]), a[2], b[2]))
    f[I] = np.maximum(f[I], .035-Q[I, 0]); return f

def surface(f, lo, hi, h):
    """Surface nets: a quad mesh of f = 0, evaluated in full only near the surface."""
    lo, hi = A(*lo), A(*hi); c = 4; n = (np.ceil((hi-lo)/(h*c)).astype(int)+1); ax = [lo[i]+np.arange(n[i])*h*c for i in range(3)]
    G = f(np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)).reshape(n)
    N = (n-1)*c+1; F = np.repeat(np.repeat(np.repeat(G, c, 0), c, 1), c, 2)[c//2:, c//2:, c//2:][:N[0], :N[1], :N[2]]
    F = np.pad(F, [(0, N[i]-F.shape[i]) for i in range(3)], mode='edge').copy(); near = np.argwhere(np.abs(F) < h*c*1.9)
    F[tuple(near.T)] = f(lo+near*h)
    I = F < 0; m = [slice(0, -1), slice(1, None)]; corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cnt = sum(I[m[i], m[j], m[k]].astype(np.int8) for i, j, k in corners); C = np.argwhere((cnt > 0) & (cnt < 8)); idx = np.full(np.array(F.shape)-1, -1); idx[tuple(C.T)] = np.arange(len(C))
    S = np.zeros((len(C), 3)); W = np.zeros(len(C))
    for a in range(8):
        for ax_ in range(3):
            p = np.array(corners[a])
            if p[ax_]: continue
            q = p.copy(); q[ax_] = 1; va = F[tuple((C+p).T)]; vb = F[tuple((C+q).T)]; x = (va < 0) != (vb < 0); t = np.where(x, va/np.where(x, va-vb, 1), 0)
            pt = C+p+t[:, None]*(q-p); S += pt*x[:, None]; W += x
    V = lo+S/W[:, None]*h; quads = []
    for d in range(3):
        o = [i for i in range(3) if i != d]; s0 = [slice(None)]*3; s0[d] = slice(0, -1); s1 = [slice(None)]*3; s1[d] = slice(1, None)
        X = I[tuple(s0)] != I[tuple(s1)]; E = np.argwhere(X); E = E[(E[:, o[0]] > 0) & (E[:, o[1]] > 0) & (E[:, o[0]] < F.shape[o[0]]-1) & (E[:, o[1]] < F.shape[o[1]]-1)]
        e0, e1 = np.zeros(3, int), np.zeros(3, int); e0[o[0]] = 1; e1[o[1]] = 1
        q = np.stack([idx[tuple((E-a).T)] for a in (e0+e1, e1, 0*e0, e0)], 1); flip = I[tuple(E.T)] ^ (d == 1); q[~flip] = q[~flip][:, ::-1]; quads.append(q)
    return V, np.concatenate(quads)

class Rings:
    """Smoothing over the mesh's edges."""
    def __init__(s, quads, n):
        e = np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]]); s.a, s.b, s.n = e[:, 0], e[:, 1], n; s.c = np.maximum(np.bincount(s.a, minlength=n)+np.bincount(s.b, minlength=n), 1)
    def mean(s, X):
        X = X.reshape(s.n, -1); return np.stack([(np.bincount(s.a, X[s.b, k], s.n)+np.bincount(s.b, X[s.a, k], s.n))/s.c for k in range(X.shape[1])], 1)
def normals(V, Q):
    n = np.cross(V[Q[:, 2]]-V[Q[:, 0]], V[Q[:, 3]]-V[Q[:, 1]]); return unit(np.stack([sum(np.bincount(Q[:, i], n[:, k], len(V)) for i in range(4)) for k in range(3)], 1))

# ------------------------------------------------------------------ skeleton
BONES = ['body', 'chest', 'pelvis', 'neck', 'head', 'ear1L', 'ear2L', 'ear1R', 'ear2R', 'tail1', 'tail2', 'tail3', 'tail4']+[b+s for s in 'LR' for b in ('arm', 'fore', 'fpaw', 'thigh', 'shin', 'foot', 'hpaw')]
B = {b: i for i, b in enumerate(BONES)}
def weights(P):
    """Which bones move the points (standing pose)."""
    W = np.zeros((len(P), len(BONES))); Q = P*A(1, 1, 1); Q[:, 0] = np.abs(Q[:, 0]); k = .022
    ft, fn, fh, fta = trunk(P), neck(P), head(P, Q), tail(P); soft = lambda d, k=k: np.exp(-np.clip(d, -.2, .6)/k)
    ed, ej = ear_near(Q); eu = EAR[2][ej]
    leg = leg_parts(Q).items()
    y, z = P[:, 1], P[:, 2]
    along = (P-A(0, -.085, .50))@unit(A(0, -.115, .18)); nk = smooth(-.02, .10, along); hd = smooth(.09, .20, along)*smooth(.06, -.02, y+.0*z)
    tr = np.maximum(soft(np.minimum(ft, fn)), 1e-9); hw = soft(fh)*smooth(.5, .56, z)
    ch, pe = smooth(.14, -.04, y), smooth(.10, .28, y); mid = 1-ch-pe; mid = np.maximum(mid, 0); s = ch+pe+mid
    W[:, B['chest']] = tr*ch/s*(1-nk); W[:, B['pelvis']] = tr*pe/s; W[:, B['body']] = tr*mid/s; W[:, B['neck']] = tr*ch/s*nk*(1-hd); W[:, B['head']] = tr*ch/s*nk*hd+hw
    # tail: along its line
    T = np.array(TAIL); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=1))]); best = np.full(len(P), 9.); at = np.zeros(len(P))
    for i in range(4):
        d = T[i+1]-T[i]; t = np.clip(((P-T[i])@d)/(d@d), 0, 1); e = np.linalg.norm(P-T[i]-t[:, None]*d, axis=1); m = e < best; best[m] = e[m]; at[m] = (L[i]+t*np.linalg.norm(d))[m]
    tw = soft(fta)*smooth(.02, .07, at); st = [1-smooth(L[1]-.03, L[1]+.03, at), 0, 0, smooth(L[3]-.03, L[3]+.03, at)]; up2 = smooth(L[2]-.03, L[2]+.03, at); st[1] = (1-st[0])*(1-up2); st[2] = up2*(1-st[3])
    for i in range(4): W[:, B[f'tail{i+1}']] = tw*st[i]
    for side, sg in (('L', 1), ('R', -1)):
        on = smooth(-.03, .03, P[:, 0]*sg)
        for b, d in leg: W[:, B[b+side]] = soft(d)*on*(1 if b not in ('arm', 'thigh') else .8)
        e = (ed < .03)*(P[:, 0]*sg > 0); w1 = smooth(.10, .32, eu); w2 = smooth(.36, .60, eu); T_ = W[e].sum(1); W[e] *= (1-w1[e])[:, None]
        W[e, B['ear1'+side]] = T_*(w1*(1-w2))[e]; W[e, B['ear2'+side]] = T_*(w1*w2)[e]
    return W/W.sum(1, keepdims=True)

def rot(axis, deg):
    axis = unit(A(*axis)); x, y, z = axis; c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3)+s*K+(1-c)*K@K
def about(p, R, t=(0, 0, 0)): M = np.eye(4); M[:3, :3] = R; p = A(*p); M[:3, 3] = p-R@p+A(*t); return M
RX = lambda d: rot((1, 0, 0), d)      # positive: the front (-Y) goes down ... see pose()
def ap(M, p): return M[:3, :3]@A(*p)+M[:3, 3]

def curve(keys, t):
    """Periodic smooth curve (Catmull-Rom) through (phase, value) keys."""
    K = sorted(keys); n = len(K); t %= 1.
    for i in range(-1, n):
        a, b = K[i], K[(i+1) % n]; ta, tb = a[0]-(i < 0), b[0]+(i == n-1)
        if ta <= t <= tb:
            p, q = K[i-1], K[(i+2) % n]; tp = p[0]; tq = q[0]
            while tp >= ta: tp -= 1
            while tq <= tb: tq += 1
            v = lambda k: np.array(k[1], float); h = tb-ta; u = (t-ta)/h; ma = (v(b)-v(p))/(tb-tp)*h; mb = (v(q)-v(a))/(tq-ta)*h
            return (2*u**3-3*u**2+1)*v(a)+(u**3-2*u**2+u)*ma+(-2*u**3+3*u**2)*v(b)+(u**3-u**2)*mb

def skeleton(phase):
    """The matrix of every bone for a phase of the run (None: standing)."""
    I = np.eye(4); M = {b: I for b in BONES}; M['tag'] = I; M['frame'] = I
    if phase is None: return M
    return run(phase, M)
def angle(a, b): return math.degrees(math.atan2(b[2], b[1])-math.atan2(a[2], a[1]))
def link(a, b, a2, b2):
    """The matrix that lays the bone a-b onto a2-b2: a turn about x, then the little that is left sideways."""
    R = RX(angle(A(*b)-A(*a), A(*b2)-A(*a2))); v, w = unit(R@(A(*b)-A(*a))), unit(A(*b2)-A(*a2)); c = np.cross(v, w); n = np.linalg.norm(c)
    if n > 1e-6: R = rot(c/n, math.degrees(math.asin(min(n, 1))))@R
    M = about((0, 0, 0), R); M[:3, 3] = A(*a2)-R@A(*a); return M
def knee_at(p, q, l1, l2, front):
    """Two bones from p to q: the joint between them (to the front or the back), and q moved into reach."""
    d = q-p; d[0] = 0; n = np.linalg.norm(d); m = min(max(n, abs(l1-l2)+.02), (l1+l2)*.997); q = p+d/n*m+A(q[0]-p[0], 0, 0); u = d/n; c = (l1*l1+m*m-l2*l2)/(2*l1*m); s = math.sqrt(max(1-c*c, 0)); side = A(0, -u[2], u[1])
    if (side[1] < 0) != front: side = -side
    return p+u*l1*c+side*l1*s, q
def stand(z, pitch, *sole):
    """Height of the ankle so that the turned paw does not sink into the ground."""
    R = RX(pitch); return max(z, -min((R@p)[2] for p in sole))

# one stride: the hind legs push (0 - .28), a stretched flight, the front legs land one after the other (.42 - .75), a gathered flight.
HIND = [(.00, (-.20, 0, -6, -30)), (.07, (-.115, 0, 0, -24)), (.14, (-.02, 0, 6, -8)), (.21, (.075, .005, 24, 18)), (.28, (.165, .045, 55, 48)), (.36, (.205, .115, 80, 68)), (.48, (.13, .180, 78, 60)), (.62, (-.01, .185, 45, 12)), (.78, (-.125, .140, 8, -34)), (.91, (-.225, .06, -14, -42))]
# sideways, outwards: the hind paws swing past outside the front ones, which fold inwards under the chest
HINDX = [(.05, .060), (.17, .025), (.30, .0), (.52, .0), (.66, .040), (.76, .080), (.92, .084)]
FOREX = [(.12, -.012), (.28, .010), (.45, .012), (.60, 0.), (.70, -.034), (.84, -.050), (.96, -.040)]
FORE = [(.42, (-.185, 0, -10)), (.48, (-.10, 0, 0)), (.54, (-.015, 0, 2)), (.60, (.07, 0, 12)), (.66, (.150, .025, 45)), (.74, (.135, .105, 68)), (.84, (.030, .150, 62)), (.96, (-.095, .150, 46)), (.12, (-.190, .155, 30)), (.25, (-.255, .150, 2)), (.34, (-.255, .080, -14))]
BODY = [(0, (-.015, 6, 22)), (.08, (-.040, 3, 14)), (.18, (-.012, -7, -4)), (.27, (.035, -11, -15)), (.35, (.060, -8, -18)), (.45, (.018, 2, -9)), (.55, (-.032, 8, 3)), (.64, (-.030, 9, 14)), (.74, (.005, 9, 25)), (.84, (.034, 9, 31)), (.93, (.018, 8, 29))]
EARS = (-15, -6)
def run(phase, M):
    t = phase % 1.; w = lambda k, late=0.: math.sin(2*math.pi*(k*t-late)); dz, pitch, flex = curve(BODY, t)
    body = about((0, .10, .44), RX(pitch), (0, 0, dz)); M['body'] = body; M['chest'] = chest = body@about((0, .10, .47), RX(flex*.50)); M['pelvis'] = pelvis = body@about((0, .16, .47), RX(-flex*.75))
    # the head stays nearly level and at one height; the neck takes up the difference
    lean = pitch+flex*.5; want = -6+2.5*w(1, .38); n = -.45*lean+8*w(2, .20)*.4; neck = chest@about((0, -.085, .50), RX(n)); M['neck'] = neck
    h = ap(neck, (0, -.19, .66)); mean = A(0, -.215, .655); h2 = h+(mean+A(0, 0, .35*dz)-h)*.45; M['head'] = head_ = about((0, 0, 0), RX(want-0.)); head_[:3, 3] = h2-head_[:3, :3]@A(0, -.19, .66)
    M['frame'] = head_@about((0, -.50, .585), rot((0, 1, 0), 2.2*w(1, .1))@RX(5*w(2, .32)-3))
    # ears: thrown up while the body falls, a little late, and laid back by the wind
    F, Bk = A(.155, -.225, 1.040), A(.325, -.030, .912); ax = unit(Bk-F); base, tip = A(.165, -.165, .90), A(.30, -.23, .80); up = np.sign(np.cross(ax, tip-(F+Bk)/2)[2])
    f1, f2 = EARS[0]+4*w(2, .30)+2*w(1, .55), EARS[1]+8.5*w(2, .40)+3.5*w(1, .60)
    for side, sg in (('L', 1), ('R', -1)):
        X = np.diag([sg, 1., 1., 1.]); e1 = about(base, rot(ax, up*f1)@rot((0, 0, 1), 3)); e2 = e1@about((F+Bk)/2, rot(ax, up*(f2+(3 if sg > 0 else -3)))); M['ear1'+side] = head_@X@e1@X; M['ear2'+side] = head_@X@e2@X
    # tail: up, a wave runs through it from the root to the tip
    T = pelvis; sag = [-(-flex*.75+pitch)*.55, 0, 0, 0]
    for i in range(4): T = T@about(TAIL[i], RX(sag[i]+(-4, 5, 7, 9)[i]*w(2, .10+.11*i)+(4, 0, -3, -4)[i])@rot((0, .45, .9), (9, 12, 14, 16)[i]*w(1, .12*i+.05))); M[f'tail{i+1}'] = T
    j = {k: A(*v) for k, v in J.items()}
    for side, sg, th, tf in (('L', 1, 0., 0.), ('R', -1, .055, .085)):
        X = A(sg, 1, 1); g = {k: v*X for k, v in j.items()}; ln = lambda a, b: np.linalg.norm((j[a]-j[b])[1:])
        # front leg; the shoulder blade glides with the swing
        dy, lift, pa = curve(FORE, t-tf); z = stand(j['wrist'][2]+lift, pa, A(0, -.095, -.083), A(0, -.122, -.070), A(0, -.137, -.050), A(0, .035, -.082)); s = ap(chest, g['shoulder'])+A(0, dy*.16, .0); ox = sg*float(curve(FOREX, t-tf)); q = A(g['wrist'][0]+ox, g['wrist'][1]+dy, z)
        s[0] = g['shoulder'][0]; e, q = knee_at(s, q, ln('shoulder', 'elbow'), ln('elbow', 'wrist'), False); e[0] = g['elbow'][0]+ox*.35
        M['arm'+side] = link(g['shoulder'], g['elbow'], s, e); M['fore'+side] = link(g['elbow'], g['wrist'], e, q); P = about((0, 0, 0), RX(pa)); P[:3, 3] = q-P[:3, :3]@g['wrist']; M['fpaw'+side] = P
        # hind leg: paw and foot are given, hip to hock is solved
        dy, lift, pa, fa = curve(HIND, t-th); z = stand(j['ankle'][2]+lift, pa, A(0, -.080, -.074), A(0, -.107, -.060), A(0, -.120, -.040), A(0, .050, -.072)); ox = sg*float(curve(HINDX, t-th)); a = A(g['ankle'][0]+ox, g['ankle'][1]+dy, z); hk = a+RX(fa)@(j['hock']-j['ankle']); hk[0] = g['hock'][0]+ox*.85
        s = ap(pelvis, g['hip']); k, hk2 = knee_at(s, hk, ln('hip', 'knee'), ln('knee', 'hock'), True); k[0] = g['knee'][0]+ox*.5; a = a+hk2-hk
        M['thigh'+side] = link(g['hip'], g['knee'], s, k); M['shin'+side] = link(g['knee'], g['hock'], k, hk2); M['foot'+side] = link(g['hock'], g['ankle'], hk2, a); P = about((0, 0, 0), RX(pa)); P[:3, 3] = a-P[:3, :3]@g['ankle']; M['hpaw'+side] = P
    M['tag'] = about(G.get('tagpivot', A(0, -.31, .45)), rot((0, 0, 1), 12*w(1, .3))@RX(26*w(2, .28)+10-lean*.4))
    return M

# ------------------------------------------------------------------ building
G = {}
def mesh(name, V, F, mats, smooth_=True, index=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    for x in (mats if isinstance(mats, (list, tuple)) else [mats]): m.materials.append(x)
    m.polygons.foreach_set('use_smooth', [smooth_]*len(m.polygons))
    if index is not None: m.polygons.foreach_set('material_index', np.asarray(index, dtype=np.int32))
    return o

def skin_mesh(h):
    key = hashlib.md5((open(__file__).read().split('# ---'+'-'*63+' skeleton')[0]+str(h)).encode()).hexdigest()[:12]; d = os.path.join(studio.HERE, 'puppy', 'cache'); os.makedirs(d, exist_ok=True); p = f'{d}/{key}.npz'
    if os.path.exists(p): z = np.load(p); return z['V'], z['Q']
    V, Q = surface(body_field, (-.42, -.66, -.03), (.42, .64, 1.10), h); r = Rings(Q, len(V))
    for _ in range(2): V = V+.5*(r.mean(V)-V); V = V-.52*(r.mean(V)-V)
    np.savez(p, V=V, Q=Q); return V, Q

def tube(P, R, n=8, N=None, flat=1., loop=False):
    """A tube along points P with radii R; N: a direction across, flat: thickness along it."""
    P = np.asarray(P, float); T = unit(np.roll(P, -1, 0)-np.roll(P, 1, 0) if loop else np.gradient(P, axis=0)); N = np.broadcast_to(A(.13, .27, .95) if N is None else N, P.shape); X = unit(np.cross(T, N)); Y = np.cross(X, T)
    a = np.arange(n)*2*math.pi/n; R = np.broadcast_to(R, len(P))
    V = (P[:, None]+R[:, None, None]*(np.cos(a)[None, :, None]*X[:, None]+flat*np.sin(a)[None, :, None]*Y[:, None])).reshape(-1, 3); F = []
    for i in range(len(P)-1): F += [(i*n+k, i*n+(k+1) % n, i*n+n+(k+1) % n, i*n+n+k) for k in range(n)]
    e = len(P)-1
    if loop: return V, F+[(e*n+k, e*n+(k+1) % n, (k+1) % n, k) for k in range(n)]
    return V, F+[tuple(range(n))[::-1], tuple(e*n+k for k in range(n))]
def join(parts):
    V, F, I, n = [], [], [], 0
    for p in parts:
        v, f = p[0], p[1]; V.append(np.asarray(v, float)); F += [tuple(int(i)+n for i in q) for q in f]; I += [p[2] if len(p) > 2 else 0]*len(f); n += len(v)
    return np.concatenate(V), F, I
def box(c, s, b=.003):
    """A box with chamfered edges."""
    V = []; F = []; s = A(*s)/2
    m = bpy.data.meshes.new('b'); import bmesh; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*2*s[0], v.co.y*2*s[1], v.co.z*2*s[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, affect='EDGES', profile=.5); bm.verts.index_update()
    V = np.array([v.co for v in bm.verts])+A(*c); F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); bpy.data.meshes.remove(m); return V, F
def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']

def eyes():
    """Ball, iris, pupil and highlight are painted by position seen from the front; a dark rim where ball and fur meet."""
    m = studio.material('eye', '#ffffff', .22); N, L, b = nodes(m); b.inputs['Specular IOR Level'].default_value = .18
    tc = N.new('ShaderNodeAttribute'); tc.attribute_name = 'at'; sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Vector'], sp.inputs[0])
    def mth(op, x, y=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((x, y)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def r2(cx, cz, rx, rz): return mth('SQRT', mth('ADD', mth('POWER', mth('DIVIDE', mth('SUBTRACT', sp.outputs[0], cx), rx), 2), mth('POWER', mth('DIVIDE', mth('SUBTRACT', sp.outputs[2], cz), rz), 2)))
    e = r2(0, 0, 1, 1); ramp = N.new('ShaderNodeValToRGB'); L.new(e, ramp.inputs[0]); cr = ramp.color_ramp; lin = lambda h: tuple((lambda x: x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4)(int(h[i:i+2], 16)/255) for i in (1, 3, 5))+(1,)
    stops = [(0, '#0b0a0b'), (.76, '#0b0a0b'), (.80, '#4a2413'), (.90, '#7d4325'), (.94, '#5a2c18'), (.985, '#331a10'), (1.0, '#f0f1ef')]
    cr.elements[0].position = 0; cr.elements[0].color = lin(stops[0][1]); cr.elements[1].position = 1; cr.elements[1].color = lin(stops[-1][1])
    for p, h in stops[1:-1]: x = cr.elements.new(p); x.color = lin(h)
    # brighter brown below, as light falls through the iris
    up = N.new('ShaderNodeMapRange'); L.new(sp.outputs[2], up.inputs[0]); up.inputs[1].default_value = -.9; up.inputs[2].default_value = .6; up.inputs[3].default_value = 1.25; up.inputs[4].default_value = .62
    br = N.new('ShaderNodeMix'); br.data_type = 'RGBA'; br.blend_type = 'MULTIPLY'; br.inputs[0].default_value = 1
    L.new(ramp.outputs[0], br.inputs[6]); g = N.new('ShaderNodeCombineColor'); inside = mth('LESS_THAN', e, .985); f = mth('ADD', mth('MULTIPLY', inside, mth('SUBTRACT', up.outputs[0], 1)), 1)
    for i in range(3): L.new(f, g.inputs[i])
    L.new(g.outputs[0], br.inputs[7]); L.new(br.outputs[2], b.inputs['Base Color'])
    hx = N.new('ShaderNodeAttribute'); hx.attribute_name = 'hl'; sm = N.new('ShaderNodeMapRange'); L.new(hx.outputs['Fac'], sm.inputs[0]); sm.inputs[1].default_value = 1.0; sm.inputs[2].default_value = .82; sm.inputs[3].default_value = 0; sm.inputs[4].default_value = 1
    b.inputs['Emission Color'].default_value = (1, 1, 1, 1); L.new(sm.outputs[0], b.inputs['Emission Strength'])
    rim = studio.material('rim', '#1f2024', .45); T = eye_frame(); a_, b_, c_ = EYE['a'], EYE['b'], EYE['c']; nu, nv = 96, 40; a = np.arange(nu)*2*math.pi/nu; o = np.linspace(.004, 1.12, nv)[:, None]
    dome = lambda s, u: -s*s/.24-u*u/.26
    s, u = (a_*o*np.cos(a)).ravel(), (b_*o*np.sin(a)).ravel(); V = c_+np.stack([s, dome(s, u)-.0035+.010*(1-np.repeat(o[:, 0], nu)**2), u], 1)@T
    F = [(i*nu+k, i*nu+nu+k, i*nu+nu+(k+1) % nu, i*nu+(k+1) % nu) for i in range(nv-1) for k in range(nu)]+[tuple(range(nu))]
    ic, ir = (-.0165, -.0045), (.0430, .0450); P_ = np.stack([(s-ic[0])/ir[0], s*0, (u-ic[1])/ir[1]], 1); I0 = V[np.argmin(np.hypot(P_[:, 0], P_[:, 2]))]
    R = c_+np.stack([a_*np.cos(a), dome(a_*np.cos(a), b_*np.sin(a))+.0005, b_*np.sin(a)], 1)@T; w = .0016+.0020*smooth(.0, .9, np.sin(a+.25))
    for sg in (1, -1):
        X = A(sg, 1, 1); o = mesh('eye', V*X, [f[::sg] for f in F], m); at = o.data.attributes.new('at', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', P_.astype(np.float32).ravel())
        h = o.data.attributes.new('hl', 'FLOAT', 'POINT'); h.data.foreach_set('value', np.hypot((V[:, 0]*sg-(I0[0]*sg+.0125))/.0088, (V[:, 2]-I0[2]-.0195)/.0092).astype(np.float32)); G['rigid'].append((o, 'head'))
        v, f = tube(R, w, 10, EYE['axis'], loop=True); G['rigid'].append((mesh('rim', v*X, [q[::sg] for q in f], rim), 'head'))

def nose():
    def f(P):
        Q = np.abs(P)*A(1, 0, 0)+P*A(0, 1, 1); d = nose_near(P)
        n = ell(Q, (.0275, -.614, .686), (.0125, .021, .0105)); n = smin(n, cap(Q, (.029, -.616, .686), (.040, -.610, .690), .0055, .0030), .008); return smax(d, -n, .008)
    V, Q = surface(f, (-.09, -.66, .60), (.09, -.50, .78), .0035); r = Rings(Q, len(V))
    for _ in range(2): V = V+.5*(r.mean(V)-V)
    m = studio.material('nose', '#29282b', .42); N, L, b = nodes(m); t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 170; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .004
    c = N.new('ShaderNodeTexCoord'); L.new(c.outputs['Object'], t.inputs['Vector']); L.new(t.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); G['rigid'].append((mesh('nose', V, Q, m), 'head'))
    # the line from the nose down between the lips
    z = np.linspace(.664, .588, 14); y = -ray(on_head, np.stack([z*0, z*0-.3, z], 1), np.tile(A(0, -1, 0), (14, 1)), .5)-.3
    v, f_ = tube(np.stack([z*0, y+.001, z], 1), .0028, 6, A(0, 1, .1)); G['rigid'].append((mesh('philtrum', v, f_, studio.material('line', '#6d6664', .8)), 'head'))

FRAME = dict(c=A(.004, -.532, .453), w=.44, h=.295, bar=.030, depth=.028, roll=-5.2, pitch=-12.)
def frame():
    f = FRAME; w, h, b, d = f['w'], f['h'], f['bar'], f['depth']; parts = []
    wood = studio.material('wood', '#7a5644', .5); N, L, bs = nodes(wood); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'grain'; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 5; n.inputs['Distortion'].default_value = .6
    L.new(at.outputs['Vector'], n.inputs['Vector']); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .70
    r.color_ramp.elements[0].color = (.105, .050, .030, 1); r.color_ramp.elements[1].color = (.235, .122, .076, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], bs.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .15; bp.inputs['Distance'].default_value = .002; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], bs.inputs['Normal'])
    grain = []
    for a, length, off in ((0, w, h/2), (90, h, w/2), (180, w, h/2), (270, h, w/2)):
        # a mitred bar: rounded profile swept along x, shorter inside
        c = .0055; pr = [(-b/2, -d/2+c), (-b/2+c*.4, -d/2+c*.4), (-b/2+c, -d/2), (b/2-c, -d/2), (b/2-c*.4, -d/2+c*.4), (b/2, -d/2+c), (b/2, d/2-c), (b/2-c, d/2), (-b/2+c, d/2), (-b/2, d/2-c)]
        V = []; g = []; m = 14
        for i in range(m+1):
            for q, y in pr: hl = length/2-b/2+q-.0006; x = (2*i/m-1)*hl; V.append((x, y, off-b/2+q)); g.append((x*7+a, y*60, q*75+a*3))
        k = len(pr); F = [(i*k+j, i*k+(j+1) % k, i*k+k+(j+1) % k, i*k+k+j) for i in range(m) for j in range(k)]+[tuple(range(k))[::-1], tuple(m*k+j for j in range(k))]
        parts.append((np.array(V)@rot((0, 1, 0), a).T, F, 0)); grain += g
    v, F = box((0, d/2-.006, 0), (w-b*1.2, .006, h-b*1.2), .001); parts.append((v, F, 0)); grain += [(p[0]*6+50, p[1]*30, p[2]*45) for p in v]
    v, F = box((0, d/2-.0015, 0), (.05, .006, .20), .0015); parts.append((v, F, 0)); grain += [(p[2]*7+9, p[1]*30, p[0]*60) for p in v]   # the stand on the back
    v, F = box((0, d/2+.0015, .098), (.034, .004, .016), .001); parts.append((v, F, 4)); grain += [(0, 0, 0)]*len(v)
    v, F = box((0, d/2-.012, 0), (w-b*1.3, .004, h-b*1.3), .0005); parts.append((v, F, 1)); grain += [(0, 0, 0)]*len(v)
    y0 = d/2-.0142
    def flat(P, y, mi):
        nonlocal grain
        P = np.array(P); parts.append((np.stack([P[:, 0], P[:, 0]*0+y, P[:, 1]], 1), [tuple(range(len(P)))], mi)); grain += [(0, 0, 0)]*len(P)
    def line(a, c, t, y, mi, e=0.):
        a, c = A(*a), A(*c); u = (c-a)/np.linalg.norm(c-a); n_ = A(-u[1], u[0])*t/2; a = a-u*e; c = c+u*e; flat([a-n_, c-n_, c+n_, a+n_], y, mi)
    zz = [(-.150, -.058), (-.092, .003), (-.043, -.024), (.017, .043), (.068, .012), (.134, .084)]; ar = [(-.150, -.096), (-.088, -.030), (-.040, -.056), (.018, .010), (.066, -.020), (.152, .048), (.152, -.096)]
    for i in range(len(ar)-2): flat([(ar[i][0] if i else ar[0][0], -.096), (ar[i+1][0], -.096), ar[i+1], ar[i]], y0-.0004, 2)
    line((-.156, .094), (-.156, -.102), .0095, y0-.0008, 3); line((-.161, -.098), (.165, -.098), .0085, y0-.0008, 3)
    for i in range(5): line(zz[i], zz[i+1], .0125, y0-.0010-.0001*i, 3, .004)
    u = unit(A(.066, .072)); n_ = A(-u[1], u[0]); t = A(.134, .084); flat([t-n_*.021-u*.004, t+u*.032, t+n_*.021-u*.004], y0-.0016, 3)
    V, F, I = join(parts); mats = [wood, studio.material('paper', '#dfe0db', .55), studio.material('area', '#9170b6', .6), studio.material('ink', '#583189', .6), studio.material('clip', '#8a868a', .35, Metallic=.7)]
    R = rot((1, 0, 0), f['pitch'])@rot((0, 1, 0), f['roll']); V = V@R.T+f['c']; o = mesh('frame', V, F, mats, index=I); g = o.data.attributes.new('grain', 'FLOAT_VECTOR', 'POINT'); g.data.foreach_set('vector', np.array(grain, np.float32).ravel())
    sharp(o); G['rigid'].append((o, 'frame'))
def sharp(o, deg=35):
    o.data.set_sharp_from_angle(angle=math.radians(deg))

def collar_ring(s, t):
    """Points on the skin around the neck at height s along the neck's axis."""
    n = COLLAR['n']; d = np.cross(n, A(1, 0, 0)); D = np.cos(t)[:, None]*A(1, 0, 0)+np.sin(t)[:, None]*d; o = COLLAR['c']+n*s; return o, D, collar_bed(o+D*.1)[0]
def collar():
    w = COLLAR['w']; m = 96; t = np.arange(m)*2*math.pi/m; prof = [(-w, -.006), (-w, .0075), (-w+.0035, .0115), (-w*.35, .0125), (w*.35, .0125), (w-.0035, .0115), (w, .0075), (w, -.006)]; k = len(prof); V = np.zeros((m, k, 3)); rad = {}
    rs = [collar_ring(s, t) for s in (-w, 0, w)]; R3 = [r[2] for r in rs]
    at = lambda s, h, i=slice(None): COLLAR['c']+COLLAR['n']*s+rs[0][1][i]*((R3[0]*(s < 0)+R3[2]*(s >= 0))*abs(s)/w+R3[1]*(1-abs(s)/w)+h)[i][:, None]
    for j, (s, h) in enumerate(prof): V[:, j] = at(s, h)
    F = [(i*k+j, i*k+(j+1) % k, (i+1) % m*k+(j+1) % k, (i+1) % m*k+j) for i in range(m) for j in range(k)]
    cm = studio.material('collar', '#6f3fa0', .55); st = studio.material('stitch', '#a081c9', .7); parts = [(V.reshape(-1, 3), F, 0)]
    for s in (-w+.0058, w-.0058):
        P = np.concatenate([at(s, .0126)]*2); L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:m+1], axis=0), axis=1))]); n = 78; pt = lambda x: np.stack([np.interp(x % L_[-1], L_, P[:m+1, i]) for i in range(3)], -1)
        for i in range(n): x = np.linspace(i, i+.62, 4)*L_[-1]/n; v, f = tube(pt(x), .0012, 5); parts.append((v, f, 1))
    # the keeper in front, over the ring
    i0 = int(np.argmin(V[:, 3, 2])); 
    E = [at(s, h) for s, h in ((-w-.004, -.004), (-w-.004, .014), (-w*.5, .0175), (w*.5, .0175), (w+.004, .014), (w+.004, -.004))]; ids = [(i0+i) % m for i in (-3, -2, -1, 0, 1, 2, 3)]
    kv = np.array([[e[i] for e in E] for i in ids]); kn = len(E); kf = [(i*kn+j, i*kn+(j+1) % kn, i*kn+kn+(j+1) % kn, i*kn+kn+j) for i in range(len(ids)-1) for j in range(kn)]+[tuple(range(kn))[::-1], tuple((len(ids)-1)*kn+j for j in range(kn))]; parts.append((kv.reshape(-1, 3), kf, 0))
    V, F, I = join(parts); o = mesh('collar', V, F, [cm, st], index=I); sharp(o, 50); G['bound'].append((o, V, 'collar'))
    # ring and tag, seen round from the side
    front = at(-w*.4, .012)[i0]; c = front+A(0, -.007, -.016); metal = studio.material('metal', '#a5a2a8', .28, Metallic=.85); G['tagpivot'] = c+A(0, -.004, -.024)
    a = np.linspace(0, 2*math.pi, 41); ringp = lambda c, r, x=0.: np.stack([a*0+c[0]+x*np.cos(a), c[1]+r*np.cos(a), c[2]+r*np.sin(a)], 1); parts = [(*tube(ringp(c, .0265), .0046, 10, A(1, 0, 0)), 0)]
    o = mesh('ring', *join(parts)[:2], metal); G['bound'].append((o, join(parts)[0], 'ring'))
    c2 = c+A(0, .001, -.030); c3 = c2+A(0, .002, -.042); b = np.arange(40)*2*math.pi/40; tv = []; prof = [(.0, .0035), (.80, .0035), (.86, .0050), (.95, .0050), (1., .0030), (1., -.0030), (.95, -.0050), (.86, -.0050), (.80, -.0035), (.0, -.0035)]
    for q, x in prof: tv += [(c3[0]+x, c3[1]+.0285*q*math.cos(u), c3[2]+.0365*q*math.sin(u)) for u in b]
    tf = [(i*40+(k_+1) % 40, i*40+k_, i*40+40+k_, i*40+40+(k_+1) % 40) for i in range(len(prof)-1) for k_ in range(40)]; parts = [(np.array(tv), tf, 0), (*tube(ringp(c2, .0125), .0030, 8, A(1, 0, 0)), 0)]
    for z, l in ((.012, .012), (.004, .017), (-.004, .015), (-.012, .010)):
        for x in (.0038, -.0038): parts.append((*box((c3[0]+x, c3[1], c3[2]+z), (.0014, 2*l, .0028), .0003), 1))
    V, F, I = join(parts); G['rigid'].append((mesh('tag', V, F, [studio.material('silver', '#aaa7ae', .34, Metallic=.65), studio.material('engraving', '#6a676e', .5, Metallic=.4)], index=I), 'tag'))

def pads():
    m = studio.material('pad', '#6d625f', .62)
    for b, j in (('fpaw', 'fpaw'), ('hpaw', 'hpaw')):
        x, y, _ = J[j]
        def f(P):
            q = P-A(x, y, .0062); d = ell(q, (0, .030, 0), (.030, .023, .007)); d = smin(d, ell(q, (-.024, .044, 0), (.016, .017, .006)), .016); d = smin(d, ell(q, (.024, .044, 0), (.016, .017, .006)), .016); d = smin(d, ell(q, (0, .014, 0), (.019, .014, .007)), .012)
            for dx, dy, rx, ry in ((-.048, -.012, .0125, .0170), (-.0185, -.040, .0140, .0190), (.0185, -.040, .0140, .0190), (.048, -.012, .0125, .0170)): d = np.minimum(d, ell(q, (dx, dy, 0), (rx, ry, .0055)))
            return d
        V, Q = surface(f, (x-.075, y-.08, -.012), (x+.075, y+.075, .022), .0035); r = Rings(Q, len(V))
        for _ in range(2): V = V+.5*(r.mean(V)-V)
        V[:, 2] = np.maximum(V[:, 2], .0031)
        for s, sg in (('L', 1), ('R', -1)): G['bound'].append((mesh('pads', V*A(sg, 1, 1), Q[:, ::sg], m), V*A(sg, 1, 1), 'paw'))

BROW = np.array([(-.099, .903), (-.111, .915), (-.127, .919), (-.143, .911), (-.158, .894), (-.172, .872)])*A(-1, 1)
def brow_curve():
    p = _spline(BROW, 6); o = np.stack([p[:, 0], p[:, 0]*0-.2, p[:, 1]], 1); y = -.2-ray(on_head, o, np.tile(A(0, -1, 0), (len(p), 1)), .4); return np.stack([p[:, 0], y, p[:, 1]], 1), np.interp(np.linspace(0, 1, len(p)), [0, .08, .35, .8, 1], [.0050, .0100, .0115, .0072, .0015])
def brow_near(P):
    """How much a point of the face belongs to a brow (0-1)."""
    c, r = brow_curve(); Q = np.abs(P)*A(1, 0, 0)+P*A(0, 1, 1); d = np.linalg.norm(Q[:, None]-c[None], axis=2); i = d.argmin(1); return smooth(1.15, .55, d[np.arange(len(Q)), i]/r[i])
def brows():
    rng = np.random.default_rng(5); c, r = brow_curve(); n = 620; T = unit(np.gradient(c, axis=0)); N = unit(c-A(0, -.240, .800)); X = unit(np.cross(T, N)); H = []; K = []
    i = rng.integers(0, len(c)-3, n); v = rng.uniform(-1, 1, n)*.80; o = c[i]+X[i]*(v*r[i])[:, None]+N[i]*.0015; l = rng.uniform(.012, .022, n)*np.interp(i, [0, 6, len(c)], [.8, 1, .7]); d = unit(T[i]+X[i]*(-.35*v+rng.normal(0, .06, n))[:, None])
    for t in (0, .35, .7, 1.): H.append(o+(d*t)*l[:, None]+N[i]*(.0058*math.sin(math.pi*(.15+.6*t)))+(T[np.minimum(i+4, len(c)-1)]-T[i])*(t*t*.5*l)[:, None])
    H = np.stack(H, 1); C = A(*(.34, .335, .32))*rng.uniform(.88, 1.14, n)[:, None]
    for sg in (1, -1):
        o = hair('brow', H*A(sg, 1, 1), C, np.array([.0010, .0011, .0008, .0002])*HAIRY, G['furmat']); o.data.attributes['nrm'].data.foreach_set('vector', (N[i]*A(sg, 1, 1)).astype(np.float32).ravel()); G['rigid'].append((o, 'head'))

# ------------------------------------------------------------------ colour and fur
def paint(V, N):
    """Colour of the skin at points, and how long the fur is there (0: bare)."""
    Q = V.copy(); Q[:, 0] = np.abs(Q[:, 0]); n = N.copy(); n[:, 0] *= np.where(V[:, 0] < 0, -1, 1); C = np.tile(A(*WHITE), (len(V), 1)); y, z = V[:, 1], V[:, 2]
    L = np.full(len(V), .0110); hd = smooth(.012, -.004, head(V, Q)); L = L*(1-hd)+.0100*hd; muz = smooth(-.36, -.46, y)*hd; L -= .0035*muz; L = np.where((z < .10) & (tail(V) > .02), .0055, L); L = np.where((z < .24) & (z >= .10) & (hd == 0), .012, L); L = np.where(tail(V) < .004, .012, L)
    d, j = ear_near(Q); u, v = EAR[2][j], EAR[3][j]; ear = (d < .024) & (u > .04); L = np.where(ear, .0085, L); inner = ear & ((n*EAR[1][j]).sum(1)*EARSIDE > .15)
    pk = inner*smooth(.05, .15, v)*smooth(1.0, .90, v)*smooth(.93, .82, u); C = C*(1-pk[:, None])+A(*PINK)*pk[:, None]; L = np.where(pk > .4, 0, L); L = np.where(ear & (smooth(.35, .42, u)*smooth(.62, .5, u) > .3) & ~inner, .0125, L)
    mm = mouth_field(Q); cr = smooth(.005, -.005, crease_field(Q))*.85; C = C*(1-cr[:, None])+A(.20, .175, .16)*cr[:, None]; mk = smooth(.0050, .0015, mm); C = C*(1-mk[:, None])+(A(.10, .060, .055)+(A(*RED)-A(.10, .060, .055))*smooth(-.408, -.432, y)[:, None]+A(.22, .18, .17)*smooth(.080, .110, Q[:, 0])[:, None])*mk[:, None]; L = np.where(mm < .006, 0, L)
    lo = smooth(.36, .20, z)*smooth(.10, .02, y)*.13; C = C*(1-lo[:, None])
    nn = nose_near(V); C = np.where((nn < -.004)[:, None], A(.012, .012, .013), C); b = brow_near(V)*.75; C = C*(1-b[:, None])+A(.34, .335, .32)*b[:, None]
    e = eye_at(Q)[1]; L = np.where((e < 1.03) & (hd > .5), 0, np.where((e < 1.35) & (hd > .5), np.minimum(L, .0055), L))
    s = (V-COLLAR['c'])@COLLAR['n']; r = np.linalg.norm(V-COLLAR['c']-s[:, None]*COLLAR['n'], axis=1); L = np.where((np.abs(s) < COLLAR['w']+.003) & (r < .24), 0, L); L = np.where((s > COLLAR['w']) & (s < COLLAR['w']+.02) & (r < .24), np.minimum(L, .010), L)
    L = np.where(z < .0062, 0, L); L = np.where((nose_near(V) < .005), 0, L)
    return C, L
def nose_near(P): return smin(ell(P, (0, -.572, .711), (.0665, .050, .034), -14), ell(P, (0, -.571, .678), (.050, .043, .036)), .035)
WHITE, PINK, RED = (.722, .713, .692), (.70, .36, .54), (.24, .040, .036); EARSIDE = -1; BOUNCE = .150
def flow(V, N):
    """Which way the fur lies in the standing pose."""
    Q = V.copy(); Q[:, 0] = np.abs(Q[:, 0]); D = np.tile(A(0, 1, -.45), (len(V), 1)); sg = np.where(V[:, 0] < 0, -1, 1)
    hd = smooth(.02, -.004, head(V, Q))[:, None]; bk = smooth(-.28, -.12, V[:, 1])[:, None]; H = unit(V-A(0, -.60, .70))*(1-bk)+A(0, .5, -1)*bk; D = D*(1-hd)+(H+A(0, .15, .10)*(1-bk))*hd; re = smooth(.36, .46, V[:, 1])[:, None]*(1-hd); D = D*(1-re)+A(0, .3, -1)*re
    a, b = legs(Q); lg = (np.minimum(a, b) < .006)[:, None]*smooth(.36, .24, V[:, 2])[:, None]; D = D*(1-lg)+A(0, .15, -1)*lg
    T = TAILP[:, :3]; t = tail(V) < .006; i = np.argmin(((V[:, None]-T[None])**2).sum(2), 1); tg = unit(np.gradient(T, axis=0)); D = np.where(t[:, None], tg[i], D)
    d, j = ear_near(Q); S = EAR[0].reshape(56, 36, 3); du = unit(np.gradient(S, axis=0)).reshape(-1, 3)[j]*np.stack([sg, sg*0+1, sg*0+1], 1); D = np.where(((d < .024) & (EAR[2][j] > .08))[:, None], du, D)
    w = np.stack([np.sin(23*V[:, 2]+17*V[:, 1]+a_) + np.sin(41*V[:, 1]-31*V[:, 0]+2*a_) for a_ in (0, 1.7, 3.1)], 1); D = unit(D)+.06*w
    return unit(D-(D*N).sum(1, keepdims=True)*N)

def strokes(rng):
    """Fine light and dark strokes along the lie of the fur: noise on the vertices, drawn out along it."""
    V, N, r = G['V'], G['N'], G['rings']; D = flow(V, N); a, b = np.concatenate([r.a, r.b]), np.concatenate([r.b, r.a]); c = (unit(V[b]-V[a])*D[a]).sum(1); o = np.lexsort((c, a)); a, b = a[o], b[o]
    first = np.searchsorted(a, np.arange(len(V))); last = np.searchsorted(a, np.arange(len(V)), side='right')-1; to, fro = b[last], b[first]; x = rng.normal(0, 1, len(V))
    for _ in range(14): x = (x+x[to]+x[fro])/3
    x -= r.mean(r.mean(r.mean(x)))[:, 0]*.6; return np.clip(x/x.std(), -2, 2)
def fur(count, rng, radius):
    V, Q, N = G['V'], G['Q'], G['N']; ar = .5*np.linalg.norm(np.cross(V[Q[:, 2]]-V[Q[:, 0]], V[Q[:, 3]]-V[Q[:, 1]]), axis=1); C, L = G['C'], G['L']
    dens = ar*(L[Q].min(1) > 0)*(1+1.0*(V[Q[:, 0], 2] > .55)); f = rng.choice(len(Q), count, p=dens/dens.sum()); a, b = rng.random(count), rng.random(count)
    G['fi'] = Q[f]; G['fw'] = np.stack([(1-a)*(1-b), a*(1-b), a*b, (1-a)*b], 1); mix = lambda X: (X[G['fi']]*G['fw'][..., None]).sum(1)
    n = unit(mix(N)); D = unit(mix(flow(V, N))+rng.normal(0, .07, (count, 3))); ln = mix(L[:, None])[:, 0]*rng.uniform(.7, 1.15, count); lift = rng.uniform(.04, .14, count)+.30*mix(LOOSE(V)[:, None])[:, 0]*rng.random(count)
    t = np.array([0, .4, .75, 1.]); H = np.zeros((count, 4, 3)); d0 = unit(D+n*lift[:, None])
    for k, q in enumerate(t): H[:, k] = ln[:, None]*(d0*q+(D*.2-n*.09)*q*q)
    H += n[:, None]*.0002; G['fh'] = H; G['fn'] = unit(n+rng.normal(0, 1, (count, 3))*.05); G['fc'] = mix(C)*(1+.032*mix(strokes(rng)[:, None])+rng.uniform(-.015, .015, count)[:, None])
    return hair('fur', H+mix(V)[:, None], G['fc'], radius*np.array([1, .95, .7, .2])[None]*rng.uniform(.85, 1.15, count)[:, None], G['furmat'])
def LOOSE(V):
    """Where single hairs stand off a little: ear tops, breast, elbows."""
    Q = np.abs(V)*A(1, 0, 0)+V*A(0, 1, 1); return smooth(.97, 1.02, V[:, 2])+smooth(.07, .03, np.linalg.norm(Q-A(.14, -.035, .27), axis=1))+smooth(.10, .05, np.linalg.norm(V-A(0, -.27, .38), axis=1))
def shade(X):
    """How open every vertex lies in this pose (1: free, less in folds, between the legs, under the chin)."""
    from mathutils.bvhtree import BVHTree
    Q = G['Q']; N = normals(X, Q); t = BVHTree.FromPolygons(X.tolist(), Q.tolist()); k = 10; i = np.arange(k)+.5; z = np.sqrt(1-i/k); p = i*2.399963; S = np.stack([np.sqrt(1-z*z)*np.cos(p), np.sqrt(1-z*z)*np.sin(p), z], 1)
    a = unit(np.cross(N, np.where(np.abs(N[:, 2:]) < .9, A(0, 0, 1), A(1, 0, 0)))); b = np.cross(N, a); h = np.random.default_rng(1).random(len(X))*6.28; a, b = a*np.cos(h)[:, None]+b*np.sin(h)[:, None], b*np.cos(h)[:, None]-a*np.sin(h)[:, None]
    o = (X+N*.004).tolist(); s = np.zeros(len(X)); ray_ = t.ray_cast
    for u, v, w in S:
        D = (a*u+b*v+N*w).tolist(); s += [0 if (d := ray_(p_, q, REACH)[3]) is None else 1-.5*d/REACH for p_, q in zip(o, D)]
    s = s[:, None]/k
    for _ in range(4): s = G['rings'].mean(s)
    return 1-SHADE*np.clip(s[:, 0], 0, .8)*np.where(G['C'][:, 1] > .6*G['C'][:, 0], 1, 0)
REACH, SHADE, HAIRY = .30, .55, 1.
def hair(name, P, col, R, mat):
    n, k = P.shape[:2]; h = bpy.data.hair_curves.new(name); h.add_curves([k]*n); h.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel()); a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.broadcast_to(R, (n, k)).astype(np.float32).ravel())
    c = h.attributes.new('col', 'FLOAT_COLOR', 'CURVE'); c.data.foreach_set('color', np.concatenate([col, np.ones((n, 1))], 1).astype(np.float32).ravel()); h.attributes.new('nrm', 'FLOAT_VECTOR', 'CURVE'); h.materials.append(mat); o = bpy.data.objects.new(name, h); bpy.context.collection.objects.link(o); o.visible_shadow = False; return o
def coat(name, hairy):
    m = studio.material(name, '#ffffff', .9); N, L, b = nodes(m); a = N.new('ShaderNodeAttribute'); a.attribute_name = 'col'; L.new(a.outputs['Color'], b.inputs['Base Color']); b.inputs['Specular IOR Level'].default_value = .15
    # light thrown back from the bright ground on everything that faces down
    ge = N.new('ShaderNodeNewGeometry'); dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = (0, 0, -1); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.75; mr.inputs[4].default_value = BOUNCE
    under = N.new('ShaderNodeMapRange'); under.inputs[1].default_value = .6; under.inputs[4].default_value = .13; L.new(dt.outputs['Value'], under.inputs[0])
    sx = N.new('ShaderNodeSeparateXYZ'); sq = N.new('ShaderNodeMath'); sq.operation = 'MULTIPLY'; L.new(sx.outputs[0], sq.inputs[0]); L.new(sx.outputs[0], sq.inputs[1]); ma = N.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = .085
    L.new(sq.outputs[0], ma.inputs[0]); L.new(mr.outputs[0], ma.inputs[2]); ad = N.new('ShaderNodeMath'); L.new(ma.outputs[0], ad.inputs[0]); L.new(under.outputs[0], ad.inputs[1]); L.new(ge.outputs['Normal'], sx.inputs[0])
    L.new(dt.outputs['Value'], mr.inputs[0]); L.new(ad.outputs[0], b.inputs['Emission Strength']); L.new(a.outputs['Color'], b.inputs['Emission Color']); L.new(ge.outputs['Normal'], dt.inputs[0])
    if hairy:
        n = N.new('ShaderNodeAttribute'); n.attribute_name = 'nrm'; t = N.new('ShaderNodeVectorTransform'); t.vector_type = 'NORMAL'; t.convert_from = 'OBJECT'; t.convert_to = 'WORLD'; L.new(n.outputs['Vector'], t.inputs[0]); L.new(t.outputs[0], b.inputs['Normal']); L.new(t.outputs[0], dt.inputs[0]); L.new(t.outputs[0], sx.inputs[0])
    return m

def tuft():
    rng = np.random.default_rng(8); H = []
    for x, y, l, dx, dy, m, w in ((-.040, -.262, .036, .050, -.004, 90, .013), (-.008, -.258, .016, .056, .004, 70, .012), (-.052, -.255, .012, .034, .010, 50, .010), (.010, -.250, .008, .052, .014, 40, .010)):
        for _ in range(m):
            o = A(x, y, 0)+rng.normal(0, 1, 3)*A(w, .011, 0); o[2] = ray(on_head, A([*o[:2], .8]), A([0, 0, 1]), .4)[0]+.795; f = rng.uniform(.75, 1.05); e = A(x+dx*f, y+dy*f, ray(on_head, A([x+dx*f, y+dy*f, .8]), A([0, 0, 1]), .4)[0]+.8+l*f*f)+rng.normal(0, .0020, 3); t = np.linspace(0, 1, 6)[:, None]
            c = o*.45+e*.55+A(-.10*dx, 0, l*.18+.004); H.append((1-t)**2*o+2*t*(1-t)*c+t*t*e)
    H = np.array(H); o = hair('tuft', H, np.tile(A(*WHITE)*1.04, (len(H), 1)), np.array([.0011, .0012, .0011, .0009, .0006, .0002])*HAIRY, G['furmat']); n = unit(H[:, 3]-A(0, -.240, .80)); o.data.attributes['nrm'].data.foreach_set('vector', n.astype(np.float32).ravel()); G['rigid'].append((o, 'head'))

def build(quality):
    global HAIRY
    small = 'cells' in sys.argv or 'run' in sys.argv; HAIRY = 1.6 if small else 1.; G['h'] = .0075 if quality == 'draft' else .0052; V, Q = skin_mesh(G['h']); V[:, 2] = np.maximum(V[:, 2], .0036); G.update(V=V, Q=Q, N=normals(V, Q), rigid=[], bound=[]); r = G['rings'] = Rings(Q, len(V)); W = weights(V)
    for _ in range(14): W = r.mean(W)
    G['W'] = W; sc = bpy.context.scene; sc.cycles_curves.shape = 'RIBBONS'; sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2
    G['C'], G['L'] = paint(V, G['N']); G['furmat'] = coat('fur', True); o = G['skin'] = mesh('skin', V, Q, coat('skin', False)); c = o.data.attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([G['C'], np.ones((len(V), 1))], 1).astype(np.float32).ravel())
    eyes(); nose(); frame(); collar(); pads(); brows(); tuft()
    rng = np.random.default_rng(3); G['fur'] = fur(40000 if small else 90000 if quality == 'draft' else 230000, rng, .0016 if small else .0010 if quality == 'draft' else .00068)
    def at(P):
        near = np.nonzero(np.all((V > P.min(0)-.06) & (V < P.max(0)+.06), axis=1))[0]; X = V[near]; q = lambda p: near[np.argpartition(((p[:, None]-X[None])**2).sum(2), 6, axis=1)[:, :6]]
        return W[np.concatenate([q(P[k:k+200]) for k in range(0, len(P), 200)])].mean(1)
    bpy.app.handlers.render_pre.append(turn_frame)
    G['front'] = at(G['tagpivot'][None]+A(0, .02, .02))[0]
    for i, (o, P, how) in enumerate(G['bound']):
        # the collar's edges move with its middle line, so that the band keeps its width; the ring stays round
        w = np.tile(G['front'], (len(P), 1)) if how == 'ring' else at(P-((P-COLLAR['c'])@COLLAR['n'])[:, None]*COLLAR['n']) if how == 'collar' else at(P); G['bound'][i] = (o, P, w)
def bend(T):
    """The skin moved by the bones; folds and pinches at the joints are smoothed out, the shape's own detail is laid back on."""
    V, W = G['V'], G['W']; S = (W@T.reshape(len(BONES), 16)).reshape(-1, 4, 4); X = np.einsum('nij,nj->ni', S, np.concatenate([V, np.ones((len(V), 1))], 1))[:, :3]
    if np.allclose(T, np.eye(4)): return X, S
    n = int(45*(.0075/G['h'])**2); soft = lambda Y: [Y := G['rings'].mean(Y) for _ in range(n)][-1]
    if 'detail' not in G: G['detail'] = V-soft(V)
    U, _, Vt = np.linalg.svd(S[:, :3, :3]); return soft(X)+np.einsum('nij,nj->ni', U@Vt, G['detail']), S
def pose(phase):
    M = skeleton(phase); T = np.stack([M[b] for b in BONES]); V, Q, W = G['V'], G['Q'], G['W']; one = lambda P: np.concatenate([P, np.ones((len(P), 1))], 1)
    M['tag'] = np.tensordot(G['front'], T, 1)@M['tag']
    X, S = bend(T); me = G['skin'].data; me.vertices.foreach_set('co', X.astype(np.float32).ravel()); me.update()
    sh = shade(X); me.attributes['col'].data.foreach_set('color', np.concatenate([G['C']*sh[:, None], np.ones((len(V), 1))], 1).astype(np.float32).ravel())
    fi, fw = G['fi'], G['fw']; R = np.einsum('nk,nkij->nij', fw, S[:, :3, :3][fi]); R /= np.maximum(np.cbrt(np.abs(np.linalg.det(R)))[:, None, None], .5); root = (X[fi]*fw[..., None]).sum(1)
    h = G['fur'].data; h.attributes['col'].data.foreach_set('color', np.concatenate([G['fc']*(sh[fi]*fw).sum(1)[:, None], np.ones((len(fi), 1))], 1).astype(np.float32).ravel()); h.attributes['position'].data.foreach_set('vector', (root[:, None]+np.einsum('nij,nkj->nki', R, G['fh'])).astype(np.float32).ravel())
    h.attributes['nrm'].data.foreach_set('vector', unit(np.einsum('nij,nj->ni', R, G['fn'])).astype(np.float32).ravel()); h.update_tag()
    G['still'] = phase is None; G['frame'] = M['frame']
    for o, b in G['rigid']: o.matrix_basis = Matrix(M[b].tolist())
    for o, P, w in G['bound']: o.data.vertices.foreach_set('co', np.einsum('nij,nj->ni', (w@T.reshape(len(BONES), 16)).reshape(-1, 4, 4), one(P))[:, :3].astype(np.float32).ravel()); o.data.update()
BITE = A(0, -.490, .600)
def turn_frame(scene, *_):
    """The framed chart turns a little to the viewer when seen from the side, as in the reference picture (which cheats the same way);
    from behind it turns its brown back to him instead, so that it is never a mere edge."""
    # standing, the pads are hidden in the paws unless the camera looks from below
    for o, _, how in G['bound']:
        if o.name.startswith('pads'): o.location[2] = .010 if G['still'] and scene.camera.matrix_world.col[2][2] > -.3 else 0
    for o, b in G['rigid']:
        if b != 'frame': continue
        d = (o.parent.matrix_world.to_3x3().inverted() if o.parent else Matrix.Identity(3))@scene.camera.matrix_world.col[2].to_3d(); n = math.hypot(d[0], d[1]); a = 0 if n < .3 else d[0]/n*float(1.8*smooth(-.70, -.05, -d[1]/n)-.8)
        o.matrix_basis = Matrix((G['frame']@about(BITE, rot((0, 0, 1), a*(15 if G['still'] else 17)), (0, -.004*abs(a), -.006*abs(a)))).tolist())
if __name__ == '__main__': studio.main(build, pose)
