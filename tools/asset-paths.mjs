import { dirname, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import files from "../assets/catalog.json" with { type: "json" };
const root = dirname(
  fileURLToPath(new URL("../assets/catalog.json", import.meta.url)),
);
export function assetPath(id) {
  if (!Object.hasOwn(files, id)) throw Error("未登记的素材 " + id);
  const path = resolve(root, files[id]);
  const rel = relative(root, path);
  if (rel.startsWith("..") || isAbsolute(rel)) throw Error("素材路径超出目录");
  return path;
}
