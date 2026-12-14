import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import material from "../../../scenes/seu-lake/material.json";
import map from "../../../scenes/seu-lake/map.json";
import terrain from "../../../scenes/seu-lake/terrain.bin?url";
import east from "../../../scenes/seu-lake/east.glb?url";
import launch from "../../../scenes/seu-lake/launch.glb?url";
import type { MapData } from "../../../packages/geo";
export type Preview = typeof material;
type Entry = { name: string; bytes: number; sha: string; chunks: string[] };
type Manifest = { id: string; schema: number; files: Entry[]; chunk: number };
const names = [
  "material.json",
  "map.json",
  "terrain.bin",
  "launch.glb",
  "east.glb",
];
const base = "http://127.0.0.1:47163/";
const status = document.getElementById("state")!;
const decode = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b));
async function sha(buf: ArrayBuffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("seu.assets.v2", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("chunks");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
let db: Promise<IDBDatabase> | undefined;
async function record<T>(key: string, value?: T) {
  const store = await (db ??= open());
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = store.transaction(
      "chunks",
      value === undefined ? "readonly" : "readwrite",
    );
    const s = tx.objectStore("chunks");
    const req = value === undefined ? s.get(key) : s.put(value, key);
    tx.oncomplete = () => resolve(req.result as T);
    tx.onabort = () => reject(tx.error);
  });
}
async function validate(m: Manifest) {
  if (
    m.schema !== 2 ||
    m.chunk !== 131072 ||
    m.files?.length !== 5 ||
    m.files.some(
      (f, i) =>
        f.name !== names[i] ||
        !Number.isSafeInteger(f.bytes) ||
        f.bytes < 1 ||
        f.bytes > 33554432 ||
        f.chunks.length !== Math.ceil(f.bytes / m.chunk) ||
        !f.chunks.every((s) => /^[0-9a-f]{64}$/.test(s)),
    ) ||
    m.id !==
      (await sha(new TextEncoder().encode(JSON.stringify(m.files)).buffer))
  )
    throw Error("版本不兼容");
}
async function collected(
  f: Entry,
  chunk: number,
  online: boolean,
  progress?: () => void,
) {
  const data = new Uint8Array(f.bytes);
  for (const [i, key] of f.chunks.entries()) {
    let part = await record<ArrayBuffer>(key);
    if (!part || (await sha(part)) !== key) {
      if (!online) throw Error("缓存缺块");
      const res = await fetch(base + f.name + "?chunk=" + i, {
        signal: AbortSignal.timeout(5000),
      });
      part = await res.arrayBuffer();
      if (
        !res.ok ||
        part.byteLength !== Math.min(chunk, f.bytes - i * chunk) ||
        (await sha(part)) !== key
      )
        throw Error("分块校验失败");
      await record(key, part);
    }
    data.set(new Uint8Array(part), chunk * i);
    if (online) progress?.();
  }
  if ((await sha(data.buffer)) !== f.sha) throw Error("内容校验失败");
  return data.buffer;
}
// The expected hashes and node contract for the fine mesh are compiled into
// the executable. A scene-server response cannot select a different model.
export async function fineModel(
  f: { bytes: number; sha256: string; chunks: string[] },
  online: boolean,
) {
  const buf = await collected(
    { name: "vessel.glb", bytes: f.bytes, sha: f.sha256, chunks: f.chunks },
    131072,
    online,
  );
  await checkDesktopModel(buf, online);
  return buf;
}
// The offline study harness exercises the same chunk store with an isolated
// decoder. All desktop paths keep the original no-images policy.
export async function load(
  m: Manifest,
  online: boolean,
  checkModel = checkDesktopModel,
) {
  await validate(m);
  const files: ArrayBuffer[] = [];
  let done = 0;
  const total = m.files.reduce((n, f) => n + f.chunks.length, 0);
  for (const f of m.files) {
    files.push(
      await collected(f, m.chunk, online, () => {
        status.textContent = "同步资源　" + ++done + " / " + total;
      }),
    );
  }
  const config: Preview = decode(files[0]),
    geometry: MapData = decode(files[1]);
  if (
    !/^#[0-9a-f]{6}$/i.test(config.water) ||
    !Number.isFinite(config.distortion) ||
    config.distortion < 0 ||
    config.distortion > 10 ||
    !Number.isInteger(config.seed) ||
    !geometry.water.some((w) => w.id === geometry.lakeId) ||
    !geometry.buildings.length ||
    geometry.tiles.reduce((n, t) => n + Number(t[3]) * 4, 0) !==
      files[2].byteLength ||
    files[2].byteLength % 24
  )
    throw Error("场景格式不兼容");
  // Map and mesh must be a matched revision, including the per-tile offsets.
  if (
    (geometry as typeof map).schema !== map.schema ||
    !Array.isArray(geometry.roads) ||
    geometry.origin.length !== 2 ||
    geometry.scale.length !== 2 ||
    !geometry.origin.every(Number.isFinite) ||
    !geometry.scale.every(Number.isFinite) ||
    ![...geometry.roads, ...geometry.buildings, ...geometry.water].every(
      (f) =>
        Array.isArray(f.points) &&
        f.points.length >= 2 &&
        f.points.every((p) => p.length === 2 && p.every(Number.isFinite)),
    )
  )
    throw Error("地理数据不兼容");
  let offset = 0;
  for (const [, , start, length, hash] of geometry.tiles) {
    if (
      start !== offset ||
      typeof length !== "number" ||
      length < 0 ||
      length % 6 ||
      (await sha(files[2].slice(offset * 4, (offset + length) * 4))) !== hash
    )
      throw Error("地形分区校验失败");
    offset += length;
  }
  for (const data of files.slice(3)) await checkModel(data, online);
  return {
    config,
    map: geometry,
    terrain: files[2],
    launch: files[3],
    east: files[4],
    id: m.id,
  };
}
async function checkDesktopModel(data: ArrayBuffer, online: boolean) {
  const header = new DataView(data);
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength
  )
    throw Error("模型不兼容");
  const json = decode(data.slice(20, 20 + header.getUint32(12, true)));
  if (
    !json.meshes?.length ||
    json.images?.length ||
    json.buffers?.some((b: { uri?: string }) => b.uri)
  )
    throw Error("模型外链");
  if (online) {
    try {
      await new GLTFLoader().parseAsync(data, "");
    } catch {
      throw Error("模型不兼容");
    }
  }
}
export type Pack = Awaited<ReturnType<typeof load>>;
async function embedded(): Promise<Pack> {
  const [a, b, c] = await Promise.all(
    [terrain, launch, east].map(async (url) =>
      (await fetch(url)).arrayBuffer(),
    ),
  );
  return {
    config: material,
    map,
    terrain: a,
    launch: b,
    east: c,
    id: "embedded",
  };
}
export async function source(compatible?: (p: Pack) => void) {
  let cached: Manifest | undefined, pack: Pack | undefined;
  try {
    for (const k of ["active", "previous"]) {
      const m = await record<Manifest>(k);
      if (m)
        try {
          const candidate = await load(m, false);
          compatible?.(candidate);
          pack = candidate;
          cached = m;
          break;
        } catch {
          continue;
        }
    }
  } catch {
    console.warn("cache unavailable");
  }
  const config = pack ?? (await embedded());
  let current = cached?.id ?? "",
    note = "",
    online = false;
  const origin = cached ? "完整缓存 · 离线" : "内置湖区 · 离线";
  async function sync(
    apply: (pack: Pack) => Promise<void>,
    upgrade?: () => Promise<string>,
  ) {
    try {
      const res = await fetch(base + "manifest.json", {
        signal: AbortSignal.timeout(2800),
      });
      if (!res.ok) throw Error("服务不可用");
      const m: Manifest = await res.json();
      await validate(m);
      online = true;
      if (current !== m.id) {
        const next = await load(m, true);
        compatible?.(next);
        const structure =
          cached?.files[1].sha !== m.files[1].sha ||
          cached?.files[2].sha !== m.files[2].sha;
        if (!cached) {
          const bundled =
            (await sha(config.terrain)) === m.files[2].sha &&
            JSON.stringify(config.map) === JSON.stringify(next.map);
          if (bundled) await apply(next);
          note = bundled ? "本机服务 · 已校验" : "空间更新 · 重启应用";
        } else if (
          import.meta.env.DEV &&
          !structure &&
          !note.includes("重启应用")
        ) {
          await apply(next);
          note = "视觉资源 · 已刷新";
        } else
          note = structure ? "空间更新 · 重启应用" : "新版就绪 · 下次启动启用";
        if (cached) await record("previous", cached);
        await record("active", m);
        cached = m;
        current = m.id;
      } else if (!note) note = "本机服务 · 已校验";
      const extra = upgrade ? await upgrade().catch(() => " · 艇模待续传") : "";
      status.textContent = note + extra;
      if (note.includes("重启应用")) {
        status.title = "点击重载场景";
        status.style.cursor = "pointer";
        status.onclick = () => location.reload();
      }
    } catch (e) {
      const msg = String(e);
      status.textContent = /校验|不兼容|外链/.test(msg)
        ? msg.replace("Error: ", "") + " · 保留原场景"
        : cached
          ? "完整缓存 · 离线"
          : online
            ? "同步中断 · 自动重试"
            : origin;
    } finally {
      setTimeout(
        () => void sync(apply, upgrade),
        import.meta.env.DEV ? 1600 : 6500,
      );
    }
  }
  return { config, origin, sync };
}
