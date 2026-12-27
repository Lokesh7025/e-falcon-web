"""Convert livery_design.blend (CAD assembly) into a web-ready GLB.

Run:  blender -b livery_design.blend --python tools/export_glb.py -- <out.glb>

Steps: drop studio props and PCBs, bake transforms, remove duplicates and
tiny hardware, decimate by part size, group each wheel into a spinning node,
reorient (Blender: +X forward, +Y left, +Z up, ground at z=0), simplify
materials into a small black/red palette, export Draco-compressed GLB.
"""
import bpy, math, sys, re
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "efalcon.glb"
TRI_PER_METER = 6500      # decimation budget per metre of part diagonal
MIN_DIAG = 0.016          # drop parts smaller than this (screws, SMD parts)

s = bpy.context.scene
log = lambda *a: print("[export]", *a)

def subtree(o):
    yield o
    for c in o.children:
        yield from subtree(c)

# 1. remove non-vehicle objects and electronics boards nobody can see
kill = set()
for o in s.objects:
    if o.type in {"CAMERA", "CURVE", "LIGHT"} or o.hide_render:
        kill.add(o)
    if o.type == "MESH" and re.match(r"^(Plane|Cube)", o.name):
        kill.add(o)
for name in ["Left_PCB-1", "Right_PCB-1", "REAR_PCB_DAQ_final.step-1", "lens_assembly-1"]:
    o = s.objects.get(name)
    if o:
        kill.update(subtree(o))
for o in kill:
    bpy.data.objects.remove(o, do_unlink=True)

# 2. bake world transforms into mesh data, unparent everything
meshes = [o for o in s.objects if o.type == "MESH"]
for o in meshes:
    mw = o.matrix_world.copy()
    if o.data.users > 1:
        o.data = o.data.copy()
    o.parent = None
    o.data.transform(mw)
    if mw.determinant() < 0:
        o.data.flip_normals()
    o.matrix_world = Matrix.Identity(4)
for o in list(s.objects):
    if o.type == "EMPTY":
        bpy.data.objects.remove(o, do_unlink=True)

def bbox(o):
    xs = [v.co for v in o.data.vertices]
    if not xs:
        return Vector(), Vector(), 0
    mn = Vector((min(v.x for v in xs), min(v.y for v in xs), min(v.z for v in xs)))
    mx = Vector((max(v.x for v in xs), max(v.y for v in xs), max(v.z for v in xs)))
    return mn, mx, (mx - mn).length

# 3. duplicates and tiny hardware
seen = {}
removed_dupe = removed_tiny = 0
for o in list(s.objects):
    if o.type != "MESH":
        continue
    mn, mx, diag = bbox(o)
    if diag < MIN_DIAG:
        bpy.data.objects.remove(o, do_unlink=True); removed_tiny += 1; continue
    key = (len(o.data.polygons), tuple(round(v, 3) for v in (*mn, *mx)))
    if key in seen:
        bpy.data.objects.remove(o, do_unlink=True); removed_dupe += 1; continue
    seen[key] = o.name
log("removed duplicates", removed_dupe, "tiny", removed_tiny)

# 4. decimate by size
meshes = [o for o in s.objects if o.type == "MESH"]
before = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
for o in meshes:
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    _, _, diag = bbox(o)
    target = max(80, int(TRI_PER_METER * diag))
    if "tyre" in o.name.lower():
        target = 9000
    if tris > target * 1.15:
        m = o.modifiers.new("dec", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = target / tris
dg = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    if o.modifiers:
        new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        old = o.data
        o.modifiers.clear()
        o.data = new
        if old.users == 0:
            bpy.data.meshes.remove(old)
for o in meshes:
    me = o.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(38))
after = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
log("triangles", before, "->", after)

# 5. wheels: find tyres, compute centres, gather spinning parts
def centre(o):
    mn, mx, _ = bbox(o)
    return (mn + mx) / 2
tyres = [o for o in s.objects if o.type == "MESH" and "tyre" in o.name.lower()]
assert len(tyres) == 4, [t.name for t in tyres]
front_names = ("Carlisle AT489 23x7-10 (ATV Tyre).step-1", "MirrorCarlisle AT489 23x7-10 (ATV Tyre).step-3")
info = []
for t in tyres:
    info.append({"obj": t, "c": centre(t), "front": t.name in front_names})
fronts = [w for w in info if w["front"]]
rears = [w for w in info if not w["front"]]
assert len(fronts) == 2 and len(rears) == 2
f_mid = (fronts[0]["c"] + fronts[1]["c"]) / 2
r_mid = (rears[0]["c"] + rears[1]["c"]) / 2
forward = (f_mid - r_mid).normalized()
lat = (fronts[0]["c"] - fronts[1]["c"])
lat = (lat - forward * lat.dot(forward)).normalized()
up = forward.cross(lat).normalized()
all_c = sum((centre(o) for o in s.objects if o.type == "MESH"), Vector()) / len([o for o in s.objects if o.type == "MESH"])
wheel_mid = (f_mid + r_mid) / 2
if (all_c - wheel_mid).dot(up) < 0:
    up = -up
left = up.cross(forward).normalized()
R3 = Matrix((forward, left, up))
tyre_r = max(tyres[0].dimensions) / 2
def to_canon(p):
    q = R3 @ (p - wheel_mid)
    return Vector((q.x, q.y, q.z + tyre_r))
R4 = Matrix.Translation(Vector((0, 0, tyre_r))) @ R3.to_4x4() @ Matrix.Translation(-wheel_mid)

for w in info:
    pc = to_canon(w["c"])
    w["side"] = "L" if pc.y > 0 else "R"
    w["axle"] = "F" if w["front"] else "R"
    w["name"] = f"wheel_{w['axle']}{w['side']}"

spin_re = re.compile(r"tyre|rim|hub|rotor", re.I)
groups = {w["name"]: [w["obj"]] for w in info}
for o in list(s.objects):
    if o.type != "MESH" or o in tyres or not spin_re.search(o.name):
        continue
    c = centre(o)
    best = min(info, key=lambda w: (w["c"] - c).length)
    if (best["c"] - c).length < 0.2:
        groups[best["name"]].append(o)

# 6. reorient everything (bake into data)
for o in s.objects:
    if o.type == "MESH":
        o.data.transform(R4)

def join(objs, name):
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, object=objs[0]):
        bpy.ops.object.join()
    o = objs[0]
    o.name = name
    o.data.name = name
    return o

# stray CAD parts far from the car (one sits ~180 m away)
for o in list(s.objects):
    if o.type == "MESH" and centre(o).length > 2.5:
        log("dropping outlier", o.name, tuple(round(v, 1) for v in centre(o)))
        bpy.data.objects.remove(o, do_unlink=True)

for w in info:
    objs = groups[w["name"]]
    o = join(objs, w["name"]) if len(objs) > 1 else objs[0]
    o.name = w["name"]
    pc = to_canon(w["c"])
    o.data.transform(Matrix.Translation(-pc))
    o.location = pc
    log(w["name"], "centre", tuple(round(v, 3) for v in pc), "parts", len(objs))

# 7. anchors for UI callouts
anchor_rules = {
    "anchor_battery": r"^Battery-1$",
    "anchor_controller": r"Controller",
    "anchor_motor": r"motor(?! mount)|Motor$|PMSM|BLDC",
    "anchor_shock_front": r"^AFCO 63 cylinder",
    "anchor_shock_rear": r"^fox evol uper-1$",
    "anchor_gearbox": r"casing redif|Casing Redif",
    "anchor_brake": r"KBX VESPA Caliper",
    "anchor_cage": r"^Master RC_SIM-150 Solid-1$",
    "anchor_extinguisher": r"Fire Exstinguisher-1",
    "anchor_steering": r"Steering wheel",
    "anchor_seat": r"seat cushion",
}
anchors = {}
for aname, rx in anchor_rules.items():
    hits = [o for o in s.objects if o.type == "MESH" and re.search(rx, o.name, re.I)]
    if hits:
        c = sum((centre(o) for o in hits), Vector()) / len(hits)
        e = bpy.data.objects.new(aname, None)
        s.collection.objects.link(e)
        e.location = c
        anchors[aname] = (tuple(round(v, 3) for v in c), [h.name for h in hits][:3])
for k, v in anchors.items():
    log(k, v)

# 7b. roll cage: force its parts to the frame colour before joining (CAD slots are unreliable)
cage_re = re.compile(r"Master RC_SIM-150 Solid-1$|Front Sketch .* Final RC", re.I)
frame_tmp = bpy.data.materials.get("green low gloss plastic")
for o in s.objects:
    if o.type == "MESH" and cage_re.search(o.name):
        for slot in o.material_slots:
            slot.link = "DATA"
        o.data.materials.clear()
        o.data.materials.append(frame_tmp)
        for p in o.data.polygons:
            p.material_index = 0
        log("cage part", o.name, len(o.data.polygons))

# 8. static parts: join into one node, keep wheels separate
static = [o for o in s.objects if o.type == "MESH" and not o.name.startswith("wheel_")]
body = join(static, "body")

# 9. materials: small palette
def principled(name, color, metal, rough, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    outn = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs[0], outn.inputs[0])
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    return m

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

P = {
    "frame":  principled("frame",  srgb("#c4161c"), 0.35, 0.32, 1.0),
    "panel":  principled("panel",  srgb("#141416"), 0.10, 0.38, 0.6),
    "tyre":   principled("tyre",   srgb("#141414"), 0.0, 0.88),
    "rim":    principled("rim",    srgb("#2b2c30"), 0.7, 0.38),
    "alu":    principled("alu",    srgb("#b9bcc2"), 0.9, 0.32),
    "steel":  principled("steel",  srgb("#8d8f93"), 0.9, 0.38),
    "dark":   principled("dark",   srgb("#1d1e21"), 0.4, 0.5),
    "accent": principled("accent", srgb("#e10600"), 0.1, 0.4, 0.5),
    "rubber": principled("rubber", srgb("#202022"), 0.0, 0.75),
    "glass":  principled("glass",  srgb("#d8dde3"), 0.0, 0.15),
    "brass":  principled("brass",  srgb("#b38a3c"), 0.9, 0.35),
    "battery":principled("battery",srgb("#2a2b2f"), 0.6, 0.45),
}
def classify(m):
    n = m.name.lower()
    if n == "green low gloss plastic": return "frame"
    if n in ("material", "light grey high gloss plastic") or n.startswith("white-pw-mt11050-7"): return "panel"
    if n == "color-4": return "tyre"
    if n in ("color-46", "aluminum powdercoat"): return "rim"
    if n == "matte aluminum": return "battery"
    if "shock" in n or n.startswith("black-5"): return "accent" if "shock" in n else "dark"
    if "polycarbonate" in n or "translucent" in n: return "glass"
    if "rubber" in n or "cotton" in n: return "rubber"
    if "brass" in n or "gold" in n or "copper" in n: return "brass"
    if "spring" in n: return "accent"
    if "aluminum" in n or "chrom" in n or "zinc" in n or "silver" in n: return "alu"
    if "steel" in n or "iron" in n: return "steel"
    r, g, b = m.diffuse_color[:3]
    if r > 0.5 and g < 0.2 and b < 0.2: return "accent"
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if lum < 0.12: return "dark"
    if lum > 0.55: return "alu"
    return "steel"

for o in [o for o in s.objects if o.type == "MESH"]:
    for slot in o.material_slots:
        if slot.material and slot.material.name not in P:
            slot.material = P[classify(slot.material)]
    if not o.material_slots:
        o.data.materials.append(P["steel"])

# skid plate in brushed alu is fine; seat/firewall already mapped
tris = sum(len(p.vertices) - 2 for o in s.objects if o.type == "MESH" for p in o.data.polygons)
log("final triangles", tris, "objects", [o.name for o in s.objects])

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_cameras=False,
    export_lights=False,
    export_animations=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=10,
    export_texcoords=False,
)
log("wrote", OUT)
