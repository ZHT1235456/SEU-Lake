"""D37. Freeze the candidate before extraction. Never re-fit its geometry."""

from pathlib import Path
import hashlib
import json
import subprocess
import sys

import imageio_ffmpeg
import numpy as np
from scipy.optimize import least_squares

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from asset_paths import asset_path
OUT = ROOT / "out/m14"
EVIDENCE = ROOT / "docs/evidence"
sys.path.insert(0, str(ROOT / "tools/m10"))
from register import axes, project


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def extract(target, video):
    # Same projection and frame extraction as M10. No warping or cropping.
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), "-nostdin", "-loglevel", "error",
        "-y", "-threads", "1", "-filter_threads", "1", "-ss", "37", "-i", str(video), "-map_metadata", "-1",
        "-frames:v", "1", "-an", "-vf", "scale=1440:810", "-q:v", "2",
        str(target)
    ], check=True)


def solve(spec, annotated):
    allowed = spec["register"]
    checks = spec["independentRigid"]
    assert set(annotated) <= set(allowed) | set(checks)
    keys = [k for k in allowed if k in annotated]
    frame = np.array(spec["frame"])
    opts = spec["minimum"]
    incomplete = {"status": "insufficient", "valid": keys, "pose": None, "check": None}
    if len(keys) < opts["count"]:
        return {**incomplete, "reason": "count"}
    uv = np.array([annotated[k] for k in keys], dtype=float)
    assert np.all(uv >= 0) and np.all(uv < frame)
    dx, dy = np.ptp(uv, axis=0) / frame
    if dx < opts["horizontalFraction"] or dy < opts["verticalFraction"] or np.linalg.matrix_rank(uv - uv.mean(0)) < 2:
        return {**incomplete, "reason": "distribution"}
    # Centre the initial optical axis on the mean ray. Solve rotation only.
    cam = np.array([*spec["eye"], spec["focalPx"]])
    xyz = np.array([allowed[k] for k in keys])
    x, y, z = (xyz - cam[:3]).mean(0)
    u, v = uv.mean(0) - frame / 2
    yaw = np.arctan2(x, -z) - np.arctan2(u, cam[3])
    pitch = np.arctan2(y, np.hypot(x, z)) + np.arctan2(v, cam[3])

    def residual(angles):
        return (project(cam, angles, xyz, frame) - uv).ravel()

    fit = least_squares(residual, np.degrees([yaw, pitch, 0]), loss="soft_l1", f_scale=5)
    depth = ((xyz - cam[:3]) @ axes(fit.x).T)[:, 2]
    if not fit.success or np.any(depth <= 0):
        return {**incomplete, "reason": "invalid fit"}

    def scores(names):
        pts = [({**allowed, **checks})[k] for k in names]
        q = project(cam, fit.x, pts, frame)
        err = np.linalg.norm(q - np.array([annotated[k] for k in names]), axis=1) * 100 / frame[0]
        return {"median": float(np.median(err)), "maximum": float(np.max(err)),
                "points": {k: {"uv": p.tolist(), "errorPct": float(e)} for k, p, e in zip(names, q, err)}}

    reg = scores(keys)
    limit = spec["registrationLimitPct"]
    if reg["median"] > limit["median"] or reg["maximum"] > limit["max"]:
        return {**incomplete, "reason": "registration residual", "registration": reg}
    independent = [k for k in checks if k in annotated]
    return {"status": "registered", "valid": keys, "pose": fit.x.tolist(), "registration": reg,
            "check": scores(independent) if independent else None}


def main():
    subprocess.run(["node", "tools/m14/freeze.mjs"], check=True, cwd=ROOT)
    seal = read(EVIDENCE / "m14-freeze.json")
    spec = seal["inputs"]["method"]
    assert spec["second"] == 37 and spec["frame"] == [960, 540]
    # Exercise the solver on an older view, including the refusal branch.
    old = read(ROOT / "tools/m10/ties.json")
    shot = next(s for s in old["views"] if s["second"] == 27)
    result = solve(spec, shot["points"])
    assert result["status"] == "registered"
    assert solve(spec, {})["reason"] == "count"
    assert solve(spec, {k: [100, 200] for k in spec["register"]})["reason"] == "distribution"
    OUT.mkdir(parents=True, exist_ok=True)
    frame = OUT / "D37.jpg"
    video = asset_path(old["reference"])
    with video.open("rb") as source:
        assert hashlib.file_digest(source, "sha256").hexdigest() == spec["sourceSha256"]
    extract(frame, video)
    digest = hashlib.sha256(frame.read_bytes()).hexdigest()
    print("D37 frame SHA-256", digest)
    if "--extract" in sys.argv:
        return
    annotation = read(HERE / "observations.json")
    assert annotation["frameSha256"] == digest and annotation["frozen"] == seal["sha256"]
    assert sorted(annotation["visible"].keys() | annotation["unavailable"].keys()) == sorted(spec["register"].keys() | spec["independentRigid"].keys())
    assert annotation["visible"].keys().isdisjoint(annotation["unavailable"].keys())
    result = solve(spec, annotation["visible"])
    record = {**annotation, "second": 37, "result": result}
    (EVIDENCE / "m14-holdout.json").write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(result)


if __name__ == "__main__":
    main()
