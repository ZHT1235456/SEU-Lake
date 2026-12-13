import local from "../../../scenes/seu-lake/preview.json";
export type Preview = typeof local;
export async function source() {
  const base = "http://127.0.0.1:47163";
  const signal = AbortSignal.timeout(1800);
  try {
    const m = await (await fetch(base + "/manifest.json", { signal })).json();
    if (m.schema !== 1 || m.path !== "/preview.json" || m.bytes > 4096)
      throw Error("manifest");
    const buffer = await (await fetch(base + m.path, { signal })).arrayBuffer();
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
    if (buffer.byteLength !== m.bytes || digest !== m.sha256)
      throw Error("checksum");
    const config: Preview = JSON.parse(new TextDecoder().decode(buffer));
    if (
      config.schema !== 1 ||
      config.kind !== "illustration" ||
      !Number.isInteger(config.seed) ||
      !Number.isInteger(config.treeCount) ||
      config.treeCount < 1 ||
      config.treeCount > 1200 ||
      !Number.isFinite(config.shoreDistance) ||
      config.shoreDistance < 130 ||
      config.shoreDistance > 190
    )
      throw Error("preview");
    return { config, origin: "本机服务 · 已校验" };
  } catch (error) {
    console.warn("Using built-in diagnostic scene", error);
    return { config: local, origin: "内置预览 · 离线" };
  }
}
