import { atlas } from "../../tools/m16/atlas.mjs";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { defineConfig, normalizePath } from "vite";

// Keep local derivatives outside the scene pack, M10/M11 and baseline exports.
export default defineConfig(({ mode }) => {
  const file = (name) =>
    normalizePath(
      fileURLToPath(new URL("../../out/m11/" + name, import.meta.url)),
    );
  const manifest = file("parts.json");
  const survey =
    mode === "m16" ||
    mode === "m17" ||
    mode === "m20" ||
    mode === "m19" ||
    mode === "m18" ||
    (mode === "development" && existsSync(file("../m16/textures/index.json")));
  const active =
    survey ||
    mode === "m12" ||
    mode === "m13" ||
    (mode === "development" && existsSync(manifest));
  return {
    plugins: [
      {
        name: "local-vessel",
        resolveId(id) {
          if (id === "virtual:seu-vessel" || id === "virtual:seu-field")
            return "\0" + id;
        },
        load(id) {
          if (id === "\0virtual:seu-field") {
            if (!survey) return "export default null";
            const entries = [...atlas()].map(([id, path], i) => ({
              stmt:
                "import sample" +
                i +
                " from " +
                JSON.stringify(normalizePath(path) + "?url") +
                ";",
              prop: id + ":sample" + i,
            }));
            return (
              entries.map((e) => e.stmt).join("\n") +
              "\nexport default {" +
              entries.map((e) => e.prop).join(",") +
              "};"
            );
          }
          if (id !== "\0virtual:seu-vessel") return;
          if (!active) return "export default null";
          if (!existsSync(manifest))
            throw Error("请先从本机原件运行 pnpm.cmd m11");
          const { revision, deck, levels } = JSON.parse(
            readFileSync(manifest, "utf8"),
          );
          const streaming = mode !== "m12";
          const index = streaming ? 1 : 0;
          const level = levels[index],
            model = file("usv-" + index + ".glb");
          const hash = (b) => createHash("sha256").update(b).digest("hex");
          const read = (i) => {
            const name = "usv-" + i + ".glb",
              b = readFileSync(file(name));
            if (
              levels[i].file !== name ||
              b.length !== levels[i].bytes ||
              hash(b) !== levels[i].sha256
            )
              throw Error("艇模文件与部件表不一致");
            return b;
          };
          read(index);
          let upgrade;
          if (streaming) {
            const b = read(0),
              chunks = [];
            for (let offset = 0; offset < b.length; offset += 131072)
              chunks.push(hash(b.subarray(offset, offset + 131072)));
            upgrade = { ...levels[0], chunks };
          }
          return (
            "import url from " +
            JSON.stringify(model + "?url") +
            ";export default {url,..." +
            JSON.stringify({ revision, deck, level, upgrade }) +
            "};"
          );
        },
      },
    ],
  };
});
