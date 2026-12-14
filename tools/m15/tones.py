"""Compare selected modelling-frame crops. These diagnostics were used for tuning."""
import hashlib
import json
import numpy as np
from PIL import Image
from media import DOC, OUT

boxes = [
    ("water from grass bank", 1037, (1010, 255, 1270, 371)),
    ("water and reeds at bridge", 1021, (905, 440, 1120, 493)),
    ("water in front of glazing", 1018, (599, 392, 900, 583)),
    ("grass", 1037, (38, 497, 183, 705)),
    ("limewash", 1037, (314, 398, 369, 565)),
]


def measure(path, box):
    with Image.open(path) as image:
        assert image.size == (1280, 720)
        pixels = np.array(image.convert("RGB").crop(box), dtype=np.float64)
    grey = pixels.mean(axis=2)
    return dict(
        jpegSHA256=hashlib.sha256(path.read_bytes()).hexdigest(),
        rgb=pixels.mean(axis=(0, 1)).round(3).tolist(),
        mean=round(float(grey.mean()), 3),
        stddev=round(float(grey.std()), 3),
        vertical=round(float(np.abs(np.diff(grey, axis=0)).mean()), 3),
        horizontal=round(float(np.abs(np.diff(grey, axis=1)).mean()), 3),
    )


def main():
    readings = []
    for label, key, box in boxes:
        name = f"m15-{key}.jpg"
        ref = measure(OUT / f"source-{key}.jpg", box)
        old = measure(OUT / "verified/out/m15" / name, box)
        new = measure(OUT / name, box)
        change = [round(abs(test["mean"] - ref["mean"]), 3) for test in (old, new)]
        readings.append(dict(name=label, second=key, bounds=box, reference=ref,
                             before=old, after=new, absoluteMeanErrors=change))
        print(label, change)
    output = dict(
        scope="Selected M15 tuning frames only. Includes different occlusions. No independent validation.",
        units="Decoded 8-bit RGB, unweighted channel average. Mean absolute adjacent differences. Bounds exclude right and bottom.",
        versions=["M15.1", "M15.2"], crops=readings,
    )
    (DOC / "m15.2-tones.json").write_text(json.dumps(output, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
