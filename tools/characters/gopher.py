"""The blue plush gopher: see studio.py for the interface. Faces -Y, stands on z=0, 1.0 high."""
import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector, Euler
from mathutils.kdtree import KDTree
import studio

RIG = {}            # name -> empty that pose() moves
rng = np.random.default_rng(7)
SHADOW = float(os.environ.get('SHADOW', '.13'))
NOFUR = bool(os.environ.get('NOFUR'))
SMALL = 'cells' in sys.argv or 'run' in sys.argv      # sprites: deeper blue and less pale edge, so that they stand out from the map

# ---------------------------------------------------------------- small helpers
def lin(h):
    c = np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)]); return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def smooth(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def unit(v): return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o); o.parent = parent; o.location = loc; RIG[name] = o; return o

def mesh(name, V, F, mat, parent):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); me.update()
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = parent; return o

def grid(nu, nv):
    """Faces of a closed tube of nv rings of nu points, plus its two poles (indices nu*nv and nu*nv+1)."""
    F = [(j*nu+i, j*nu+(i+1) % nu, (j+1)*nu+(i+1) % nu, (j+1)*nu+i) for j in range(nv-1) for i in range(nu)]
    F += [(nu*nv, (i+1) % nu, i) for i in range(nu)] + [(nu*nv+1, (nv-1)*nu+i, (nv-1)*nu+(i+1) % nu) for i in range(nu)]
    return F

def ball(name, c, r, mat, parent, nu=48, nv=32, f=None):
    t = np.linspace(0, 2*np.pi, nu, endpoint=False); p = np.pi*(np.arange(nv)+1)/(nv+1)
    U = np.array([(np.sin(b)*np.cos(a), np.sin(b)*np.sin(a), -np.cos(b)) for b in p for a in t]+[(0, 0, -1), (0, 0, 1)])
    V = U*np.array(r); V = f(V) if f else V
    return mesh(name, V+np.array(c), grid(nu, nv), mat, parent)

def blob(name, parts, mat, parent, voxel=.006, smoothing=6):
    """One soft body out of overlapping ellipsoids: parts = [(centre, radii, euler)]."""
    VV, FF = [], []
    for c, r, *e in parts:
        nu, nv = 28, 18; t = np.linspace(0, 2*np.pi, nu, endpoint=False); p = np.pi*(np.arange(nv)+1)/(nv+1)
        U = np.array([(np.sin(b)*np.cos(a), np.sin(b)*np.sin(a), -np.cos(b)) for b in p for a in t]+[(0, 0, -1), (0, 0, 1)])*np.array(r)
        if e: U = U @ np.array(Euler(e[0]).to_matrix()).T
        n = sum(len(v) for v in VV); VV.append(U+np.array(c)); FF += [tuple(i+n for i in f) for f in grid(nu, nv)]
    o = mesh(name, np.concatenate(VV), FF, mat, parent)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smoothing
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    if not me.materials: me.materials.append(mat)
    return o

def surface(o):
    """Triangles of an object's mesh with corner normals: (P[t,3,3], N[t,3,3], area)."""
    me = o.data; me.calc_loop_triangles(); n = len(me.vertices)
    co = np.empty(n*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.empty(n*3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
    t = np.empty(len(me.loop_triangles)*3, int); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    P, N = co[t], no[t]; return P, N, np.linalg.norm(np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0]), axis=1)/2

# ---------------------------------------------------------------- fur
def fur_material():
    m = bpy.data.materials.new('fur'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    def nd(t, **k):
        n = N.new(t); [setattr(n, a, v) for a, v in k.items()]; return n
    col = nd('ShaderNodeAttribute', attribute_name='col'); nrm = nd('ShaderNodeAttribute', attribute_name='nrm'); hi = nd('ShaderNodeHairInfo')
    vt = nd('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD'); L.new(nrm.outputs['Vector'], vt.inputs[0])
    g = nd('ShaderNodeNewGeometry'); s1 = nd('ShaderNodeVectorMath', operation='SCALE'); s1.inputs['Scale'].default_value = .18; L.new(g.outputs['Normal'], s1.inputs[0])
    ad = nd('ShaderNodeVectorMath', operation='ADD'); L.new(vt.outputs[0], ad.inputs[0]); L.new(s1.outputs[0], ad.inputs[1])
    no = nd('ShaderNodeVectorMath', operation='NORMALIZE'); L.new(ad.outputs[0], no.inputs[0]); L.new(no.outputs[0], b.inputs['Normal'])
    # roots deeper and bluer, tips lighter; seen edge-on the plush gets the pale, soft edge of the reference
    ramp = nd('ShaderNodeMapRange', data_type='FLOAT_VECTOR'); L.new(hi.outputs['Intercept'], ramp.inputs['Vector'])
    for i in ramp.inputs:
        if i.type == 'VECTOR' and i.name == 'To Min': i.default_value = (.90, .95, .975)
        if i.type == 'VECTOR' and i.name == 'To Max': i.default_value = (1.05, 1.04, 1.03)
    mul = nd('ShaderNodeVectorMath', operation='MULTIPLY'); L.new(col.outputs['Color'], mul.inputs[0]); L.new(ramp.outputs['Vector'], mul.inputs[1])
    lw = nd('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5; L.new(vt.outputs[0], lw.inputs['Normal'])
    pw = nd('ShaderNodeMath', operation='POWER'); L.new(lw.outputs['Facing'], pw.inputs[0]); pw.inputs[1].default_value = 2.2
    am = nd('ShaderNodeMath', operation='MULTIPLY'); L.new(pw.outputs[0], am.inputs[0]); am.inputs[1].default_value = .10 if SMALL else .27
    ae = nd('ShaderNodeMath', operation='MULTIPLY'); L.new(am.outputs[0], ae.inputs[0]); L.new(col.outputs['Alpha'], ae.inputs[1])
    pale = nd('ShaderNodeMix', data_type='RGBA'); L.new(ae.outputs[0], pale.inputs['Factor']); L.new(mul.outputs[0], pale.inputs[6]); pale.inputs[7].default_value = (.47, .73, .86, 1)
    ne = nd('ShaderNodeMath', operation='MULTIPLY'); L.new(ae.outputs[0], ne.inputs[0]); ne.inputs[1].default_value = -1      # a negative alpha darkens the edge instead: the contact shadow under the body
    dark = nd('ShaderNodeMix', data_type='RGBA'); L.new(ne.outputs[0], dark.inputs['Factor']); L.new(pale.outputs[2], dark.inputs[6]); dark.inputs[7].default_value = (.050, .17, .27, 1)
    last = dark
    if not SMALL:      # paint that depends on where one looks from, as the reference has it: the crown pale from the front only, a blue rim round the belly from below
        xyz = nd('ShaderNodeSeparateXYZ'); L.new(g.outputs['Incoming'], xyz.inputs[0]); nz = nd('ShaderNodeSeparateXYZ'); L.new(nrm.outputs['Vector'], nz.inputs[0])
        def rng_(src, a, b_, lo=0, hi=1):
            n = nd('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); L.new(src, n.inputs['Value'])
            for k, v in (('From Min', a), ('From Max', b_), ('To Min', lo), ('To Max', hi)): n.inputs[k].default_value = v
            return n.outputs[0]
        def mul_(a, b_): n = nd('ShaderNodeMath', operation='MULTIPLY'); L.new(a, n.inputs[0]); L.new(b_, n.inputs[1]); return n.outputs[0]
        notfront = rng_(xyz.outputs['Y'], -.9, -.3); up = rng_(nz.outputs['Z'], .3, .8); k = mul_(notfront, up); inv = nd('ShaderNodeMath', operation='MULTIPLY_ADD'); L.new(k, inv.inputs[0]); inv.inputs[1].default_value = -.6; inv.inputs[2].default_value = 1
        L.new(mul_(ae.outputs[0], inv.outputs[0]), pale.inputs['Factor'])
        rim = nd('ShaderNodeMix', data_type='RGBA'); L.new(mul_(mul_(rng_(xyz.outputs['Z'], -.6, -.9), rng_(lw.outputs['Facing'], .62, .85)), rng_(col.outputs['Alpha'], .8, 1.2)), rim.inputs['Factor']); L.new(dark.outputs[2], rim.inputs[6]); rim.inputs[7].default_value = (.10, .37, .57, 1); last = rim
    L.new(last.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .55; b.inputs['Specular IOR Level'].default_value = .12
    return m

def fur(name, o, count, length, color, mat, parent, flow, keep=None, lay=.98, clump=.5, per=26, radius=.0011, jitter=.08, wave=.10, swirl=.35, vary=.08, tuft=.045, edge=.3, avoid=(), tangent=True, wild=0, calm=None):
    """Hair curves on the surface of o. length/color/flow/keep are functions of (P, N) arrays; flow gives a direction the hair lies in."""
    if NOFUR: return
    P3, N3, A = surface(o); n = int(count)
    t = rng.choice(len(A), n, p=A/A.sum()); u = np.sqrt(rng.random(n)); v = rng.random(n); w = np.stack([1-u, u*(1-v), u*v], 1)[..., None]
    P = (P3[t]*w).sum(1); N = unit((N3[t]*w).sum(1))
    if keep is not None: k = rng.random(n) < keep(P, N); P, N = P[k], N[k]; n = len(P)
    L = length(P, N)*(1+np.clip(rng.normal(0, .2, n), -.5, .45)); L *= np.where(rng.random(n) < wild, 1.35, 1); F = unit(flow(P, N))+swirl*noise3(P); F = unit(F-N*(F*N).sum(1, keepdims=True)) if tangent else unit(F)
    # clumps: every hair leans to the guide hair next to it
    m = max(1, n//per); kd = KDTree(m)
    for i in range(m): kd.insert(P[i], i)
    kd.balance(); g = np.array([kd.find(p)[1] for p in P])
    J = rng.normal(0, 1, (n, 3)); cj = rng.normal(0, 1, (m, 3))[g]; J = J*jitter+cj*jitter*.9
    side = np.cross(N, F); ph = (rng.random(m)*6.28)[g]+rng.normal(0, .4, n); cl = clump*np.clip(rng.normal(1, .4, m), 0, 1.7)[g][:, None]
    K = 6; T = np.linspace(0, 1, K); C = np.empty((n, K, 3)); C[:, 0] = P-N*.002
    for k in range(1, K):
        a = lay*(.72+.5*T[k]); d = unit(N*(1-a)+F*a+J*(.4+.8*T[k])+side*(wave*np.sin(ph+T[k]*4.5))[:, None]*3); C[:, k] = C[:, k-1]+d*(L/(K-1))[:, None]
    G = C[:m][g]
    for k in range(1, K): c = cl*T[k]**1.3; C[:, k] = C[:, k]*(1-c)+(G[:, k]+(P-P[:m][g])*.25)*c
    ok = np.ones(n, bool)
    for ey in avoid: ok &= (eyedist(C, ey) > .985).all(1)      # what would end deep in an eye goes
    for ey in avoid:       # keeps the hair out of the eyes
        q = inball(C, ey); e = np.linalg.norm(q, axis=2, keepdims=True); C = np.where(e < 1, onball(q/np.maximum(e, 1e-6), ey), C)
    Rd = np.outer(1+rng.normal(0, .15, n), radius*np.array([1, 1.05, 1, .8, .5, .12]))
    c = color(C[:, 3], N)*(1+(rng.normal(0, vary, (n, 1))+rng.normal(0, tuft, (m, 1))[g])*(1 if calm is None else 1-calm(P)[:, None])); c = np.concatenate([np.clip(c, 0, 1.5), (edge(P, N) if callable(edge) else np.full(n, edge))[:, None]], 1)
    # only some of the hairs cast shadows: light then sinks into the plush as it does into real, bright fur
    cast = rng.random(n) < SHADOW
    for part, k in (('a', cast & ok), ('b', ~cast & ok)):
        h = bpy.data.hair_curves.new(name+part); h.add_curves([K]*int(k.sum())); h.points.foreach_set('position', C[k].reshape(-1).astype('f'))
        ra = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', Rd[k].reshape(-1).astype('f'))
        h.attributes.new('col', 'FLOAT_COLOR', 'CURVE').data.foreach_set('color', c[k].reshape(-1).astype('f'))
        h.attributes.new('nrm', 'FLOAT_VECTOR', 'CURVE').data.foreach_set('vector', N[k].reshape(-1).astype('f'))
        h.materials.append(mat); ob = bpy.data.objects.new(name+part, h); bpy.context.collection.objects.link(ob); ob.parent = parent; ob.visible_shadow = part == 'a'

# ---------------------------------------------------------------- the body: outlines measured in the reference (fur included)
FUR = .014
_w = [(1, 0), (.991, .12), (.974, .165), (.953, .2), (.926, .235), (.898, .258), (.863, .277), (.833, .287), (.777, .297), (.72, .306), (.695, .309), (.665, .306),
      (.609, .3), (.57, .298), (.52, .3), (.46, .306), (.4, .315), (.35, .322), (.3, .326), (.26, .327), (.219, .325), (.19, .321), (.163, .315), (.135, .304), (.107, .291), (.079, .27), (.051, .235), (.03, .185), (.012, .1), (.007, 0)]
_f = [(1, 0), (.972, .145), (.945, .194), (.917, .226), (.889, .247), (.854, .262), (.808, .272), (.762, .277), (.704, .28), (.612, .289), (.557, .29), (.529, .285), (.473, .283),
      (.418, .29), (.363, .3), (.279, .305), (.224, .295), (.169, .275), (.113, .236), (.085, .21), (.058, .178), (.03, .13), (.012, .07), (.007, 0)]
_b = [(1, 0), (.972, .136), (.945, .18), (.917, .212), (.889, .229), (.861, .247), (.834, .259), (.806, .27), (.75, .279), (.667, .279), (.612, .27), (.501, .266), (.473, .27),
      (.418, .284), (.363, .293), (.307, .3), (.252, .298), (.196, .283), (.141, .262), (.113, .2425), (.085, .219), (.058, .18), (.03, .135), (.012, .07), (.007, 0)]
def _profile(tab):
    z, r = np.array(tab[::-1]).T; Z = np.linspace(z[0], z[-1], 400); S = np.interp(Z, z, r*r)   # r squared is smooth at the poles
    k = np.hanning(25); k /= k.sum(); S2 = np.convolve(np.pad(S, 12, mode='reflect', reflect_type='odd'), k, 'valid'); return Z, np.sqrt(np.maximum(S2, 0))
_b = [(z, r+.017*math.exp(-((z-.52)/.13)**2)) for z, r in _b]; _W, _F, _B = _profile(_w), _profile(_f), _profile(_b)

EYE = [((s*.1465, -.197, .776), (.110, .107, .1135), s*.31) for s in (-1, 1)]      # centre, radii, shear: the outer side leans back, so that the pupil looks outwards and shows from the side
def inball(P, e):
    """Position in the unit ball of eye e."""
    q = P-np.array(e[0]); q[..., 1] -= e[2]*q[..., 0]; return q/np.array(e[1])
def onball(q, e): q = q*np.array(e[1]); q[..., 1] += e[2]*q[..., 0]; return q+np.array(e[0])
def eyedist(P, e): return np.linalg.norm(inball(P, e), axis=-1)
MOUTH = (0, .606, .062, .034)     # x, z and half sizes
def mouth(P): return ((P[:, 0]-MOUTH[0])/MOUTH[2])**2+((P[:, 2]-MOUTH[1]-3*P[:, 0]**2)/MOUTH[3])**2+(P[:, 1] > -.1)*9

BASE = .017
def body_point(t, z):
    """Skin point at angle t (0 = +x, pi/2 = back) and relative height 0..1; the outline shrunk by the fur's depth."""
    zo = .007+z*.993; w, f, b = [np.interp(zo, *q) for q in (_W, _F, _B)]
    c, s = np.cos(t), np.sin(t); e = 2/2.15; cc, ss = np.sign(c)*np.abs(c)**e, np.sign(s)*np.abs(s)**e
    ym, d = (b-f)/2, (b+f)/2; k = 1-FUR/np.maximum(w, .05); k2 = 1-FUR/np.maximum(d, .05)
    return np.stack([w*k*cc, ym+d*k2*ss, BASE+z*(1-BASE-.02)], -1)

def make_body(mat, parent):
    nu, nv = 160, 150; t = np.linspace(0, 2*np.pi, nu, endpoint=False); z = (1-np.cos(np.pi*(np.arange(nv)+1)/(nv+1)))/2
    TT, ZZ = np.meshgrid(t, z); V = body_point(TT.ravel(), ZZ.ravel()); V = np.concatenate([V, [(0, 0, BASE), (0, 0, .98)]])
    m = mouth(V); V[:, 1] += .035*(1-smooth(.25, 1.0, m))      # the open mouth
    g = -.198-.112*np.sqrt(np.clip(1-((V[:, 2]-.789)/.1145)**2, 0, 1))+.013      # the bridge between the eyes stands as far out as they do: from the side one eye hides the other
    g = np.where((V[:, 1] < 0) & (V[:, 2] > .76), np.minimum(V[:, 1], np.maximum(g, -.275)), V[:, 1]); V[:, 1] += (g-V[:, 1])*np.exp(-(V[:, 0]/.060)**4)*smooth(.755, .81, V[:, 2])*(1-smooth(.865, .91, V[:, 2]))
    V[:, 2] += .006*np.exp(-((V[:, 1]-SEAM-.006)/.016)**2)*smooth(.86, .93, V[:, 2])      # the seam from ear to ear is a soft ridge
    for ey in EYE:          # the plush swells a little round the eyes and holds them
        q = inball(V, ey); e = np.linalg.norm(q, axis=1); V = V+unit(V-np.array([0, 0, .55]))*(.012*np.exp(-((e-1.08)/.13)**2)*smooth(-.35, .25, q[:, 2]))[:, None]
    o = mesh('skin', V, grid(nu, nv), mat, parent)
    a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c = blue(V, None); c = np.where((m < 1.05)[:, None], lin('#5a4350'), c)
    a.data.foreach_set('color', np.concatenate([c, np.ones((len(V), 1))], 1).reshape(-1).astype('f')); return o

# ---------------------------------------------------------------- colours of the fur
_d = np.array([.62, .84, .95]) if SMALL else 1
BLUE, DEEP, BELLY = lin('#94c6db')*_d, lin('#5aa3c3')*_d, lin('#b2d3e3')*(np.array([.9, .97, 1]) if SMALL else 1)
_k = rng.normal(0, 1, (10, 3))*9; _p = rng.random(10)*6.28
def noise3(P): return np.stack([np.sin(P @ (_k[i:i+3].T*2.2)+_p[i:i+3]).mean(1) for i in (0, 3, 6)], 1)
def patches(P): return np.sin(P @ _k.T+_p).mean(1)*2.2      # soft cloudy variation
def belly(P):
    x, y, z = P.T; q = (np.abs(x)/.247)**2.3+(np.abs(z-.257)/.220)**2.3+(y > -.02)*9
    under = np.maximum(np.abs(x)/np.interp(y, [-.2, -.146, -.085, -.03, .096], [.2, .22, .18, .115, .09]), 1+(y-.09)*9)+(z > .12)*9
    return 1-smooth(.86, 1.10, np.minimum(q, under))
SEAM = .055        # y of the seam that runs over the head from ear to ear
def footdist(P, sx): a = math.radians(22)*sx; x, y = P[:, 0]-sx*.222, P[:, 1]+.045; return np.hypot((x*math.cos(a)+y*math.sin(a))/.062, (y*math.cos(a)-x*math.sin(a))/.105)
def blue(P, N):
    k = np.clip(.45+.5*patches(P), 0, 1)[:, None]; c = BLUE*(1-k)+DEEP*k; b = belly(P)[:, None]; c = c*(1-b)+BELLY*(1-k*.10)*(1+(smooth(.26, .12, P[:, 2])*smooth(.03, .07, P[:, 2])*1.35)[:, None]*np.array([.12, .20, .24]))*b
    for sx in (-1, 1): c = c*(1+np.exp(-(np.linalg.norm((P-np.array([sx*.25, -.12, .64]))*np.array([1, 1, 1.]), axis=1)/.15)**3)[:, None]*np.array([.50, .34, .24])*(.5 if SMALL else 1.1 if sx > 0 else .2)*(1-b))      # lighter cheeks; most on the side that the studio's key light does not reach
    for sx in (-1, 1): c = c*(1-.22*np.exp(-(np.linalg.norm(P-np.array([sx*.245, .055, .87]), axis=1)/.072)**4)*(1-smooth(.05, .09, P[:, 1])))[:, None]
    seam = np.exp(-(P[:, 0]/.006)**2)*(np.abs(P[:, 1]) > .1)*(P[:, 2] < .95)*np.where(P[:, 1] > 0, .5, 1-.75*(P[:, 2] > .55)); c = c*(1-.22*seam)[:, None]
    c = c*(1-.34*np.exp(-((P[:, 1]-SEAM+.006)/.007)**2)*smooth(.86, .9, P[:, 2]))[:, None]
    for ey in EYE: c = c*(1-.34*np.exp(-((eyedist(P, ey)-1)/.09)**2))[:, None]      # a soft shade round the eyes and the muzzle
    c = c*(1-.30*np.exp(-(np.linalg.norm((P-np.array([0, -.27, .663]))/np.array([.096, .09, .05]), axis=1)/1.12)**6))[:, None]
    if not SMALL:
        d = np.hypot((P[:, 1]+.002)/.088, (P[:, 2]-.497)/.080); c = c*(1-.24*np.exp(-((d-1.02)/.13)**2)*smooth(-.1, .5, (P[:, 2]-.497)/.08)*smooth(.2, .25, np.abs(P[:, 0])))[:, None]      # and over the sleeves
    if N is None: return c
    up, y = smooth(.35, 1, N[:, 2]), P[:, 1]
    c = c*(1-(up*smooth(-.26, -.18, y)*(1-smooth(-.12, .03, y)))[:, None]*np.array([.58, .32, .22])*smooth(.5, .9, N[:, 2])[:, None])      # deep blue on the forehead
    c = c*(1+(up*smooth(SEAM-.03, SEAM+.02, y))[:, None]*np.array([.75, .30, .15]))      # and pale behind the seam
    w = smooth(.12, .24, np.abs(P[:, 0]))[:, None]*b*(smooth(.1, .5, np.abs(N[:, 0])))[:, None]; c = c*(1+w*np.where(P[:, :1] > 0, np.array([.22, .16, .12]), np.array([-.2, -.23, -.24])))      # evens out the two sides of the belly
    for sx in (-1, 1):      # a ring of lighter fluff round each foot
        d = footdist(P, sx); c = c*(1+(np.exp(-((d-1.25)/.22)**2)*smooth(.15, .5, -N[:, 2])*(1-b[:, 0]))[:, None]*np.array([.7, .45, .32]))
    u = smooth(.45, .95, -N[:, 2])[:, None]; return c*(1+smooth(.2, 1, N[:, 1])[:, None]*np.array([.42, .30, .26]))*(1+u*(np.array([.36, .44, .44])*b+np.array([.05, .22, .30])*(1-b)))      # the underside gets light back from the floor
def body_edge(P, N):
    """How pale the fur gets where it bends away (see fur_material): soft on the front of the crown, little round the eyes and behind; below 0 it gets dark, under the body."""
    e = 1.5+1.2*smooth(.1, .9, N[:, 2])*(1-smooth(-.06, .06, P[:, 1]))*(1 if SMALL else 1.8)-.9*smooth(.2, .8, N[:, 2])*smooth(-.02, .08, P[:, 1])
    for ey in EYE: e = e*(1-.75*(1-smooth(1.05, 1.5, eyedist(P, ey))))
    return e-(6-3.5*smooth(-.05, .08, P[:, 1]))*smooth(.3, .7, -N[:, 2])

def body_flow(P, N):
    down = np.array([0, 0, -1.])*np.ones_like(P); c = np.array([0, -.29, .70]); r = P-c; d = np.linalg.norm(r, axis=1)
    a = unit(r); k = np.exp(-(d/.33)**2)[:, None]*(P[:, 1] < .06)[:, None]
    back = np.array([0, 1., -.25])*np.ones_like(P); s = smooth(.55, .8, P[:, 2])[:, None]
    f = down*(1-s)+back*s; u = smooth(.5, .8, -N[:, 2])[:, None]; f = f*(1-u)+np.array([0, 1., 0])*u; f = f*(1-k)+a*k*1.6; f[:, 0] += .35*np.sin(P[:, 0]*14)*(P[:, 2] < .6)*.4+.25*patches(P*1.7)+.9*np.sign(P[:, 0])*np.exp(-(P[:, 0]/.035)**2)*(P[:, 1] > .1); return f      # parted at the seam behind
def body_length(P, N):
    L = (.036 if SMALL else .043)*np.ones(len(P)); L *= 1-.30*smooth(.80, .97, P[:, 2])
    for ey in EYE: L *= .45+.55*smooth(1, 1.5, eyedist(P, ey))
    L *= .4+.6*smooth(.10, .17, np.linalg.norm((P-np.array([0, -.28, .64]))*np.array([1, 1, 1.25]), axis=1)); 
    for sx in (-1, 1): L *= .7+.3*smooth(.05, .10, np.linalg.norm(P-np.array([sx*.25, .05, .905]), axis=1))
    return L

# ---------------------------------------------------------------- build
def build(quality):
    fine = quality == 'final'; small = SMALL      # sprites need fewer, thicker hairs
    q, rad = (.5, 1.4) if fine and small else (1, 1) if fine else (.4, 1.6)
    s = bpy.context.scene; s.cycles.use_denoising = not os.environ.get('RAW'); s.cycles_curves.shape = 'RIBBONS'; s.cycles_curves.subdivisions = 2
    s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 2; s.cycles.transmission_bounces = 0; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    for o in s.objects:      # one soft window mirrored in the eyes, not three
        if o.type == 'LIGHT': o.visible_glossy = o.data.energy > 150
    M = studio.material; hair = fur_material()
    skin = M('skin', '#ffffff', .9); nt = skin.node_tree; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'col'; nt.links.new(a.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    white = M('eye', (.52, .52, .515), .5, Specular_IOR_Level=.2, Coat_Weight=1., Coat_Roughness=.22, Emission_Strength=.31); white.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, .99, 1)
    black = M('pupil', '#070708', .25, Specular_IOR_Level=.25)
    spark = M('spark', '#ffffff', .4, Emission_Strength=.55); spark.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
    nose = M('nose', '#8a585e', .3, Coat_Weight=.35, Coat_Roughness=.2); tooth = M('tooth', '#f3f1ec', .3, Coat_Weight=.3)
    PLUM = lin('#5a4350')
    HAND, FOOT, PEACH = lin('#e4c2aa'), lin('#d6b39a'), lin('#dbc2b6')
    rig = empty('rig'); B = empty('body', rig)
    # body
    b = make_body(skin, B)
    free = lambda P, N: (mouth(P) > 1.0)*np.min([eyedist(P, ey) > .97 for ey in EYE], axis=0)*1.
    fur('body-fur', b, 640000*q, body_length, blue, hair, B, body_flow, radius=.00075*rad, clump=.34, per=22, edge=body_edge, avoid=EYE, keep=free, calm=lambda P: .55*belly(P))
    if not small: fur('halo', b, 110000*q, lambda P, N: body_length(P, N)*.85, lambda P, N: blue(P, N)*1.08, hair, B, body_flow, radius=.00035*rad, lay=.80, clump=.1, edge=lambda P, N: 1.5*body_edge(P, N), avoid=EYE, keep=free)      # a few fine, pale hairs stand out further: a soft edge
    # eyes: ball, pupil and highlight are caps of slightly larger balls
    for i, (c, r, sh) in enumerate(EYE):
        sx = -1 if i == 0 else 1; E = empty('eye'+'RL'[i], B, c); o = c; c = (0, 0, 0)      # turns, so that the runner can look ahead
        ball('eye', o, r, white, B, 64, 48, lambda V, sh=sh: V+np.outer(sh*V[:, 0], [0, 1, 0]))
        def cap(name, dx, dz, rr, lift, mat):
            n, k = 40, 8; V = [(0, 0)]+[(rr*(j+1)/k*math.cos(6.28318*a/n), rr*(j+1)/k*math.sin(6.28318*a/n)) for j in range(k) for a in range(n)]
            R = np.array(r)*lift; W = []
            for x, z in V: X, Z = x+dx, z+dz; W.append((c[0]+X, c[1]-(.0018 if name == 'spark' else .0015*(1-(x*x+z*z)/rr**2))-R[1]*math.sqrt(max(0, 1-(X/R[0])**2-(Z/R[2])**2))+sh*X, c[2]+Z))
            W += [(x, y+.006, z) for x, y, z in W[-n:]]
            F = [(0, 1+a, 1+(a+1) % n) for a in range(n)]+[(1+j*n+a, 1+(j+1)*n+a, 1+(j+1)*n+(a+1) % n, 1+j*n+(a+1) % n) for j in range(k) for a in range(n)]
            mesh(name, W, F, mat, E)
        cap('pupil', -sx*.004, .005, .0365, 1.003, black); cap('spark', -sx*.004-.0135, .0215, .0105, 1.003, spark)
    # muzzle, nose, teeth
    mz = blob('muzzle', [((-.042, -.262, .663), (.050, .062, .041)), ((.042, -.262, .663), (.050, .062, .041)), ((0, -.262, .682), (.070, .058, .040)), ((0, -.258, .660), (.04, .056, .035))], skin, B, .005, 4)
    peach = lambda P, N: PEACH*(1-.55*np.exp(-(P[:, 0]/.0038)**2)*(P[:, 2] < .684))[:, None]
    tint(mz, peach); fur('muzzle-fur', mz, 26000*q, lambda P, N: .0068*np.ones(len(P)), peach, hair, B, lambda P, N: P-np.array([0, -.29, .69]), radius=.0009*rad, lay=.6, clump=.1, per=6, jitter=.25, wave=0, swirl=.2, vary=.07)
    ball('nose', (0, -.320, .702), (.038, .022, .0255), nose, B, f=lambda V: V*np.array([1, 1, 1])*(1+.0*V))
    for sx in (-1, 1):
        def box(V): e = np.sign(V)*np.abs(V/np.array([.0185, .008, .036]))**.45*np.array([.0185, .008, .036]); e[:, 0] = (e[:, 0]+sx*.0185)*(1+.14*e[:, 2]/.036)-sx*.0185; return e
        ball('tooth', (sx*.0176, -.291, .616), (.0185, .008, .036), tooth, B, f=box)
    # ears: a cup with a dark hollow
    for sx, side in ((-1, 'R'), (1, 'L')):
        piv = np.array([sx*.234, .055, .862]); E = empty('ear'+side, B, piv); c = np.array([sx*.024, .008, .032])  # the cup looks forward and a little outward (pose)
        hx, hz = c[0]-sx*.008, c[2]-.004      # the hollow sits towards the head
        def dip(x, z): return np.exp(-(((x-hx)/.034)**2+((z-hz)/.037)**2)**1.5)
        def cup(V, c=c): d = dip(V[:, 0]+c[0], V[:, 2]+c[2]); V = V.copy(); V[:, 1] += np.where(V[:, 1] < 0, d*.052, 0); return V
        e = ball('ear', c, (.053, .041, .053), skin, E, 128, 96, cup)
        hollow = lambda P, c=c, dip=dip: dip(P[:, 0], P[:, 2])*(1-smooth(c[1], c[1]+.02, P[:, 1]))
        ink = blue_at(piv)
        def ear(P, N, h=hollow, ink=ink): k = smooth(.25, .60, h(P))[:, None]; return ink(P, N)*(1.12+.16*smooth(-.2, .7, N[:, 1])+.10*smooth(0, .8, N[:, 2]))[:, None]*(1-k)+PLUM*(.6+.5*smooth(.6, .95, h(P))[:, None])*k
        tint(e, ear)
        fur('ear-fur', e, 46000*q, lambda P, N, h=hollow: .026*(1-.8*smooth(.03, .35, h(P))), ear, hair, E,
            lambda P, N, sx=sx: unit(P-np.array([-sx*.02, .012, -.04]))+np.array([0, .55, 0]), lay=.93, swirl=.1, edge=lambda P, N, h=hollow: 1.6*(1-smooth(.1, .4, h(P))), radius=.0008*rad, jitter=.05, clump=.15, per=12)
    # arms: a short sleeve with a tan hand; hang along -z from the shoulder
    for sx, side in ((-1, 'R'), (1, 'L')):
        A_ = empty('arm'+side, B)
        sl = blob('sleeve', [((-sx*.016, .012, .012), (.038, .074, .050)), ((sx*.004, .006, -.028), (.050, .073, .056)), ((sx*.004, 0, -.066), (.049, .061, .038))], skin, A_)
        tint(sl, blue_at((sx*.3, 0, .5)))
        fur('sleeve-fur', sl, 60000*q, lambda P, N: .028*np.ones(len(P)), blue_at((sx*.3, 0, .5)), hair, A_, lambda P, N, sx=sx: unit(P-np.array([-sx*.075, .012, .05])), radius=.0008*rad, edge=1.5, clump=.2, per=12)      # combed from the shoulder outwards
        hd = blob('hand', [((0, 0, -.118), (.039, .051, .048))]+[((sx*.006, y, z), (.031, .0245, .044)) for y, z in ((-.026, -.133), (0, -.141), (.026, -.133))]+[((-sx*.020, -.024, -.130), (.023, .025, .037))], skin, A_, .0035, 2)
        # three fingers side by side, the thumb in front of them on the inner side: thin dark lines where they meet
        def lines(P, N, sx=sx): return np.maximum(np.maximum(line(P[:, 1]+.0135, .0026), line(P[:, 1]-.0135, .0026))*smooth(-.128, -.150, P[:, 2])*(sx*P[:, 0] > -.012), .8*line(sx*P[:, 0]+.0045+9*(P[:, 2]+.165)**2, .0026)*smooth(-.122, -.142, P[:, 2])*(P[:, 1] < -.012))
        groove(hd, lines, .003)
        tan = lambda P, N, lines=lines: HAND*(1-.58*lines(P, N))[:, None]; tint(hd, tan)
        fur('hand-fur', hd, 48000*q, lambda P, N: .0080*(1-.4*lines(P, N)), tan, hair, A_, lambda P, N: np.array([0, 0, -1.])*np.ones_like(P), radius=.0007*rad, lay=.72, clump=.12, per=8, jitter=.16, wave=0, swirl=.3, vary=.07, tuft=.04)
    # legs: a furry stub (hidden in the body when standing) and a flat foot
    for sx, side in ((-1, 'R'), (1, 'L')):
        G = empty('leg'+side, rig)
        st = blob('stub', [((0, 0, 0), (.094, .098, .075)), ((0, 0, -.06), (.066, .070, .06))], skin, G)
        tint(st, blue_at((sx*.2, .1, .1))); fur('stub-fur', st, 30000*q, lambda P, N: .026*np.ones(len(P)), blue_at((sx*.2, .1, .1)), hair, G, lambda P, N: np.array([0, 0, -1.])*np.ones_like(P), radius=.0012*rad, edge=1.4)
        T = empty('foot'+side, rig)
        ft = blob('foot', [((0, .014, .018), (.050, .088, .030)), ((0, .012, .036), (.042, .068, .025))]+[((x*sx, y, .024), (.0265, .058, .033)) for x, y in ((-.030, -.042), (0, -.056), (.031, -.018))], skin, T, .0035, 2)      # the outer toe sits further back
        # the toes: long lines over the top and the front, short ones on the sole
        def lines(P, N): return np.maximum(line(P[:, 0]-.0155, .0030), line(P[:, 0]+.0155, .0030))*np.where(N[:, 2] > -.5, 1-smooth(-.035, -.005, P[:, 1]), 1-smooth(-.075, -.055, P[:, 1]))
        flat(ft, .0035); groove(ft, lines, .008)
        sole = lambda P, N, lines=lines: FOOT*((1-.65*lines(P, N))*(1+.35*smooth(.4, 1, -N[:, 2])))[:, None]; tint(ft, sole)
        fur('foot-fur', ft, 80000*q, lambda P, N: .0080*(1-.4*lines(P, N)), sole, hair, T, lambda P, N: np.where(N[:, 2:] < -.5, np.array([0, 1., 0]), np.array([0, -1., -.3])), radius=.0007*rad, lay=.72, clump=.12, per=8, jitter=.16, wave=0, swirl=.3, vary=.07, tuft=.04)
    # tail: a brush that points out and up
    T = empty('tail', B, (0, .255, .145)); ax = np.array([0, .80, .60])
    tl = blob('tail', [((0, -.005, -.004), (.030, .036, .030)), ((0, .022, .016), (.029, .030, .028))], skin, T)
    brush = lambda P, N: blue_at((0, .3, .2))(P, N)*1.25; tint(tl, brush)
    fur('tail-fur', tl, 40000*q, lambda P, N: (.034+.026*smooth(-.1, .8, N @ ax))*rng.uniform(.6, 1.15, len(P)), brush, hair, T, lambda P, N: ax*1.5+unit(P-np.array([0, -.03, -.03]))*.8, lay=.95, radius=.0008*rad, tangent=False, edge=1.5, jitter=.09, clump=.45, per=40)

def tint(o, f):
    """Gives the skin under the fur the fur's own colour, so that no gap shows dark."""
    me = o.data; n = len(me.vertices); co = np.empty(n*3); me.vertices.foreach_get('co', co); no = np.empty(n*3); me.vertices.foreach_get('normal', no)
    me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.clip(f(co.reshape(-1, 3), no.reshape(-1, 3)), 0, 1), np.ones((n, 1))], 1).reshape(-1).astype('f'))
def line(d, w): return np.exp(-(d/w)**2)
def flat(o, z0):
    """A flat sole at z0, with a small round edge."""
    me = o.data; co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); z = co[2::3]; co[2::3] = z0+.004*np.log1p(np.exp(np.clip((z-z0)/.004, -30, 30))); me.vertices.foreach_set('co', co); me.update()
def groove(o, lines, depth):
    """Presses the lines into the surface."""
    me = o.data; n = len(me.vertices); co = np.empty(n*3); me.vertices.foreach_get('co', co); no = np.empty(n*3); me.vertices.foreach_get('normal', no)
    P, N = co.reshape(-1, 3), no.reshape(-1, 3); me.vertices.foreach_set('co', (P-N*(depth*lines(P, N))[:, None]).reshape(-1)); me.update()

def blue_at(o):
    o = np.array(o)
    def f(P, N): k = np.clip(.45+.5*patches(P+o), 0, 1)[:, None]; return (BLUE*(1-k)+DEEP*k)*(1.08+.18*smooth(.1, 1, N[:, 1]))[:, None]
    return f

# ---------------------------------------------------------------- pose
def put(name, M): RIG[name].matrix_parent_inverse = M; RIG[name].matrix_basis = Matrix()      # any affine matrix, shear too
def TR(x, y, z): return Matrix.Translation((x, y, z))
def R(axis, deg): return Matrix.Rotation(math.radians(deg), 4, axis)
def S(x, y, z): return Matrix.Diagonal((x, y, z, 1))
EAR = {'R': (-.234, .055, .862), 'L': (.234, .055, .862)}

def pose(phase):
    if phase is None:
        put('rig', Matrix()); put('body', Matrix())
        for sx, side in ((-1, 'R'), (1, 'L')):
            put('eye'+side, TR(*EYE[sx > 0][0])); put('ear'+side, TR(*EAR[side]) @ R('Z', sx*50) @ S(1.03, 1.03, 1.03))
            put('arm'+side, TR(sx*.262, .0, .512) @ R('Y', -sx*31) @ R('X', -25))
            put('leg'+side, TR(sx*.17, -.02, .17) @ S(.8, .8, .8)); put('foot'+side, TR(sx*.222, -.045, 0) @ R('Z', sx*22))
        put('tail', TR(0, .255, .145)); return
    # One stride = two steps. The right foot is on the ground from 0 to STANCE, the left half a stride later; between them both fly.
    w = 2*math.pi; p = phase % 1; c = lambda k, at: math.cos(w*k*(p-at)); mid = STANCE/2; fly = (STANCE+.5)/2
    sq = 1-.065*c(2, mid+.02); wide = 1/math.sqrt(sq)              # squashed on the ground, stretched in the air
    B = (TR(-.024*c(1, mid), 0, .134+.025*c(2, fly)) @ TR(0, 0, .12) @ R('Y', -7*c(1, mid+.03)) @ R('X', 9.5+2.5*c(2, fly+.1)) @ R('Z', -7*c(1, .02))
         @ S(wide, wide, sq) @ TR(0, 0, -.12))
    lag = Matrix(((1, 0, .045*c(1, mid+.16), 0), (0, 1, .035*c(2, fly+.2), 0), (0, 0, 1, 0), (0, 0, 0, 1)))        # the head follows a little late
    B = B @ TR(0, 0, .3) @ lag @ TR(0, 0, -.3); put('rig', Matrix()); put('body', B)
    for sx, side, q in ((-1, 'R', p), (1, 'L', (p+.5) % 1)):
        y, z, pitch = step(q); h = -.075 if pitch > 0 else .075; F = TR(sx*.192, y-.02, z) @ R('Z', sx*13) @ TR(0, h, 0) @ R('X', pitch) @ TR(0, -h, 0); put('foot'+side, F)
        hip, ank = B @ Vector((sx*.165, 0, .15)), F @ Vector((0, .035, .035)); d = hip-ank; n = d.length
        turn = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(); put('leg'+side, Matrix.Translation(hip) @ turn @ S(1, 1, n/.128))
        a = math.cos(w*(q-.02)); put('arm'+side, TR(sx*.272, -.01, .525) @ R('Y', -sx*(40+6*c(2, fly+.12))) @ R('X', -17+62*a))
        put('eye'+side, TR(*EYE[sx > 0][0]) @ R('X', -10-2*c(2, fly)))        # looks ahead although the body leans
        put('ear'+side, TR(*EAR[side]) @ R('Z', sx*35) @ R('X', -10-13*c(2, fly+.22)) @ R('Y', 7*c(1, mid+.25)) @ S(1.03, 1.03, 1.03))
    put('tail', TR(0, .255, .147) @ R('Z', 20*c(1, mid+.22)) @ R('X', 8+20*c(2, fly+.24)) @ S(1.05, 1.05, 1.05))

STANCE, STEP, LIFT = .36, .200, .078
def step(q):
    """The foot's path relative to the body: (y, height, pitch; toes down is positive) at phase q of its own stride."""
    if q < STANCE:
        u = q/STANCE; return -STEP+2*STEP*u, .010*smooth(.6, .85, u)*(1-smooth(.9, 1, u)), -22*(1-smooth(0, .22, u))+48*smooth(.6, 1, u)
    u = (q-STANCE)/(1-STANCE); e = u-math.sin(2*math.pi*u)/(2*math.pi)*.8       # keeps going back for a moment, then swings through
    y = STEP-2*STEP*e+.03*math.sin(math.pi*min(1, u*2.2))*(u < .4545); z = LIFT*math.sin(math.pi*u**.75)**.9 if 0 < u < 1 else 0
    return y, z, 48+22*math.sin(math.pi*min(1, u/.5))*(u < .5)-70*smooth(.25, .92, u)

if __name__ == '__main__': studio.main(build, pose)
