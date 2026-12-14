import {existsSync,readFileSync,readdirSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {hash} from "../m9/bundle.mjs";
import {old} from "./previous.mjs";
const json=p=>JSON.parse(readFileSync(p));
const meta=json("docs/evidence/m15-video.json");
const inventory=json("out/m15/textures/index.json");
const entries=["apps/desktop/src","packages/geo","packages/vessel"].flatMap(dir=>readdirSync(dir).filter(f=>/\.(?:json|glsl|css|ts)$/.test(f)).map(f=>dir+"/"+f));
const files=[
...entries,"apps/desktop/index.html","apps/desktop/vite.config.mjs","apps/desktop/src-tauri/src/main.rs","tools/desktop.mjs",
"tools/m15/media.py","tools/m15/fit.py","tools/m15/landmarks.json","tools/m15/reconstruct.py","tools/m15/surfaces.py","tools/m15/camera.js","tools/m15/camera.mjs","tools/m15/freeze.mjs",
"docs/evidence/m15-video.json","docs/evidence/m15-alignment.json","out/SEU-Lake-M15.exe",
...["map.json","terrain.bin","launch.glb","east.glb","material.json"].map(n=>"scenes/seu-lake/"+n),
...["parts.json","usv-0.glb","usv-1.glb"].map(n=>"out/m11/"+n),
...["index.json",...Object.keys(inventory)].map(n=>"out/m15/textures/"+n)
].sort().map(path=>{const b=readFileSync(path);return {path,sha256:hash(b),bytes:b.length}});
for(const [k,h] of Object.entries(inventory))assert.equal(files.find(f=>f.path==="out/m15/textures/"+k).sha256,h);
const plan={
video:meta.sha256,
previous:old.sha256,
withheld:meta.reserved,
qualitative:[210,250,450],
west:Array.from({length:11},(_,i)=>890+i*20),
poseKeys:"gjtwRbdA",
checkKeys:"hiklqsuxyzrLacBC",
minPose:3,minCheck:2,
units:"1280x720 original pixels",
method:"Fix scene and all geometry. Fit camera only from the visible subset of poseKeys using prior from nearest recorded station. Score ALL visible checkKeys separately. Do not score hidden points, uncertain correspondences or insufficient shots. No single pass threshold."
};
const seal={plan,files},sha256=hash(JSON.stringify(seal));
const name="docs/evidence/m15-freeze.json";
if(!existsSync(name)){
  assert.ok(process.argv.includes("--seal"));
  writeFileSync(name,JSON.stringify({sha256,seal},null,2)+"\n",{flag:"wx"});
}
assert.deepEqual(json(name),{sha256,seal});
console.log("M15",sha256,files.length,"files");
export {sha256,plan};
