"""Compare fixed, normalized image regions in the local M11 studies."""

import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / "docs/evidence"
OUT = ROOT / "out"
# Top left to bottom right. Avoid people and temporary objects in the source photos.
REGIONS = {
    "J23": {
        "水口": (0.452, 0.347, 0.614, 0.492),
        "左石": (0.047, 0.502, 0.182, 0.546),
        "右石": (0.694, 0.511, 0.733, 0.551),
        "草坡": (0.054, 0.718, 0.255, 0.886),
        "裸土与小径": (0.643, 0.825, 0.758, 0.956),
    },
    "J29": {
        "天空": (0.55, 0.011, 0.778, 0.071),
        "远楼": (0.474, 0.046, 0.519, 0.094),
        "湖面中部": (0.271, 0.354, 0.55, 0.53),
        "近处水面": (0.07, 0.766, 0.426, 0.964),
    },
    "D27": {
        "天空": (0.048, 0.037, 0.245, 0.215),
        "桥侧": (0.062, 0.543, 0.092, 0.591),
        "拱下": (0.131, 0.584, 0.18, 0.634),
        "玻璃": (0.553, 0.257, 0.606, 0.352),
        "楼体倒影": (0.565, 0.704, 0.666, 0.945),
    },
}


def measure(file, regions, digest=None):
    data = file.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    if digest and sha != digest:
        raise ValueError("stale study: " + str(file))
    with Image.open(file) as im:
        pixels = np.asarray(im.convert("RGB"), dtype=float)
    height, width = pixels.shape[:2]
    result = {}
    for name, (a, b, c, d) in regions.items():
        roi = pixels[
            round(b * height) : round(d * height), round(a * width) : round(c * width)
        ]
        if not roi.size:
            raise ValueError(name)
        y = roi @ [0.2126, 0.7152, 0.0722]
        result[name] = [round(float(np.mean(y)), 1), round(float(np.std(y)), 1)]
    return sha, result


def main():
    shots = json.loads((EVIDENCE / "m11-frames.json").read_text(encoding="utf8"))
    previous = json.loads((EVIDENCE / "m10-spatial.json").read_text(encoding="utf8"))
    result = {
        "revision": shots["revision"],
        "method": "sRGB code values 0..255, Y' = 0.2126 R' + 0.7152 G' + 0.0722 B', mean and population std. Fixed normalized rectangles, not calibrated radiance.",
        "shots": {},
    }
    for key, regions in REGIONS.items():
        color = next(s for s in shots["color"] if s["id"] == key)
        earlier = next(s for s in previous["current"]["records"] if s["id"] == key)
        sha, photo = measure(
            OUT / ("m9" if key.startswith("J") else "m10") / (key + ".jpg"), regions
        )
        _, m10 = measure(
            OUT / "m10" / ("m10-" + key + ".png"), regions, earlier["sha256"]
        )
        _, m11 = measure(OUT / "m11" / color["file"], regions, color["sha256"])
        info = {
            "photo": sha,
            "m10": earlier["sha256"],
            "m11": color["sha256"],
            "regions": {},
        }
        for k, rect in regions.items():
            info["regions"][k] = {
                "rect": rect,
                "photo": photo[k],
                "m10": m10[k],
                "m11": m11[k],
                "delta": round(m11[k][0] - photo[k][0], 1),
            }
            print(key, k, photo[k], m10[k], m11[k], info["regions"][k]["delta"])
        result["shots"][key] = info
    (EVIDENCE / "m11-tones.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + chr(10), encoding="utf8"
    )


if __name__ == "__main__":
    main()
