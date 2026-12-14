"""Sample local UV materials only. No complete frames in runtime assets."""
from media import *
import cv2
import numpy as np
from functools import lru_cache

folder=OUT/"textures"
folder.mkdir(exist_ok=True,parents=True)
@lru_cache(None)
def pixels(t):
    return np.asarray(frame(t))

samples={}
def extract(name,t,corners,w,h,repeat=False):
    out=np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]])
    matrix=cv2.getPerspectiveTransform(np.float32(corners),out)
    p=cv2.warpPerspective(pixels(t),matrix,(w,h),flags=cv2.INTER_CUBIC)
    if repeat:
        # Periodic by reflected boundaries, avoiding a discontinuity at integer UVs.
        p=np.hstack([p,p[:,::-1]])
        p=np.vstack([p,p[::-1]])
    path=folder/(name+".jpg")
    Image.fromarray(p).save(path,quality=96,subsampling=0)
    samples[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
# Corners in the source's own 1280 by 720 space. Exclude public, ground, lights, sky.
extract("curtain",1018,[[200,80],[475,74],[475,177],[200,180]],288,112)
extract("overhang",1018,[[600,86],[951,101],[951,184],[600,179]],384,100)
extract("office",923,[[614,55],[683,57],[677,181],[606,179]],96,176)
extract("returnwall",1018,[[481,73],[588,111],[588,210],[481,178]],288,112)
extract("granite",923,[[797,324],[950,344],[945,514],[792,501]],160,168,True)
extract("bark",1037,[[349,7],[432,6],[402,279],[322,274]],96,288,True)
extract("paint",1037,[[316,330],[390,340],[357,617],[251,613]],96,288,True)
extract("meadow",1037,[[416,351],[619,398],[807,664],[391,665]],336,384,True)
extract("litter",1066,[[404,477],[735,493],[864,703],[367,691]],384,320,True)
extract("flowers",1037,[[611,309],[765,361],[931,443],[724,387]],256,80,True)

extract("tiles",121,[[321,363],[510,357],[544,678],[29,710]],368,442,True)
extract("brick",201,[[177,485],[556,479],[729,663],[62,692]],488,448,True)
extract("walk",121,[[611,377],[765,373],[1106,621],[737,675]],272,352,True)
extract("autumn",661,[[226,404],[880,416],[925,695],[201,699]],560,344,True)
extract("branches",923,[[42,4],[408,4],[408,172],[42,172]],380,190)
(folder/"index.json").write_text(json.dumps(samples,indent=2)+"\n")
print(len(samples),"surface samples",sum((folder/key).stat().st_size for key in samples))
