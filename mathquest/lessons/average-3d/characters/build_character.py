"""Build one rigged MPFB character from characters/<id>.json and save characters/build/<id>.blend.

    blender -b --factory-startup -P characters/build_character.py -- mei [--look]

--look also renders a full-body and a close-up still to characters/build/<id>-look-*.png.
Needs the MPFB extension and the MakeHuman CC0 system assets (see README.md).
"""
import json
import math
import os
import sys

import addon_utils
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
cid = argv[0]
look = "--look" in argv
spec = json.load(open(os.path.join(HERE, f"{cid}.json")))
OUT = os.path.join(HERE, "build")
os.makedirs(OUT, exist_ok=True)

addon_utils.enable("bl_ext.blender_org.mpfb", default_set=True)
from bl_ext.blender_org.mpfb.services.humanservice import HumanService  # noqa: E402

bpy.ops.wm.read_homefile(use_empty=True)

info = HumanService._create_default_human_info_dict()
info["name"] = spec["name"]
info["phenotype"].update(spec["phenotype"])
for k in ("eyes", "eyebrows", "eyelashes", "teeth", "tongue", "hair", "skin_mhmat"):
    info[k] = spec.get(k, "")
info["clothes"] = spec.get("clothes", [])
info["rig"] = spec.get("rig", "default")
info["skin_material_type"] = spec.get("skin_material_type", "ENHANCED_SSS")
info["alternative_materials"] = {}
info["targets"] = [{"target": t, "value": v} for t, v in spec.get("targets", {}).items()]
if "eyes_material_settings" in spec:
    info["eyes_material_type"] = "PROCEDURAL_EYES"
    info["eyes_material_settings"] = spec["eyes_material_settings"]
settings = HumanService.get_default_deserialization_settings()
settings["subdiv_levels"] = 1
basemesh = HumanService.deserialize_from_dict(info, settings)
rig = basemesh.parent if basemesh.parent and basemesh.parent.type == "ARMATURE" else None
print(f"built {cid}: basemesh={basemesh.name} rig={rig.name if rig else None} "
      f"height={basemesh.dimensions.z:.2f} m children={[c.name for c in basemesh.children]}")



def tint(obj, rgb):
    """Multiply whatever feeds Base Color by rgb (keeps texture detail, changes the colour)."""
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        for bsdf in [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"]:
            inp = bsdf.inputs["Base Color"]
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["B"].default_value = (*rgb, 1)
            if inp.is_linked:
                nt.links.new(inp.links[0].from_socket, mix.inputs["A"])
            else:
                mix.inputs["A"].default_value = inp.default_value
            nt.links.new(mix.outputs["Result"], inp)
        for grp in [n for n in nt.nodes if n.type == "GROUP"]:  # MakeSkin groups expose a colour input
            for name in ("diffuseColor", "DiffuseColor", "Base Color"):
                if name in grp.inputs and not grp.inputs[name].is_linked:
                    grp.inputs[name].default_value = (*rgb, 1)


objs = [o for o in bpy.data.objects if o.type == "MESH"]
for key, rgb in spec.get("tint", {}).items():
    hit = [o for o in objs if key.lower() in o.name.lower()]
    print(f"tint {key}: {[o.name for o in hit]}")
    for o in hit:
        tint(o, rgb)

if rig and "head_scale" in spec:
    pb = rig.pose.bones.get("head")
    print("bones sample:", [b.name for b in rig.pose.bones][:12], "... head:", bool(pb))
    if pb:
        pb.scale = (spec["head_scale"],) * 3

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{cid}.blend"))

if look:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1080
    sc.eevee.taa_render_samples = 64
    sc.eevee.use_raytracing = True
    sc.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.95, 0.88, 0.75, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    bpy.ops.mesh.primitive_plane_add(size=20)
    floor = bpy.context.object
    fm = bpy.data.materials.new("floor"); floor.data.materials.append(fm)
    fm.diffuse_color = (0.82, 0.6, 0.38, 1)
    fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.82, 0.6, 0.38, 1)
    def light(name, loc, energy, size, color=(1, 1, 1)):
        d = bpy.data.lights.new(name, "AREA"); d.energy, d.size, d.color = energy, size, color
        o = bpy.data.objects.new(name, d); o.location = loc; sc.collection.objects.link(o)
        c = o.constraints.new("TRACK_TO"); c.target = basemesh; c.track_axis = "TRACK_NEGATIVE_Z"
    light("key", (2.2, -2.6, 2.6), 600, 2.0, (1, 0.95, 0.88))
    light("fill", (-2.6, -1.8, 1.4), 150, 3.0, (0.85, 0.9, 1))
    light("rim", (0.5, 2.8, 2.4), 400, 1.0)
    from mathutils import Vector
    zs = [(o.matrix_world @ Vector(c)).z for o in bpy.data.objects if o.type == "MESH" and o is not floor
          for c in o.bound_box]
    h = max(zs)
    print(f"world height {h:.2f} m")
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    for tag, dist, z, lens in (("full", 2.6 * h, h * 0.5, 50), ("face", 0.95, h * 0.86, 85)):
        cam.data.lens = lens
        cam.location = (0, -dist, z)
        cam.rotation_euler = (math.radians(90), 0, 0)
        sc.render.filepath = os.path.join(OUT, f"{cid}-look-{tag}.png")
        bpy.ops.render.render(write_still=True)
        print("wrote", sc.render.filepath)
