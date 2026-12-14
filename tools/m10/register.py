"""Constrained bundle fit for M10. Local image coordinates only. No online service."""

from pathlib import Path
import sys
import json
import math
import subprocess
import imageio_ffmpeg
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from asset_paths import asset_path
HERE = Path(__file__).parent
OBS = json.loads((HERE / "ties.json").read_text(encoding="utf8"))
MAP = json.loads((ROOT / "scenes/seu-lake/map.json").read_text(encoding="utf8"))
VIEWS = OBS["views"]
STRUCT = OBS["structure"]
assert STRUCT["waterLevel"] == 0 and all(
    len(s["height"]) == len(STRUCT["knots"])
    and s["height"][STRUCT["knots"].index(0)] == 0
    for s in STRUCT["sections"]
)
MAIN = next(i for i, r in enumerate(VIEWS) if r["second"] == 27)
M9 = json.loads((HERE.parent / "m9/views.json").read_text(encoding="utf8"))
HOLD = M9["holdout"]
assert not any(
    HOLD["from"] <= r["second"] < HOLD["to"] + 1 for r in VIEWS + OBS["near"]
)
assert not set(OBS["fit"]) & set(OBS["check"])
bridge = next(v for v in MAP["roads"] if v["id"] == "912640875")
a, b = np.array(bridge["points"])
axis = (b - a) / np.linalg.norm(b - a)
side = np.array([-axis[1], axis[0]])
building = next(v for v in MAP["buildings"] if v["id"] == "1056927538")


def anchors(x, spans=4):
    deck, low, high, terrace, front, start, end = x[4:11]

    def at(k, y):
        px, pz = a + (b - a) * k + side * bridge["width"] / 2
        return [px, y, pz]

    def wall(i, y):
        px, pz = building["points"][i]
        if i in (0, 1):
            return [x[11], y, x[12 + i]]
        return [px, y, pz]

    return dict(
        abutment=at(1, deck),
        pierFoot=at(x[14], STRUCT["springHeight"]),
        nextPier=at(1 - 2 / spans, STRUCT["springHeight"]),
        archCrown=at((1 + x[14]) / 2, deck - STRUCT["crownDepth"]),
        glassFoot=wall(0, low),
        glassHead=wall(0, high),
        glassEnd=wall(1, low),
        wing=wall(3, low),
        roofStep=[x[11] + 3, high + 3.6, x[12] + 2.4],
        stairTop=[front, terrace, start],
        stairFoot=[front, 2.7, start - STRUCT["stepRun"]],
        podiumRight=[front, terrace, end],
    )


def axes(angles):
    yaw, tilt, roll = np.radians(angles)
    c, s = np.cos(yaw), np.sin(yaw)
    right = np.array([c, 0, s])
    f = np.array([s, 0, -c])
    up = np.array([0, 1, 0])
    rise = up * np.cos(tilt) - f * np.sin(tilt)
    return np.array(
        [
            right * np.cos(roll) + rise * np.sin(roll),
            -rise * np.cos(roll) + right * np.sin(roll),
            f * np.cos(tilt) + up * np.sin(tilt),
        ]
    )


def project(x, angles, pts, frame=OBS["frame"]):
    xyz = (np.asarray(pts) - x[:3]) @ axes(angles).T
    return np.array(frame) / 2 + x[3] * xyz[:, :2] / xyz[:, 2:3]


def fit(prior, facade=True, shore=True, spans=4):
    guess = np.array(
        [-82, 4.1, 175, prior, 4.1, 13, 25, 6.5, 37, 142, 177, 57.262, 147.909, 173.236]
        + [v for s in VIEWS for v in s["prior"]]
    )
    spread = np.array(
        [3, 0.42, 5, 140, 0.9, 4, 5, 2, 12, 7, 8]
        + ([18, 5, 9] if facade else [0.001] * 3)
        + [v for _ in VIEWS for v in (6, 5, 3)]
    )
    ranges = [
        (-94, -74),
        (2, 7),
        (155, 190),
        (605, 1520),
        (2.9, 7),
        (7, 22),
        (18, 42),
        (3.7, 10),
        (8, 55),
        (127, 156),
        (169, 192),
        (10, 66),
        (130, 158),
        (167, 200),
    ]
    guess = np.insert(guess, 14, 1 - 1 / spans)
    spread = np.insert(spread, 14, 0.015 if shore else 0.00001)
    ranges += [(0.59, 0.81)] + [(45, 95), (-15, 17), (-6, 6)] * len(VIEWS)
    lake = next(v["points"] for v in MAP["water"] if v["id"] == MAP["lakeId"])
    shore0, shore1 = sorted(lake, key=lambda p: math.dist(p, [-74, 172]))[:2]
    nx, nz = np.array(shore0) - np.array(shore1)

    def residual(x):
        features = anchors(x, spans)
        pts = [features[k] for k in OBS["fit"]]
        errors = [(x - guess) / spread]
        if shore:
            d = abs((x[0] - shore0[0]) * nz - (x[2] - shore0[1]) * nx) / math.hypot(
                nx, nz
            )
            errors.append(np.array([(d - 9) / 1.6, max(0, x[8] + 5 - x[11]) / 0.5]))
        for r, angles in zip(VIEWS, x[15:].reshape((-1, 3))):
            uv = [r["points"][k] for k in OBS["fit"]]
            errors.append(((project(x, angles, pts) - uv) / 5).ravel())
        return np.concatenate(errors)

    opt = least_squares(
        residual, guess, bounds=tuple(zip(*ranges)), loss="soft_l1", x_scale="jac"
    )
    assert opt.success
    return opt.x


def describe(x, spans=4):
    features = anchors(x, spans)
    rows = []
    for r, angles in zip(VIEWS, x[15:].reshape((-1, 3))):
        keys = list(r["points"])
        xy = project(x, angles, [features[k] for k in keys])
        res = {}
        for k, uv in zip(keys, xy):
            d = uv - r["points"][k]
            res[k] = dict(
                role="fit" if k in OBS["fit"] else "check",
                uv=uv.tolist(),
                delta=d.tolist(),
                percent=float(np.linalg.norm(d) * 100 / OBS["frame"][0]),
            )
        horizon = 270 + x[3] * math.tan(math.radians(angles[1])) / math.cos(
            math.radians(angles[2])
        )
        rows.append(
            dict(
                second=r["second"],
                angles=angles.tolist(),
                horizonCentreY=horizon,
                points=res,
            )
        )
    return rows


def rotation_test(focal, sample, keys):
    # A rotation can explain much of a pan. A small remainder is not a depth measurement.
    def rays(record):
        uv = np.array([record[k] for k in keys]) - np.array(OBS["frame"]) / 2
        xyz = np.column_stack((uv, np.full(len(uv), focal)))
        return xyz / np.linalg.norm(xyz, axis=1)[:, None]

    start = sample[0]
    p = rays(start)
    out = []
    for end in sample[1:]:
        q = rays(end)
        u, _, v = np.linalg.svd(p.T @ q)
        rot = u @ np.diag([1, 1, np.linalg.det(u @ v)]) @ v
        rp = p @ rot
        err = focal * np.linalg.norm(
            rp[:, :2] / rp[:, 2:3] - q[:, :2] / q[:, 2:3], axis=1
        )
        out.append(
            dict(
                seconds=[start["second"], end["second"]],
                count=len(keys),
                medianPx=float(np.median(err)),
                maxPx=float(max(err)),
            )
        )
    return out


def shoreline_views(x):
    # The two stones stay fixed for every camera, also when their identification is dubious.
    z = OBS["shoreZ"]
    lake = next(w["points"] for w in MAP["water"] if w["id"] == MAP["lakeId"])
    p, q = next(
        (p, q)
        for p, q in zip(lake, lake[1:] + lake[:1])
        if max(p[0], q[0]) < -40 and (p[1] - z) * (q[1] - z) < 0
    )
    k = (q[0] - p[0]) / (q[1] - p[1])
    n = math.hypot(1, k)

    def station(s, d, h):
        return [p[0] + (z - p[1]) * k + (s * k - d) / n, h, z + (s + d * k) / n]

    rocks = [station(s, d, h) for s, d, _, _, h in OBS["rockLayout"]]

    def tree_error(s):
        uv = project(
            x,
            x[15:].reshape((-1, 3))[MAIN],
            [station(v, STRUCT["treeInland"], 2.3) for v in s],
        )
        return uv[:, 0] - OBS["treeBearingsD27"]

    trunks = least_squares(tree_error, [-9, -4]).x
    near = []
    for row, prior in zip(
        OBS["near"], [[104, -14, 0], [108, -16, 0], [113, -17, 0]], strict=True
    ):
        uv = np.array([row["stoneLeft"], row["stoneRight"]])

        def residual(y):
            return np.r_[
                (y - prior) / [8, 4, 1], (project(x, y, rocks) - uv).ravel() / 12
            ]

        angles = least_squares(residual, prior).x
        diff = project(x, angles, rocks) - uv
        near.append(
            dict(
                second=row["second"],
                angles=angles.tolist(),
                deltaPx=diff.tolist(),
                percent=(np.linalg.norm(diff, axis=1) * 100 / 960).tolist(),
            )
        )
    frame = [920, 690]
    focal = 690 / (2 * math.tan(math.radians(53.06) / 2))

    def pose(p):
        return np.array([*station(*p[:3]), focal])

    def summer(y):
        uv = project(pose(y), y[3:], rocks, frame)
        return np.r_[
            (y - [-0.45, 2.7, 2.08, 108, -26, 0]) / [1, 0.9, 0.24, 10, 3, 2],
            (uv - OBS["rockCentresJ23"]).ravel() / 8,
        ]

    j = least_squares(summer, [-0.45, 2.7, 2.08, 108, -26, 0]).x
    # Wide shot is provisionally just outside the south parapet, at eye height.
    eye = np.array([-60.6, x[4] + 1.65, 135.02, focal])

    def wide(y):
        return project(eye, [*y, 0], [station(0, 0, 0.2)], frame)[0] - OBS["wideW1"]

    angles = least_squares(wide, [169, -17.8]).x
    return dict(
        rocks=rocks,
        near=near,
        trunkStations=trunks.tolist(),
        J23=dict(
            eye=pose(j)[:3].tolist(),
            angles=j[3:].tolist(),
            deltaPx=(summer(j)[6:] * 8).tolist(),
        ),
        J29=dict(eye=eye[:3].tolist(), angles=[*angles, 0]),
    )


def span(width, height, vfov, tilt, eye, pair):
    # Intersect rays with a hypothetical horizontal stone surface.
    uv = np.array(pair) - np.array([width, height]) / 2
    f = height / (2 * math.tan(math.radians(vfov) / 2))
    rays = np.column_stack((uv, [f, f])) @ axes([0, tilt, 0])
    p = rays * (-eye / rays[:, 1:2])
    return float(np.linalg.norm(p[0] - p[1]))


def report():
    x = fit(980)
    solutions = [fit(800), x, fit(1250)]
    vfov = math.degrees(2 * math.atan(270 / x[3]))
    rows = describe(x)

    def stats(role, records=rows):
        e = [
            p["percent"]
            for row in records
            for p in row["points"].values()
            if p["role"] == role
        ]
        return dict(count=len(e), median=float(np.median(e)), maximum=max(e))

    def bounds(values):
        return [min(values), max(values)]

    winter = OBS["near"][1]
    d = [
        span(960, 540, vfov, p, h, [winter["stoneLeft"], winter["stoneRight"]])
        for p in [-12, -17]
        for h in [2.6, 4.1]
    ]
    j = [
        span(920, 690, 53.06, p, h, OBS["rockCentresJ23"])
        for p in [-22, -30]
        for h in [1.4, 2.2]
    ]
    original = describe(fit(980, False, False, 3), 3)
    free = describe(fit(980, True, False, 3), 3)
    three = describe(fit(980, True, True, 3), 3)
    return dict(
        revision=OBS["revision"],
        frame=OBS["frame"],
        focalPx=x[3],
        vfov=vfov,
        front=x[11:14].tolist(),
        shoreZ=OBS["shoreZ"],
        structure=STRUCT,
        rocks=OBS["rockLayout"],
        shoreline=shoreline_views(x),
        rotationOnly=dict(
            bridge=rotation_test(
                x[3],
                [dict(second=v["second"], **v["points"]) for v in VIEWS],
                OBS["fit"],
            ),
            shore=rotation_test(x[3], OBS["near"], ["stoneLeft", "stoneRight", "shed"]),
        ),
        eastPierFraction=x[14],
        spans=4,
        threeSpans=dict(fit=stats("fit", three), check=stats("check", three)),
        freeFacade=dict(fit=stats("fit", free), check=stats("check", free)),
        footprintHypothesis=dict(
            fit=stats("fit", original), check=stats("check", original), views=original
        ),
        eye=x[:3].tolist(),
        deck=x[4],
        glass=[x[5], x[6]],
        terrace=x[7:11].tolist(),
        control=anchors(x),
        views=rows,
        fit=stats("fit"),
        check=stats("check"),
        stoneSpanHypotheses=dict(J23=bounds(j), D12=bounds(d)),
        sensitivity=[
            dict(
                eye=s[:3].tolist(),
                focalPx=s[3],
                glassTop=s[6],
                bridgeDistance=float(
                    np.linalg.norm(np.array(anchors(s)["abutment"]) - s[:3])
                ),
            )
            for s in solutions
        ],
    )


if __name__ == "__main__":
    r = report()
    # Publish only the selected geometric hypothesis, never a per-view transform.
    layout = {
        k: r[k]
        for k in (
            "revision",
            "eye",
            "deck",
            "glass",
            "front",
            "terrace",
            "eastPierFraction",
            "spans",
            "shoreZ",
            "structure",
            "rocks",
        )
    }
    layout["trunkStations"] = r["shoreline"]["trunkStations"]
    layout["projection"] = dict(angles=r["views"][MAIN]["angles"], vfov=r["vfov"])
    (ROOT / "packages/geo/west-fit.json").write_text(
        json.dumps(layout, indent=2, default=float) + "\n", encoding="utf8"
    )
    (ROOT / "docs/evidence/m10-fit.json").write_text(
        json.dumps(r, indent=2, default=float) + "\n", encoding="utf8"
    )
    for k in (
        "eye",
        "deck",
        "glass",
        "terrace",
        "vfov",
        "fit",
        "check",
        "stoneSpanHypotheses",
        "sensitivity",
    ):
        print(k, r[k])
    for row in r["views"]:
        print(
            row["second"],
            np.round(row["angles"], 2),
            {k: round(p["percent"], 2) for k, p in row["points"].items()},
        )
    out = ROOT / "out/m10"
    out.mkdir(parents=True, exist_ok=True)
    video = asset_path(OBS["reference"])
    assert OBS["reference"] == HOLD["source"]
    for row in VIEWS + OBS["near"]:
        second = row["second"]
        subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(),
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-ss",
                str(second),
                "-i",
                str(video),
                "-map_metadata",
                "-1",
                "-frames:v",
                "1",
                "-an",
                "-vf",
                "scale=1440:810",
                "-q:v",
                "2",
                str(out / f"D{second}.jpg"),
            ],
            check=True,
        )
