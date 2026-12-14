"""Local-only video survey. Time is in seconds from the first video frame."""
from pathlib import Path
import sys
import io
import json
import hashlib
import subprocess
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from asset_paths import asset_path
OUT = ROOT / "out/m15"
DOC = ROOT / "docs/evidence"
VIDEO = asset_path("video_20261214_103207.mp4")
FF = imageio_ffmpeg.get_ffmpeg_exe()
DURATION = 1199.62
def reserved(t):
    return 8 <= t % 20 < 12

def frame(t, review=False):
    assert 0 <= t < DURATION and (not reserved(t) or review)
    cmd = [FF, "-v","error","-nostdin","-threads","3","-ss",str(t),"-i",str(VIDEO),"-map","0:v:0","-an","-frames:v","1","-f","rawvideo","-pix_fmt","rgb24","-"]
    data = subprocess.check_output(cmd)
    return Image.frombytes("RGB",(1280,720),data)

def contact(times, name, cols=4, width=320, review=False):
    h = int(width*9/16)
    sheet = Image.new("RGB",(cols*width,((len(times)+cols-1)//cols)*(h+18)), "#172320")
    draw=ImageDraw.Draw(sheet)
    for i,t in enumerate(times):
        x,y=(i%cols)*width,(i//cols)*(h+18)
        f=frame(t,review)
        f.thumbnail((width,h))
        sheet.paste(f,(x,y))
        draw.text((x+6,y+h+2),"%02d:%05.2f   %g s"%(t//60,t%60,t),fill="white")
    sheet.save(OUT/(name+".jpg"),quality=91)
    print(name,flush=True)

if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    with VIDEO.open("rb") as stream:
        digest=hashlib.file_digest(stream,"sha256").hexdigest()
    meta=dict(sha256=digest, bytes=VIDEO.stat().st_size, duration=DURATION, frame=[1280,720],fpsApprox=30.04, localDate="2026-12-14",timeSource="file name, 10:32:07 Asia/Shanghai",space="uncalibrated pixel coordinates, no camera track",use="local development only",reserved=dict(every=20,start=8,endExclusive=12),overview=list(range(1,1200,20)))
    (DOC/"m15-video.json").write_text(json.dumps(meta,indent=2)+"\n",encoding="utf8")
    for i in range(3):
        contact(meta["overview"][i*20:(i+1)*20],"overview"+str(i))
