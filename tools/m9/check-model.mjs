// Deliberately narrow GLB subset for the local M9 experiment only.
export function inspect(data) {
  const v = new DataView(data);
  const u32 = (n) => v.getUint32(n, true);
  const n = u32(12),
    offset = n + 28;
  if (
    v.byteLength > 32 * 1024 * 1024 ||
    u32(0) !== 0x46546c67 ||
    u32(4) !== 2 ||
    u32(8) !== v.byteLength ||
    u32(16) !== 0x4e4f534a ||
    n % 4 ||
    offset > v.byteLength ||
    u32(offset - 4) !== 0x004e4942 ||
    u32(offset - 8) !== v.byteLength - offset
  )
    throw Error("GLB 结构或大小不符");
  const doc = JSON.parse(
    new TextDecoder().decode(data.slice(20, 20 + n)),
    (k, val) => {
      if (k === "uri") throw Error("模型外链");
      return val;
    },
  );
  const allowed = [
    "EXT_meshopt_compression",
    "EXT_texture_webp",
    "KHR_mesh_quantization",
  ];
  if (
    !doc.meshes?.length ||
    !doc.buffers?.length ||
    (doc.extensionsUsed ?? []).some((k) => !allowed.includes(k)) ||
    doc.buffers.reduce((n, b) => n + b.byteLength, 0) > 64 * 1024 * 1024 ||
    (doc.images?.length ?? 0) > 4
  )
    throw Error("超出样件格式范围");
  const images = [];
  for (const image of doc.images ?? []) {
    const bv = doc.bufferViews[image.bufferView];
    const start = offset + (bv?.byteOffset ?? 0);
    if (
      !bv ||
      bv.buffer !== 0 ||
      image.mimeType !== "image/webp" ||
      !Number.isSafeInteger(start) ||
      start < offset ||
      !Number.isSafeInteger(bv.byteLength) ||
      bv.byteLength < 30 ||
      start + bv.byteLength > v.byteLength ||
      u32(start) !== 0x46464952 ||
      u32(start + 4) + 8 !== bv.byteLength ||
      u32(start + 8) !== 0x50424557
    )
      throw Error("WebP 范围错误");
    const type = u32(start + 12);
    const size =
      type === 0x20385056
        ? [u32(start + 26) & 0x3fff, (u32(start + 26) >>> 16) & 0x3fff]
        : type === 0x58385056
          ? [(u32(start + 24) & 0xffffff) + 1, (u32(start + 26) >>> 8) + 1]
          : [];
    if (size.length !== 2 || size.some((d) => d < 1 || d > 2048))
      throw Error("WebP 尺寸错误");
    images.push(size);
  }
  return images;
}
