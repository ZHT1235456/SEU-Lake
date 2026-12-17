import atmosphere from "./sky.glsl?raw";
import { displayDrone } from "./drone";
import { land } from "./land";
import { campusWaters } from "./library";
import { fieldwork } from "./fieldwork";
import { district } from "./district";
import { foreshore } from "./foreshore";
import { westLayout } from "../../../packages/geo/west";
import { ground } from "../../../packages/geo";
import { paths } from "../../../packages/geo/paths";

import { nature } from "./nature";
import { lakeside } from "./lakeside";

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import type { Pack } from "./source";
import type { Craft } from "./vessel";

export async function makeWorld(
  pack: Pack,
  reconstructed: boolean | "m11" = false,
  craft?: Craft,
  surfaces: Record<string, string> | null = null,
) {
  const { map, config } = pack;
  const scene = new T.Scene();
  const samples = surfaces ? new T.TextureLoader() : null;
  const assets =
    surfaces && samples
      ? Promise.all(
          Object.entries(surfaces).map(async ([key, url]) => {
            const tex = await samples.loadAsync(url);
            tex.colorSpace = T.SRGBColorSpace;
            tex.anisotropy = 8;
            tex.wrapS = tex.wrapT = T.RepeatWrapping;
            return [key, tex] as const;
          }),
        )
      : null;
  let seed = config.seed;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sun = new T.Vector3(1, 0.258, -0.52).normalize();
  scene.fog = new T.FogExp2(0xffe3bd, 0.0022);
  scene.add(new T.HemisphereLight(0xfff7e5, 0x778395, 1.5));
  const key = new T.DirectionalLight(0xffd296, 2.4);
  key.position.copy(sun);
  scene.add(key);
  const sky = new T.Mesh(
    new T.SphereGeometry(2400, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      defines: surfaces
        ? { WEST_DAY: 1, FIELD_SKY: 1 }
        : reconstructed === "m11"
          ? { WEST_DAY: 1 }
          : {},
      depthWrite: false,
      depthTest: false,
      uniforms: {
        climate: { value: new T.Vector3(1, 0, 0) },
        sun: { value: sun },
      },
      vertexShader: `varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: atmosphere,
    }),
  );
  // Draw the sky first, independently of the logarithmic scene depth.
  sky.renderOrder = -1000;
  scene.add(sky);
  if (import.meta.hot)
    import.meta.hot.accept("./sky.glsl?raw", (m) => {
      if (m) {
        sky.material.fragmentShader = m.default;
        sky.material.needsUpdate = true;
      }
    });
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let j = 0; j < bytes.length; j += 4) {
    const x = (((j / 4) % 256) * Math.PI) / 128,
      y = (Math.floor(j / 1024) * Math.PI) / 128;
    bytes[j] =
      127 + 6 * Math.sin(x * 5 + 2 * Math.cos(y * 7)) + 8 * (random() - 0.5);
    bytes[j + 1] =
      127 +
      8 * Math.sin(y * 13 + Math.sin(x * 6)) +
      5 * Math.cos(y * 19 + x * 3) +
      10 * (random() - 0.5);
    bytes[j + 2] = 255;
    bytes[j + 3] = 255;
  }
  const normal = new T.DataTexture(bytes, 256, 256);
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  normal.magFilter = T.LinearFilter;
  normal.minFilter = T.LinearMipmapLinearFilter;
  normal.generateMipmaps = true;
  normal.needsUpdate = true;
  const water = new Water(new T.PlaneGeometry(1200, 1400), {
    textureWidth: localStorage.getItem("seu.quality") === "2" ? 1536 : 768,
    textureHeight: localStorage.getItem("seu.quality") === "2" ? 1024 : 512,
    waterNormals: normal,
    sunDirection: sun,
    sunColor: 0xffdaa0,
    waterColor: 0x286366,
    distortionScale: 2.5,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 2.5;
  scene.add(water);

  water.position.z = 200;
  const g = ground(
    map,
    new Int32Array(pack.terrain),
    reconstructed
      ? westLayout(map, reconstructed === "m11", !!assets)
      : undefined,
  );
  water.position.y = g.site?.bank.waterLevel ?? 0;
  const roads = paths(g);
  const { surface, night, lamp } = land(scene, g, roads);
  const library = roads.library
    ? campusWaters(scene, g, roads, night)
    : undefined;
  if (g.site) district(scene, g, roads);
  const loader = new GLTFLoader();
  const launch = new T.Group(),
    east = new T.Group();
  launch.visible = false;
  east.visible = !g.site;
  scene.add(east, launch);
  const fallback = new T.Group();
  if (craft) launch.add(craft.active.root);
  const material = { ...config };
  async function apply(p: Pack) {
    const [a, b] = await Promise.all([
      loader.parseAsync(p.east, ""),
      loader.parseAsync(p.launch, ""),
    ]);
    for (const [group, model] of [
      [east, a.scene],
      [craft ? fallback : launch, b.scene],
    ]) {
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      group.clear();
      group.add(model);
    }
    Object.assign(material, p.config);
  }
  const details = apply(pack);
  const whole = !!assets || craft?.revision === "west-m13.1";
  const trees = nature(scene, g, roads, surface, whole);
  const drone = roads.library
    ? await displayDrone(scene, loader, g, roads, () => trees.active)
    : undefined;
  const finish =
    reconstructed === "m11"
      ? foreshore(scene, g, trees, water, surface)
      : undefined;
  const field = assets
    ? fieldwork(
        scene,
        g,
        roads,
        surface,
        trees.group,
        Object.fromEntries(await assets),
        trees.clock,
        water,
      )
    : undefined;
  key.castShadow = true;
  const banks = whole
    ? lakeside(scene, trees.group, g, roads, trees.clock)
    : undefined;
  key.target.position.set(-80, 0, 185);
  key.position.copy(key.target.position).addScaledVector(sun, 100);
  scene.add(key.target);
  Object.assign(key.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 1,
    far: 180,
  });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0002;
  return {
    drone,
    library,
    banks,
    field,
    craft,
    finish,
    scene,
    water,
    g,
    roads,
    trees,
    key,
    night,
    sun,
    sky,
    launch,
    lamp,
    material,
    details,
    apply,
  };
}
