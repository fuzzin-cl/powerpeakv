# Builds the fighter (original design) and exports public/models/fighter.glb
# Run: blender -b --python blender/build_fighter.py
import bpy, math, os, sys, random, traceback
from mathutils import Vector, Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'models', 'fighter.glb')
LOG = os.path.join(HERE, 'fighter.log')

V = Vector
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- skeleton
A = V((.7071, 0, -.7071))
SH = V((.165, .005, 1.435)); EL = SH + A * .275; WR = EL + A * .25
BONES = {  # name: (parent, position)
    'hips': (None, V((0, 0, .95))), 'spine': ('hips', V((0, 0, 1.07))),
    'chest': ('spine', V((0, .005, 1.24))), 'neck': ('chest', V((0, .012, 1.49))),
    'head': ('neck', V((0, .005, 1.56))),
}
for s, sx in (('L', 1), ('R', -1)):
    m = lambda v: V((v.x * sx, v.y, v.z))
    BONES['armU_' + s] = ('chest', m(SH)); BONES['armL_' + s] = ('armU_' + s, m(EL)); BONES['hand_' + s] = ('armL_' + s, m(WR))
    BONES['legU_' + s] = ('hips', m(V((.088, 0, .92)))); BONES['legL_' + s] = ('legU_' + s, m(V((.098, -.005, .50)))); BONES['foot_' + s] = ('legL_' + s, m(V((.104, .012, .10))))
for i in range(5):
    BONES[f'scarf{i}'] = ('chest' if i == 0 else f'scarf{i-1}', V((.05, .085 + i * .15, 1.47 - i * .035)))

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

def loft(name, keys, material, seg=20, sub=4, xaxis=V((1, 0, 0)), power=2.0, arc=None, thick=0, mirror=False, shape=None, cap=True):
    """keys: (center, rx, ry, weights). ring plane is perpendicular to path. arc=(a0,a1) makes an open shell"""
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
        t = rings[min(i + 1, len(rings) - 1)][0] - rings[max(i - 1, 0)][0]; t.normalize()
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
    f = max(0, -p.y / .12)
    if 1.27 < p.z < 1.44 and p.y < 0:
        k = math.sin((p.z - 1.27) / .17 * math.pi)
        cx = abs(abs(p.x) - .065) / .075
        p.y -= .018 * k * max(0, 1 - cx * cx) * f
    if 1.03 < p.z < 1.27 and p.y < 0:  # abs groove
        p.y += .006 * max(0, 1 - abs(p.x) / .02)
    return p
loft('shirt', [(V((0, .0, .94)), .135, .10, H), (V((0, -.002, 1.0)), .135, .098, HS), (V((0, -.004, 1.08)), .122, .088, S),
               (V((0, -.002, 1.18)), .142, .098, SC), (V((0, .002, 1.30)), .172, .115, C), (V((0, .006, 1.39)), .176, .112, C),
               (V((0, .012, 1.46)), .125, .085, C), (V((0, .014, 1.50)), .062, .06, {'chest': .5, 'neck': .5})], 'shirt', seg=28, shape=pecs)
loft('neck', [(V((0, .014, 1.45)), .058, .058, C), (V((0, .012, 1.51)), .05, .052, {'neck': 1}), (V((0, .004, 1.60)), .048, .052, {'neck': .4, 'head': .6})], 'skin', seg=16)

# open sleeveless jacket: arc shell leaving a gap at the front (front is -Y => angle -pi/2 in loft frame)
G = .50
jk = [(V((0, .004, 1.03)), .172, .135, HS), (V((0, .0, 1.10)), .157, .122, S), (V((0, .0, 1.19)), .168, .126, SC),
      (V((0, .003, 1.30)), .194, .137, C), (V((0, .006, 1.385)), .203, .134, C), (V((0, .012, 1.445)), .172, .112, C), (V((0, .016, 1.485)), .112, .092, C)]
def jshape(p, t, a):
    return p
loft('jacket', jk, 'jacket', seg=36, arc=(-math.pi / 2 + G, 1.5 * math.pi - G), thick=.012)
for zc in (1.03,):
    loft('jhem', [(V((0, .004, zc - .012)), .178, .141, HS), (V((0, .003, zc + .02)), .173, .136, HS)], 'trim', seg=36, sub=1, arc=(-math.pi / 2 + G, 1.5 * math.pi - G), thick=.012)
# lapel strips
def lapel(s, P, sx):
    vs = []; ang = -math.pi / 2 + (G if sx > 0 else -G)
    keys = [(V((k[0].x + k[1] * 1.03 * math.cos(ang), k[0].y + k[2] * 1.04 * math.sin(ang) - .004, k[0].z)), .016, .010, k[3]) for k in jk]
    loft('lapel' + s, keys, 'trim', seg=10, sub=3)
both(lapel)
# shoulder caps (layered pads)
def pad(s, P, sx):
    w = {'chest': .45, 'armU_' + s: .55}; w2 = {'armU_' + s: 1}
    loft('pad' + s, [(P(.125, .008, 1.475), .035, .07, C), (P(.165, .006, 1.468), .064, .084, w), (P(.205, .005, 1.425), .073, .083, w2), (P(.232, .005, 1.385), .076, .080, w2)], 'jacket', seg=20, cap=False)
    loft('padtrim' + s, [(P(.226, .005, 1.392), .079, .083, w2), (P(.240, .005, 1.374), .078, .082, w2)], 'trim', seg=20, sub=1, cap=True)
both(pad)
# emblem on back: ring + slash
def ringpts(r0, r1, z, y, n=24):
    vs, fs = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for r in (r0, r1): vs.append(V((r * math.cos(a), y + .055 * (r * math.cos(a) / .19) ** 2 * -1, z + r * math.sin(a))))
    for i in range(n):
        j = (i + 1) % n; fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return vs, fs
vs, fs = ringpts(.038, .056, 1.32, .157); make('emblem', vs, fs, [C] * len(vs), 'trim')
# belt / sash
loft('belt', [(V((0, 0, .955)), .150, .116, H), (V((0, 0, .985)), .156, .122, H), (V((0, 0, 1.02)), .146, .112, HS)], 'sash', seg=28)
loft('knot', [(V((.05, -.128, 1.0)), .012, .012, H), (V((.055, -.142, .985)), .032, .026, H), (V((.06, -.135, .962)), .014, .014, H)], 'sash', seg=12)
for k, (dx, ln) in enumerate(((.035, .24), (.095, .19))):
    loft(f'belttail{k}', [(V((.058, -.135, .975)), .016, .008, H), (V((.058 + dx * .5, -.150, .90)), .026, .008, {'hips': .8, 'legU_L': .2}),
                          (V((.058 + dx, -.150, .975 - ln)), .034, .007, {'hips': .55, 'legU_L': .45})], 'sash', seg=8)

# ---------------------------------------------------------------- legs
def leg(s, P, sx):
    U, L, F = {'legU_' + s: 1}, {'legL_' + s: 1}, {'foot_' + s: 1}; K = {'legU_' + s: .5, 'legL_' + s: .5}
    def folds(p, t, a):
        if .2 < t < .95: p += V((math.cos(a), math.sin(a), 0)) * .004 * math.sin(a * 5 + t * 14)
        return p
    loft('pants' + s, [(P(.066, .004, .985), .074, .100, {'hips': 1}), (P(.080, .004, .90), .097, .118, {'hips': .5, 'legU_' + s: .5}), (P(.092, .0, .78), .100, .112, U),
                       (P(.097, -.004, .63), .091, .098, U), (P(.099, -.006, .50), .083, .088, K), (P(.103, .006, .37), .094, .100, L), (P(.105, .012, .27), .098, .102, L), (P(.105, .013, .215), .066, .072, L)], 'pants', seg=24, shape=folds)
    loft('boot' + s, [(P(.105, .012, .245), .068, .072, L), (P(.105, .013, .19), .058, .064, L), (P(.105, .014, .12), .047, .056, {'legL_' + s: .6, 'foot_' + s: .4}), (P(.105, .012, .06), .046, .062, F)], 'boot', seg=20)
    loft('cuff' + s, [(P(.105, .012, .262), .062, .066, L), (P(.105, .012, .250), .077, .081, L), (P(.105, .013, .222), .075, .079, L), (P(.105, .013, .21), .060, .064, L)], 'trim', seg=20, sub=2)
    loft('foot' + s, [(P(.105, .078, .045), .020, .024, F), (P(.105, .055, .050), .044, .046, F), (P(.106, .0, .055), .049, .052, F), (P(.109, -.07, .042), .054, .038, F), (P(.110, -.13, .032), .048, .027, F), (P(.108, -.170, .027), .020, .015, F)], 'boot', seg=18, power=2.5)
    loft('sole' + s, [(P(.105, .086, .010), .024, .010, F), (P(.105, .055, .010), .048, .012, F), (P(.108, -.05, .010), .056, .012, F), (P(.110, -.135, .010), .050, .012, F), (P(.108, -.178, .012), .020, .010, F)], 'trim', seg=14, power=3)
both(leg)

# ---------------------------------------------------------------- arms
def arm(s, P, sx):
    U, L, Hd = {'armU_' + s: 1}, {'armL_' + s: 1}, {'hand_' + s: 1}; E = {'armU_' + s: .5, 'armL_' + s: .5}
    def at(d, y=0): q = SH + A * d; return P(q.x, q.y + y, q.z)
    X = V((0, 1, 0))
    loft('armU' + s, [(at(-.03), .040, .045, {'chest': .6, 'armU_' + s: .4}), (at(.03), .062, .060, U), (at(.10, -.003), .055, .053, U), (at(.17, -.006), .050, .047, U), (at(.24), .040, .038, U),
                      (at(.275, .003), .039, .037, E), (at(.33, .002), .046, .043, L), (at(.40), .041, .038, L), (at(.50), .027, .025, L), (at(.535), .025, .023, Hd)], 'skin', seg=18, xaxis=X)
    loft('wrap' + s, [(at(.345), .046, .043, L), (at(.35), .053, .050, L), (at(.42), .047, .044, L), (at(.515), .036, .034, L), (at(.52), .029, .027, L)], 'wrap', seg=18, xaxis=X)
    for q in (.365, .505):
        r = .054 if q < .4 else .039
        loft(f'band{q}{s}', [(at(q - .010), r - .003, r - .006, L), (at(q), r + .002, r - .001, L), (at(q + .010), r - .003, r - .006, L)], 'trim', seg=18, sub=2, xaxis=X)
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
both(arm)

# ---------------------------------------------------------------- scarf
SF = [{f'scarf{i}': 1} for i in range(5)]
def scarfwave(p, t, a): return p + V((0, 0, .006 * math.sin(a * 3)))
loft('scarfring', [(V((0, .012, 1.455)), .098, .092, C), (V((0, .008, 1.478)), .118, .112, C), (V((0, .006, 1.512)), .108, .104, {'chest': .6, 'neck': .4}), (V((0, .008, 1.535)), .078, .080, {'chest': .4, 'neck': .6})], 'scarf', seg=28, shape=scarfwave)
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
prof = [headring(1.560, .016, -.106, -.070), headring(1.567, .040, -.115, -.030), headring(1.588, .072, -.120, .035), headring(1.622, .097, -.121, .080), headring(1.665, .112, -.122, .108),
        headring(1.715, .117, -.122, .124), headring(1.765, .117, -.119, .126), headring(1.810, .104, -.102, .114), headring(1.845, .072, -.066, .080), headring(1.860, .018, -.014, .024)]
def face(p, t, a):
    if p.y < -.05:
        k = max(0, 1 - abs(p.x) / .017) * max(0, 1 - abs(p.z - 1.640) / .022); p.y -= .017 * k          # nose
        e = max(0, 1 - ((abs(p.x) - .048) / .036) ** 2) * max(0, 1 - ((p.z - 1.690) / .036) ** 2); p.y += .007 * e  # eye socket
        b = max(0, 1 - abs(p.z - 1.735) / .02) * max(0, 1 - abs(p.x) / .1); p.y -= .003 * b
    return p
head = loft('head', prof, 'face', seg=48, sub=7, shape=face, power=2.15)
l = head.data.uv_layers.new(name='UVMap')
for poly in head.data.polygons:
    for li in poly.loop_indices:
        c = head.data.vertices[head.data.loops[li].vertex_index].co
        l.data[li].uv = ((c.x / .26 + .5), (c.z - 1.69) / .26 + .5) if c.y < .0 else (.02, .98)
def ear(s, P, sx):
    loft('ear' + s, [(P(.108, .010, 1.632), .008, .010, HD), (P(.121, .014, 1.655), .010, .020, HD), (P(.130, .022, 1.690), .011, .027, HD), (P(.129, .028, 1.715), .006, .014, HD)], 'skin', seg=10, sub=3)
both(ear)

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
