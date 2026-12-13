import {benchmark} from "./routes"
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
  const { config, origin } = await source();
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
  const world=await makeWorld(config)
 const {scene,water,trees,key}=world
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 const reflect=water.onBeforeRender
 function effects(index:number){
 water.onBeforeRender=index===1?()=>{}:reflect
 trees.group.visible=index!==2
 key.castShadow=index!==3
 renderer.shadowMap.needsUpdate=true
 }
 const flags=new URLSearchParams(location.search)
 effects(Number(flags.get('fx'))) 
  function resize() {
    const ratio = Math.min(
      devicePixelRatio,
      1920 / innerWidth,
      1080 / innerHeight,
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  const poses = [
    {
      name: "西岸远眺",
      pos: new T.Vector3(-86, 3.25, 185),
      pitch: -0.135,
    },
    { name: "贴水观澜", pos: new T.Vector3(-45, 0.8, 185), pitch: 0.035 },
    { name: "湖区俯瞰", pos: new T.Vector3(10, 876, 174), pitch: -Math.PI / 2 },
  ];
  let selected = 0,
    yaw = -Math.PI / 2,
    pitch = poses[0].pitch,
    fov = 56;
  let from = poses[0].pos.clone(),
    to = from.clone(),
    since = -2000;
  let oldPitch = pitch,
    oldYaw = yaw;
  camera.position.copy(from);
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-camera]");
  function select(i: number) {
    oldPitch = camera.rotation.x;
    oldYaw = camera.rotation.y % (2 * Math.PI);
    if (Math.abs(oldYaw) > Math.PI) oldYaw -= Math.sign(oldYaw) * 2 * Math.PI;
    since = performance.now();
    from = camera.position.clone();
    to = poses[i].pos;
    selected = i;
    pitch = poses[i].pitch;
    yaw = i === 2 ? 0 : -Math.PI / 2;
    fov = 56;
    el("view").textContent = poses[i].name;
    buttons.forEach((btn, j) =>
      btn.setAttribute("aria-pressed", String(i === j)),
    );
  }
  buttons.forEach((btn, i) => (btn.onclick = () => select(i)));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      release();
      info.hidden = true;
    }
    if (e.code === "KeyR") select(selected);
    if (e.code === "KeyI") el("stats").click();
    if (["1", "2", "3"].includes(e.key)) select(Number(e.key) - 1);
  });
  canvas.onpointerdown = (e) => {
    if (e.isPrimary) {
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
    }
  };
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return;
    yaw -= e.movementX * 0.003;
    pitch = T.MathUtils.clamp(pitch - e.movementY * 0.003, -1.52, 1.4);
  };
  canvas.onpointerup = canvas.onpointercancel = release;
  canvas.onlostpointercapture = () => (pointer = undefined);
  canvas.onwheel = (e) => {
    fov = T.MathUtils.clamp(fov + e.deltaY * 0.035, 24, 85);
  };
  const fullscreen = desktop ? await getCurrentWindow().isFullscreen() : false;
  const meta = {
    version: world.g.map.version,
    origin,
    gpu,
    fullscreen,
    webgl: gl.getParameter(gl.VERSION),
    width: canvas.width,
    height: canvas.height,
  };
  state.textContent = origin;
  const smoke = await log({ ...meta, event: "ready" });
  const experiment=desktop?await invoke<string>('experiment'):''
  const bench=experiment?benchmark(experiment,renderer,effects,log,()=>el("exit").click(),()=>{}):null
  let last = 0,
    sampled = false,
    tick = 0;
  const times: number[] = [];
  function frame(now: number) {
    const progress = T.MathUtils.smoothstep(now - since, 0, 1400);
    camera.position.lerpVectors(from, to, progress);
    camera.rotation.set(
      T.MathUtils.lerp(oldPitch, pitch, progress),
      T.MathUtils.lerp(oldYaw, yaw, progress),
      0,
      "YXZ",
    );
    if (scene.fog instanceof T.FogExp2)
      scene.fog.density = 0.0022 / (1 + camera.position.y * 0.008);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    water.material.uniforms.time.value = now * 0.00046;
    bench?.(now,camera)
    trees.clock.value=now*.001
    renderer.render(scene, camera);
    if (last && tick > 12) times.push(now - last);
    last = now;
    tick++;
    if (times.length >= 60) {
      const fps = 60000 / times.reduce((sum, t) => sum + t, 0);
      const p95 = times.sort((a, b) => a - b)[56];
      info.textContent = [
        "运行信息　/　M2",
        origin,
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
