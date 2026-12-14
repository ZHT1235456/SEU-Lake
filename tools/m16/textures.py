"""Local material atlas. Use rectified, bounded quadrilaterals, never an entire vista."""
from pathlib import Path
import hashlib
import json
import sys

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "m15"))
from media import OUT, DOC, VIDEO, frame

folder = OUT.parent / "m16/textures"
folder.mkdir(parents=True,exist_ok=True)
samples = {}
with VIDEO.open("rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != json.loads((DOC/"m15-video.json").read_text())["sha256"]:
        raise ValueError("Recording does not match this survey")


def region(name, t, rect, size, repeat=False):
    assert t not in json.loads((HERE/"marks.json").read_text())["checkTimes"]
    width, height = size
    image = np.asarray(frame(t, review=True))
    dst = [[0,0],[width-1,0],[width-1,height-1],[0,height-1]]
    h = cv2.getPerspectiveTransform(np.float32(rect),np.float32(dst))
    sample = cv2.warpPerspective(image,h,size,flags=cv2.INTER_CUBIC)
    if repeat:
        sample = np.hstack([sample,sample[:,::-1]])
        sample = np.vstack([sample,sample[::-1]])
    file = folder/(name+".jpg")
    Image.fromarray(sample).save(file,quality=94,subsampling=0)
    samples[file.name]=hashlib.sha256(file.read_bytes()).hexdigest()


# Lower shop window, raised terrace fascia, canopy and windows. The arches
# on the upper storey will be separate geometry, not part of these crops.
region("kiosk",98,[[10,433],[1140,372],[1164,684],[10,695]],(1100,310))
region("fascia",98,[[24,204],[998,109],[1008,265],[22,338]],(960,154))
region("transom",99,[[166,310],[749,265],[809,680],[95,719]],(624,424))
region("logs",97,[[555,265],[673,261],[676,423],[555,433]],(120,172))
region("reflect",97,[[4,270],[252,267],[266,562],[3,584]],(256,304))
region("south",1019,[[531,371],[617,397],[616,431],[532,419]],(160,73))
region("rib",1019,[[716,130],[952,116],[965,272],[716,268]],(244,145))
region("tower",1019,[[530,39],[616,46],[616,191],[530,193]],(104,179))
# Ground patches in metres are assigned in the material shaders.
region("crackle",1041,[[291,411],[581,402],[873,715],[75,712]],(480,316),True)
region("bank",1038,[[3,491],[286,497],[437,698],[4,711]],(336,229),True)
region("carpet",1026,[[276,423],[497,472],[699,705],[399,706]],(280,248),True)
region("trunk",1064,[[966,18],[1082,19],[1059,317],[943,317]],(128,303),True)
region("lime",1070,[[677,265],[792,270],[738,642],[616,651]],(124,376),True)
region("sprig",1065,[[390,9],[561,10],[560,191],[396,187]],(180,182))
region("crown",1065,[[133,5],[293,9],[293,243],[134,248]],(166,240))
region("concrete",97,[[35,11],[551,15],[552,144],[36,133]],(520,130),True)
(folder/"index.json").write_text(json.dumps(samples,indent=2)+"\n",encoding="utf8",newline="\n")
print(len(samples), "additional textures",sum((folder/f).stat().st_size for f in samples))
