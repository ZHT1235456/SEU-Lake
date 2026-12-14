"""M11 editable one-metre class study, exported from the preserved source on every build."""

import sys
import json
import hashlib
from pathlib import Path
from math import pi, cos, sin
import bpy
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from asset_paths import asset_path
sys.path.insert(0, str(ROOT / "tools/m9"))
from studies import REF, box, obj, loft, tube, rounded, disc, mat, reset  # noqa:E402

REV = "usv-m11.2"
MASTER = asset_path(f"workbench/{REV}/boat.blend")
OUT = ROOT / "out/m11"
OUT.mkdir(exist_ok=True, parents=True)
MASTER.parent.mkdir(exist_ok=True, parents=True)
Z = 0.127
LIDS = {"Bow": 0.133, "Stern": -0.336}
LENGTH = 0.274
WIDTH = 0.37
HINGE = Z + 0.018
BOW = 0.55
STERN = -0.55


def piece(name, kind, origin=(0, 0, 0), mount="Deck"):
    group = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(group)
    group.empty_display_type = "PLAIN_AXES"
    group.empty_display_size = 0.04
    group.location = origin
    group["kind"] = kind
    group["mount"] = mount
    group["stableId"] = name
    return group


def bind(parent, o, lod=2):
    # Work in world metres. The parent pivot is the edit and animation origin.
    o.parent = parent
    o.matrix_parent_inverse = Matrix.Translation(-parent.location)
    o["lastLOD"] = lod
    return o


def corner(x, y, w, length, r, n=10):
    return [
        (x + sx * (w / 2 - r) + r * cos(a), y + sy * (length / 2 - r) + r * sin(a))
        for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
        for a in [(k + i / n) * pi / 2 for i in range(n + 1)]
    ]


def band(parent, name, path, w, z, h, m, lod=1):
    # Closed sweep following the rounded rectangular edge, with no filled centre.
    p, q = path(w / 2), path(-w / 2)
    pts = [
        (x, y, z + dz) for ring, dz in [(p, 0), (p, h), (q, h), (q, 0)] for x, y in ring
    ]
    n = len(p)
    faces = []
    for k in range(4):
        for i in range(n):
            a = k * n + i
            b = k * n + (i + 1) % n
            faces.append([a, b, (b + n) % (4 * n), (a + n) % (4 * n)])
    return bind(parent, obj(name, pts, faces, m, min(h * 0.21, 0.00065)), lod)


def pipe(parent, name, points, radius, material, lod=1):
    path = bpy.data.curves.new(name, "CURVE")
    path.dimensions = "3D"
    path.resolution_u = 5
    path.bevel_depth = radius
    path.bevel_resolution = 2
    path.use_fill_caps = True
    s = path.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    for v, p in zip(s.bezier_points, points):
        v.co = p
        v.handle_left_type = v.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, path)
    bpy.context.collection.objects.link(o)
    path.materials.append(material)
    return bind(parent, o, lod)


def pivot_shape(name, x, y, base, profile, m, n=48):
    o = loft(
        name,
        [
            [
                (x + r * cos(2 * pi * i / n), y + r * sin(2 * pi * i / n), base + z)
                for i in range(n)
            ]
            for z, r in profile
        ],
        m,
    )
    for p in list(o.data.polygons)[1:-1]:
        p.use_smooth = True
    return o


def hull(parent, paint, rubber, dark, red):
    profiles = REF["mesh"]["profilesMm"]

    # Source end samples are incomplete. Keep the transom square, ease the stem to the centre.
    def ring(z, band, k=1, dy=0, rise=0):
        points = []
        for s in profiles:
            t = (s[0] + 495) / 1030
            x = max(0.003, s[band] * 0.001 * k)
            if band == 1 and t > 0.94:
                # Ease the narrow stem to a short rounded nose rather than a sharp point.
                x = max(x, 0.069 * (max(0, 1 - t) / 0.034) ** 0.52, 0.014)
            if band == 2 and t > 0.96:
                x = max(0.004, x * (1 - t) / 0.04)
            y = STERN + (BOW - STERN) * t + dy * max(0, (t - 0.58) / 0.42) ** 2
            points.append((x, y, z + rise * max(0, (t - 0.53) / 0.47) ** 2))
        return points + [(-x, y, z) for x, y, z in reversed(points)]

    # The taper under the bow comes from the lowest sampled section.
    def chine(z, k, retreat):
        coords = ring(z, 1, k, -retreat, 0.068)
        half = len(profiles)
        out = []
        for i, (x, y, h) in enumerate(coords):
            p = profiles[min(i, 2 * half - 1 - i)]
            x = (1 if x > 0 else -1) * max(
                0.002, (p[3] * 0.65 + p[1] * 0.35) * k * 0.001
            )
            out.append((x, y, h))
        return out

    body = loft(
        "MouldedShell",
        [
            chine(-0.103, 0.86, 0.127),
            chine(-0.088, 0.98, 0.1),
            ring(-0.041, 1, 0.997, -0.017, 0.033),
            ring(-0.011, 2, 0.948, -0.009, 0.01),
            ring(0.004, 2, 0.956, -0.005, 0.007),
            ring(0.097, 1, 1),
            ring(Z - 0.005, 1, 0.995),
            ring(Z, 1, 0.981),
        ],
        paint,
    )
    body["reference"] = "Meshy sections plus provisional bow, stern, freeboard and keel"
    for end, y in LIDS.items():
        cutter = loft(
            end + "Cutter",
            [
                [(x, s, z) for x, s in corner(0, y, 0.333, 0.241, 0.045)]
                for z in (-0.036, 0.21)
            ],
            None,
        )
        mod = body.modifiers.new(end + " opening", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = cutter
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)
    bevel = body.modifiers.new("Mould radius", "BEVEL")
    bevel.width = 0.0038
    bevel.segments = 4
    bevel.harden_normals = True
    for p in body.data.polygons:
        if abs(p.normal.z) < 0.36:
            p.use_smooth = True
    bind(parent, body)
    # Wrap the perimeter instead of capping across the hollow hull.
    outline = ring(0.002, 2, 1)
    n = len(outline)
    rail = []
    for i, (x, y, z) in enumerate(outline):
        before, after = outline[(i - 1) % n], outline[(i + 1) % n]
        edge = Vector((after[1] - before[1], before[0] - after[0])).normalized()
        for j in range(12):
            a = 2 * pi * j / 12
            inset = 0.011 * cos(a) - 0.007
            # Flat stern edge has a separate handle and cables.
            rail.append((x + edge.x * inset, y + edge.y * inset, z + 0.011 * sin(a)))
    faces = []
    for i in range(n - 1):
        for j in range(12):
            a = i * 12 + j
            b = i * 12 + (j + 1) % 12
            faces.append([a, a + 12, b + 12, b])
    bumper = bind(parent, obj("RubRail", rail, faces, rubber))
    for p in bumper.data.polygons:
        p.use_smooth = True
    for side in [-1, 1]:
        x = side * 0.159
        # Appearance only. The underbody and installation details are unmeasured.
        for i in range(9):
            z = -0.101 - 0.011 * i
            bind(
                parent,
                tube(
                    "AftGuard",
                    (x - 0.052, -0.54, z),
                    (x + 0.052, -0.54, z),
                    0.0022,
                    red,
                    8,
                ),
                1,
            )
        for sx in [-1, 1]:
            xx = x + 0.053 * sx
            bind(
                parent,
                tube(
                    "Upright", (xx, -0.54, -0.191), (xx, -0.54, -0.09), 0.0036, red, 10
                ),
            )
            for t in [0.12, 0.34, 0.64]:
                yy = -0.54 + 0.337 * t
                bind(
                    parent,
                    tube(
                        "GrilleRib",
                        (xx, yy, -0.191 + t * 0.1),
                        (xx, yy, -0.089),
                        0.0028,
                        red,
                        8,
                    ),
                    1,
                )
            bind(
                parent,
                tube(
                    "GuardEdge",
                    (xx, -0.54, -0.191),
                    (xx, -0.203, -0.091),
                    0.004,
                    red,
                    8,
                ),
            )
            for j in range(8):
                bind(
                    parent,
                    tube(
                        "SideSlat",
                        (xx, -0.539, -0.108 - j * 0.011),
                        (
                            xx,
                            -0.54 + 0.337 * (0.083 - j * 0.011) / 0.1,
                            -0.108 - j * 0.011,
                        ),
                        0.0026,
                        red,
                        8,
                    ),
                    1,
                )
        bind(
            parent,
            box(
                "IntakeShadow", (x, -0.495, -0.122), (0.086, 0.066, 0.054), dark, 0.007
            ),
        )
        bind(
            parent,
            tube("CableGland", (x, -0.551, 0.092), (x, -0.565, 0.092), 0.012, dark, 8),
            1,
        )
        pipe(
            parent,
            "AftCable",
            [
                (x, -0.561, 0.092),
                (x, -0.578, 0.063),
                (x, -0.574, -0.064),
                (x, -0.535, -0.121),
            ],
            0.004,
            rubber,
        )
    bind(
        parent, box("AftGrip", (0, -0.572, 0.085), (0.136, 0.017, 0.016), rubber, 0.004)
    )
    for x in [-0.059, 0.059]:
        bind(
            parent,
            box("GripMount", (x, -0.558, 0.087), (0.017, 0.031, 0.019), rubber, 0.003),
        )
    for x in [-0.048, 0.048]:
        bind(
            parent,
            box(
                "BowGripLeg",
                (x, 0.417, Z + 0.017),
                (0.014, 0.019, 0.034),
                rubber,
                0.003,
            ),
        )
    bind(
        parent,
        box("BowGrip", (0, 0.417, Z + 0.034), (0.11, 0.019, 0.014), rubber, 0.003),
    )
    return body


def hatch(base, end, y, white, gasket, steel, inside, deckpad):
    back = y - LENGTH / 2
    lid = piece(end + "Hatch", "hinged", (0, back, HINGE))
    lid["axis"] = "X"
    lid["testAngleDeg"] = 74 if end == "Bow" else 55
    lid["travelVerified"] = False
    bind(
        base, rounded(end + "Well", (0, y, -0.032), 0.331, 0.239, 0.007, 0.044, inside)
    )
    for x in [-0.073, 0.073]:
        bind(
            base,
            box("WellRib", (x, y, -0.025), (0.016, 0.173, 0.011), gasket, 0.003),
            1,
        )
    band(
        base,
        "Coaming",
        lambda v: corner(0, y, 0.347 + 2 * v, 0.255 + 2 * v, 0.048 + v),
        0.026,
        Z - 0.014,
        0.023,
        white,
        2,
    )
    band(
        base,
        "Gasket",
        lambda v: corner(0, y, 0.338 + 2 * v, 0.245 + 2 * v, 0.044 + v),
        0.004,
        Z + 0.008,
        0.003,
        gasket,
        1,
    )
    for side in (-1, 1):
        for i in range(3):
            bind(
                base,
                disc(
                    "SealBolt",
                    side * 0.178,
                    y + (i - 1) * 0.064,
                    Z + 0.0095,
                    0.0027,
                    0.0017,
                    steel,
                ),
                0,
            )
    # White operator grip and moulded recess are integral to the hatch, no sensor parented here.
    bind(
        lid,
        rounded(end + "Cover", (0, y, Z + 0.017), WIDTH, LENGTH, 0.014, 0.055, white),
    )
    bind(
        lid,
        rounded(
            "NonSlip",
            (0, y, Z + 0.0245),
            WIDTH - 0.044,
            LENGTH - 0.042,
            0.0014,
            0.04,
            deckpad,
        ),
        1,
    )
    bind(lid, disc("HandleDish", 0, y + 0.041, Z + 0.0255, 0.042, 0.0018, white))
    bind(lid, disc("HandleInset", 0, y + 0.041, Z + 0.0267, 0.034, 0.0008, deckpad), 1)
    bind(lid, disc("TurnLock", 0, y + 0.047, Z + 0.030, 0.016, 0.007, white))
    key = bind(
        lid,
        rounded(
            "Latch", (0.015, y + 0.038, Z + 0.032), 0.052, 0.019, 0.009, 0.008, white
        ),
    )
    key.rotation_euler.z = -0.47
    for x in [-0.11, 0, 0.11]:
        bind(
            lid,
            tube(
                "MovingBarrel",
                (x - 0.016, back, HINGE),
                (x + 0.016, back, HINGE),
                0.006,
                white,
                20,
            ),
        )
        for side in (-1, 1):
            bind(
                base,
                tube(
                    "FixedBarrel",
                    (x + side * 0.017, back, HINGE),
                    (x + side * 0.024, back, HINGE),
                    0.0063,
                    white,
                    16,
                ),
                1,
            )
        bind(
            base,
            tube(
                "HingePin",
                (x - 0.025, back, HINGE),
                (x + 0.025, back, HINGE),
                0.002,
                steel,
                10,
            ),
            1,
        )
    for x in [-0.137, 0.137]:
        bind(
            lid, box("LidRib", (x, y, Z + 0.009), (0.01, 0.173, 0.005), white, 0.002), 1
        )


def equipment(steel, dark, rubber, white, blue, red):
    for end, y in [("Bow", 0.48), ("Stern", -0.516)]:
        o = piece(end + "Disc", "equipment", (0, y, Z))
        bind(o, disc("DiscPost", 0, y, Z + 0.049, 0.009, 0.098, steel))
        bind(o, disc("DiscSocket", 0, y, Z + 0.004, 0.016, 0.008, white), 1)
        bind(
            o,
            pivot_shape(
                "Dish",
                0,
                y,
                Z + 0.085,
                [(0, 0.014), (0.01, 0.04), (0.017, 0.076), (0.021, 0.081)],
                steel,
            ),
        )
        bind(o, disc("DomeRing", 0, y, Z + 0.107, 0.082, 0.004, dark))
        bind(
            o,
            pivot_shape(
                "Dome",
                0,
                y,
                Z + 0.109,
                [
                    (0, 0.082),
                    (0.005, 0.081),
                    (0.009, 0.078),
                    (0.016, 0.059),
                    (0.02, 0.027),
                    (0.021, 0.002),
                ],
                white,
            ),
        )
        bind(o, disc("Connector", 0.026, y, Z + 0.088, 0.005, 0.02, steel), 1)
        pipe(
            o,
            "DiscLead",
            [
                (0.026, y, Z + 0.085),
                (0.027, y, Z + 0.054),
                (0.019, y - 0.017, Z + 0.022),
                (0.023, y - 0.023, Z),
            ],
            0.0026,
            rubber,
        )
    mount = piece("Crossbar", "equipment", (0, -0.098, Z))

    def extrusion(pos, size, axis):
        bind(mount, box("Extrusion", pos, size, steel, 0.0017))
        # Raised aluminium rails and dark grooves on all exposed faces.
        for face in range(3):
            if face == axis:
                continue
            for sign in (-1, 1):
                p = list(pos)
                p[face] += sign * size[face] / 2
                d = [0.005] * 3
                d[face] = 0.00045
                d[axis] = size[axis] - 0.001
                bind(mount, box("Tslot", p, d, dark), 1)
        for sign in (-1, 1):
            p = list(pos)
            p[axis] += sign * size[axis] / 2
            q = p.copy()
            q[axis] += sign * 0.00055
            bind(mount, tube("Bore", p, q, 0.0037, dark, 12), 0)

    for y in [-0.158, -0.044]:
        extrusion((0, y, 0.294), (0.423, 0.021, 0.021), 0)
        for x in [-0.195, 0.195]:
            extrusion((x, y, 0.205), (0.021, 0.021, 0.156), 2)
            bind(
                mount,
                box("Anchor", (x, y, Z + 0.003), (0.043, 0.033, 0.006), steel, 0.001),
                1,
            )
            bind(
                mount,
                disc("AnchorHead", x * 0.922, y, Z + 0.008, 0.004, 0.004, dark),
                0,
            )
            bind(
                mount,
                box(
                    "CornerPlate",
                    (x * 0.93, y, 0.269),
                    (0.033, 0.016, 0.029),
                    steel,
                    0.002,
                ),
                1,
            )
            bind(
                mount,
                tube(
                    "Bolt",
                    (x * 0.915, y - 0.012, 0.269),
                    (x * 0.915, y + 0.011, 0.269),
                    0.004,
                    steel,
                    8,
                ),
                0,
            )
        for x in [-0.052, 0.052]:
            extrusion((x, y, 0.355), (0.022, 0.022, 0.101), 2)
    bind(
        mount,
        box("ScannerPlate", (0, -0.101, 0.409), (0.153, 0.151, 0.007), steel, 0.002),
    )
    for y in [-0.162, -0.04]:
        for x in [-0.06, 0.06]:
            bind(mount, tube("Hex", (x, y, 0.4125), (x, y, 0.417), 0.005, steel, 6), 0)
    scanner = piece("Scanner", "equipment", (0, -0.101, 0.4125), "Crossbar")
    for i, (z, h, r, m) in enumerate(
        [
            (0, 0.017, 0.061, steel),
            (0.017, 0.076, 0.059, blue),
            (0.093, 0.01, 0.062, steel),
        ]
    ):
        bind(
            scanner, disc("SensorBand" + str(i), 0, -0.101, 0.4125 + z + h / 2, r, h, m)
        )
    for i in range(4):
        bind(
            scanner,
            disc("Bezel", 0, -0.101, 0.415 + i * 0.003, 0.0613, 0.00085, dark),
            0,
        )
    bind(
        scanner,
        tube("SensorPort", (0, -0.161, 0.421), (0, -0.164, 0.421), 0.005, dark),
        1,
    )
    pipe(
        scanner,
        "SensorWire",
        [
            (0.017, -0.101, 0.413),
            (0.017, -0.122, 0.344),
            (0.039, -0.131, 0.268),
            (0.04, -0.093, 0.162),
        ],
        0.003,
        rubber,
    )
    radio = piece("ControlPanel", "equipment", (0, -0.101, Z))
    bind(
        radio, rounded("Panel", (0, -0.101, Z + 0.006), 0.32, 0.087, 0.012, 0.008, dark)
    )
    for x in [-0.098, 0.088]:
        bind(radio, disc("AerialSocket", x, -0.092, Z + 0.02, 0.011, 0.018, steel), 1)
        bind(
            radio,
            tube("Aerial", (x, -0.092, Z + 0.024), (x, -0.093, 0.279), 0.005, rubber),
        )
    bind(radio, disc("Switch", -0.037, -0.095, Z + 0.019, 0.014, 0.026, red), 1)
    for x in [-0.148, 0.148]:
        for y in [-0.13, -0.07]:
            bind(radio, disc("PanelScrew", x, y, Z + 0.013, 0.003, 0.002, steel), 0)
    front = piece("BowCamera", "equipment", (0, 0.344, Z))
    bind(
        front,
        rounded("CameraBase", (0, 0.344, Z + 0.003), 0.108, 0.089, 0.006, 0.007, dark),
    )
    bind(
        front,
        box("CameraUpright", (0, 0.348, 0.231), (0.02, 0.021, 0.196), steel, 0.001),
    )
    bind(front, box("CameraArm", (0, 0.371, 0.324), (0.02, 0.06, 0.016), steel, 0.001))
    bind(
        front,
        rounded("CameraShell", (0, 0.402, 0.326), 0.115, 0.037, 0.029, 0.013, white),
    )
    bind(front, tube("FrontGlass", (0, 0.419, 0.326), (0, 0.425, 0.326), 0.011, blue))
    for x in [-0.043, 0.043]:
        bind(front, disc("BaseCap", x, 0.31, Z + 0.007, 0.003, 0.002, steel), 0)
    pipe(
        front,
        "CameraLead",
        [
            (0.021, 0.392, 0.322),
            (0.016, 0.36, 0.302),
            (0.014, 0.34, 0.204),
            (0.026, 0.352, 0.135),
        ],
        0.0019,
        rubber,
        0,
    )


def livery(shell, ink):
    number = piece("Number_03", "number", mount="Hull")
    number["value"] = "3"
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for side in [0, 1, -1]:
        pos = (side * 0.25, 0.213, 0.067) if side else (0, STERN - 0.001, 0.017)
        rot = (pi / 2, 0, side * pi / 2)
        bpy.ops.object.text_add(location=pos, rotation=rot)
        label = bpy.context.object
        label.name = "SideDigit" if side else "AftDigit"
        label.data.body = "3"
        label.data.align_x = label.data.align_y = "CENTER"
        label.data.size = 0.064 if side else 0.092
        label.data.extrude = 0.00016
        label.data.materials.append(ink)
        bpy.ops.object.convert(target="MESH")
        letter = bpy.context.object
        path = []
        r = 0.039 if side else 0.062
        for i in range(64):
            a = i * pi / 32
            for d in [r, r + 0.0024]:
                path.append((d * cos(a), d * sin(a), 0))
        edge = obj(
            "HullRoundel",
            path,
            [
                [2 * i, 2 * i + 1, (2 * i + 3) % 128, (2 * i + 2) % 128]
                for i in range(64)
            ],
            ink,
        )
        edge.location = pos
        edge.rotation_euler = rot
        for part in [letter, edge]:
            bpy.context.view_layer.update()
            matrix = part.matrix_world.copy()
            inv = matrix.inverted()
            surface = shell.evaluated_get(deps)
            if side:
                for v in part.data.vertices:
                    p = matrix @ v.co
                    ok, hit, _, _ = surface.ray_cast(
                        (side * 0.65, p.y, p.z), (-side, 0, 0)
                    )
                    assert ok
                    p.x = hit.x + side * 0.0007 + (p.x - side * 0.25)
                    v.co = inv @ p
                part.data.update()
            bind(number, part)


def create():
    reset()
    paint = mat("Safety orange", "F06423", 0.04, 0.21)
    rubber = mat("Soft rubber", "16181B", 0, 0.67)
    steel = mat("Anodized aluminium", "D1D5D7", 0.74, 0.31)
    inside = mat("Inside liner", "4E2319", 0.04, 0.71)
    dark = mat("Graphite", "262930", 0.1, 0.4)
    white = mat("White moulding", "FCFCFA", 0.04, 0.29)
    pad = mat("Grip texture", "DFE5E4", 0, 0.85)
    blue = mat("Scanner glazing", "102534", 0.35, 0.12)
    red = mat("Red oxide", "A42815", 0.03, 0.46)
    base = piece("Hull", "fixed", mount="World")
    shell = hull(base, paint, rubber, dark, red)
    for key, y in LIDS.items():
        hatch(base, key, y, white, rubber, steel, inside, pad)
    equipment(steel, dark, rubber, white, blue, red)
    livery(shell, rubber)
    bpy.context.scene["revision"] = REV
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(MASTER), copy=True, compress=True)


def bounds(points):
    return [[round(f(p[k] for p in points), 6) for k in range(3)] for f in [min, max]]


def gl(xyz):
    x, y, z = xyz
    return [x, z, -y]


def export(level):
    bpy.ops.wm.open_mainfile(filepath=str(MASTER), load_ui=False, use_scripts=False)
    assert bpy.context.scene.get("revision") == REV
    deps = bpy.context.evaluated_depsgraph_get()
    groups = sorted(
        (o for o in bpy.context.scene.objects if o.get("stableId")),
        key=lambda g: g.name,
    )
    parts = []
    objects = []
    for group in groups:
        points = []
        faces = []
        indices = []
        smooth = []
        materials = []
        sourceNames = []
        volumes = []
        for o in sorted(group.children, key=lambda o: o.name):
            if o.get("lastLOD", 2) < level:
                continue
            mesh = o.evaluated_get(deps)
            geo = mesh.to_mesh()
            assert geo is not None
            offset = len(points)
            tr = group.matrix_world.inverted() @ o.matrix_world
            points.extend([tuple(tr @ v.co) for v in geo.vertices])
            if group["kind"] == "hinged":
                volumes.append(
                    dict(name=o.name, bounds=bounds([gl(p) for p in points[offset:]]))
                )
            sourceNames.append(o.name)
            for poly in geo.polygons:
                smooth.append(poly.use_smooth)
                m = geo.materials[poly.material_index]
                if m not in materials:
                    materials.append(m)
                indices.append(materials.index(m))
                faces.append([offset + i for i in poly.vertices])
            mesh.to_mesh_clear()
        assert points
        # One draw batch per material and independently movable module.
        item = obj("Batch_" + group.name, points, faces, materials, colors=indices)
        item.data.polygons.foreach_set("use_smooth", smooth)
        item.parent = group
        if level and group.get("kind") != "number":
            mod = item.modifiers.new("Distance simplification", "DECIMATE")
            mod.ratio = 0.52 if level == 1 else 0.19
            bpy.context.view_layer.objects.active = item
            bpy.ops.object.modifier_apply(modifier=mod.name)
            points = [tuple(v.co) for v in item.data.vertices]
        objects.extend([group, item])
        item.data.calc_loop_triangles()
        parts.append(
            dict(
                id=group.name,
                kind=group["kind"],
                mount=group["mount"],
                origin=gl(group.matrix_world.translation),
                bounds=bounds([gl(p) for p in points]),
                testAngleDeg=group.get("testAngleDeg"),
                triangleCount=len(item.data.loop_triangles),
                objects=sourceNames,
                volumes=volumes,
            )
        )
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.update()
    dest = OUT / f"usv-{level}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(dest),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_extras=True,
        export_materials="EXPORT",
        export_texcoords=False,
    )
    binary = dest.read_bytes()
    # The exporter can omit degenerate triangles after decimation. Count the actual indices.
    gltf = json.loads(binary[20 : 20 + int.from_bytes(binary[12:16], "little")])
    counts = {
        mesh["name"]: sum(
            gltf["accessors"][p["indices"]]["count"] // 3 for p in mesh["primitives"]
        )
        for mesh in gltf["meshes"]
    }
    for part in parts:
        part["triangleCount"] = counts["Batch_" + part["id"]]
    return dict(
        file=dest.name,
        sha256=hashlib.sha256(binary).hexdigest(),
        bytes=dest.stat().st_size,
        triangles=sum(p["triangleCount"] for p in parts),
        parts=parts,
    )


if __name__ == "__main__":
    if not MASTER.exists():
        create()
    before = hashlib.sha256(MASTER.read_bytes()).hexdigest()
    levels = [export(i) for i in range(3)]
    assert before == hashlib.sha256(MASTER.read_bytes()).hexdigest()
    assert levels[0]["triangles"] > levels[1]["triangles"] > levels[2]["triangles"]
    report = dict(
        revision=REV,
        unit="metre",
        axis="X starboard, Y up, -Z bow",
        blender=bpy.app.version_string,
        masterSha256=before,
        sourceLength=1.10,
        deck=Z,
        travelVerified=False,
        levels=levels,
    )
    (OUT / "parts.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf8"
    )
    print([(s["file"], s["triangles"], s["bytes"]) for s in levels])
