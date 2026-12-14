"""Index local references, preserve their full frame and sample the unmodified GLB."""

import sys
import hashlib
import json
import math
import struct
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from asset_paths import asset_path
OUT = ROOT / "out/m9"


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def sections(path, length):
    # The supplied Meshy file is a single untransformed POSITION stream.
    with path.open("rb") as stream:
        magic, version, size, json_size, kind = struct.unpack("<5I", stream.read(20))
        assert (magic, version, kind) == (0x46546C67, 2, 0x4E4F534A)
        doc = json.loads(stream.read(json_size))
        assert len(doc["nodes"]) == 1 and set(doc["nodes"][0]) <= {"name", "mesh"}
        primitive = doc["meshes"][0]["primitives"][0]
        acc = doc["accessors"][primitive["attributes"]["POSITION"]]
        view = doc["bufferViews"][acc["bufferView"]]
        assert acc["componentType"] == 5126 and acc["type"] == "VEC3"
        assert view.get("byteStride", 12) == 12
        stream.seek(8 + view.get("byteOffset", 0) + acc.get("byteOffset", 0), 1)
        points = np.fromfile(stream, "<f4", count=3 * acc["count"]).reshape(-1, 3)
    extent = np.ptp(points, axis=0)
    points = (points - (points.min(0) + points.max(0)) / 2) * length / extent[0]
    bands = []
    for mm in range(-360, 381, 20):
        cloud = points[np.abs(points[:, 1] - mm / 1000) <= 0.01]
        if len(cloud):
            bands.append(
                [mm, *[round(float(x * 1000)) for x in np.ptp(cloud, axis=0)[[0, 2]]]]
            )
    # Bow is -X in the source. Sample transverse sections for a symmetric proxy,
    # keeping the deck, rub rail and lower hull as distinct rings.
    profiles = []
    for y in [
        -495,
        -450,
        -350,
        -250,
        -150,
        -50,
        50,
        150,
        230,
        300,
        365,
        420,
        465,
        500,
        520,
        535,
    ]:
        band = points[np.abs(points[:, 0] + y / 1000) <= 0.012]
        widths = []
        for level in (-35, -140, -215):
            side = band[np.abs(band[:, 1] - level / 1000) <= 0.018, 2]
            widths.append(
                round(1000 * float(np.quantile(abs(side), 0.99))) if len(side) else 0
            )
        profiles.append([y, *widths])
    return dict(
        bytes=size,
        vertices=len(points),
        profilesMm=profiles,
        xyzMm=[round(float(n * 1000)) for n in np.ptp(points, 0)],
        sectionsMm=bands,
        source="USV_textured.glb",
        sha256=digest(path),
    )


def index(data):
    meta = {}
    shots = data["shots"]
    boat = data["boat"]
    indoor = [
        dict(id="B" + stamp, source="IMG_20260625_" + stamp + ".jpg")
        for stamp in boat["stills"]
    ]
    indoor += [
        dict(id="V" + str(s), source=boat["video"], second=s) for s in boat["seconds"]
    ]
    hold = data["holdout"]
    ids = set()
    for s in shots + indoor:
        source = s["source"]
        path = asset_path(source)
        assert s["id"] not in ids
        ids.add(s["id"])
        is_video = path.suffix == ".mp4"
        if source == hold["source"] and hold["from"] <= s["second"] < hold["to"] + 1:
            raise ValueError("Reserved interval is excluded from M9")
        if source not in meta:
            if is_video:
                reader = imageio_ffmpeg.read_frames(str(path))
                try:
                    v = next(reader)
                finally:
                    reader.close()
                m = dict(
                    size=list(v["size"]),
                    fps=v["fps"],
                    duration=v["duration"],
                    timeSource="filename",
                    crop="unknown",
                )
            else:
                with Image.open(path) as im:
                    ex = im.getexif().get_ifd(34665)
                    m = dict(
                        size=list(im.size),
                        captured=ex[36867],
                        equivalent=ex[41989],
                        zoom=float(ex[41988]) if 41988 in ex else None,
                        crop="unknown"
                        if im.width * 3 != im.height * 4
                        and im.height * 3 != im.width * 4
                        else "4:3",
                    )
            meta[source] = dict(**m, sha256=digest(path))
        m = meta[source]
        w, h = m["size"]
        if is_video:
            assert 0 <= s["second"] < m["duration"]
            s["clock"] = Path(source).stem[-6:]  # local start, offset is stored separately
        else:
            s["clock"] = m["captured"][-8:].replace(":", "")
        if "eye" in s:
            fw, fh = s["frame"]
            assert w * fh == h * fw
            if not is_video:
                # The equivalent focal length refers to the 35 mm diagonal, not its width.
                s["vfov"] = round(
                    math.degrees(
                        2
                        * math.atan(
                            math.hypot(36, 24)
                            * h
                            / (2 * math.hypot(w, h) * m["equivalent"])
                        )
                    ),
                    3,
                )
            for key, _, role, coords in s["marks"]:
                assert key not in ids and role in {
                    "confirmed",
                    "context",
                    "anchor",
                    "check",
                }
                assert all(0 <= x <= fw and 0 <= y <= fh for x, y in coords)
                ids.add(key)
        dest = OUT / (s["id"] + ".jpg")
        seek = ["-ss", str(s["second"])] if is_video else []
        subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(),
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                *seek,
                "-i",
                str(path),
                "-map_metadata",
                "-1",
                "-frames:v",
                "1",
                "-an",
                "-vf",
                "scale=1440:1080:force_original_aspect_ratio=decrease:force_divisible_by=2",
                "-q:v",
                "2",
                str(dest),
            ],
            check=True,
        )
        s["previewSHA256"] = digest(dest)
    data["indoor"] = indoor
    data["media"] = meta
    data["mesh"] = sections(asset_path("USV_textured.glb"), boat["length"])
    data["models"] = {}
    for name in (
        "USV_textured.glb",
        "USV_textured.opt.glb",
        "USV_untextured.glb",
        "USV_untextured.opt.glb",
    ):
        path = asset_path(name)
        if not path.exists() and name.startswith("USV_untextured"):
            continue
        with path.open("rb") as f:
            f.seek(12)
            size, kind = struct.unpack("<II", f.read(8))
            assert kind == 0x4E4F534A
            doc = json.loads(f.read(size))
        data["models"][name] = dict(
            sha256=digest(path),
            bytes=path.stat().st_size,
            meshes=len(doc["meshes"]),
            images=len(doc.get("images", [])),
            extensions=doc.get("extensionsRequired", []),
        )
    data["mapSHA256"] = digest(ROOT / "scenes/seu-lake/map.json")
    data["terrainSHA256"] = digest(ROOT / "scenes/seu-lake/terrain.bin")
    return data


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    views = index(
        json.loads(Path(__file__).with_name("views.json").read_text(encoding="utf8"))
    )
    (OUT / "index.json").write_text(
        json.dumps(views, ensure_ascii=False, indent=2), encoding="utf8"
    )
    print("M9", [(s["id"], s["vfov"]) for s in views["shots"]], views["mesh"]["xyzMm"])
