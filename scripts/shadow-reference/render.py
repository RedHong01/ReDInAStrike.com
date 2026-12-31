# What a page in the air really does to the light: the poses of scene.mjs, ray
# traced with Blender's Cycles. White matte paper on a white table, the engine's
# key light as a disc of the same size, its room light as an even sky, six
# bounces. The engine's shadows are held against these pictures by
# scripts/audit-print-shadows.mjs.
#
#   blender -b --factory-startup -P scripts/shadow-reference/render.py -- scenes.json out/
#
# About a minute for each pose on an M3 Max; the first run also builds Cycles' kernels.
import bpy, json, math, os, sys
from mathutils import Vector

source, out = sys.argv[sys.argv.index("--") + 1:][:2]
data = json.load(open(source))
PAPER, AMBIENT, KEY = 0.85, 0.45, 0.55  # how much the paper gives back; the light of studioLight()

prefs = bpy.context.preferences.addons["cycles"].preferences
# The first kind of graphics card that is there: Metal on a Mac, OptiX or another on Windows, whose Blender does not know Metal.
for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    if any(device.type == kind for device in prefs.devices):
        break
for device in prefs.devices:
    device.use = device.type == kind

for pose in data["scenes"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 160
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 6
    scene.render.resolution_x, scene.render.resolution_y = data["size"]
    scene.render.resolution_percentage = 50
    scene.render.image_settings.color_mode = "BW"
    # An unshaded sheet lying flat is exactly white.
    scene.view_settings.view_transform, scene.view_settings.look = "Standard", "None"
    scene.view_settings.exposure = math.log2(1 / PAPER)

    paper = bpy.data.materials.new("paper")
    paper.use_nodes = True
    nodes = paper.node_tree.nodes
    nodes.clear()
    surface, matte = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeBsdfDiffuse")
    matte.inputs[0].default_value = (PAPER, PAPER, PAPER, 1)
    paper.node_tree.links.new(matte.outputs[0], surface.inputs[0])

    def add(name, vertices, faces, smooth):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        mesh.materials.append(paper)
        for face in mesh.polygons:
            face.use_smooth = smooth
        scene.collection.objects.link(bpy.data.objects.new(name, mesh))

    table = data["table"]
    for i, mesh in enumerate(pose["meshes"]):
        # The sides of the book go on down to the table.
        edge = mesh["kind"] == "edge"
        add(f"{mesh['kind']}{i}", [(x, y, table if edge and z < 1e-6 else z) for x, y, z in mesh["v"]], mesh["f"], not edge)
    add("table", [(-6, -6, table), (6, -6, table), (6, 6, table), (-6, 6, table)], [(0, 1, 2, 3)], False)

    world = bpy.data.worlds.new("room")
    scene.world = world
    world.use_nodes = True
    room = world.node_tree.nodes["Background"].inputs
    room[0].default_value, room[1].default_value = (1, 1, 1, 1), AMBIENT

    towards = Vector(data["light"]).normalized()
    sun = bpy.data.lights.new("key", "SUN")
    sun.energy, sun.angle = KEY * math.pi / towards.z, 2 * math.atan(data["softBox"])
    key = bpy.data.objects.new("key", sun)
    key.rotation_euler = towards.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(key)

    lens = bpy.data.cameras.new("eye")
    lens.sensor_fit, lens.angle_y = "VERTICAL", 2 * math.atan(data["half"] / data["eye"])
    eye = bpy.data.objects.new("eye", lens)
    eye.location = (0, 0, data["eye"])
    scene.collection.objects.link(eye)
    scene.camera = eye

    scene.render.filepath = os.path.abspath(os.path.join(out, f"{pose['name']}.png"))
    bpy.ops.render.render(write_still=True)
    print("rendered", pose["name"])
