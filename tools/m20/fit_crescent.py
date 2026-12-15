"""Reproduce the two local camera fits for the December 15 walk.
Needs numpy and scipy. Coordinates are hand picks on frames scaled to
1280 x 720, origin at top left. No image data, EXIF or absolute GPS here.

The first five frames share focal length and plinth scale. The 198 s
close-up constrains the pavement cross-section separately. There is no
absolute survey control. Eye height, speed and intrinsic priors stabilize
the otherwise ambiguous solutions. Only used during authoring.
"""

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

np.set_printoptions(precision=3, suppress=True)
# [plinth top l,r, bottom l,r, disc top bottom left right], near edge picks, north water line, leftmost arc x, initial pose
observations = [
    (
        172,
        [
            [775, 144],
            [1045, 145],
            [775, 154],
            [1045, 160],
            [882, 97],
            [882, 144],
            [872, 121],
            [893, 121],
        ],
        [[0, 608], [225, 716]],
        [[703, 207], [975, 225], [1200, 237]],
        662,
        [32, 2.2, 26, 73, -10, 0],
    ),
    (
        177,
        [
            [857, 111],
            [1271, 106],
            [857, 123],
            [1271, 123],
            [1019, 55],
            [1019, 109],
            [1004, 82],
            [1035, 82],
        ],
        [[0, 479], [310, 618], [510, 702]],
        [[750, 170], [958, 196], [1200, 207]],
        724,
        [27, 2.2, 31, 69, -12, -1],
    ),
    (
        181,
        [
            [552, 142],
            [1038, 138],
            [552, 154],
            [1038, 154],
            [749, 86],
            [749, 140],
            [730, 114],
            [767, 114],
        ],
        [],
        [[454, 206], [700, 226], [1120, 241]],
        383,
        [22.5, 2.2, 32, 51, -11, -1],
    ),
    (
        184.54,
        [
            [590, 137],
            [1178, 119],
            [590, 150],
            [1178, 136],
            [829, 70],
            [829, 129],
            [807, 100],
            [853, 100],
        ],
        [],
        [[467, 198], [749, 223], [1050, 225]],
        389,
        [19, 2.2, 34, 47, -11, -2.7],
    ),
    (
        187.33,
        [
            [798, 144],
            None,
            [798, 157],
            None,
            [1086, 69],
            [1086, 131],
            [1058, 100],
            [1115, 100],
        ],
        [],
        [[657, 214], [874, 227], [1126, 230]],
        564,
        [15, 2.2, 35, 49, -10, -3],
    ),
]


def fun(args, out=False):
    scale, v, F = args[:3]
    result = [(scale - 1) / 0.12, (v - 10.36) / 1.2, (F - 1270) / 200]
    prev = None
    h = 1.26
    r = 50.42
    for i, (t, obs, near, far, edge, _) in enumerate(observations):
        X, Y, Z, az, pitch, roll = args[3 + 6 * i : 9 + 6 * i]
        mat = Rotation.from_euler("YXZ", [az, pitch, roll], degrees=True).as_matrix()
        eye = np.array([X, Y, Z])

        def project(points):
            camera = (points - eye) @ mat
            return np.array([640, 360]) + camera[:, :2] * [F, -F] / (-camera[:, 2:])

        def rays(points, plane):
            vectors = (
                np.c_[(np.array(points) - [640, 360]) / [F, -F], -np.ones(len(points))]
                @ mat.T
            )
            return eye + vectors * ((plane - Y) / vectors[:, 1:2])

        def radial(points, rr=r):
            return np.hypot(points[:, 0] + 0.312, points[:, 2] + 15.144) - rr

        ties = np.array(
            [
                [-9.69, 0.39, 0.32],
                [9.69, 0.39, 0.32],
                [-9.69, 0, 0.32],
                [9.69, 0, 0.32],
                [0, 1.97, 0.085],
                [0, 0.39, 0.085],
                [-0.79, 1.18, 0.085],
                [0.79, 1.18, 0.085],
            ]
        ) * scale + np.array([0, h, v])
        pts = project(ties)
        residual = np.array([a - b for a, b in zip(pts, obs) if b is not None])
        result.extend(residual.ravel() / 2)
        dist = radial(eye[None])[0]
        result.extend(
            [(Y - 2.24) / 0.15, (dist - 1.8) / 0.67, min(0, dist - 0.6) / 0.06]
        )
        ray = near if near else [[0, 719], [600, 719], [1279, 719]]
        edgeDist = radial(rays(ray, 0.725))
        result.extend((edgeDist if near else np.maximum(0, edgeDist + 0.1)) / 0.067)
        theta = np.linspace(-1.065, 1.065, 250)
        arc = np.stack(
            [
                31.69 * np.sin(theta) - 0.185,
                np.zeros(len(theta)),
                31.69 * np.cos(theta) - 15.432,
            ],
            axis=1,
        )
        uv = project(arc)
        diff = np.array(
            [np.interp(xx, *uv[uv[:, 0].argmin() :].T) - yy for xx, yy in far]
        )
        result.extend(diff / 4.5)
        result.append((uv[:, 0].min() - edge) / 15)
        if prev is not None:
            dt = t - prev[1]
            result.append((np.linalg.norm((eye - prev[0])[[0, 2]]) / dt - 1.28) / 0.27)
        prev = eye, t
        if out:
            print(
                t,
                eye,
                [round(float(p), 3) for p in [az, pitch, roll, dist]],
                "sign",
                round(np.max(np.abs(residual)), 2),
                "near",
                edgeDist,
                "far",
                diff,
                round(uv[:, 0].min() - edge, 1),
            )
    return np.array(result)


init = [0.9, 9.75, 1200] + [a for *_, pose in observations for a in pose]
p = least_squares(fun, init, max_nfev=160, diff_step=1.0e-5)
print(
    "scale, plinth v, focal length, vfov",
    p.x[:3],
    2 * np.degrees(np.arctan(360 / p.x[2])),
)
fun(p.x, True)

# Walk close-up. Position along the arc cannot be identified by concentric
# lines alone. Fix u at 0.5 m using the approach and the west bridge.
# grouped near edge, inner cap, stripe, drain, lawn
edges = [
    [[588, 263], [611, 302], [718, 396], [873, 492], [1049, 599], [1265, 719]],
    [[521, 273], [526, 316], [550, 365], [628, 445], [741, 566], [857, 675]],
    [[389, 306], [344, 403], [330, 524], [334, 650]],
    [[0, 652], [85, 507], [202, 375], [338, 274]],
    [[0, 434], [121, 360], [250, 294], [391, 234], [559, 194]],
]


def fit(x):
    z, y, az, pt, r, cap, stripe, drain, width, f = x
    m = Rotation.from_euler("YXZ", [az, pt, r], degrees=True).as_matrix()
    eye = np.array([0.5, y, z])

    def residual(pts, h, dist):
        vec = np.c_[(np.array(pts) - [640, 360]) / [f, -f], -np.ones(len(pts))] @ m.T
        points = eye + vec * ((h - y) / vec[:, 1:2])
        radial = np.hypot(points[:, 0] + 0.312, points[:, 2] + 15.144) - 50.42 - dist
        return radial * (np.abs(vec[:, 1]) * f / (y - h))

    result = []
    for i, (p, d) in enumerate(zip(edges, [0, cap, stripe, drain, width])):
        result.extend(residual(p, 0.725 if i < 2 else 0.59, d) / 6.0)
    result.extend(
        (x - [36.91, 2.22, 80, -11, -4, 0.56, 1.632, 2.62, 3.06, 1154])
        / [0.35, 0.05, 6, 3, 1, 0.09, 0.17, 0.19, 0.27, 25]
    )
    return result


x = np.array([36.91, 2.22, 80, -11, -4, 0.56, 1.632, 2.62, 3.06, 1154])

p = least_squares(fit, x)
print("198 s: v, y, yaw, pitch, roll, cap, stripe, drain, width, f, vfov")
print(p.x, 2 * np.degrees(np.arctan(360 / p.x[-1])))
