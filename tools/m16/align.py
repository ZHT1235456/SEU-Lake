"""Bundle the terrace, two shopfronts, loggia and sign against fixed bridge and atrium control."""
from pathlib import Path
import sys
import json
import numpy as np
from scipy.optimize import least_squares

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent / "m15"))
from fit import project

def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf8"))

def write(name, obj):
    (ROOT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False)+"\n",
                             encoding="utf8", newline="\n")

initial = read("packages/geo/field-fit.json")
points = read("docs/evidence/m15-alignment.json")["anchors"]
extra = read("tools/m16/marks.json")
obs = {t: row["marks"] for t, row in read("tools/m15/landmarks.json").items()
       if t in ("1018", "961", "883", "1066")}
for t, marks in extra["extend"].items():
    obs[t].update(marks)
for t, row in extra["frames"].items():
    obs[t] = row["marks"]
assert not set(map(float, obs)) & set(extra["checkTimes"])

def camera(view):
    return np.array(view["eye"]+[360/np.tan(np.deg2rad(view["vfov"]*.5))]+view["angles"])

def spec(t, cam):
    return dict(key=t, eye=cam[:3].tolist(), angles=cam[4:].tolist(),
                vfov=float(np.rad2deg(2*np.arctan(360/cam[3]))))

def control(v):
    top, edge, north, south, run, foot, thick, back, inset, left, right, level, logo, height, base, wx, wn, ws, wh, wl = v
    return dict(points,
        t=[edge,top,north], s=[edge,foot,north-run], u=[edge,top,south],
        T=[edge,top-thick,north], U=[edge,top-thick,south], v=[back,top,south],
        N=[inset,level,left], S=[inset,level,right], M=[inset+.36,height,logo],
        P=[edge+2.8,base,north+3.6], Q=[edge+2.8,base,south-2.8],
        w=[wx,wh,wn], x=[wx,wl,wn], y=[wx,wh,ws], z=[wx,wl,ws])

def main():
    v0 = np.array(initial["terrace"]+[initial["run"], initial["foot"], 1.33, 56.,
                 14., 153., 172., 12.1, 159.5, 10., 2.08]+initial["wing"][:5])
    dv = [0.5, 1.7, 1.4, 1.6, .84, .51, .19, 4., 1.1, 1.3, 1.3, .38, 2., .42, .29, 4., 2., 2., 2., 1.8]
    original = {v["key"]: camera(v) for v in initial["views"]}
    cams, spreads = [], []
    for t in obs:
        ref = extra["frames"].get(t, {}).get("near",t)
        c = original[ref].copy()
        c[3] = 1366
        spread = [4,.7,4,36,7,7,4]
        if ref == "1018":
            spread[:4] = [.40,.12,.46,23]
        if ref == "961":
            spread[:3] = [1.55,.21,1.41]
        if ref == "1066":
            c[:3] = [-93.6, 5.32, 153.3-(int(t)-1066)*1.10]
            spread[:3] = [4.8,.64,5.]
            spread[4] = 18
        cams.append(c)
        spreads.append(spread)
    cams = np.array(cams)
    spreads = np.array(spreads)
    keys = list(obs)
    targets = [np.array(list(m.values())) for m in obs.values()]

    def errors(p, m):
        return [project(cam,[p[k] for k in marks])-target
                for cam,marks,target in zip(m,obs.values(),targets)]

    def loss(a):
        v, m = a[:len(v0)], a[len(v0):].reshape(-1,7)
        raw = np.concatenate(errors(control(v),m)).ravel()/2.6
        c = {int(t):cam for t,cam in zip(keys,m)}
        seq = np.array([((c[t][:3]-c[1066][:3])-[.21*(t-1066),0,-1.12*(t-1066)])
                         / [.55,.23,.66] for t in [1064,1065,1067,1068,1070]])
        return np.r_[raw*np.sqrt(2/(1+np.hypot(1,raw))), (v-v0)/dv,
                     ((m-cams)/spreads).ravel(),seq.ravel(),
                     (c[1018][:3]-c[1019][:3])/[.46,.13,.55],
                     (c[960][:3]-c[961][:3]-[-.94,0,.53])/[.62,.17,.56]]
    x = least_squares(loss, np.r_[v0,cams.ravel()], x_scale="jac", max_nfev=80).x
    a = x[:len(v0)]
    m = x[len(v0):].reshape(-1,7)
    p = control(a)
    computed = dict(zip(keys,m))
    field = dict(initial)
    field.update(terrace=a[:4].tolist(), run=a[4], foot=a[5], thickness=a[6],
                 returnEnd=a[7], storefront=a[8:12].tolist(), arches=a[12:14].tolist(),
                 lower=a[14], wing=a[15:].tolist()+[initial["wing"][-1]])
    field["views"] = [spec(t,computed.get(t,c)) for t,c in original.items()]
    field["views"].extend(spec(t,c) for t,c in computed.items() if t not in original)
    write("packages/geo/terrace-fit.json", field)
    print(a.round(3))
    residuals = {}
    for t,offsets in zip(keys,errors(p,m)):
        delta = {k:round(float(np.linalg.norm(v)),3) for k,v in zip(obs[t],offsets)}
        residuals[t] = delta
        print(t, computed[t].round(2), {k:round(v,1) for k,v in delta.items() if v>7})
    group = lambda names: [v for row in residuals.values() for k,v in row.items() if k in names]
    def stats(vals):
        return dict(count=len(vals),median=np.median(vals),p90=np.percentile(vals,90),max=max(vals))
    report = dict(unit="training pixels at 1280x720", terrace=stats(group("tsuTUv")),
                  arches=stats(group("M")), all=stats(group(p)), errors=residuals,anchors=p)
    write("docs/evidence/m16-fit.json",report)
    print(report["terrace"], report["arches"])

if __name__ == "__main__":
    main()
