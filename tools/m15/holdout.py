"""Register held views on the sealed model. Fixed camera priors, score unused marks."""
from fit import project
from media import *
import numpy as np
from scipy.optimize import least_squares

seal=json.loads((DOC/"m15-freeze.json").read_text())
plan=seal["seal"]["plan"]
archive=ROOT/"out/m15/verified"
base=archive if archive.is_dir() else ROOT
for row in seal["seal"]["files"]:
    with (base/row["path"]).open("rb") as stream:
        assert hashlib.file_digest(stream,"sha256").hexdigest()==row["sha256"],row["path"]
assert hashlib.sha256(json.dumps(seal["seal"],ensure_ascii=False,separators=(",",":")).encode()).hexdigest()==seal["sha256"]
landmarks=json.loads((base/"docs/evidence/m15-alignment.json").read_text())["anchors"]
refs=json.loads((base/"packages/geo/field-fit.json").read_text())["views"]
obs=json.loads(Path(__file__).with_name("checkpoints.json").read_text(encoding="utf8"))
assert sorted(map(int,obs))==plan["west"]
assert not set(plan["poseKeys"])&set(plan["checkKeys"])
report=dict(frozen=seal["sha256"],views=[],excluded={},unit=plan["units"])
allerrors=[]
for t in plan["west"]:
    assert reserved(t)
    row=obs[str(t)]
    if not row.get("marks"):
        report["excluded"][str(t)]=row["note"]
        continue
    marks=row["marks"]
    pose=[k for k in marks if k in plan["poseKeys"]]
    check=[k for k in marks if k in plan["checkKeys"]]
    assert len(pose)>=plan["minPose"] and len(check)>=plan["minCheck"]
    assert set(pose+check)==set(marks)
    prior=min((r for r in refs if r['key']!='D27'),key=lambda r:abs(int(r['key'])-t))
    initial=np.array(prior['eye']+[360/np.tan(np.radians(prior["vfov"]*.5))]+prior['angles'])
    sigma=[6,.84,7,44,14,10,5]
    def delta(cam,ks):
        return project(cam,[landmarks[k] for k in ks])-[marks[k] for k in ks]
    def loss(cam):return np.r_[delta(cam,pose).ravel()/4,(cam-initial)/sigma]
    camera=least_squares(loss,initial,x_scale="jac").x
    errors=np.linalg.norm(delta(camera,check),axis=1)
    allerrors.extend(errors)
    result=dict(key="held-"+str(t),prior=prior["key"],eye=camera[:3].tolist(),angles=camera[4:].tolist(),vfov=float(np.degrees(2*np.arctan(360/camera[3]))),
       fitted=pose,checked={k:dict(xy=marks[k],dxy=d.tolist(),px=float(e)) for k,d,e in zip(check,delta(camera,check),errors)},median=float(np.median(errors)),max=float(max(errors)))
    report["views"].append(result)
    print(t,camera.round(1),pose,check,errors.round(1))
    frame(t,True).save(OUT/("held-%d.jpg"%t),quality=96)
report["summary"]=dict(n=len(allerrors),median=float(np.median(allerrors)),p90=float(np.percentile(allerrors,90)),max=float(max(allerrors)))
print(report["summary"])
for t in plan["qualitative"]:
    assert reserved(t)
    frame(t,True).save(OUT/("held-%d.jpg"%t),quality=96)
out=json.dumps(report,ensure_ascii=False,indent=2)+"\n"
(OUT/"held.json").write_text(out,encoding="utf8")
(DOC/"m15-review.json").write_text(out,encoding="utf8")
