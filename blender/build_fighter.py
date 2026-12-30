# Builds the fighter (original design) and exports public/models/fighter.glb
# Run: blender -b --python blender/build_fighter.py
import bpy, math, os, sys, random, traceback
from mathutils import Vector, Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'models', 'fighter.glb')
LOG = os.path.join(HERE, 'fighter.log')

V = Vector
# Heroic build: 7 heads tall, belt at 57% of the height, neck 80% as wide as the jaw.
# The head is modelled at full size around HEAD0, then scaled by HEAD (FIT in src/fighter/hair.js) and moved to the head bone.
HEAD, HEAD0, HAND, FOOT = .90, V((0, .005, 1.56)), 1.17, 1.12
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- skeleton
A = V((.7071, 0, -.7071))
SH = V((.196, .005, 1.452)); EL = SH + A * .285; WR = EL + A * .26
BONES = {  # name: (parent, position)
    'hips': (None, V((0, 0, 1.02))), 'spine': ('hips', V((0, 0, 1.14))),
    'chest': ('spine', V((0, .005, 1.28))), 'neck': ('chest', V((0, .020, 1.51))),
    'head': ('neck', V((0, -.004, 1.612))),
}
for s, sx in (('L', 1), ('R', -1)):
    m = lambda v: V((v.x * sx, v.y, v.z))
    BONES['armU_' + s] = ('chest', m(SH)); BONES['armL_' + s] = ('armU_' + s, m(EL)); BONES['hand_' + s] = ('armL_' + s, m(WR))
    BONES['legU_' + s] = ('hips', m(V((.098, 0, .99)))); BONES['legL_' + s] = ('legU_' + s, m(V((.112, -.005, .545)))); BONES['foot_' + s] = ('legL_' + s, m(V((.119, .012, .10))))
for i in range(5):
    BONES[f'scarf{i}'] = ('chest' if i == 0 else f'scarf{i-1}', V((.05, .112 + i * .15, 1.500 - i * .035)))

mats = {}
def mat(name):
    if name not in mats:
        mats[name] = bpy.data.materials.new(name)
    return mats[name]

objs = []
def make(name, verts, faces, weights, material, uvs=None, smooth=True):
    """weights: per vertex dict bone->w"""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(mat(material))
    me.validate(); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if uvs:
        l = me.uv_layers.new(name='UVMap')
        for lp in me.loops: l.data[lp.index].uv = uvs[lp.vertex_index]
    groups = {}
    for i, w in enumerate(weights):
        for b, x in w.items():
            if x <= 0: continue
            if b not in groups: groups[b] = ob.vertex_groups.new(name=b)
            groups[b].add([i], x, 'REPLACE')
    objs.append(ob)
    return ob

def cr(a, b, c, d, t):  # catmull-rom
    return .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
def mixw(a, b, t):
    r = {}
    for k in set(a) | set(b): r[k] = a.get(k, 0) * (1 - t) + b.get(k, 0) * t
    return r

def loft(name, keys, material, seg=20, sub=4, xaxis=V((1, 0, 0)), power=2.0, arc=None, thick=0, mirror=False, shape=None, cap=True, flat=False):
    """keys: (center, rx, ry, weights). ring plane is perpendicular to path. arc=(a0,a1) makes an open shell. flat keeps every ring horizontal"""
    n = len(keys); rings = []
    for i in range(n - 1):
        k = [keys[max(i - 1, 0)], keys[i], keys[i + 1], keys[min(i + 2, n - 1)]]
        for j in range(sub):
            t = j / sub
            rings.append((cr(k[0][0], k[1][0], k[2][0], k[3][0], t), max(.0005, cr(k[0][1], k[1][1], k[2][1], k[3][1], t)),
                          max(.0005, cr(k[0][2], k[1][2], k[2][2], k[3][2], t)), mixw(k[1][3], k[2][3], t)))
    rings.append(keys[-1][:4])
    verts, wts, faces = [], [], []
    a0, a1 = arc if arc else (0, 2 * math.pi)
    cols = seg + 1 if arc else seg
    for i, (c, rx, ry, w) in enumerate(rings):
        t = rings[min(i + 1, len(rings) - 1)][0] - rings[max(i - 1, 0)][0]; t = V((0, 0, 1)) if flat else t.normalized()
        x = (xaxis - t * xaxis.dot(t)).normalized(); y = t.cross(x)
        for s in range(cols):
            a = a0 + (a1 - a0) * s / seg
            ca, sa = math.cos(a), math.sin(a); e = 2 / power
            p = c + x * (rx * math.copysign(abs(ca) ** e, ca)) + y * (ry * math.copysign(abs(sa) ** e, sa))
            if shape: p = shape(p, i / (len(rings) - 1), a)
            verts.append(p); wts.append(w)
    for i in range(len(rings) - 1):
        for s in range(seg):
            s2 = (s + 1) % cols
            faces.append((i * cols + s, i * cols + s2, (i + 1) * cols + s2, (i + 1) * cols + s))
    if cap and not arc:
        for r, rev in ((0, True), (len(rings) - 1, False)):
            verts.append(rings[r][0].copy()); wts.append(rings[r][3]); ci = len(verts) - 1
            for s in range(seg):
                f = (r * cols + s, r * cols + (s + 1) % cols, ci)
                faces.append(f[::-1] if rev else f)
    ob = make(name, verts, faces, wts, material)
    if thick:
        m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = thick; m.offset = 1
    return ob

def side(w, s): return {k.replace('_*', '_' + s): v for k, v in w.items()}
def both(fn):
    for s, sx in (('L', 1), ('R', -1)): fn(s, lambda x, y, z: V((x * sx, y, z)), sx)

# ---------------------------------------------------------------- torso
H, S, C = {'hips': 1}, {'spine': 1}, {'chest': 1}
HS = {'hips': .5, 'spine': .5}; SC = {'spine': .5, 'chest': .5}
def pecs(p, t, a):
    f = min(1, max(0, -p.y / .11))
    if 1.31 < p.z < 1.48 and p.y < 0:  # two slabs, flat below, with a groove between
        k = math.sin(((p.z - 1.31) / .17) ** .7 * math.pi)
        cx = abs(abs(p.x) - .078) / .080
        p.y -= .022 * k * max(0, 1 - cx ** 3) * f
    if 1.12 < p.z < 1.31 and p.y < 0:  # abs groove
        p.y += .007 * max(0, 1 - abs(p.x) / .02)
    return p
loft('shirt', [(V((0, -.002, 1.06)), .128, .098, HS), (V((0, -.004, 1.14)), .124, .092, S),
               (V((0, -.002, 1.22)), .146, .103, SC), (V((0, .002, 1.33)), .188, .122, C), (V((0, .006, 1.41)), .200, .122, C),
               (V((0, .014, 1.475)), .165, .098, C), (V((0, .020, 1.515)), .095, .070, {'chest': .7, 'neck': .3})], 'shirt', seg=32, shape=pecs)
# neck flares into the trapezius
CN, NH = {'chest': .5, 'neck': .5}, {'neck': .5, 'head': .5}
loft('neck', [(V((0, .034, 1.462)), .160, .074, C), (V((0, .032, 1.505)), .122, .072, C), (V((0, .028, 1.540)), .086, .068, {'chest': .7, 'neck': .3}), (V((0, .022, 1.572)), .069, .065, {'neck': 1}),
              (V((0, .012, 1.615)), .064, .064, NH), (V((0, .006, 1.68)), .064, .064, {'head': 1})], 'skin', seg=28, flat=True)

# open sleeveless jacket: arc shell leaving a gap at the front (front is -Y => angle -pi/2 in loft frame)
G = .50
jk = [(V((0, .004, 1.115)), .160, .130, HS), (V((0, .0, 1.165)), .156, .122, S), (V((0, .0, 1.24)), .178, .134, SC),
      (V((0, .003, 1.33)), .208, .150, C), (V((0, .006, 1.405)), .220, .150, C), (V((0, .012, 1.452)), .200, .130, C), (V((0, .016, 1.484)), .158, .116, C)]
def jshape(p, t, a):
    return p
loft('jacket', jk, 'jacket', seg=36, arc=(-math.pi / 2 + G, 1.5 * math.pi - G), thick=.012)
for zc in (1.115,):
    loft('jhem', [(V((0, .004, zc - .012)), .166, .136, HS), (V((0, .003, zc + .02)), .162, .131, HS)], 'trim', seg=36, sub=1, arc=(-math.pi / 2 + G, 1.5 * math.pi - G), thick=.012)
# lapel strips
def lapel(s, P, sx):
    vs = []; ang = -math.pi / 2 + (G if sx > 0 else -G)
    keys = [(V((k[0].x + k[1] * 1.03 * math.cos(ang), k[0].y + k[2] * 1.04 * math.sin(ang) - .004, k[0].z)), .016, .010, k[3]) for k in jk]
    loft('lapel' + s, keys, 'trim', seg=10, sub=3)
both(lapel)
# shoulder caps (layered pads)
def pad(s, P, sx):
    w = {'chest': .45, 'armU_' + s: .55}; w2 = {'armU_' + s: 1}
    # near the neck the rings stand upright (first radius = height), past the joint they lie flat
    loft('pad' + s, [(P(.108, .014, 1.476), .022, .048, C), (P(.150, .010, 1.466), .040, .074, {'chest': .8, 'armU_' + s: .2}), (P(.198, .006, 1.446), .070, .091, w), (P(.240, .005, 1.414), .083, .092, w2), (P(.268, .005, 1.386), .086, .090, w2)], 'jacket', seg=24, cap=False)
    loft('padtrim' + s, [(P(.262, .005, 1.393), .088, .092, w2), (P(.277, .005, 1.374), .086, .090, w2)], 'trim', seg=24, sub=1, cap=True)
both(pad)
# emblem on back: ring + slash
def jacketback(x, z):
    a, b = next(p for p in zip(jk, jk[1:]) if p[0][0].z <= z <= p[1][0].z); t = (z - a[0].z) / (b[0].z - a[0].z); f = lambda i: a[i] + (b[i] - a[i]) * t
    return a[0].y + (b[0].y - a[0].y) * t + (f(2) + .016) * math.sqrt(1 - (x / f(1)) ** 2)
def ringpts(r0, r1, z, n=24):
    vs, fs = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for r in (r0, r1): vs.append(V((r * math.cos(a), jacketback(r * math.cos(a), z + r * math.sin(a)), z + r * math.sin(a))))
    for i in range(n):
        j = (i + 1) % n; fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return vs, fs
vs, fs = ringpts(.045, .066, 1.365); make('emblem', vs, fs, [C] * len(vs), 'trim')
# belt / sash
loft('belt', [(V((0, 0, 1.035)), .148, .118, H), (V((0, 0, 1.07)), .155, .126, H), (V((0, 0, 1.112)), .147, .117, HS)], 'sash', seg=28)
loft('knot', [(V((.05, -.132, 1.092)), .012, .012, H), (V((.055, -.148, 1.074)), .036, .029, H), (V((.06, -.140, 1.048)), .015, .015, H)], 'sash', seg=12)
for k, (dx, ln) in enumerate(((.035, .27), (.095, .21))):
    loft(f'belttail{k}', [(V((.058, -.140, 1.062)), .016, .008, H), (V((.058 + dx * .5, -.158, .975)), .028, .008, {'hips': .8, 'legU_L': .2}),
                          (V((.058 + dx, -.160, 1.062 - ln)), .036, .007, {'hips': .55, 'legU_L': .45})], 'sash', seg=8)

# ---------------------------------------------------------------- legs
loft('pelvis', [(V((0, .004, 1.075)), .142, .112, H), (V((0, .004, 1.02)), .150, .118, H), (V((0, .004, .965)), .115, .108, H), (V((0, .004, .925)), .045, .070, H)], 'pants', seg=28)
def leg(s, P, sx):
    U, L, F = {'legU_' + s: 1}, {'legL_' + s: 1}, {'foot_' + s: 1}; K = {'legU_' + s: .5, 'legL_' + s: .5}
    def folds(p, t, a):
        if .2 < t < .95: p += V((math.cos(a), math.sin(a), 0)) * .004 * math.sin(a * 5 + t * 14)
        return p
    loft('pants' + s, [(P(.070, .004, 1.060), .074, .102, {'hips': 1}), (P(.088, .004, .97), .106, .124, {'hips': .5, 'legU_' + s: .5}), (P(.104, .0, .85), .116, .126, U),
                       (P(.110, -.004, .69), .107, .114, U), (P(.113, -.006, .545), .095, .100, K), (P(.117, .006, .41), .107, .113, L), (P(.119, .012, .30), .112, .116, L), (P(.119, .013, .235), .074, .080, L)], 'pants', seg=24, shape=folds)
    loft('boot' + s, [(P(.119, .012, .265), .076, .080, L), (P(.119, .013, .20), .067, .073, L), (P(.119, .014, .125), .055, .063, {'legL_' + s: .6, 'foot_' + s: .4}), (P(.119, .012, .06), .052, .068, F)], 'boot', seg=20)
    loft('cuff' + s, [(P(.119, .012, .282), .069, .073, L), (P(.119, .012, .270), .085, .089, L), (P(.119, .013, .240), .083, .087, L), (P(.119, .013, .228), .068, .072, L)], 'trim', seg=20, sub=2)
    n0 = len(objs)
    loft('foot' + s, [(P(.105, .078, .045), .020, .024, F), (P(.105, .055, .050), .044, .046, F), (P(.106, .0, .055), .049, .052, F), (P(.109, -.07, .042), .054, .038, F), (P(.110, -.13, .032), .048, .027, F), (P(.108, -.170, .027), .020, .015, F)], 'boot', seg=18, power=2.5)
    loft('sole' + s, [(P(.105, .086, .010), .024, .010, F), (P(.105, .055, .010), .048, .012, F), (P(.108, -.05, .010), .056, .012, F), (P(.110, -.135, .010), .050, .012, F), (P(.108, -.178, .012), .020, .010, F)], 'trim', seg=14, power=3)
    for o in objs[n0:]:  # widen and lengthen around the ankle, sole stays on the ground
        for v in o.data.vertices: v.co.x = sx * (.119 + (abs(v.co.x) - .105) * FOOT); v.co.y = .012 + (v.co.y - .012) * FOOT
both(leg)

# ---------------------------------------------------------------- arms
def arm(s, P, sx):
    U, L, Hd = {'armU_' + s: 1}, {'armL_' + s: 1}, {'hand_' + s: 1}; E = {'armU_' + s: .5, 'armL_' + s: .5}
    def at(d, y=0): q = SH + A * d; return P(q.x, q.y + y, q.z)
    X = V((0, 1, 0))
    loft('armU' + s, [(at(-.03), .034, .038, {'chest': .6, 'armU_' + s: .4}), (at(.03), .066, .066, U), (at(.10, -.004), .075, .073, U), (at(.17, -.008), .073, .068, U), (at(.245), .055, .053, U),
                      (at(.285, .003), .052, .050, E), (at(.34, .002), .066, .061, L), (at(.41), .061, .056, L), (at(.51), .039, .036, L), (at(.555), .034, .031, Hd)], 'skin', seg=20, xaxis=X)
    loft('wrap' + s, [(at(.365), .065, .060, L), (at(.37), .073, .068, L), (at(.435), .066, .061, L), (at(.533), .046, .043, L), (at(.538), .037, .034, L)], 'wrap', seg=20, xaxis=X)
    for q in (.385, .523):
        r = .074 if q < .4 else .049
        loft(f'band{q}{s}', [(at(q - .010), r - .003, r - .008, L), (at(q), r + .002, r - .003, L), (at(q + .010), r - .003, r - .008, L)], 'trim', seg=20, sub=2, xaxis=X)
    n0 = len(objs)
    # hand frame: along = A, side = Y (finger spread; thumb to front = -Y), n = palm normal
    along = V((A.x * sx, 0, A.z)); n = V((-A.z * -1 * sx, 0, -A.x)); n = V((-.7071 * sx, 0, -.7071)); W = P(WR.x, WR.y, WR.z)
    def h(a, y, m): return W + along * a + V((0, y, 0)) + n * m
    # fist
    loft('fistpalm' + s, [(h(.0, 0, 0), .024, .021, Hd), (h(.03, 0, .0), .038, .028, Hd), (h(.07, 0, .004), .046, .034, Hd), (h(.10, 0, .008), .044, .030, Hd), (h(.112, 0, .010), .032, .018, Hd)], 'skin', seg=16, xaxis=X, power=2.8).name = 'FIST_a' + s
    for i in range(4):
        y = -.033 + i * .022
        r = .0135 - (i == 3) * .0015
        loft('f', [(h(.085, y, -.010), r * .8, r * .8, Hd), (h(.112, y, .004), r, r, Hd), (h(.112, y, .030), r, r, Hd), (h(.086, y, .042), r, r, Hd), (h(.065, y, .036), r * .6, r * .6, Hd)], 'skin', seg=8, sub=3, xaxis=X).name = f'FIST_f{i}{s}'
    loft('t', [(h(.03, -.036, .010), .012, .012, Hd), (h(.062, -.048, .028), .0145, .0145, Hd), (h(.088, -.030, .050), .013, .013, Hd), (h(.090, -.008, .054), .008, .008, Hd)], 'skin', seg=8, sub=3).name = 'FIST_t' + s
    # open hand
    loft('op', [(h(0, 0, 0), .024, .021, Hd), (h(.03, 0, 0), .036, .020, Hd), (h(.07, 0, 0), .042, .019, Hd), (h(.095, 0, .0), .038, .013, Hd)], 'skin', seg=16, xaxis=X, power=2.6).name = 'OPEN_a' + s
    for i in range(4):
        y0 = -.030 + i * .0205; sp = (i - 1.5) * .010; ln = (.075, .085, .078, .062)[i]
        loft('of', [(h(.080, y0, 0), .011, .011, Hd), (h(.080 + ln * .5, y0 + sp * .5, .004), .0112, .0112, Hd), (h(.080 + ln, y0 + sp, .014), .0065, .0065, Hd)], 'skin', seg=8, sub=3).name = f'OPEN_f{i}{s}'
    loft('ot', [(h(.022, -.028, .004), .013, .013, Hd), (h(.052, -.058, .014), .0125, .0125, Hd), (h(.082, -.074, .022), .007, .007, Hd)], 'skin', seg=8, sub=3).name = 'OPEN_t' + s
    for o in objs[n0:]:
        for v in o.data.vertices: v.co = W + (v.co - W) * HAND
both(arm)

# ---------------------------------------------------------------- scarf
SF = [{f'scarf{i}': 1} for i in range(5)]
def scarfwave(p, t, a): return p + V((0, 0, .004 * math.sin(a * 3) - .030 * max(0, -p.y / .1)))  # dips at the throat, traps show above it
loft('scarfring', [(V((0, .014, 1.468)), .152, .124, C), (V((0, .012, 1.490)), .174, .146, C), (V((0, .014, 1.518)), .162, .138, C), (V((0, .018, 1.536)), .130, .114, C),
                   (V((0, .024, 1.528)), .104, .080, C), (V((0, .028, 1.495)), .096, .070, C)], 'scarf', seg=32, shape=scarfwave, flat=True, cap=False)
sb = [BONES[f'scarf{i}'][1] for i in range(5)]
tail = [(sb[0] + V((0, -.03, .0)), .030, .018, C), (sb[0], .040, .020, SF[0])]
for i in range(1, 5): tail.append((sb[i], .050 + i * .008, .011, mixw(SF[i - 1], SF[i], .5)))
tail.append((sb[4] + V((0, .13, -.04)), .092, .007, SF[4]))
loft('scarftail', tail, 'scarf', seg=12, sub=4)
loft('scarfend', [(sb[4] + V((0, .10, -.032)), .090, .012, SF[4]), (sb[4] + V((0, .135, -.041)), .096, .010, SF[4])], 'trim', seg=12, sub=1)

# ---------------------------------------------------------------- head (big, anime proportions)
HC = V((0, 0, 1.70)); HD = {'head': 1}
def headring(z, rx, yf, yb):  # yf/yb: front and back extents
    return (V((0, (yf + yb) / 2, z)), rx, (yb - yf) / 2, HD)
prof = [headring(1.556, .012, -.108, -.084), headring(1.561, .032, -.116, -.056), headring(1.576, .061, -.121, -.014), headring(1.600, .085, -.121, .034), headring(1.630, .102, -.120, .078), headring(1.668, .112, -.121, .106),
        headring(1.715, .117, -.123, .122), headring(1.765, .116, -.120, .124), headring(1.808, .100, -.102, .108), headring(1.840, .068, -.069, .074), headring(1.857, .034, -.034, .038), headring(1.862, .004, -.002, .006)]
def face(p, t, a):
    if p.y < -.05:
        u = (1.692 - p.z) / .050                                                              # nose: bridge to tip, then a quick tuck under
        k = max(0, u) ** 1.5 if u < 1 else max(0, 1 - (u - 1) / .24)
        p.y -= .017 * k * max(0, 1 - (abs(p.x) / (.009 + .008 * min(1, max(0, u)))) ** 2)
        e = max(0, 1 - ((abs(p.x) - .048) / .036) ** 2) * max(0, 1 - ((p.z - 1.690) / .036) ** 2); p.y += .005 * e  # eye socket
    return p
head = loft('head', prof, 'face', seg=56, sub=7, shape=face, power=2.1, flat=True)
l = head.data.uv_layers.new(name='UVMap')
for poly in head.data.polygons:  # whole polygons take the drawing or stay blank, a mix would smear it along the jaw
    front = all(head.data.vertices[i].co.y < -.01 for i in poly.vertices)
    for li in poly.loop_indices:
        c = head.data.vertices[head.data.loops[li].vertex_index].co
        l.data[li].uv = ((c.x / .26 + .5), (c.z - 1.69) / .26 + .5) if front else (.02, .98)
ears = []
def ear(s, P, sx):
    ears.append(loft('ear' + s, [(P(.104, .006, 1.634), .004, .005, HD), (P(.110, .008, 1.640), .009, .012, HD), (P(.118, .012, 1.658), .011, .018, HD), (P(.125, .018, 1.682), .011, .025, HD),
                                 (P(.129, .022, 1.704), .010, .026, HD), (P(.129, .025, 1.720), .008, .018, HD), (P(.127, .026, 1.727), .003, .006, HD)], 'skin', seg=16, sub=4, flat=True))
both(ear)
for o in [head] + ears:
    for v in o.data.vertices: v.co = BONES['head'][1] + (v.co - HEAD0) * HEAD

# hair is grown at run time: src/fighter/hair.js

# ---------------------------------------------------------------- join into groups, normals out, armature, export
import bmesh
def finish(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
try:
    for o in objs: finish(o)
    # open shells/strips: recalc can flip them, force outward from body axis
    for o in objs:
        if o.name.startswith(('emblem',)):
            if o.data.polygons[0].normal.y < 0: o.data.flip_normals()
    groups = {'body': [], 'fist': [], 'open': []}
    for o in objs:
        n = o.name
        g = 'fist' if n.startswith('FIST_') else 'open' if n.startswith('OPEN_') else 'body'
        groups[g].append(o)
    ad = bpy.data.armatures.new('rig'); arm_ob = bpy.data.objects.new('rig', ad); bpy.context.collection.objects.link(arm_ob)
    bpy.context.view_layer.objects.active = arm_ob; bpy.ops.object.mode_set(mode='EDIT')
    for n, (p, pos) in BONES.items():
        b = ad.edit_bones.new(n); b.head = pos; b.tail = pos + V((0, 0, .05))
        if p: b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    tris = {}
    for g, lst in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in lst:
            if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
            o.select_set(True)
        bpy.context.view_layer.objects.active = lst[0]; bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = g
        md = ob.modifiers.new('arm', 'ARMATURE'); md.object = arm_ob; ob.parent = arm_ob
        tris[g] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_yup=True, export_skins=True, export_materials='EXPORT')
    open(LOG, 'w').write('OK ' + str(tris))
except Exception:
    open(LOG, 'w').write(traceback.format_exc())
