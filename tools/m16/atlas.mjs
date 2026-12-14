import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";

export function atlas(){
  const files = new Map();
  for(const [survey,count] of [["m15",15],["m16",16]]){
    const folder=new URL("../../out/"+survey+"/textures/",import.meta.url);
    const index=JSON.parse(readFileSync(new URL("index.json",folder),"utf8"));
    if(Object.keys(index).length!==count) throw Error("实景样本数量不匹配 "+survey);
    for(const [file,expected] of Object.entries(index)){
      if(!/^[a-z]+\.jpg$/.test(file))throw Error("实景样本路径错误");
      const id=file.slice(0,-4);
      if(files.has(id))throw Error("重复样本 "+id);
      const path=fileURLToPath(new URL(file,folder));
      const sha=createHash("sha256").update(readFileSync(path)).digest("hex");
      if(sha!==expected)throw Error("实景样本校验失败 "+file);
      files.set(id,path);
    }
  }
  return files;
}
