import * as T from "three";
import { source } from "../../apps/desktop/src/source";
import { environment } from "../../apps/desktop/src/environment";
import { makeWorld } from "../../apps/desktop/src/scene";
import { vessel } from "../../apps/desktop/src/vessel";
import { explore } from "../../apps/desktop/src/explore";
import { boundary } from "../../packages/geo/index";

window.trace = async (data, render = true) => {
  const { config } = await source(),
    craft = await vessel(data),
    w = await makeWorld(config, "m11", craft);
  await w.details;
  const { bank, bridge } = w.g.site;
  const el = (id) => document.getElementById(id);
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.08, 3600);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (w.banks) renderer.setSize(1280, 720);
  else renderer.setSize(832, 468);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const env = environment(w, renderer);
  let now = 1000,
    active = camera;
  const nav = explore(
      w,
      camera,
      el("world"),
      () => {},
      () => now,
    ),
    { b } = nav.boat;
  const events = [],
    shots = [],
    mirrors = [];
  let mirror;
  const set = renderer.setRenderTarget.bind(renderer);
  renderer.setRenderTarget = (target, ...args) => {
    if (target?.texture === w.water.material.uniforms.mirrorSampler.value)
      mirror = target;
    return set(target, ...args);
  };
  const key = (code, down) =>
    window.dispatchEvent(
      new KeyboardEvent(down ? "keydown" : "keyup", { code }),
    );
  const weather = (winter = false) => {
    el("date").value = winter ? "2026-12-14" : "2026-07-14";
    el("hour").value = winter ? "506" : "1043";
    el("rate").value = "0";
    el("weather").value = winter ? "2" : "0";
    el("date").onchange();
  };
  weather();
  const round = (v) => Math.round(v * 10000) / 10000;
  const xyz = (p) => p.toArray().map(round);
  const direction = () => active.getWorldDirection(new T.Vector3());
  function travel(
    label,
    count,
    change = () => {},
    track = true,
    step = () => {},
  ) {
    const goal = nav.focus(),
      start = xyz(active.position);
    change();
    let prior = direction(),
      maxAngle = 0,
      minHeight = Infinity,
      wall = 0,
      pier = 0,
      outside = 0,
      maxStep = 0,
      maxTurnFrame = 0;
    const checkpoints = [];
    for (let tick = 0; tick < count; tick++) {
      step(tick);
      const last = active.position.clone();
      now += 1000 / 60;
      active = nav.update(now, 1 / 60, env.update(now, camera));
      active.updateMatrixWorld(true);
      const { x, y, z } = active.position,
        d = direction();
      const angle = T.MathUtils.radToDeg(prior.angleTo(d));
      prior = d;
      if (angle > maxAngle) {
        maxAngle = angle;
        maxTurnFrame = tick;
      }
      maxStep = Math.max(maxStep, active.position.distanceTo(last));
      const floor = w.g.height(x, z);
      minHeight = Math.min(minHeight, y - floor);
      const building = w.g.building(x, z, 0);
      if (building && y < building.height + 2.4) wall++;
      if (
        bridge.piers.some(
          (p) => boundary(x, z, p.points).d < 0 && y < bridge.deck,
        )
      )
        pier++;
      const ndc = goal.clone().project(active);
      const lost =
        ndc.z > 1 || ndc.z < -1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1;
      if (lost) outside++;
      if (tick === 0 || tick === 29 || tick === 56 || tick === count - 1)
        checkpoints.push({
          tick,
          eye: xyz(active.position),
          forward: xyz(d),
          focus: xyz(nav.focus()),
          anchorInFrame: !lost,
        });
    }
    events.push({
      label,
      mode: nav.mode,
      count,
      track,
      anchor: xyz(goal),
      start,
      minHeight: round(minHeight),
      wall,
      pier,
      maxStep: round(maxStep),
      maxAngle: round(maxAngle),
      maxTurnFrame,
      outside,
      checkpoints,
    });
  }
  function draw() {
    mirror = null;
    if (w.banks) {
      w.trees.meadow.visible = active.position.y < 300;
      w.banks.update(active, 1);
    }
    renderer.render(w.scene, active);
    if (!mirror || renderer.getContext().getError())
      throw Error("mirror or WebGL error");
  }
  function pixels() {
    const data = new Uint16Array(mirror.width * mirror.height * 4);
    renderer.readRenderTargetPixels(
      mirror,
      0,
      0,
      mirror.width,
      mirror.height,
      data,
    );
    return data;
  }
  function shot(label, toggle) {
    if (!render) return;
    draw();
    const matrix = w.water.material.uniforms.textureMatrix.value.toArray();
    const image = renderer.domElement.toDataURL();
    shots.push({
      label,
      mode: nav.mode,
      eye: xyz(active.position),
      forward: xyz(direction()),
      date: el("date").value,
      time: el("stamp").textContent,
      weather: el("weather").value,
      boat: { ...b },
      projection: active.projectionMatrix.toArray(),
      matrix,
      image,
    });
    if (toggle) {
      const before = pixels();
      toggle.visible = false;
      draw();
      const after = pixels();
      toggle.visible = true;
      draw();
      const restored = pixels();
      let diff = 0,
        drift = 0;
      for (let i = 0; i < after.length; i += 4) {
        if (
          before[i] !== after[i] ||
          before[i + 1] !== after[i + 1] ||
          before[i + 2] !== after[i + 2]
        )
          diff++;
        if (
          before[i] !== restored[i] ||
          before[i + 1] !== restored[i + 1] ||
          before[i + 2] !== restored[i + 2]
        )
          drift++;
      }
      mirrors.push({
        label,
        object: toggle.name || toggle.type,
        changed: diff,
        restoredDelta: drift,
        width: mirror.width,
        height: mirror.height,
      });
    }
  }
  travel("west", 75, () => nav.select(0), false);
  shot("west", w.trees.group);
  travel("walk", 75, () => nav.switchTo(0));
  shot("bank");
  travel("drive", 75, () => el("launch").click());
  shot("launch", w.launch);
  if (!b.exists) throw Error("no boat");
  key("KeyW", true);
  travel("to-middle", 360, () => {}, false);
  key("KeyW", false);
  shot("middle");
  travel("aboard", 75, () => el("aboard").click(), false);
  shot("bow");
  travel("follow", 75, () => el("aboard").click(), false);
  travel("flight", 75, () => nav.switchTo(1));
  shot("flight");
  travel("map", 75, () => nav.switchTo(2));
  shot("map");
  travel("ortho-flight", 75, () => nav.switchTo(1));
  travel("film", 75, () => nav.switchTo(3));
  shot("movie");
  travel("coast", 300, () => {}, false);
  if (b.speed !== 0) throw Error("boat did not coast to rest");
  const original = [b.x, b.z];
  travel("return", 75, () => nav.switchTo(4), false);
  shot("return");
  if (b.x !== original[0] || b.z !== original[1])
    throw Error("boat identity changed");
  weather(true);
  travel("winter", 75, () => nav.select(4), false);
  shot("bridge", w.scene.getObjectByName("A2"));
  const arch = bridge.arches[1],
    [x, z] = bridge.axis((arch.start + arch.end) / 2, 15);
  Object.assign(b, {
    x,
    z,
    yaw: Math.atan2(-bridge.dz, bridge.dx),
    speed: 0,
    turn: 0,
  });
  const aim = nav.focus();
  nav.switchTo(4);
  nav.drag((Math.atan2(b.x - aim.x, b.z - aim.z) - b.yaw) / 0.003, 0);
  travel("bridge-chase", 75, () => {}, false);
  shot("approach");
  key("KeyW", true);
  travel("portal", 115, () => {}, false);
  shot("portal");
  travel("under", 69, () => {}, false);
  shot("under");
  travel("exit", 161, () => {}, false);
  key("KeyW", false);
  shot("exit");
  travel(
    "lookback",
    100,
    () => {},
    false,
    () => nav.drag(-Math.PI / 0.003 / 100, 0),
  );
  shot("lookback", w.scene.getObjectByName("A2"));
  return { revision: craft.revision, sha: craft.sha, events, shots, mirrors };
};
