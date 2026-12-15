import * as T from "three";
import { rng, type Tree } from "../../../packages/geo/grove";
import type { crown } from "./lakeside";
import { batch } from "./land";
import { granite } from "./quarry";
// A twig emerges at the centre of the card's bottom edge. Keep the fork
// topology readable through the winter crown, even close to the stream.
function bareBranches() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const c = canvas.getContext("2d")!,
    r = rng(19377);
  function twig(
    x: number,
    y: number,
    a: number,
    length: number,
    level: number,
  ) {
    const X = x + length * Math.sin(a),
      Y = y - length * Math.cos(a);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + (X - x) * 0.46 + length * 0.125 * (r() - 0.5),
      y + (Y - y) * 0.46,
      X,
      Y,
    );
    c.lineWidth = level * 0.49 + 0.92;
    c.strokeStyle = "#dddbd7";
    c.stroke();
    if (!level) return;
    twig(
      X,
      Y,
      a * 0.83 + (r() - 0.5) * 0.74,
      length * (0.61 + r() * 0.23),
      level - 1,
    );
    for (const s of [-1, 1]) {
      const d = 0.42 + 0.54 * r();
      twig(
        x + (X - x) * d,
        y + (Y - y) * d,
        a + s * (0.32 + 0.54 * r()),
        length * (0.39 + 0.28 * r()),
        level - 1,
      );
    }
  }
  for (const a of [-0.94, -0.46, 0.024, 0.57, 0.91])
    twig(192, 384, a, 80 + r() * 30, 3);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.35,
  });
}

// Thin the interior of a spray without a hard plane edge. Shape individual
// clumps with a second spatial frequency also visible at walking distance.
export function northLeaves(map: T.Texture) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    map,
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `
     vec4 leaf=texture2D(map,vMapUv);
     vec2 q=vMapUv*2.-1.;
     vec2 fineUV=2.61*vMapUv.yx+vec2(.62,.04);
     vec4 detail=textureGrad(map,fract(fineUV),dFdx(fineUV),dFdy(fineUV));
     float density=.64+.33*detail.a+.22*detail.g;
     float rim=1.-smoothstep(.31,1.03,dot(q,q)+.2*(1.-detail.g));
     diffuseColor.a*=leaf.a*density*rim;
     diffuseColor.rgb*=.49+.68*leaf.g+.71*detail.g;
   `,
    );
  };
  return mat;
}

// White paint follows the lower trunk. Sample the bark in trunk coordinates
// so its grain and irregular paint edge move with the tree in the editor.
function bark() {
  const mat = new T.MeshLambertMaterial();
  const tex = granite();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.barkGrain = { value: tex };
    shader.vertexShader =
      "varying vec2 stem;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     stem=vec2(uv.x,uv.y*length(instanceMatrix[1].xyz));
   `,
      );
    shader.fragmentShader =
      "uniform sampler2D barkGrain;varying vec2 stem;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     vec2 st=vec2(stem.x+.004*sin(stem.y*4.2+stem.x*19.),stem.y);
     vec3 ridges=texture2D(barkGrain,st*vec2(2.,.11)).rgb-.5;
     vec3 detail=texture2D(barkGrain,st*vec2(1.,.83)).rgb-.5;
     float split=smoothstep(.21,.48,ridges.g+.35*detail.r);
     float paint=(1.-smoothstep(1.33,1.37,stem.y+.16*ridges.b+.04*detail.r))*(1.-.72*split);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.77,.74),paint);
     diffuseColor.rgb*=clamp(.93+.65*ridges.g+.51*detail.r+.25*detail.g-.47*split,.26,1.42);
     diffuseColor.rgb*=.48+.52*smoothstep(.03,.43,stem.y);
   `,
      );
  };
  return mat;
}

function willowSpray() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 512;
  const c = canvas.getContext("2d")!,
    r = rng(72811);
  for (let i = 0; i < 9; i++) {
    const x = 13 + 165 * r(),
      drift = r() * 22 - 11,
      length = 260 + r() * 249,
      phase = r() * 6;
    const at = (y: number) =>
      x + Math.sin(phase + 0.02 * y) * 4 + (drift * y) / 512;
    c.beginPath();
    c.moveTo(96, 0);
    c.quadraticCurveTo(x, 28, at(96), 96);
    for (let j = 100; j < length; j += 5) c.lineTo(at(j), j);
    c.strokeStyle = "#af9873";
    c.lineWidth = 1.74;
    c.stroke();
    for (let j = 76; j < length; j += 7 + 9 * r()) {
      const v = Math.floor(135 + 119 * r());
      c.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      c.beginPath();
      c.ellipse(
        at(j),
        j,
        1.6 + 1.2 * r(),
        6 + 7 * r(),
        r() - 0.5,
        0,
        2 * Math.PI,
      );
      c.fill();
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map: tex,
    side: T.DoubleSide,
    alphaTest: 0.32,
  });
}

export function northTrees(
  parent: T.Group,
  base: Tree[],
  canopy: ReturnType<typeof crown>,
  ground: T.BufferGeometry,
) {
  // Existing editable trees in the same corridor keep their original ids.
  const ids = new Set(
    base
      .filter(
        ({ id, position: [x, z] }) =>
          id.startsWith("north:") ||
          (x > 275 &&
            x < 542 &&
            z > 313 &&
            z < 390 + Math.max(0, x - 465) * 0.6),
      )
      .map((t) => t.id),
  );
  const n = Math.max(1, ids.size);
  const stem = new T.CylinderGeometry(0.31, 0.5, 1, 11, 5, true).translate(
    0,
    0.5,
    0,
  );
  const p = stem.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      flare = 1 + 0.24 * Math.exp(-y * 20) + 0.033 * Math.sin(i * 3.1);
    p.setXYZ(i, p.getX(i) * flare + 0.111 * y * y, y, p.getZ(i) * flare);
  }
  stem.computeVertexNormals();
  const leaf = () => northLeaves(canopy.map);
  const wood = batch(parent, stem, n, bark());
  const fork = batch(
    parent,
    new T.CylinderGeometry(0.18, 0.5, 1, 5, 1, true),
    n * 64,
  );
  const foliage = batch(parent, canopy.leaves, n * 11, leaf());
  const deciduous = batch(parent, canopy.leaves, n * 11, leaf());
  const twigs = batch(
    parent,
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    n * 16,
    bareBranches(),
  );
  const veil = batch(parent, new T.PlaneGeometry(1, 1), n * 40, willowSpray());
  const groups = [wood, fork, foliage, deciduous, twigs, veil];
  const owners = new Map<T.Object3D, Tree[]>();
  for (const { mesh } of groups) owners.set(mesh, []);
  wood.mesh.castShadow =
    foliage.mesh.castShadow =
    deciduous.mesh.castShadow =
      true;
  // Shade and leaf litter are painted onto the actual sloping terrain.
  const pos = ground.getAttribute("position");
  const cover = new T.BufferAttribute(new Float32Array(pos.count), 1);
  ground.setAttribute("northCover", cover);
  const near: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    if (
      pos.getX(i) > 263 &&
      pos.getX(i) < 565 &&
      pos.getZ(i) > 300 &&
      pos.getZ(i) < 443
    )
      near.push(i);
  }
  function clear() {
    for (const { mesh } of groups) {
      mesh.count = 0;
      owners.get(mesh)!.length = 0;
    }
    cover.array.fill(0);
  }
  function add(tree: Tree, y: number) {
    const {
      id,
      position: [x, z],
      tone,
      scale: h,
    } = tree;
    const willow = id.startsWith("north:willow");
    const bare =
      id.startsWith("north:winter") ||
      (!willow && (tone === 2 || (tone === 4 && x > 451)));
    const seed = [...id].reduce(
      (s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619),
      2166136261,
    );
    const r = rng(seed);
    const spread = h * (willow ? 0.53 : 0.34 + 0.11 * r());
    const phase = 2 * Math.PI * r(),
      height = h * (willow ? 0.45 : 0.48 + 0.12 * r());
    const radius = h * (0.034 + 0.013 * r());
    const color = [0x56713e, 0x668047, 0x829343, 0x4b643f, 0x6a7942][tone];
    const lean = (r() - 0.5) * 0.09;
    wood.put(x, y - 0.12, z, radius, height, radius, 0x57443b, phase, 0, lean);
    for (const i of near) {
      const dx = pos.getX(i) - x,
        dz = pos.getZ(i) - z;
      if (Math.abs(dx) > spread * 1.8 || Math.abs(dz) > spread * 1.8) continue;
      const d = (dx * dx + dz * dz) / (spread * spread);
      cover.setX(i, Math.max(cover.getX(i), Math.max(0, 1 - d * 0.33) ** 2));
    }
    function limb(a: T.Vector3, b: T.Vector3, w: number) {
      const v = b.clone().sub(a),
        mid = b.clone().lerp(a, 0.5);
      fork.put(
        mid.x,
        mid.y,
        mid.z,
        w,
        v.length(),
        w,
        0x4a3933,
        Math.atan2(v.x, v.z),
        Math.atan2(Math.hypot(v.x, v.z), v.y),
      );
    }
    const top = bare ? deciduous : foliage;
    top.put(
      x,
      y + 0.79 * h,
      z,
      spread * 1.37,
      0.44 * h,
      spread * 1.36,
      color,
      phase,
    );
    for (let i = 0; i < 8; i++) {
      const a = phase + i * 2.4 + 0.33 * r();
      const reach = spread * (0.47 + 0.41 * r());
      const level = y + h * (0.54 + 0.284 * r());
      const t = 0.54 + i * 0.047,
        offset = radius * 0.111 * t * t - height * t * Math.sin(lean);
      const root = new T.Vector3(
        x + offset * Math.cos(phase),
        y - 0.12 + height * t * Math.cos(lean),
        z - offset * Math.sin(phase),
      );
      const bend = new T.Vector3(
        x + Math.sin(a) * reach * 0.4,
        root.y + (level - root.y) * 0.54,
        z + Math.cos(a) * reach * 0.4,
      );
      const tip = new T.Vector3(
        x + Math.sin(a + 0.13) * reach,
        level,
        z + Math.cos(a + 0.13) * reach,
      );
      limb(root, bend, radius * 0.48);
      limb(bend, tip, radius * 0.235);
      top.put(
        tip.x,
        tip.y,
        tip.z,
        spread * (0.75 + r() * 0.52),
        h * (0.27 + 0.19 * r()),
        spread * 0.98,
        color,
        a,
      );
      for (const off of [-0.61, 0.59]) {
        const end = tip
          .clone()
          .add(
            new T.Vector3(
              Math.sin(a + off) * spread * 0.27,
              h * (0.092 + 0.074 * r()),
              Math.cos(a + off) * spread * 0.27,
            ),
          );
        limb(bend, end, radius * 0.14);
        if (bare) {
          for (const da of [-0.85, 0.73]) {
            const dist = spread * (0.13 + 0.17 * r());
            const twig = end
              .clone()
              .add(
                new T.Vector3(
                  Math.sin(a + off + da) * dist,
                  h * (0.04 + 0.097 * r()),
                  Math.cos(a + off + da) * dist,
                ),
              );
            limb(end, twig, radius * 0.068);
          }
          twigs.put(
            end.x,
            end.y,
            end.z,
            spread * 0.92,
            h * 0.29,
            1,
            0x695648,
            a + off,
            0.38,
            (r() - 0.5) * 0.91,
          );
        }
      }
      if (willow) {
        for (let j = 0; j < 5; j++) {
          const len = h * (0.28 + 0.29 * r()),
            delta = r() - 0.5;
          veil.put(
            tip.x + Math.sin(a + delta) * 0.23,
            tip.y - len * 0.45,
            tip.z + Math.cos(a + delta) * 0.23,
            0.73 + r() * 0.79,
            len,
            1,
            0x8b9042,
            a + delta * 2.5,
            -0.095,
            (r() - 0.5) * 0.22,
          );
        }
      }
    }
    for (const { mesh } of groups) {
      const list = owners.get(mesh)!;
      while (list.length < mesh.count) list.push(tree);
    }
  }
  function update() {
    cover.needsUpdate = true;
    for (const { mesh } of groups) {
      if (mesh.count > mesh.instanceMatrix.count)
        throw Error("北溪树木批次容量不足");
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  function season(s: number) {
    foliage.mesh.material.color
      .setHex([0xe2ddbb, 0xd7f7a3, 0xffffff, 0xe8bd87][s])
      .multiplyScalar(1.22);
    foliage.mesh.material.alphaTest = [0.62, 0.44, 0.36, 0.46][s];
    deciduous.mesh.material.color.setHex([0, 0xbddb73, 0xe1ee8a, 0xff9734][s]);
    deciduous.mesh.visible = s !== 0;
    twigs.mesh.visible = s === 0 || s === 3;
    veil.mesh.material.color.setHex(
      [0xb9ae87, 0xeaef89, 0xcfeb99, 0xe2b262][s],
    );
    veil.mesh.material.alphaTest = s === 0 ? 0.57 : 0.31;
  }
  return { ids, owners, clear, add, update, season };
}
