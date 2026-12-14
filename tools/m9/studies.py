"""Generate isolated, metre-scale M9 studies. Run in Blender's factory background mode."""

import bpy
import bmesh
import json
import random
from math import cos, sin, pi, exp, hypot
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "out/m9/generated"
OUT.mkdir(parents=True, exist_ok=True)
REF = json.loads((OUT.parent / "index.json").read_text(encoding="utf8"))
MAP = json.loads((ROOT / "scenes/seu-lake/map.json").read_text(encoding="utf8"))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def mat(name, rgb, metal=0, rough=0.58):
    item = bpy.data.materials.new(name)
    item.use_nodes = True
    c = tuple(
        ((int(rgb[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)
    ) + (1,)
    item.diffuse_color = c
    p = item.node_tree.nodes.get("Principled BSDF").inputs
    for k, v in [("Base Color", c), ("Metallic", metal), ("Roughness", rough)]:
        p[k].default_value = v
    return item


def obj(name, points, faces, material=None, bevel=0, colors=None):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(points, [], faces)
    geo.update()
    o = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(o)
    for m in material if isinstance(material, list) else [material]:
        if m:
            geo.materials.append(m)
    if colors is not None:
        geo.polygons.foreach_set("material_index", colors)
    if bevel:
        mod = o.modifiers.new("Soft edges", "BEVEL")
        mod.width, mod.segments, mod.harden_normals = bevel, 3, True
    return o


def loft(name, rings, m, bevel=0):
    n = len(rings[0])
    faces = [list(reversed(range(n)))]
    for k in range(0, (len(rings) - 1) * n, n):
        for i in range(n):
            a, b = k + i, k + (i + 1) % n
            faces.append([a, b, b + n, a + n])
    faces.append(list(range((len(rings) - 1) * n, len(rings) * n)))
    return obj(name, [p for r in rings for p in r], faces, m, bevel)


def box(name, pos, size, m, bevel=0):
    a, b, h = (v / 2 for v in size)
    o = loft(
        name,
        [[(x, y, z) for x, y in ((-a, -b), (a, -b), (a, b), (-a, b))] for z in (-h, h)],
        m,
        bevel,
    )
    o.location = pos
    return o


def tube(name, a, b, r, m, n=16):
    a, b = Vector(a), Vector(b)
    ray = b - a
    o = loft(
        name,
        [
            [(r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z) for i in range(n)]
            for z in (-ray.length / 2, ray.length / 2)
        ],
        m,
    )
    for i in range(1, n + 1):
        o.data.polygons[i].use_smooth = True
    o.rotation_euler = ray.to_track_quat("Z", "Y").to_euler()
    o.location = (a + b) / 2
    return o


def disc(name, x, y, z, r, h, m):
    return tube(name, (x, y, z - h / 2), (x, y, z + h / 2), r, m, 40)


def rounded(name, pos, w, d, h, r, m):
    xy = [
        (sx * (w / 2 - r) + r * cos(a), sy * (d / 2 - r) + r * sin(a))
        for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
        for a in [(i + j / 6) * pi / 2 for j in range(7)]
    ]
    o = loft(name, [[(x, y, z) for x, y in xy] for z in (-h / 2, h / 2)], m, 0.002)
    o.location = pos
    return o


def save(name):
    # The editable copy created on the first run is never overwritten.
    master = OUT.parent / "masters" / REF["revision"] / (name + ".blend")
    master.parent.mkdir(exist_ok=True)
    bpy.context.view_layer.update()
    if not master.exists():
        bpy.ops.wm.save_as_mainfile(filepath=str(master), copy=True, compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / (name + ".glb")),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_extras=True,
    )


def boat():
    reset()
    paint = mat("Hull • orange", "E44710", 0.06, 0.32)
    rubber = mat("Rubber", "192128", 0, 0.56)
    white = mat("Hatch • white", "F1F2EE", 0.04, 0.26)
    steel = mat("Brushed aluminium", "BFC6CA", 0.72, 0.29)
    blue = mat("Receiver housing", "243645", 0.46, 0.2)
    dark = mat("Profile groove", "44525A", 0.3, 0.49)
    profiles = REF["mesh"]["profilesMm"]

    def ring(z, band, scale, shift=0):
        edge = []
        for r in profiles:
            # Lift the forefoot towards the stem where the scan ends above this cut.
            rise = max(0, min(1, (r[0] - 300) / 235)) if band == 3 else 0
            edge.append(
                (
                    max(0.003, r[band] * 0.001 * scale),
                    r[0] * 0.001 + shift - 0.056 * rise,
                    z + rise * rise * (-0.043 - z),
                )
            )
        return edge + [(-x, y, z) for x, y, z in reversed(edge)]

    # Missing ends of the lower sections taper inwards. Heights remain provisional.
    shell = loft(
        "Hull",
        [
            ring(-0.14, 3, 0.74, -0.01),
            ring(-0.088, 3, 1),
            ring(-0.018, 2, 0.98),
            ring(0.115, 1, 1),
            ring(0.132, 1, 0.985),
        ],
        paint,
        0.004,
    )
    shell["source"] = "Meshy • sampled transverse sections, M9"
    loft(
        "RubRail",
        [
            ring(-0.026, 2, 1, 0.006),
            ring(-0.014, 2, 1.003, 0.012),
            ring(-0.002, 2, 1, 0.005),
        ],
        rubber,
        0.003,
    )
    for side in (-1, 1):
        tube(
            "AftBumper",
            (side * 0.251, -0.494, -0.014),
            (side * 0.251, -0.507, -0.014),
            0.011,
            rubber,
        )
    for x in (-0.145, 0.145):
        for z in [-0.16, -0.18, -0.20, -0.22]:
            tube("Grid", (x - 0.043, -0.486, z), (x + 0.043, -0.486, z), 0.003, paint)
        for dx in (-0.045, 0.045):
            tube("Keel", (x + dx, -0.484, -0.226), (x + dx, -0.19, -0.12), 0.006, paint)
        disc("SternPost", x, -0.481, -0.171, 0.004, 0.115, rubber)
    for name, y, hinge in [("Bow", 0.137, -1), ("Stern", -0.278, -1)]:
        rounded(name + "Seal", (0, y, 0.137), 0.383, 0.282, 0.009, 0.049, dark)
        cap = rounded(name + "Hatch", (0, y, 0.148), 0.379, 0.278, 0.02, 0.047, white)
        cap["hingeY"] = y + hinge * 0.139
        cap["travelVerified"] = False
        disc(name + "Recess", 0, y + 0.035, 0.159, 0.042, 0.002, steel)
        box(
            name + "Handle", (0, y + 0.035, 0.165), (0.063, 0.023, 0.012), white, 0.004
        ).rotation_euler[2] = 0.37
        for x in (-0.11, 0, 0.11):
            tube(
                name + "Hinge",
                (x - 0.021, y + hinge * 0.136, 0.151),
                (x + 0.021, y + hinge * 0.136, 0.151),
                0.005,
                white,
            )
    # All equipment bases sit on the deck or on the cross-member, never on the lids.
    box("FrameFoot", (0, -0.066, 0.139), (0.34, 0.116, 0.012), rubber, 0.004)
    for x in (-0.119, 0.119):
        for y in (-0.112, -0.019):
            box("Extrusion", (x, y, 0.254), (0.021, 0.021, 0.222), steel, 0.001)
            for side in (-1, 1):
                box(
                    "Groove",
                    (x + side * 0.0106, y, 0.254),
                    (0.0009, 0.005, 0.216),
                    dark,
                )
                box("Slot", (x, y + side * 0.0106, 0.254), (0.005, 0.0009, 0.216), dark)
            box("Bracket", (x, y, 0.157), (0.036, 0.032, 0.015), steel, 0.002)
            disc("M6", x + 0.012, y, 0.166, 0.004, 0.004, dark)
        box("FrameCross", (x, -0.065, 0.363), (0.021, 0.14, 0.021), steel, 0.001)
    box("SensorPlate", (0, -0.063, 0.38), (0.269, 0.16, 0.012), steel, 0.002)
    for x in (-0.115, 0.115):
        for y in (-0.117, -0.013):
            disc("PlateBolt", x, y, 0.39, 0.005, 0.01, dark)
    for z, r, h, m in [
        (0.398, 0.067, 0.023, steel),
        (0.445, 0.064, 0.071, blue),
        (0.488, 0.067, 0.016, steel),
    ]:
        disc("Scanner", 0, -0.065, z, r, h, m)
    disc("Mast", 0, -0.064, 0.254, 0.032, 0.22, blue)
    for side, y in [("Fore", 0.456), ("Aft", -0.469)]:
        disc(side + "Stem", 0, y, 0.187, 0.009, 0.11, steel)
        disc(side + "Rim", 0, y, 0.245, 0.079, 0.013, dark)
        disc(side + "Disc", 0, y, 0.254, 0.078, 0.012, white)
        disc(side + "Dome", 0, y, 0.261, 0.068, 0.006, white)
    box("CameraFoot", (0, 0.346, 0.141), (0.098, 0.083, 0.011), rubber, 0.004)
    box("CameraPost", (0, 0.347, 0.242), (0.018, 0.019, 0.191), steel, 0.001)
    box("Camera", (0, 0.372, 0.34), (0.096, 0.044, 0.031), white, 0.009)
    tube("Lens", (0, 0.394, 0.34), (0, 0.401, 0.34), 0.012, blue)
    for i in range(14):
        a, b = i * pi / 14, (i + 1) * pi / 14
        tube(
            "Cable",
            (
                0.025 + 0.043 * sin(a),
                -0.07 + 0.025 * sin(a * 2),
                0.253 + 0.105 * cos(a),
            ),
            (
                0.025 + 0.043 * sin(b),
                -0.07 + 0.025 * sin(b * 2),
                0.253 + 0.105 * cos(b),
            ),
            0.003,
            rubber,
            8,
        )
    # A separate number mesh keeps the livery independent of the shell.
    bpy.ops.object.text_add(location=(0, -0.506, 0.054), rotation=(pi / 2, 0, 0))
    number = bpy.context.object
    number.data.body = "3"
    number.data.align_x = number.data.align_y = "CENTER"
    number.data.size = 0.1
    number.data.extrude = 0.001
    number.data.materials.append(rubber)
    bpy.ops.object.convert(target="MESH")
    bpy.context.object.name = "Number_03"

    def conform(decal, side):
        # Sample the bevelled side at each vertex, so the free-standing number
        # remains readable as the side panel tapers towards the deck.
        bpy.context.view_layer.update()
        surface = shell.evaluated_get(bpy.context.evaluated_depsgraph_get())
        matrix = decal.matrix_world.copy()
        inverse = matrix.inverted()
        for v in decal.data.vertices:
            p = matrix @ v.co
            ok, hit, _, _ = surface.ray_cast((side * 0.6, p.y, p.z), (-side, 0, 0))
            assert ok
            p.x = hit.x + side * 0.0016 + (p.x - side * 0.252)
            v.co = inverse @ p
        decal.data.update()

    for side in (-1, 1):
        bpy.ops.object.text_add(
            location=(side * 0.252, 0.159, 0.061), rotation=(pi / 2, 0, side * pi / 2)
        )
        n = bpy.context.object
        n.data.body = "3"
        n.data.align_x = n.data.align_y = "CENTER"
        n.data.size = 0.081
        n.data.extrude = 0.0005
        n.data.materials.append(rubber)
        bpy.ops.object.convert(target="MESH")
        bpy.context.object.name = "SideNumber_03"
        conform(bpy.context.object, side)
        bpy.ops.mesh.primitive_torus_add(
            location=(side * 0.252, 0.159, 0.061),
            rotation=(0, pi / 2, 0),
            major_radius=0.048,
            minor_radius=0.0015,
            minor_segments=6,
        )
        bpy.context.object.name = "LiveryRing"
        bpy.context.object.data.materials.append(rubber)
        conform(bpy.context.object, side)
    save("boat")


def west():
    reset()
    r = random.Random(2314)
    sand = [
        mat("Bank" + str(i), c)
        for i, c in enumerate(
            ["595046", "796546", "87724E", "635E34", "788341", "798446"]
        )
    ]
    stone = [
        mat("Schist" + str(i), c)
        for i, c in enumerate(
            ["46493E", "585A50", "6E6961", "777568", "838078", "98948A"]
        )
    ]
    grass = [
        mat("Grass" + str(i), c)
        for i, c in enumerate(
            ["526E2D", "6C812E", "80984B", "A5AD50", "9FA76F", "B4AD6E"]
        )
    ]
    water = mat("Local water • relative zero", "2D545B", 0.16, 0.23)

    def edge(x):
        return 0.14 * cos(2.9 * x) - 0.22 * exp(-x * x * 3) + 0.09 * sin(x * 5)

    def height(x, y):
        d = y - edge(x)
        return d * 0.16 + 0.014 * sin(x * 7) * cos(y * 12) + 0.016 * sin(x * 17 + y * 3)

    vertices, faces, col = [], [], []
    for j in range(41):
        for i in range(81):
            x, y = i * 0.075 - 3, j * 0.075 - 0.75
            z = height(x, y)
            vertices.append((x, y, z))
            if i * j:
                a = len(vertices) - 1
                faces.append([a - 82, a - 81, a, a - 1])
                trail = abs(x + 0.69 * y + 0.25) < 0.32 + 0.09 * cos(y * 9)
                col.append(
                    0
                    if z < 0.04
                    else r.choice([1, 2])
                    if trail
                    else r.choice([3, 4, 5])
                )
    obj("Slope", vertices, faces, sand, colors=col)
    outline = [
        *range(81),
        *range(161, len(vertices), 81),
        *range(len(vertices) - 2, len(vertices) - 82, -1),
        *range(39 * 81, 0, -81),
    ]
    rim = [vertices[i] for i in outline]
    sides = [
        [i, (i + 1) % len(rim), (i + 1) % len(rim) + len(rim), i + len(rim)]
        for i in range(len(rim))
    ]
    obj("SoilCut", [(x, y, -0.184) for x, y, _ in rim] + rim, sides, sand[0])
    box("Waterline", (0, -1.29, -0.042), (6, 3.49, 0.084), water)

    def rock(name, cx, cy, rx, ry, sz):
        rings = []
        outline = [r.uniform(0.83, 1.14) for i in range(12)]
        for h, scale in [
            (-0.06, 0.91),
            (0.06, 1),
            (0.121, 0.94),
            (0.148, 0.96),
            (0.17, 0.93),
            (0.20, 0.8),
            (0.213, 0.51),
        ]:
            row = []
            for i, s in enumerate(outline):
                a = i * pi / 6
                k = s * scale * r.uniform(0.91, 1.07)
                row.append(
                    (
                        cx + rx * k * cos(a),
                        cy + ry * k * sin(a),
                        sz * (h + 0.031 * sin(a) + r.uniform(-0.014, 0.014)),
                    )
                )
            rings.append(row)
        ob = loft(name, rings, stone)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.normal_update()
        for f in bm.faces:
            f.material_index = max(
                0,
                min(
                    5, int(f.calc_center_median().z / sz * 16 + r.random() + f.normal.z)
                ),
            )
        bm.to_mesh(ob.data)
        bm.free()

    rock("S1", 1.21, -0.05, 0.82, 0.58, 1.05)
    rock("S2", -1.27, -0.18, 0.69, 0.57, 0.97)
    for i in range(42):
        x = r.uniform(-2.91, 2.91)
        k = r.uniform(0.08, 0.41)
        rock("Gravel", x, edge(x) + r.uniform(-0.31, 0.27), k * 0.43, k * 0.36, k)
    verts, indices, tones = [], [], []
    for _ in range(2360):
        x, y = r.uniform(-2.96, 2.96), r.uniform(-0.28, 2.21)
        if y < edge(x) - 0.03 or (y < 0.42 and 0.43 < abs(x) < 1.89):
            continue
        if abs(x + 0.69 * y + 0.25) < 0.29 + 0.11 * sin(y * 6) and r.random() < 0.94:
            continue
        tall = r.uniform(0.085, 0.28) * (0.64 + 0.38 * sin(4 * x + 2 * y)) + 0.04
        for _ in range(8):
            a = r.random() * 2 * pi
            px, py = x + r.uniform(-0.05, 0.05), y + r.uniform(-0.05, 0.05)
            pz = height(px, py) - 0.015
            k = len(verts)
            h = r.uniform(0.45, 1.24) * tall
            dx, dy = 0.78 * h * cos(a), 0.78 * h * sin(a)
            w = r.uniform(0.003, 0.012)
            for b, t in ((0, 1), (0.25, 0.76)):
                for s in (-1, 1):
                    verts.append(
                        (
                            px + dx * b + w * s * t * sin(a),
                            py + dy * b - w * s * t * cos(a),
                            pz + (0 if not b else 0.67 * h),
                        )
                    )
            verts.append((px + dx, py + dy, pz + h * 0.88))
            indices.extend([[k, k + 1, k + 3, k + 2], [k + 2, k + 3, k + 4]])
            color = r.choices(range(5), weights=[4, 6, 6, 3, 1])[0]
            tones.extend([color, color + 1])
    obj("ShoreGrass", verts, indices, grass, colors=tones)
    save("west")


def east():
    reset()
    wall = mat("Limestone", "C6BFAE")
    rail = mat("Grey stone", "9F998C")
    grout = mat("Joint", "817D73")
    glass = mat("Curtain wall", "456575", 0.42, 0.2)
    steel = mat("Fins", "DCDCD8", 0.42, 0.3)
    bronze = mat("Wing", "744535", 0.31)
    floor = mat("Recess", "353D43")
    # Bridge length and road width are from map.json. Three spans are a visible study only.
    road = next(r for r in MAP["roads"] if r["id"] == REF["candidates"]["bridge"])
    (ax, az), (bx, bz) = road["points"]
    span = hypot(ax - bx, az - bz) / 3
    d = road["width"]
    left = -3 * span
    for i in range(3):
        x = left + (i + 0.5) * span
        rad = span / 2 - 0.61
        for k in range(24):
            a, b = k * pi / 24, (k + 1) * pi / 24

            def arc(t, offset):
                return (x + (rad + offset) * cos(t), 0.12 + (3.8 + offset) * sin(t))

            def slab(name, outline, depth, material):
                # Section viewed from the southern bank.
                loft(
                    name,
                    [[(u, y, z) for u, z in outline] for y in (depth / 2, -depth / 2)],
                    material,
                )

            slab(
                "Vault",
                [arc(a, 0), arc(a, 0.39), arc(b, 0.39), arc(b, 0)],
                d + 0.1,
                rail if k % 3 else grout,
            )
            slab(
                "Spandrel",
                [
                    arc(a, 0.39),
                    (arc(a, 0.39)[0], 4.68),
                    (arc(b, 0.39)[0], 4.68),
                    arc(b, 0.39),
                ],
                d,
                wall,
            )
    for i in range(4):
        x = left + i * span
        box("Pier", (x, 0, 2.27), (1.22, d, 4.82), wall)
        box("PierShoe", (x, 0, 0.21), (1.68, d + 0.68, 0.56), rail, 0.07)
    box("BridgeDeck", (left / 2, 0, 4.78), (-left + 0.42, d + 0.39, 0.29), rail, 0.05)
    for y in (-d / 2, d / 2):
        for i in range(43):
            x = left * (1 - i / 42)
            box("Post", (x, y, 5.46), (0.23, 0.23, 1.12), rail, 0.02)
        for i in range(42):
            box(
                "Panel",
                (left * (1 - (i + 0.5) / 42), y, 5.31),
                (-left / 42 - 0.18, 0.14, 0.63),
                wall,
                0.02,
            )
        box("Rail", (left / 2, y, 5.82), (-left, 0.24, 0.14), rail, 0.02)
    # The façade and bridge are juxtaposed on a display base, not geolocated together.
    box("Podium", (27, 4, 1.99), (38, 10, 4), floor)
    box("Terrace", (27.25, 2.5, 4.04), (39.5, 15, 0.59), steel, 0.05)
    box("Landing", (23, -1, 0.51), (48, 14, 1.14), wall, 0.04)
    for x in [8.5, 10, 17, 25, 33, 41, 45.9]:
        box("Colonnade", (x, -3.4, 2.42), (0.55, 0.58, 2.82), steel)
    for k in range(42):
        x = 0.25 + k * 1.12
        box("Quay rail", (x, -7.86, 1.60), (0.065, 0.06, 1.02), steel)
    for z in [1.42, 1.70, 2.08]:
        tube("Quay rail line", (0, -7.86, z), (46.28, -7.86, z), 0.043, steel)
    for k in range(20):
        box("Tread", (1 + k * 0.39, -3, 1.24 + 0.155 * k), (0.4, 4, 0.18), wall)
    for y in (-5, -1):
        tube("Handrail", (0.87, y, 2.25), (8.56, y, 5.27), 0.055, steel)
        for k in range(0, 20, 3):
            box(
                "Upright",
                (1 + k * 0.39, y, 1.76 + 0.155 * k),
                (0.059, 0.059, 1.1),
                steel,
            )
    for i in range(36):
        box("Baluster", (8.5 + i * 0.9, -5.04, 4.83), (0.055, 0.055, 1.12), steel)
    tube("TerraceRail", (8.5, -5, 5.32), (40, -5, 5.32), 0.048, steel)
    box("Glazing", (24, 5, 12.25), (31, 9, 16), glass)
    box("Bronze wing", (42.1, 4.8, 10.65), (10.3, 9.35, 12.8), floor)
    box("Wing lintel", (40.9, 4.8, 18.31), (12.33, 9.35, 3.0), glass)
    box("Wing trim", (41, 0, 16.89), (12.42, 0.78, 0.28), steel)
    for i in range(9):
        box("Wing transom", (39.5 + i * 0.92, 0, 18.31), (0.13, 0.67, 2.89), steel)
    for i in range(20):
        x = 8.55 + 1.62 * i
        box("Mullion", (x, 0.41, 12.2), (0.081, 0.16, 15.85), floor)
    for z in (7.9, 11.6, 15.3, 19):
        box("Transom", (24, 0.4, z), (31.1, 0.16, 0.11), floor)
    for i in range(5):
        x = 8 + i * 1.18
        box("Reveal", (x, -0.11, 14.98), (0.18, 1.1, 9.16), steel)
    box("Frame sill", (10.45, -0.01, 10.37), (5.2, 1.41, 0.32), steel)
    for i in range(13):
        box(
            "WingFins",
            (30.9 + i * 1.31, -0.19, 10.64),
            (0.28, 1.45, 12.89),
            bronze if i > 3 else steel,
        )
    for i in range(3):
        x = 7.93 + i * 2.72
        width = 39.8 - i * 5.31
        z = 21.4 + i * 3.38
        box("Setback", (x + width / 2, 5 + i, z), (width, 10, 3.35), glass)
        box(
            "Eave",
            (x + width / 2, -0.48 + i, z + 1.69),
            (width + 0.27, 1.25, 0.24),
            steel,
        )
        for j in range(27):
            box("Blade", (x + j * width / 26, -0.27 + i, z), (0.12, 0.78, 3.38), steel)
    box(
        "Channel",
        (left / 2 + 24, 2, -0.27),
        (-left + 52, 34, 0.45),
        mat("Channel water", "527A7B", 0.07, 0.21),
    )
    save("east")


if __name__ == "__main__":
    boat()
    west()
    east()
