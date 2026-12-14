"""Extract the local comparison stills from the original M15 recording."""
import hashlib
import json

from media import DOC, OUT, VIDEO, frame


def main():
    plan = json.loads((DOC / "m15-freeze.json").read_text(encoding="utf8"))["seal"]["plan"]
    with VIDEO.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != plan["video"]:
            raise ValueError("Recording differs from the sealed source")
    OUT.mkdir(parents=True, exist_ok=True)
    for t in [121, 201, 441, 883, 961, 1018, 1021, 1037, 1066, 1090]:
        # The wire fence was confirmed after the initial geometry was frozen.
        frame(t, review=t == 1090).save(OUT / f"source-{t}.jpg", quality=96)
    print("Extracted 10 local references. The three check views come from holdout.py.")


if __name__ == "__main__":
    main()
