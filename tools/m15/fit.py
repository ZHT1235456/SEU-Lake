"""Joint metric model. Image marks are picked by hand, never absolute survey control."""
import numpy as np
from scipy.optimize import least_squares
from media import *
HERE=Path(__file__).resolve().parent
obs=json.loads((HERE/"landmarks.json").read_text())
assert all(t=="D27" or not reserved(int(t)) for t in obs)
old=json.loads((ROOT/"packages/geo/west-fit.json").read_text())
road=next(r for r in json.loads((ROOT/"scenes/seu-lake/map.json").read_text())["roads"] if r["id"]=="912640875")
a,b=np.array(road["points"])
side=np.array([a[1]-b[1], b[0]-a[0]])/np.linalg.norm(b-a)
def anchors(v):
    deck,depth,front,north,width,sill,head,lip,edge,start,length,terrace,run,foot,wx,wz,ww,wh,wl,ret,scale,offset=v
    def along(f,y):
        x,z=a+(b-a)*(.5+scale*(f-.5)+offset/np.linalg.norm(b-a))+side*road["width"]/2
        return [x,y,z]
    p={k:along(i/3,0.13) for i,k in enumerate("abcd")}
    p.update({k:along((i+.5)/3,deck-depth) for i,k in enumerate("ABC")})
    return {**p,"R":along(1+2.65/61,deck),"L":along(-2.65/61,deck),
        "g":[front,sill,north],"h":[front,head,north],"i":[front,sill,north+width],"j":[front,head,north+width],
        "k":[front,head+lip,north],"l":[front,head+lip,north+width],
        "t":[edge,terrace,start],"s":[edge,foot,start-run],"u":[edge,terrace,start+length],
        "w":[wx,wh,wz],"x":[wx,wl,wz],"y":[wx,wh,wz+ww],"z":[wx,wl,wz+ww],
        "r":[ret,sill,north+width],"q":[ret,head+lip,north+width]}
def project(cam,pts):
    yaw,tilt,roll=np.radians(cam[4:])
    right=np.array([np.cos(yaw),0,np.sin(yaw)])
    f=np.array([np.sin(yaw),0,-np.cos(yaw)])
    up=np.array([0,1,0])
    rise=up*np.cos(tilt)-f*np.sin(tilt)
    rot=np.array([right*np.cos(roll)+rise*np.sin(roll),-rise*np.cos(roll)+right*np.sin(roll),f*np.cos(tilt)+up*np.sin(tilt)])
    q=(np.asarray(pts)-cam[:3])@rot.T
    return [640,360]+cam[3]*q[:,:2]/q[:,2:3]
def solve():
    prior=np.array([6.1,.85,24,141,26,14.5,25,2.9,18,136,33,8.1,6,5.4,58,176,36,29,14,56,1.,0.])
    sigma=np.array([.65,.22,9,6,4,2,3,.5,9,6,4,1.4,1.2,1,11,9,9,4,2.5,11,.09,3.])
    cams=np.array([d["camera"] for d in obs.values()])
    spread=np.array([[10,1.1,21,26,12,6,3] if t!="D27" else [4,.55,5,95,4,3,2] for t in obs])
    target={t:np.array(list(d["marks"].values()))*(4/3 if t=="D27" else 1) for t,d in obs.items()}
    def residual(x,verbose=False):
        v=x[:len(prior)]
        m=x[len(prior):].reshape(-1,7)
        pts=anchors(v)
        errors=[]
        for (t,d),cam in zip(obs.items(),m):
            delta=project(cam,[pts[k] for k in d["marks"]])-target[t]
            errors.extend(delta.ravel())
            if verbose: print(t,cam.round(2),dict(zip(d["marks"],np.rint(np.linalg.norm(delta,axis=1)).astype(int).tolist())))
        if verbose: return np.linalg.norm(np.array(errors).reshape(-1,2),axis=1)
        extra=[(v[2]-v[8]-5)/2,(v[17]-v[6]-3)/2,(v[14]-v[19]-2)/4,(v[13]-v[0])/.6, (v[21]+(v[20]-1)*30)/1.5,
               (m[4,0]+96)/4,(m[3,0]+90)/3,(m[5,0]+86)/4,(m[1,0]+114)/1.6,(m[1,2]-259)/2,(m[1,1]-4.79)/.19,(m[2,1]-2.73)/.18,(m[3,1]-2.65)/.14,(m[2,0]+90.5)/1.3,(m[2,2]-208)/1.8,(m[3,0]+89.8)/.79,(m[3,2]-206)/2.,(m[2,0]-m[3,0])/2,(m[2,2]-m[3,2]-1.5)/1.9,(m[2,1]-m[3,1])/.45]
        # Keep bank, height, lens and feasible 3 s camera displacement priors quadratic.
        # Silhouette constraints, free longitude along the west coast. A point
        # is constrained only perpendicular to the projected waterline.
        curve=[]
        for cam,picks in [(m[3],[(491,430),(394,498)]),(m[4],[(683,273),(943,389),(1195,526)])]:
            line=project(cam,[[-62.882,0,149.595],[-82.597,0,195.501]])
            vec=line[1]-line[0]
            n=np.array([vec[1],-vec[0]])/np.linalg.norm(vec)
            curve.extend(((picks-line[0])@n/(32 if len(picks)==2 else 14)).tolist())
        raw=np.array(errors)/3.5
        return np.r_[raw*np.sqrt(2/(1+np.hypot(1,raw))), (v-prior)/sigma,((m-cams)/spread*.84).ravel(),np.array(extra)*1.25,curve]
    sol=least_squares(residual,np.r_[prior,cams.ravel()],max_nfev=120,x_scale="jac").x
    v=sol[:len(prior)]
    print(v.round(2))
    e=residual(sol,True)
    print("pixels",len(e),np.percentile(e,[50,90,100]))
    deck,depth,front,north,width,sill,head,lip,edge,start,length,terrace,run,foot,wx,wz,ww,wh,wl,ret,scale,offset=v
    views=[dict(key=t,eye=c[:3].tolist(),angles=c[4:].tolist(),vfov=float(np.degrees(2*np.arctan(360/c[3])))) for t,c in zip(obs,sol[len(prior):].reshape(-1,7))]
    result=dict(bridgeScale=scale,bridgeOffset=offset,views=views,deck=deck,crownDepth=depth,glass=[sill,head],lip=lip,front=[front,north,north+width],terrace=[terrace,edge,start,start+length],run=run,foot=foot,wing=[wx,wz,wz+ww,wh,wl,ret])
    (ROOT/"packages/geo/field-fit.json").write_text(json.dumps(result,indent=2)+"\n")
    (DOC/"m15-alignment.json").write_text(json.dumps(dict(anchors=anchors(v),count=len(e),median=np.median(e),p90=np.percentile(e,90),max=e.max(),unit="training pixels, 1280x720",source="inferred, relative to OSM, water y=0"),indent=2)+"\n")
if __name__=="__main__":solve()
