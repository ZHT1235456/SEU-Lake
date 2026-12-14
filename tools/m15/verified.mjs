import {readFileSync,existsSync,mkdirSync,copyFileSync,constants} from "node:fs";
import {resolve,dirname} from "node:path";
import {hash} from "../m9/bundle.mjs";
import {old} from "./previous.mjs";
import assert from "node:assert/strict";
const archive=resolve("out/m15/verified");
const json=p=>JSON.parse(readFileSync(p));
export const {sha256,seal}=json("docs/evidence/m15-freeze.json");
assert.equal(hash(JSON.stringify(seal)),sha256);
assert.equal(old.sha256,seal.plan.previous);
if(process.argv.includes("--archive")&&!existsSync(archive)){
 await import("./freeze.mjs");
 const gallery=["m13","m15"].flatMap(name=>{
    const file="out/m15/"+name+"-frames.json";
    return [file,...json(file).map(f=>"out/m15/"+name+"-"+f.key+".jpg")];
 });
 for(const path of [...seal.files.map(f=>f.path),...gallery,"docs/evidence/m15-review.json"]){
   const dest=resolve(archive,path);
   mkdirSync(dirname(dest),{recursive:true});copyFileSync(path,dest,constants.COPYFILE_EXCL);
 }
}
for(const row of seal.files)assert.equal(hash(readFileSync(resolve(archive,row.path))),row.sha256,row.path);
assert.equal(hash(readFileSync("out/SEU-Lake-M15.exe")),seal.files.find(f=>f.path.endsWith(".exe")).sha256);
assert.equal(json("docs/evidence/m15-review.json").frozen,sha256);
console.log("M15.1 frozen prior to viewing held frames",sha256);
