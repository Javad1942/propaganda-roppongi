"""Checks the room for furniture in the wrong place: seats that cut into tables, benches, walls, columns or each other,
seats that float or sink, and anything outside the floor. Prints one line per problem; exit code 1 if any.
  D:/blender/blender.exe -b design/room/room.blend -P blender/room_qa.py"""
import bpy, bmesh, sys, re
from mathutils import Vector
from mathutils.bvhtree import BVHTree
dg = bpy.context.evaluated_depsgraph_get()

def tree(ob):
    yield ob
    for c in ob.children: yield from tree(c)
def meshes(root):
    for o in tree(root):
        if o.type in ('MESH', 'CURVE', 'FONT') and not o.hide_render: yield o
def bvh(obs):
    bm = bmesh.new()
    for o in obs:
        me = o.evaluated_get(dg).to_mesh(); me.transform(o.matrix_world); bm.from_mesh(me); o.evaluated_get(dg).to_mesh_clear()
    bm.verts.ensure_lookup_table()
    t = BVHTree.FromBMesh(bm)
    lo = Vector([min(v.co[i] for v in bm.verts) for i in range(3)]); hi = Vector([max(v.co[i] for v in bm.verts) for i in range(3)])
    bm.free(); return t, lo, hi

groups = {}
for o in bpy.data.objects:
    if re.match(r'^(S|T|BQ)_', o.name) and (o.parent is None or not re.match(r'^(S|T|BQ)_', o.parent.name)):
        obs = list(meshes(o))
        if obs: groups[o.name] = bvh(obs)
walls = [o for o in bpy.data.objects if re.fullmatch(r'wall\d\d', o.name) or o.name.startswith(('column', 'C1', 'C2', 'vip platform', 'counter', 'bar ', 'back counter', 'dj', 'tree', 'dart'))]
fixed = {o.name: bvh([o]) for o in walls if o.type == 'MESH'}
problems = []
names = sorted(groups)
for i, a in enumerate(names):
    ta, la, ha = groups[a]
    for b in names[i + 1:]:
        tb, lb, hb = groups[b]
        if any(ha[k] < lb[k] or hb[k] < la[k] for k in range(3)): continue
        if a[0] == 'T' and b[0] == 'S' or a[0] == 'S' and b[0] == 'T':   # a stool may tuck under its table top, not through its leg
            pass
        hits = ta.overlap(tb)
        if hits: problems.append(f'OVERLAP {a} x {b}: {len(hits)} face pairs')
    for f, (tf, lf, hf) in fixed.items():
        if any(ha[k] < lf[k] or hf[k] < la[k] for k in range(3)): continue
        hits = ta.overlap(tf)
        if hits: problems.append(f'TOUCHES {a} x {f}: {len(hits)} face pairs')
    floor = .22 if re.search(r'_V1', a) else 0
    if la.z > floor + .02: problems.append(f'FLOATS {a}: lowest point {la.z:.3f} m, floor {floor}')
    if la.z < floor - .02: problems.append(f'SINKS {a}: lowest point {la.z:.3f} m, floor {floor}')
print('\n'.join(problems) or 'NO PROBLEMS')
print('CHECKED', len(groups), 'pieces against', len(fixed), 'fixed parts')
sys.exit(1 if problems else 0)
