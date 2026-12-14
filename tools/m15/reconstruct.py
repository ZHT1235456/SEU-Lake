"""Local sparse reconstruction. Floating coordinate frames, not geodetic control."""
import sys, os
from media import OUT, frame, reserved
import numpy as np
import cv2
import pycolmap as pc
from pathlib import Path

name=sys.argv[1]
start,end=map(int,sys.argv[2:4])
work=OUT/name
work.mkdir(parents=True,exist_ok=True)
os.chdir(work)
images=Path("images")
images.mkdir(exist_ok=True)
cv2.setNumThreads(1)
for i in range(2*start,2*end):
    t=i/2
    if reserved(t):
        continue
    dest=images/("%06d.jpg"%(t*10))
    if not dest.exists():
        frame(t).save(dest,quality=95)
print("EXTRACTION",len(list(images.glob("*.jpg"))),flush=True)
db=Path("points.db")
opts=pc.FeatureExtractionOptions()
opts.num_threads=5
opts.sift.first_octave=0
opts.sift.max_num_features=3200
opts.sift.peak_threshold=.0045
read=pc.ImageReaderOptions(camera_model="SIMPLE_RADIAL",default_focal_length_factor=1.0)
pc.extract_features(db,images,camera_mode=pc.CameraMode.SINGLE,reader_options=read,extraction_options=opts,device=pc.Device.cpu)
print("MATCHING",flush=True)
pa=pc.SequentialPairingOptions(overlap=7,quadratic_overlap=False,num_threads=5)
pc.match_sequential(db,matching_options=pc.FeatureMatchingOptions(num_threads=5),pairing_options=pa,device=pc.Device.cpu)
print("MAPPING",flush=True)
o=pc.IncrementalPipelineOptions()
o.num_threads=5
o.random_seed=2026
o.min_model_size=6
o.min_focal_length_ratio=.55
o.max_focal_length_ratio=1.85
o.max_extra_param=.38
o.mapper.init_min_tri_angle=5
o.mapper.init_min_num_inliers=50
o.mapper.filter_min_tri_angle=.75
o.ba_global_max_num_iterations=30
o.ba_global_max_refinements=2
o.ba_global_frames_ratio=1.3
o.ba_global_points_ratio=1.3
o.max_runtime_seconds=480
Path("models").mkdir(exist_ok=True)
res=pc.incremental_mapping(db,images,"models",o)
for key,m in res.items():
    im=sorted(int(Path(img.name).stem)/10 for img in m.images.values())
    print("SOLVED",key,im[0],im[-1],len(im),m.num_points3D(),m.compute_mean_reprojection_error(),list(m.cameras.values())[0],flush=True)
