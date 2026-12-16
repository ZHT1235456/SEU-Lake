import * as T from "three";
import { snowfall } from "./snow";
import { solar } from "../../../packages/geo/solar";
import type { World } from "./explore";
const el = (s: string) => document.getElementById(s) as HTMLInputElement;
export function environment(w: World, renderer: T.WebGLRenderer) {
  const { water, key, sun, sky, night, lamp, scene, trees } = w;
  const light = scene.children.find(
    (o) => o instanceof T.HemisphereLight,
  ) as T.HemisphereLight;
  const fog = scene.fog as T.FogExp2;
  el("climate").onclick = () => {
    el("environment").hidden = !el("environment").hidden;
    el("info").hidden = true;
  };
  const date = el("date"),
    hour = el("hour"),
    rate = el("rate"),
    weather = el("weather"),
    waves = el("waves");
  const rain = new T.BufferGeometry(),
    drops: number[] = [];
  for (let i = 0; i < 3500; i++) {
    const x = 50 * Math.random() - 25,
      z = 50 * Math.random() - 25,
      y = 32 * Math.random();
    drops.push(x, y, z, x + 0.06, y - 0.46, z);
  }
  rain.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const shower = new T.LineSegments(
    rain,
    new T.LineBasicMaterial({
      color: 0xb0dbfd,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  scene.add(shower);
  const snow = snowfall(w);
  let ms = Date.UTC(2026, 5, 18, 6, 22),
    last = -1,
    previous = "",
    shadowTime = 0;
  if (w.field) {
    ms = Date.UTC(2026, 11, 14, 10, 49);
    weather.value = "2";
    waves.value = "0.8";
  }
  const show = () => {
    const stamp = new Date(ms).toISOString();
    date.value = stamp.slice(0, 10);
    hour.value = String(Math.floor(ms / 60000) % 1440);
    el("stamp").textContent = stamp.slice(11, 16);
  };
  function set() {
    if (
      !date.value ||
      +date.value.slice(0, 4) < 1900 ||
      +date.value.slice(0, 4) > 2200
    )
      return show();
    ms = Date.parse(date.value + "T00:00:00Z") + Number(hour.value) * 60000;
    show();
  }
  date.onchange = hour.oninput = set;
  el("today").onclick = () => {
    ms = Date.now() + 28800000;
    rate.value = "1";
    show();
  };
  show();
  function stress(i: number) {
    weather.value = String([0, 3, 4][i]);
    ms = Date.UTC(2026, 6, 6, [13, 21, 9][i]);
    show();
  }
  function update(now: number, camera: T.Camera) {
    if (last >= 0) ms += (now - last) * Number(rate.value);
    last = now;
    const level = +weather.value,
      wave = +waves.value * [0.55, 0.85, 1, 1.6, 0.35, 0.52][level],
      cover = [0, 0.36, 0.84, 0.93, 0.72, 0.92][level];
    const stamp = [
      Math.floor(ms / 30000),
      level,
      wave,
      w.material.water,
      w.material.distortion,
    ].join();
    if (stamp !== previous) {
      previous = stamp;
      show();
      sun.fromArray(solar(ms, ...w.g.map.origin));
      const day = T.MathUtils.smoothstep(sun.y, -0.14, 0.16);
      const high = T.MathUtils.smoothstep(sun.y, 0.18, 0.74);
      night.value = 1 - day;
      trees.meadow.material.color
        .setHex(
          [0xb0a688, 0xecffce, 0xffffff, 0xf4ba66][
            Math.floor(((new Date(ms).getUTCMonth() + 1) % 12) / 3)
          ],
        )
        .multiplyScalar(0.05 + 0.95 * day);
      lamp.emissive.setHex(0xffbe60).multiplyScalar(night.value * 2);
      key.color.setHex(0xffc889).lerp(new T.Color(0xfff6ea), high);
      key.position.copy(key.target.position).addScaledVector(sun, 100);
      key.intensity = Math.max(0, day * (2.35 + high) * (1 - cover));
      light.intensity = 0.19 + day * (1.5 - 0.42 * cover);
      light.color.setHex(0x5578ac).lerp(new T.Color(0xfff6e7), day);
      if (w.finish) {
        light.intensity += day * (0.28 + 0.45 * cover);
        light.color.lerp(new T.Color(0xdfecff), day * 0.48);
        key.color.lerp(
          new T.Color(0xfff6e8),
          T.MathUtils.smoothstep(sun.y, 0.09, 0.34),
        );
      }
      sky.material.uniforms.climate.value.set(day, cover, high);
      fog.color
        .setHex(0xffe0b7)
        .lerp(new T.Color(0xbddaf5), high)
        .lerp(new T.Color(0xb3bec1), cover)
        .multiplyScalar(0.018 + 0.982 * day);
      if (w.finish)
        fog.color.lerp(new T.Color(0xb8d1e6), day * (1 - cover) * 0.76);
      if (level === 5) {
        fog.color.setHex(0xd3dfed).multiplyScalar(0.035 + 0.965 * day);
        light.color.lerp(new T.Color(0xe0edff), day * 0.72);
      }
      const u = water.material.uniforms;
      u.sunDirection.value.copy(sun);
      u.sunColor.value.copy(key.color).multiplyScalar(day * (1 - cover));
      u.waterColor.value
        .set(w.material.water)
        .multiplyScalar(0.09 + 0.91 * day);
      u.distortionScale.value = 0.45 + wave * w.material.distortion;
      const m = new Date(ms).getUTCMonth();
      const season = Math.floor(((m + 1) % 12) / 3);
      trees.shore?.season(season);
      trees.north?.season(season);
      w.finish?.update(season, day, cover);
      w.banks?.season(season, day);
      w.library?.season(season);
      w.field?.season(season, day, cover);
      trees.mat.color.setHex([0x958279, 0xdfffad, 0xffffff, 0xff8e39][season]);
      trees.mat.alphaTest = [0.87, 0.44, 0.26, 0.54][season];
      trees.clock.value = now / 1000;
      shower.visible = level === 3;
      el("season").textContent = "冬春夏秋"[season] + "季";
      renderer.shadowMap.needsUpdate = true;
    }
    if (
      now - shadowTime > 1500 &&
      camera.position.y < 60 &&
      key.target.position.distanceTo(camera.position) > 20
    ) {
      key.target.position.copy(camera.position);
      key.target.position.y = 0;
      key.position.copy(key.target.position).addScaledVector(sun, 100);
      renderer.shadowMap.needsUpdate = true;
      shadowTime = now;
    }
    fog.density =
      [0.0021, 0.0027, 0.0033, 0.007, 0.019, 0.0052][level] /
      (1 + camera.position.y * 0.008);
    if (w.field && level === 2) fog.density *= 0.53;
    snow(level === 5, now, camera);
    if (shower.visible) {
      shower.position.copy(camera.position);
      shower.position.y -= 16;
      const attr = rain.getAttribute("position");
      for (let j = 0; j < attr.count; j += 2) {
        const y = (drops[j * 3 + 1] + 32 - ((now * 0.016) % 32)) % 32;
        attr.setY(j, y);
        attr.setY(j + 1, y - 0.46);
      }
      attr.needsUpdate = true;
    }
    water.material.uniforms.time.value = now * 0.00046 * (0.65 + 0.4 * wave);
    trees.clock.value = now * 0.001 * (1 + wave * 0.3);
    return wave;
  }
  return { update, stress };
}
