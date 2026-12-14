"""Calibrate the visible fascia with shared stair and rear-building junctions."""
import numpy as np
from scipy.optimize import least_squares
from align import camera, initial, obs, project, read, write

field = read("packages/geo/terrace-fit.json")
poses = {v["key"]:camera(v) for v in field["views"]}
targets = [(k,t,xy) for t,row in obs.items() for k,xy in row.items() if k in "stuTUv"]
test_times = [953.25,1017.75,1064.75,1068.35]
assert not set(test_times) & set(map(float,obs))
# Preserve the previous vertical datum and stair tie-in. The side return
# terminates at the rear of the glass hall. Only three parameters remain.
y, edge, start, end = initial["terrace"]
run, foot, rear = initial["run"], initial["foot"], initial["wing"][-1]
reference = np.r_[edge,end,1.26]


def marks(params):
    x,z,thick = params
    return dict(t=[x,y,start],u=[x,y,z],s=[x,foot,start-run],v=[rear,y,z],
                T=[x,y-thick,start],U=[x,y-thick,z])


def errors(v):
    p = marks(v)
    return np.array([project(poses[t],[p[k]])[0]-xy for k,t,xy in targets])


def weight(k,t):
    # 960/961: the railing is nearly collinear with the long edge.
    # 883: rear return is very far. Retain the vertical observation.
    horiz = .09 if k=="u" and t in ("960","961") else .28 if k=="v" and t=="883" else 1.
    count = 6 if 1064<=int(t)<=1070 else 2 if t!="883" else 1
    return np.array([horiz,1.])/np.sqrt(count)


def main():
    weights = np.array([weight(k,t) for k,t,_ in targets])
    def loss(params):
        return np.r_[(errors(params)*weights).ravel(),3*(params-reference)/[.5,.5,.2]]
    solution = least_squares(loss,reference,loss="soft_l1",f_scale=3).x
    x,z,thick = solution
    patch = dict(terrace=[y,x,start,z],thickness=thick,run=run,foot=foot,returnEnd=rear)
    write("packages/geo/deck-fit.json",patch)
    offsets = np.linalg.norm(errors(solution),axis=1)
    report = dict(anchors=marks(solution),count=len(offsets),median=float(np.median(offsets)),
                  max=float(max(offsets)),p90=float(np.percentile(offsets,90)),
                  checkTimes=test_times)
    write("docs/evidence/m16-deck.json",report)
    print(patch,report)


if __name__ == "__main__":
    main()
