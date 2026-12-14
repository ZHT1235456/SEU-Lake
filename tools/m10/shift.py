"""Move the whole launch segment in a disposable copy of the map."""

import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/build-world"))
from build import SOURCE, WATER_ID, OUTPUT, build, extract  # noqa: E402

out = ROOT / "out/m10"
out.mkdir(exist_ok=True, parents=True)
spec = extract(json.loads(SOURCE.read_text(encoding="utf8")))
with TemporaryDirectory() as work:
    dest = Path(work)
    build(spec, dest)
    lake = next(w["points"] for w in spec["water"] if w["id"] == WATER_ID)
    moved = [p for p in lake if -90 < p[0] < -60 and 145 < p[1] < 200]
    assert len(moved) == 2
    original = [p[0] for p in moved]
    for p in moved:
        p[0] += 2
    tiles = build(spec, dest)
    assert 0 < len(tiles) < 12
    build(spec, dest / "full")
    for f in ["map.json", "terrain.bin"]:
        data = (dest / f).read_bytes()
        assert data == (dest / "full" / f).read_bytes()
        (out / ("shift-" + f)).write_bytes(data)
    for p, x in zip(moved, original):
        p[0] = x
    restored = build(spec, dest)
    for f in ["map.json", "terrain.bin"]:
        # Source formatting may differ across platforms. Geometry must match.
        data, base = (dest / f).read_bytes(), (OUTPUT / f).read_bytes()
        assert (
            data == base if f.endswith(".bin") else json.loads(data) == json.loads(base)
        )
    assert restored == tiles
    print("West +2 m and back:", tiles)
    (out / "shift.json").write_text(
        json.dumps(dict(tiles=tiles, incrementalMatchesFull=True, restored=True))
    )
