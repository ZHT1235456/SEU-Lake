import { tour } from "./tour";
import { editor } from "./editor";
import { environment } from "./environment";
import { explore } from "./explore";
import { benchmark } from "./routes";
import * as T from "three";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { source } from "./source";
import { makeWorld } from "./scene";
const el = (id: string) => document.getElementById(id)!;
const canvas = el("world") as HTMLCanvasElement;
const info = el("info");
const state = el("state");
const desktop = isTauri();
let pointer: number | undefined;
function release() {
  if (pointer !== undefined && canvas.hasPointerCapture(pointer))
    canvas.releasePointerCapture(pointer);
  pointer = undefined;
}
el("exit").onclick = async () => {
  release();
  if (desktop) await getCurrentWindow().close();
  else {
    window.close();
    state.textContent = "网页预览 · 请关闭标签页";
  }
};
el("stats").onclick = () => {
  info.hidden = !info.hidden;
};
window.addEventListener("blur", release);
async function log(report: object) {
  if (!desktop) return false;
  return invoke<boolean>("diagnostic", { report }).catch((err) => {
    console.error(err);
    state.textContent = "运行日志写入失败";
    return false;
  });
}
async function run() {
  const experiment = desktop ? await invoke<string>("experiment") : "";
  const { config, origin, sync } = await source();
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext();
  let shadersOK = true;
  renderer.debug.onShaderError = (context, program, vertex, fragment) => {
    shadersOK = false;
    const message = [
      context.getProgramInfoLog(program),
      context.getShaderInfoLog(vertex),
      context.getShaderInfoLog(fragment),
    ].join(" ");
    info.hidden = false;
    info.textContent = message;
    void log({ event: "shader-error", message });
  };
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = String(
    gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
  );
  const camera = new T.PerspectiveCamera(56, 1, 0.08, 3600);
  const world = await makeWorld(config);
  const { scene, water, trees, key } = world;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const reflect = water.onBeforeRender;
  function effects(index: number) {
    water.onBeforeRender = index === 1 ? () => {} : reflect;
    trees.group.visible = index !== 2;
    key.castShadow = index !== 3;
    renderer.shadowMap.needsUpdate = true;
  }
  const flags = new URLSearchParams(location.search);
  effects(Number(flags.get("fx")));
  const quality = el("quality") as HTMLSelectElement,
    limit = el("limit") as HTMLSelectElement;
  quality.value = experiment
    ? "1"
    : (localStorage.getItem("seu.quality") ?? "1");
  limit.value = experiment
    ? experiment === "locked"
      ? "30"
      : "0"
    : (localStorage.getItem("seu.limit") ?? "0");
  quality.onchange = () => {
    localStorage.setItem("seu.quality", quality.value);
    resize();
  };
  limit.onchange = () => localStorage.setItem("seu.limit", limit.value);
  function resize() {
    const scale = [2 / 3, 1, 2][+quality.value] ?? 1;
    const ratio = Math.min(
      devicePixelRatio,
      (1920 * scale) / innerWidth,
      (1080 * scale) / innerHeight,
    );
    renderer.setPixelRatio(ratio);
    effects(quality.value === "0" ? 1 : Number(flags.get("fx")));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  const env = environment(world, renderer);
  const nav = explore(world, camera, canvas, release);
  const edits = editor(world, renderer, experiment === "tour");
  let output: T.Camera = camera;
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      edits?.hide();
      el("environment").hidden = true;
    }
  });
  for (const name of ["stats", "climate"])
    el(name).addEventListener("click", () => {
      edits?.hide();
      if (name === "stats") el("environment").hidden = true;
    });
  canvas.onpointerdown = (e) => {
    if (edits?.pick(e, output)) return;
    if (e.isPrimary) {
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
    }
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    nav.drag(e.movementX, e.movementY);
  };
  canvas.onpointerup = canvas.onpointercancel = release;
  canvas.onlostpointercapture = () => (pointer = undefined);
  const fullscreen = desktop ? await getCurrentWindow().isFullscreen() : false;
  const meta = {
    version: config.config.version,
    pack: config.id,
    origin,
    readyMs: performance.now(),
    gpu,
    fullscreen,
    webgl: gl.getParameter(gl.VERSION),
    width: canvas.width,
    height: canvas.height,
  };
  state.textContent = origin;
  void world.details.then(() => sync(world.apply)).catch(failure);
  const smoke = await log({ ...meta, event: "ready" });
  if (experiment === "tour")
    void tour(nav, world, log)
      .catch((e) => log({ event: "tour-failed", reason: String(e) }))
      .finally(() => el("exit").click());
  const bench =
    experiment && experiment !== "tour"
      ? benchmark(
          experiment,
          renderer,
          effects,
          log,
          () => el("exit").click(),
          env.stress,
        )
      : null;
  let last = 0,
    sampled = false,
    tick = 0;
  const times: number[] = [];
  let due = 0;
  function frame(now: number) {
    if (limit.value === "30") {
      if (now < due - 2) {
        requestAnimationFrame(frame);
        return;
      }
      due = Math.max(now - 5, due) + 1000 / 30;
    }
    const active = nav.update(
      now,
      last ? Math.min(0.1, (now - last) / 1000) : 0,
      env.update(now, camera),
    );
    bench?.(now, camera);

    output = bench ? camera : active;
    // Individual blades subtend less than a pixel from the aerial route.
    trees.meadow.visible = output.position.y < 300;
    renderer.render(scene, output);
    if (last && tick > 12) times.push(now - last);
    last = now;
    tick++;
    if (times.length >= 60) {
      const fps = 60000 / times.reduce((sum, t) => sum + t, 0);
      const p95 = times.sort((a, b) => a - b)[56];
      info.textContent = [
        "运行信息　/　V0.1",
        state.textContent,
        canvas.width + " × " + canvas.height,
        fps.toFixed(1) + " FPS　·　P95 " + p95.toFixed(1) + " ms",
        gpu,
      ].join("\n");
      times.length = 0;
      if (!sampled) {
        sampled = true;
        void log({
          ...meta,
          event: "frame-sample",
          origin: state.textContent,
          fps,
          p95,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          shadersOK,
          glError: gl.getError(),
        }).then(() => {
          if (smoke) el("exit").click();
        });
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function failure(error: unknown) {
  info.hidden = false;
  info.textContent = "场景加载失败，请检查 WebGL 2 支持。\n" + String(error);
  void log({ event: "error", error: String(error) }).then((smoke) => {
    if (smoke) el("exit").click();
  });
}
window.addEventListener("error", (e) => failure(e.message));
run().catch(failure);
