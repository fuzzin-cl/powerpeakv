# Buildings, trees, clouds, rocks -> public/models/props.glb
# Buildings are made only of CLOSED CONVEX parts so the game can slice them with real caps.
# Material id is stored in UV.x = (id + .5) / 16
import bpy, bmesh, math, os, random, traceback
from mathutils import Vector as V, noise
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'models', 'props.glb'); LOG = os.path.join(HERE, 'props.log')
bpy.ops.wm.read_factory_settings(use_empty=True)
WALL, ROOF, TRIM, GLASS, WOOD, AWN, STONE, LEAF, BARK, CLOUD, ROCK, DOOR, METAL, LEAF2 = range(14)

class B:
    def __init__(s, name): s.name, s.v, s.f, s.m = name, [], [], []
    def hull(s, pts, mat):
        bm = bmesh.new()
        for p in pts: bm.verts.new(p)
        r = bmesh.ops.convex_hull(bm, input=bm.verts)
        junk = [g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)]
        if junk: bmesh.ops.delete(bm, geom=list(set(junk)), context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = len(s.v); bm.verts.index_update()
        s.v += [v.co.copy() for v in bm.verts]
        for f in bm.faces: s.f.append([v.index + o for v in f.verts]); s.m.append(mat)
        bm.free(); return s
    def box(s, x, y, z, w, d, h, mat, top=1.0):
        return s.hull([(x + sx * w / 2 * k, y + sy * d / 2 * k, z + zz) for zz, k in ((0, 1), (h, top)) for sx in (-1, 1) for sy in (-1, 1)], mat)
    def gable(s, x, y, z, w, d, h, mat=ROOF, over=.9, axis='x', thick=.7):
        w += over * 2; d += over * 2; p = []
        for zz in (0, thick):
            if axis == 'x': p += [(x - w / 2, y - d / 2, z + zz), (x + w / 2, y - d / 2, z + zz), (x - w / 2, y + d / 2, z + zz), (x + w / 2, y + d / 2, z + zz)]
            else: p += [(x - w / 2, y - d / 2, z + zz), (x + w / 2, y - d / 2, z + zz), (x - w / 2, y + d / 2, z + zz), (x + w / 2, y + d / 2, z + zz)]
        p += [(x - w / 2, y, z + h), (x + w / 2, y, z + h)] if axis == 'x' else [(x, y - d / 2, z + h), (x, y + d / 2, z + h)]
        return s.hull(p, mat)
    def hip(s, x, y, z, w, d, h, mat=ROOF, over=1.0, ridge=.4, thick=.7):
        w += over * 2; d += over * 2
        p = [(x + sx * w / 2, y + sy * d / 2, z + zz) for zz in (0, thick) for sx in (-1, 1) for sy in (-1, 1)]
        r = max(0, w - d) / 2 + min(w, d) * ridge * .3
        return s.hull(p + [(x - r, y, z + h), (x + r, y, z + h)], mat)
    def cyl(s, x, y, z, r, h, mat, r2=None, n=16):
        r2 = r if r2 is None else r2
        p = [(x + r * math.cos(a), y + r * math.sin(a), z) for a in [2 * math.pi * i / n for i in range(n)]]
        p += [(x, y, z + h)] if r2 < .01 else [(x + r2 * math.cos(a), y + r2 * math.sin(a), z + h) for a in [2 * math.pi * i / n for i in range(n)]]
        return s.hull(p, mat)
    def dome(s, x, y, z, r, mat, sq=1.0, n=16):
        p = []
        for j in range(5):
            e = j / 4.5 * math.pi / 2
            p += [(x + r * math.cos(e) * math.cos(a), y + r * math.cos(e) * math.sin(a), z + r * sq * math.sin(e)) for a in [2 * math.pi * i / n for i in range(n)]]
        return s.hull(p + [(x, y, z + r * sq)], mat)
    def bake(s, smooth=False, attr=None):
        me = bpy.data.meshes.new(s.name); me.from_pydata([tuple(v) for v in s.v], [], s.f); me.update()
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            p.use_smooth = smooth
            for li in p.loop_indices: uv.data[li].uv = ((s.m[p.index] + .5) / 16, 0)
        ob = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(ob); return ob

FL = 6.0  # floor height in game units (fighter is ~3.4 tall)
def buildings():
    b = B('b_house1'); b.box(0, 0, -4, 17, 13, 4 + FL * 2, WALL).gable(0, 0, FL * 2, 17, 13, 7.5).box(4.5, 2.5, FL * 2 + 2, 2.2, 2.2, 7.5, STONE).box(4.5, 2.5, FL * 2 + 9.5, 2.9, 2.9, .7, TRIM)
    b.box(-3, -7.2, 0, 4.2, 1.6, 4.6, DOOR).gable(-3, -7.4, 4.6, 4.2, 2, 2, over=.5, axis='y', thick=.4).box(0, 0, FL - .3, 17.5, 13.5, .6, TRIM).box(4, -7, FL + .2, 6, 1.2, .9, WOOD); b.bake()
    b = B('b_house2'); b.box(-4, 0, -4, 12, 16, 4 + FL * 2, WALL).gable(-4, 0, FL * 2, 12, 16, 7, axis='y').box(6, 3, -4, 10, 10, 4 + FL, WALL).gable(6, 3, FL, 10, 10, 5, axis='x')
    b.box(-4, 5, FL * 2 + 2, 2, 2, 8, STONE).box(5.5, -2.4, 0, 3.4, 1, 4.4, DOOR).box(-4, 0, FL - .3, 12.5, 16.5, .6, TRIM); b.bake()
    b = B('b_shop'); b.box(0, 0, -4, 15, 14, 4 + FL * 3, WALL).hip(0, 0, FL * 3, 15, 14, 6.5).box(0, 0, FL - .2, 15.6, 14.6, .8, TRIM)
    b.hull([(-7, -7, 5.2), (7, -7, 5.2), (-7, -7, 4.6), (7, -7, 4.6), (-7, -10.5, 3.7), (7, -10.5, 3.7), (-7, -10.5, 3.3), (7, -10.5, 3.3)], AWN)
    b.box(0, -7.1, .3, 12, .8, 3.8, GLASS).box(0, -7.6, FL * 2 + .1, 8, 1.4, .5, WOOD).box(0, -8.2, FL * 2 + .5, 8, .25, 1.6, METAL).box(5, 3, FL * 3 + 1, 2, 2, 7, STONE); b.bake()
    b = B('b_apart'); b.box(0, 0, -4, 24, 17, 4 + FL * 6, WALL).box(0, 0, FL * 6, 25.2, 18.2, 1.1, TRIM).box(-6, 2, FL * 6 + 1, 8, 8, 5, WALL).hip(-6, 2, FL * 6 + 6, 8, 8, 4).box(0, 0, FL - .2, 24.6, 17.6, .9, TRIM)
    for f in range(1, 6):
        for x in (-7, 7): b.box(x, -9.4, FL * f + .2, 6.4, 2.2, .5, TRIM).box(x, -10.4, FL * f + .6, 6.4, .25, 1.7, METAL)
    b.cyl(7, 3, FL * 6 + 3, 2.6, 4, WOOD, n=10).cyl(7, 3, FL * 6 + 7, 3, 2, ROOF, r2=0, n=10).box(7, 3, FL * 6 + 1, 2, 2, 2.2, METAL); b.bake()
    b = B('b_corner'); b.box(2, 2, -4, 18, 18, 4 + FL * 5, WALL).hip(2, 2, FL * 5, 18, 18, 8).cyl(-7, -7, -4, 5.5, 4 + FL * 6, WALL).cyl(-7, -7, FL * 6, 6.6, 10, ROOF, r2=0).cyl(-7, -7, FL * 6 - .8, 6.1, .9, TRIM).box(2, 2, FL - .2, 18.7, 18.7, .9, TRIM).cyl(-7, -7, FL * 6 + 9, .25, 5, METAL, n=6); b.bake()
    b = B('b_tower'); b.box(0, 0, -4, 26, 26, 4 + FL * 3, STONE).box(0, 0, FL * 3, 27.4, 27.4, 1, TRIM).box(0, 0, FL * 3 + 1, 20, 20, FL * 11, GLASS).box(0, 0, FL * 14 + 1, 21.4, 21.4, 1.2, TRIM).box(0, 0, FL * 14 + 2, 14, 14, FL * 4, GLASS).hip(0, 0, FL * 18 + 2, 14, 14, 9, over=1.2, ridge=0).cyl(0, 0, FL * 18 + 10, .5, 14, METAL, r2=.15, n=8)
    for x in (-1, 1):
        for y in (-1, 1): b.box(x * 10, y * 10, FL * 3 + 1, 1.6, 1.6, FL * 11, TRIM)
    b.bake()
    b = B('b_round'); b.cyl(0, 0, -4, 13, 4 + FL * 2, STONE, n=20).cyl(0, 0, FL * 2, 14, .9, TRIM, n=20).cyl(0, 0, FL * 2 + .9, 10, FL * 10, WALL, r2=8.6, n=20)
    for k in (5, 8): b.cyl(0, 0, FL * k + .5, 11, .9, TRIM, n=20)
    b.cyl(0, 0, FL * 12 + .9, 11, 1.4, TRIM, n=20).cyl(0, 0, FL * 12 + 2.3, 9.4, FL, GLASS, n=20).dome(0, 0, FL * 13 + 2.3, 10.2, ROOF, sq=.9, n=20).cyl(0, 0, FL * 13 + 11, .5, 9, METAL, r2=.1, n=8); b.bake()
    b = B('b_clock'); b.box(0, 0, -4, 13, 13, 4 + FL * 9, WALL).box(0, 0, FL * 9, 14.6, 14.6, 1.2, TRIM).box(0, 0, FL * 9 + 1.2, 12, 12, 11, STONE)
    for sx, sy in ((0, -1), (0, 1), (1, 0), (-1, 0)):
        p = []
        for i in range(16):
            a = 2 * math.pi * i / 16; u, w = 4.2 * math.cos(a), 4.2 * math.sin(a)
            for o in (5.8, 6.5): p.append((sx * o + (u if sy else 0), sy * o + (u if sx else 0), FL * 9 + 6.7 + w))
        b.hull(p, TRIM)
    b.hip(0, 0, FL * 9 + 12.2, 12, 12, 17, over=1.6, ridge=0).cyl(0, 0, FL * 9 + 28, .3, 6, METAL, n=6).box(0, 0, FL * 3, 13.6, 13.6, .8, TRIM).box(0, 0, FL * 6, 13.6, 13.6, .8, TRIM); b.bake()

def blob(name, balls, voxel, target, mat, trunk=None, squash=None, rough=0.0, flatz=None):
    obs = []
    for (x, y, z, r) in balls:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, y, z)); obs.append(bpy.context.object)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    ob = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    bpy.ops.object.modifier_apply(modifier='r')
    for v in ob.data.vertices:
        if rough: v.co += v.co.normalized() * rough * noise.noise(v.co * .9 / voxel * .2)
        if flatz is not None and v.co.z < flatz: v.co.z = flatz + (v.co.z - flatz) * .18
    m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = 2; bpy.ops.object.modifier_apply(modifier='s')
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / n); bpy.ops.object.modifier_apply(modifier='d')
    b = B(name); b.v = [v.co.copy() for v in ob.data.vertices]; b.f = [list(p.vertices) for p in ob.data.polygons]; b.m = [mat] * len(b.f)
    bpy.data.objects.remove(ob)
    if trunk: b.cyl(*trunk[:3], trunk[3], trunk[4], BARK, r2=trunk[5], n=7)
    return b.bake(smooth=True)

def nature():
    r = random.Random(4)
    blob('t_oak', [(0, 0, 11, 5), (4, 1, 9.5, 3.6), (-3.8, 1.5, 9.8, 3.7), (.5, -3.6, 9.3, 3.5), (0, 3.8, 9.8, 3.3), (1.5, -1, 14.3, 3.5), (-2, 1, 13.5, 3)], .8, 420, LEAF, trunk=(0, 0, -2, 1.1, 11, .6))
    blob('t_blossom', [(0, 0, 9.5, 3.6), (4.6, .5, 8.6, 3), (-4.4, -.8, 9, 3), (.5, 4, 8.8, 2.8), (-.5, -4.2, 8.4, 2.8), (1, 0, 12, 2.6)], .75, 400, LEAF2, trunk=(0, 0, -2, .9, 9.5, .5))
    b = B('t_pine')
    for i in range(4): b.cyl(0, 0, 4 + i * 4.2, 5.2 - i * 1.15, 7.0 - i * .5, LEAF, r2=0, n=9)
    b.cyl(0, 0, -2, .8, 7, BARK, r2=.6, n=7); b.bake(smooth=False)
    for k in range(4):  # heaped cumulus: wide base, towers of billows
        balls = []
        for i in range(26 + k * 5):
            a = r.uniform(0, 2 * math.pi); q = r.random() ** .7; h = (1 - q) * r.uniform(.3, 1.0)
            balls.append((math.cos(a) * q * 46, math.sin(a) * q * 28, 5 + h * (34 + 9 * k), r.uniform(9, 15) * (1.15 - .35 * q)))
        blob(f'c_cloud{k}', balls, 2.4, 1500, CLOUD, flatz=0)
    for k in range(3):
        b = B(f'r_rock{k}'); pts = []
        for i in range(16):
            d = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); pts.append(d * r.uniform(.75, 1.1))
        b.hull(pts, ROCK).bake(smooth=False)
try:
    buildings(); nature()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_yup=True, export_materials='NONE')
    open(LOG, 'w').write('OK ' + str({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects}))
except Exception:
    open(LOG, 'w').write(traceback.format_exc())
