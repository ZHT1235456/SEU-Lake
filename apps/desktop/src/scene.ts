import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import type { Preview } from "./source";

// All dimensions below are illustrative. This fixture must never be used as survey data.
export function makeWorld(config: Preview) {
  const scene = new T.Scene();
  let seed = config.seed;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sun = new T.Vector3(0.46, 0.198, -1).normalize();
  scene.fog = new T.FogExp2(0xffe3bd, 0.0022);
  scene.add(new T.HemisphereLight(0xfff7e5, 0x778395, 1.5));
  const key = new T.DirectionalLight(0xffd296, 2.4);
  key.position.copy(sun);
  scene.add(key);
  const sky = new T.Mesh(
    new T.SphereGeometry(1300, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: sun } },
      vertexShader: `varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
 uniform vec3 sun;
 float hash(vec2 p){return fract(sin(dot(mod(p,500.),vec2(43.1,117.7)))*4375.5);}
 float noise(vec2 p){vec2 t=fract(p);t=t*t*(3.-2.*t);vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);}
 void main(){
 vec3 d=normalize(v-cameraPosition);float h=max(0.,d.y);
 float a=distance(d,sun);
 vec3 c=mix(vec3(1.,.71,.45),vec3(.13,.39,.62),smoothstep(0.,.46,h));
 c=mix(c,vec3(.035,.16,.34),smoothstep(.35,1.,h));
 vec2 uv=d.xz/max(.045,h)*vec2(1.3,3.);
 float f=.55*noise(uv)+.25*noise(uv*2.17)+.13*noise(uv*4.2)+.07*noise(uv*9.);
 c=mix(c,vec3(1.,.86,.74),smoothstep(.54,.8,f)*smoothstep(.06,.24,h)*.55);
 c+=vec3(1.,.56,.20)*(.52*exp(-a*4.)+1.65*exp(-a*28.));
 c+=vec3(4.,3.7,2.5)*(1.-smoothstep(.023,.025,a));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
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
  const water = new Water(new T.PlaneGeometry(800, 800), {
    textureWidth: 768,
    textureHeight: 512,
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
  // One draw call per geometry family, including the window grid and foliage.
  function batch(geometry: T.BufferGeometry, count: number) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshLambertMaterial(),
      count,
    );
    scene.add(mesh);
    mesh.count = 0;
    const obj = new T.Object3D();
    return (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      angle = 0,
      tilt = 0,
    ) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.set(0, angle, tilt);
      obj.updateMatrix();
      mesh.setColorAt(mesh.count, new T.Color(color));
      mesh.setMatrixAt(mesh.count++, obj.matrix);
    };
  }
  const box = batch(new T.BoxGeometry(), 2000);
  const crown = batch(
    new T.IcosahedronGeometry(1, 1),
    config.treeCount * 4 + 400,
  );
  const rock = batch(new T.DodecahedronGeometry(1), 500);
  const R = config.shoreDistance;
  function radius(a: number) {
    return R * (1 + 0.1 * Math.sin(5 * a) + 0.06 * Math.cos(9 * a));
  }
  const pos: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= 256; i++) {
    const a = (i * Math.PI) / 128,
      r = radius(a);
    for (const [dr, h] of [
      [-1, -1],
      [1, 0.65],
      [8, 1.6],
      [60, 2.6],
      [280, 3],
    ]) {
      pos.push((r + dr) * Math.sin(a), h, -(r + dr) * Math.cos(a));
      const k = pos.length / 3 - 1;
      if (i && k % 5) idx.push(k, k - 1, k - 5, k - 5, k - 1, k - 6);
    }
  }
  const shore = new T.BufferGeometry();
  shore.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  shore.setIndex(idx);
  shore.computeVertexNormals();
  scene.add(
    new T.Mesh(
      shore,
      new T.MeshLambertMaterial({ color: 0x8a8850, side: T.DoubleSide }),
    ),
  );
  const leaves = [
    0x355239, 0x4c673c, 0x718345, 0x254939, 0x56783d, 0x89954b, 0xa78039,
  ];
  for (let i = 0; i < config.treeCount; i++) {
    const a = random() * Math.PI * 2,
      r = radius(a) + 3 + random() * 43,
      x = r * Math.sin(a),
      z = -r * Math.cos(a);
    if (x > -75 && x < 27 && z < 0 && r < R + 29) continue;
    const h = 4 + random() * 10;
    box(x, h * 0.35, z, 0.36, h * 0.67, 0.36, 0x534130);
    const col = leaves[Math.floor(random() * leaves.length)];
    for (let j = 0; j < 4; j++) {
      const w = h * (0.19 + 0.16 * random());
      crown(
        x + (random() - 0.5) * h * 0.45,
        h * (0.7 + random() * 0.3),
        z + (random() - 0.5) * h * 0.35,
        w,
        w * 1.22,
        w,
        col,
        a,
        random(),
      );
    }
  }
  for (let j = 0; j < 60; j++) {
    const a = j * 2.4;
    crown(
      Math.cos(a) * 330,
      -14,
      Math.sin(a) * 330,
      60 + random() * 94,
      30 + random() * 40,
      80,
      0x547681,
    );
  }
  // Terraced lakeside pavilion for scale, not a reconstruction.
  for (let wing = 0; wing < 3; wing++) {
    const x = -55 + wing * 28,
      z = -R - 11 + wing * 5;
    for (let i = 0; i < 5 - wing; i++) {
      const y = 2 + i * 3.65;
      box(x, y + 1.7, z, 27, 3.5, 15, 0x495e62);
      box(x, y + 3.42, z, 29, 0.52, 18, 0xf3dcbd);
      for (let j = 0; j <= 13; j++) {
        box(x - 13 + j * 2, y + 1.7, z + 7.73, 0.24, 3.35, 0.47, 0xe5ceae);
        if (j < 13)
          box(
            x - 12 + j * 2,
            y + 1.72,
            z + 7.53,
            1.78,
            2.9,
            0.12,
            random() < 0.24 ? 0xd5975a : 0x537481,
          );
      }
    }
  }
  for (let j = 0; j < 270; j++) {
    const a = j * 0.024,
      r = radius(a),
      s = 0.4 + random() * 1.3;
    rock(
      Math.sin(a) * r,
      0,
      -Math.cos(a) * r,
      s,
      s * 0.54,
      s * 0.85,
      0x756958,
      a,
    );
  }
  // Foreground peninsula, reeds and seed heads
  const reed = batch(new T.ConeGeometry(1, 1, 4), 3500);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 70; i++) {
      const x = side * (4.5 + random() * 13),
        z =
          R * 0.94 -
          (side === 1 ? 9 : 6) +
          random() * 11 -
          1.8 * Math.sin(Math.abs(x) * 0.29);
      rock(
        x,
        -0.28,
        z,
        2.1,
        1.2,
        2.2,
        random() < 0.5 ? 0x56573b : 0x6a623e,
        i,
        0.15,
      );
      for (let j = 0; j < 23; j++) {
        const h = 0.4 + random() * 1.6;
        reed(
          x + random() * 2 - 1,
          0.54 + h / 2,
          z + random(),
          0.045,
          h,
          0.05,
          random() < 0.4 ? 0xaf9c48 : 0x657434,
          i,
          (random() - 0.6) * 0.72,
        );
      }
    }
  }
  return { scene, water };
}
