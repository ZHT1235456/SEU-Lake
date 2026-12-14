import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { source, load } from "../../apps/desktop/src/source";
import { environment } from "../../apps/desktop/src/environment";
import { makeWorld } from "../../apps/desktop/src/scene";
import { createBoat } from "../../packages/geo/motion";
import { inspect } from "./check-model.mjs";

window.testPack = async (manifest, online, experimental) => {
  const check = experimental
    ? async (data) => {
        inspect(data);
      }
    : undefined;
  const pack = await load(manifest, online, check);
  const images = inspect(pack.launch);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(pack.launch, "");
  const names = [],
    textures = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    names.push(o.name);
    for (const t of Object.values(o.material))
      if (t?.isTexture && t.image?.width) textures.add(t.image);
  });
  const extent = new T.Box3()
    .setFromObject(scene, true)
    .getSize(new T.Vector3())
    .toArray();
  return {
    sha: manifest.files[3].sha,
    parts: names.length,
    images,
    decoded: textures.size,
    extent,
    numbered: names.includes("Number_03"),
    lids: names.filter((n) => n.endsWith("Hatch")).sort(),
  };
};

window.capture = async (shots, study = false, shift = null) => {
  const { config } = await source();
  if (config.id !== "embedded") throw Error("采集需要全新的独立缓存");
  if (shift) {
    config.map = shift.map;
    config.terrain = Uint8Array.from(atob(shift.bin), (c) =>
      c.charCodeAt(0),
    ).buffer;
  }
  const w = await makeWorld(config, study);
  await w.details;
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  const el = (id) => document.getElementById(id);
  const env = environment(w, renderer);
  const result = [];
  for (const shot of shots) {
    const [width, height] = shot.frame;
    renderer.setSize(width, height);
    const half = (shot.orthoSpan || 0) / 2,
      vertical = (half * height) / width;
    const camera = half
      ? new T.OrthographicCamera(-half, half, vertical, -vertical, 0.08, 3600)
      : new T.PerspectiveCamera(shot.vfov, width / height, 0.08, 3600);
    camera.position.fromArray(shot.eye);
    camera.rotation.set(
      T.MathUtils.degToRad(shot.pitch),
      -T.MathUtils.degToRad(shot.heading),
      T.MathUtils.degToRad(shot.roll || 0),
      "YXZ",
    );
    const clock = shot.clock;
    const video = shot.second !== undefined;
    el("date").value = video ? "2026-12-14" : "2026-07-14";
    el("hour").value = String(
      Number(clock.slice(0, 2)) * 60 +
        Number(clock.slice(2, 4)) +
        Math.floor((Number(clock.slice(4)) + (shot.second || 0)) / 60),
    );
    el("rate").value = "0";
    el("weather").value = String(shot.weather);
    el("date").onchange();
    // Deterministic wind/wave phase. Reset the shadow anchor for every shot.
    w.key.target.position.set(shot.eye[0], 0, shot.eye[2]);
    env.update(0, camera);
    w.key.position.copy(w.key.target.position).addScaledVector(w.sun, 100);
    const originals = new Map();
    const fog = w.scene.fog,
      mirror = w.water.onBeforeRender;
    if (shot.clay) {
      w.sky.visible = false;
      w.scene.background = new T.Color(0xf7f7f7);
      w.scene.fog = null;
      w.water.onBeforeRender = () => {};
      w.scene.traverse((o) => {
        if (o.isLight) o.color.setHex(0xffffff);
        if (!o.isMesh || o === w.sky) return;
        originals.set(o, o.material);
        const matte = (m) => {
          if (o === w.water)
            return new T.MeshBasicMaterial({ color: 0x818b91 });
          const p = new T.MeshLambertMaterial({
            color: 0xdddeda,
            side: m.side,
            alphaMap: m.alphaMap,
            alphaTest: m.alphaTest,
          });
          if (m.alphaTest) p.map = m.map;
          p.onBeforeCompile = (s) => {
            s.fragmentShader = s.fragmentShader
              .replace("#include <color_fragment>", "")
              .replace(
                "#include <map_fragment>",
                "#include <map_fragment>\ndiffuseColor.rgb=diffuse;",
              );
          };
          return p;
        };
        o.material = Array.isArray(o.material)
          ? o.material.map(matte)
          : matte(o.material);
      });
    }
    renderer.render(w.scene, camera);
    if (shot.clay) {
      for (const [o, material] of originals) {
        for (const p of [o.material].flat()) p.dispose();
        o.material = material;
      }
      w.scene.background = null;
      w.scene.fog = fog;
      w.water.onBeforeRender = mirror;
      w.sky.visible = true;
    }
    const [x, y, z] = shot.eye;
    const floor = w.roads.walk(x, z);
    result.push({
      id: shot.id,
      ...(w.finish
        ? {
            revision: w.finish.revision,
            exposure: renderer.toneMappingExposure,
            toneMapping: renderer.toneMapping,
            season: el("season").textContent,
            clay: !!shot.clay,
            webgl: renderer.getContext().getError(),
          }
        : {}),
      image: renderer.domElement.toDataURL("image/png"),
      floor,
      eyeAboveWalk: floor === null ? null : y - floor,
      time: el("stamp").textContent,
      matrix: camera.matrixWorld.toArray(),
      projection: camera.projectionMatrix.toArray(),
    });
  }
  renderer.dispose();
  if (!w.g.site) return result;
  const { bank, marks } = w.g.site,
    boat = createBoat(w.g, w.roads);
  boat.launch(...bank.station(0, 0.65));
  function sample(p) {
    const [x, z] = p;
    return {
      p,
      terrain: w.g.height(x, z),
      walk: w.roads.walk(x, z),
      shore: w.g.distance(x, z),
      hull: boat.edge(x, z).margin,
    };
  }
  const control = shift?.control || bank.station(0, -1.24);
  const slab = new T.Box3().setFromObject(w.scene.getObjectByName("S1"), true);
  // Raycast through both instance batches, then reverse their order as a local regeneration can.
  function pickTrees() {
    w.scene.updateMatrixWorld(true);
    return ["west:shore:0", "west:shore:1", "west:north", "west:south"].map(
      (id) => {
        const {
          position: [x, z],
        } = w.trees.active.find((t) => t.id === id);
        const ray = new T.Raycaster(
          new T.Vector3(x - 0.35, w.g.height(x, z) + 0.62, z),
          new T.Vector3(1, 0, 0),
          0,
          0.7,
        );
        return w.trees.pick(ray)?.id;
      },
    );
  }
  const picks = pickTrees();
  w.trees.redraw([...w.trees.base].reverse());
  const reordered = pickTrees();
  return {
    result,
    spatial: {
      picks,
      reordered,
      control: sample(control),
      marks,
      slab: slab.min.toArray(),
      launch: [boat.b.x, boat.b.z],
      bank: bank.centre,
      sections: bank.sections.map(({ along }) =>
        bank.knots.map((d) => sample(bank.station(along, d))),
      ),
    },
  };
};
