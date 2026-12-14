"""Hold out the deck and sign observations. Estimate only camera poses from the atrium."""
import hashlib
import numpy as np
from scipy.optimize import least_squares
from align import ROOT, camera, spec, read, write, extra, initial, project, obs, points
from media import OUT, VIDEO, frame
from deck import test_times

locked = "cba2c828084aed086a1f5c5ee46b8b12214b5db133e22fbfcfe49535167b54f5"
model = "packages/geo/terrace-fit.json"
assert hashlib.sha256((ROOT / model).read_bytes()).hexdigest() == locked
with VIDEO.open("rb") as stream:
    source_hash = hashlib.file_digest(stream, "sha256").hexdigest()
assert source_hash == read("docs/evidence/m15-video.json")["sha256"]
controls = read("tools/m16/checks.json")
assert list(map(float, controls)) == extra["checkTimes"]
assert not set(map(float, obs)) & set(extra["checkTimes"])
field = read(model)
views = {v["key"]: camera(v) for v in field["views"]}
landmarks = read("docs/evidence/m16-fit.json")["anchors"]
assert hashlib.sha256((ROOT / "packages/geo/deck-fit.json").read_bytes()).hexdigest() == "5ac8a23bd8d1878234d72de22b06c0844358461b2de0a8f98a27a42faf0abbe3"
deck = read("docs/evidence/m16-deck.json")
landmarks.update(deck["anchors"])
fresh = read("tools/m16/recheck.json")
assert list(map(float, fresh)) == test_times == deck["checkTimes"]
assert not set(fresh) & set(controls)
controls.update(fresh)
for k in "ghijklqrCBRd":
    assert landmarks[k] == points[k]
# Old lip and side return specified in hall.ts at 3a578d6.
y, x, z, end = initial["terrace"]
old = dict(points, T=[x,y-1.26,z], U=[x,y-1.26,end], v=[initial["wing"][-1],y,end])
folder = OUT.parent / "m16"
folder.mkdir(exist_ok=True)
sample = []
signs = []
before = []
after = []


def stats(vals):
    return dict(n=len(vals), median=round(float(np.median(vals)),3),
                p90=round(float(np.percentile(vals,90)),3), max=max(vals))


result = []
for t, row in controls.items():
    prior = views[row["near"]].copy()
    features = row["control"]
    targets = row["targets"]
    assert set(features) <= set("ghijklqrCBRd") and set(targets) <= set("tsuTUvM")
    assert not features.keys() & targets.keys()
    # Horizontal field of view, elevation, roll and location are estimated
    # with weak priors. Camera control never uses the test landmarks.
    spread = [5, .36, 7, 38, 24, 19, 6]
    if row["near"] == "1018":
        spread[:3] = [.62,.19,.63]
    if row["near"] == "1070":
        spread[:3] = [2.1,.35,3]
    xy = np.array(list(features.values()))
    xyz = [points[k] for k in features]

    def residual(cam):
        return np.r_[(project(cam,xyz)-xy).ravel()/2.6, (cam-prior)/spread]

    free = least_squares(residual,prior,x_scale="jac",loss="soft_l1").x
    pose = free
    # A partly occluded bridge with biased relative placement can move the
    # optical centre by many metres between neighbouring video frames. Keep
    # that estimate for sensitivity analysis and bracket the viewing pose.
    centre = None
    time = float(t)
    neighbours = sorted(float(k) for k in views if k.isnumeric())
    if neighbours[0]<time<neighbours[-1]:
        left = max(k for k in neighbours if k < time)
        right = min(k for k in neighbours if k > time)
        if right-left <= 2:
            f = (time-left)/(right-left)
            centre = views[str(int(left))][:3]*(1-f)+views[str(int(right))][:3]*f
            lo,hi = np.full(7,-np.inf),np.full(7,np.inf)
            lo[:3],hi[:3] = centre-[.45,.18,.45],centre+[.45,.18,.45]
            pose = least_squares(residual,np.r_[centre,free[3:]],bounds=(lo,hi),
                                 x_scale="jac",loss="soft_l1").x
    camera_errors = np.linalg.norm(project(pose,xyz)-xy,axis=1)
    view = dict(spec("check-"+t,pose),fresh=t in fresh,note=row["note"],controlCount=len(features),
                controlMedian=float(np.median(camera_errors)),free=spec("free-"+t,free),
                bounded=centre is not None,checked={})
    assert not targets or len(features) >= 5
    for k, mark in targets.items():
        delta = project(pose,[landmarks[k]])[0]-mark
        error = round(float(np.linalg.norm(delta)),3)
        values = dict(xy=mark,dxy=delta.round(4).tolist(),pixels=error,
                      freePixels=round(float(np.linalg.norm(project(free,[landmarks[k]])[0]-mark)),3))
        sample.append(error)
        if k == "M":
            signs.append(error)
        else:
            previous = project(pose,[old[k]])[0]-mark
            values["previousFreePixels"] = round(float(np.linalg.norm(project(free,[old[k]])[0]-mark)),3)
            values["previousPixels"] = round(float(np.linalg.norm(previous)),3)
            before.append(values["previousPixels"])
            after.append(error)
        view["checked"][k] = values
    if targets:
        view.update(stats([d["pixels"] for d in view["checked"].values()]))
    result.append(view)
    print(t, pose.round(2), round(view["controlMedian"],1),
          {k:v['pixels'] for k,v in view['checked'].items()})
report = dict(model=locked, source=source_hash, unit="1280x720 pixels",
              summary=stats(sample), oldDeck=stats(before), deck=stats(after), arches=stats(signs),
              views=result)
for subset, key in ((False,"reused"),(True,"fresh")):
    checks = [(k,d) for v in result if v["fresh"]==subset for k,d in v["checked"].items()]
    data = dict(freeDeck=stats([d["freePixels"] for k,d in checks if k != "M"]),
                oldFreeDeck=stats([d["previousFreePixels"] for k,d in checks if k != "M"]),
                summary=stats([d["pixels"] for k,d in checks]),
                oldDeck=stats([d["previousPixels"] for k,d in checks if k != "M"]),
                deck=stats([d["pixels"] for k,d in checks if k != "M"]),
                arches=stats([d["pixels"] for k,d in checks if k == "M"]))
    report[key] = data
    print(key,data)
report["deckSHA256"] = hashlib.sha256((ROOT / "packages/geo/deck-fit.json").read_bytes()).hexdigest()
write("docs/evidence/m16-final.json",report)
print({k:report[k] for k in ("summary","oldDeck","deck","arches")})
for t in [*map(float,controls),883,961,1018,1019,1021,1037,1065,1066,1070,98,1026,1067]:
    frame(t,True).save(folder / ("source-"+str(t)+".jpg"),quality=96,subsampling=0)
