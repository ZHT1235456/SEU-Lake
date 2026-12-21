import * as T from "three";
import { rng, type Tree } from "../../../packages/geo/grove";
import type { Ground } from "../../../packages/geo";
import { treeBed, bedAngles, verge } from "./tree-bed";
import { treeKind, treeForm, bendAt } from "./tree-form";
import { broadLeaves, foliage, willowLeaves } from "./stream-leaves";
import { batch } from "./land";
import { granite } from "./quarry";
// The five editor tones tint both the willow crown and the draping
// leaves. The material's seasonal colour is applied on top of this.
const willowColors = [0xeeffdf, 0xffffff, 0xfff7bf, 0xc6daed, 0xefe2cc].map(
  (tint) =>
    [0xa1a54c, 0xbeb75d, 0x999044, 0xac9c42, 0x9c9a55, 0xbcb262].map((base) =>
      new T.Color(base).multiply(new T.Color(tint)).getHex(),
    ),
);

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
    alphaTest: 0.21,
  });
}

// White paint follows the lower trunk. Sample the bark in trunk coordinates
// so its grain and irregular paint edge move with the tree in the editor.
function bark(trunk = true) {
  const mat = new T.MeshLambertMaterial();
  const tex = granite();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.painted = { value: trunk ? 1 : 0 };
    shader.uniforms.barkGrain = { value: tex };
    shader.vertexShader =
      "varying vec2 stem;varying float lengthStem;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     lengthStem=length(instanceMatrix[1].xyz);
     stem=vec2(uv.x,uv.y*lengthStem);
   `,
      );
    shader.fragmentShader =
      "uniform sampler2D barkGrain;uniform float painted;varying vec2 stem;varying float lengthStem;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     vec2 st=vec2(stem.x+.009*sin(stem.y*4.2+stem.x*19.),stem.y);
     vec3 ridges=texture2D(barkGrain,st*vec2(2.,.11)).rgb-.5;
     vec3 detail=texture2D(barkGrain,st*vec2(1.,.83)).rgb-.5;
     float split=smoothstep(.16,.44,ridges.g+.44*detail.r);
     float fissure=texture2D(barkGrain,st*vec2(1.,.145)+.012*ridges.bg).g;
     float paint=painted*step(1.,lengthStem)*(1.-smoothstep(1.20,1.23,stem.y+.089*ridges.b+.034*detail.r))*(1.-.72*split);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.836,.817,.776),paint);
     diffuseColor.rgb*=clamp(.87+1.03*ridges.g+.68*detail.r+.41*detail.g-.69*split+.62*fissure,.23,1.82);
     diffuseColor.rgb*=1.-.51*painted*(1.-smoothstep(.03,.43,stem.y));
   `,
      );
  };
  return mat;
}

export function northTrees(
  parent: T.Group,
  base: Tree[],
  clock: { value: number },
  ground: T.BufferGeometry,
  g: Ground,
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
  // Fix the type when loading the original planting. Colour edits and
  // moves must leave the branch topology and instance allocation intact.
  const styles = new Map(
    base
      .filter((t) => ids.has(t.id))
      .map((t) => {
        const yaw = verge(g, t.position);
        return [t.id, { ...treeKind(t, yaw !== undefined), yaw }];
      }),
  );
  const kinds = [...styles.values()];
  const n = Math.max(1, ids.size);
  const count = kinds.filter((k) => k.willow).length;
  const bare = kinds.filter((k) => k.winter).length;
  const green = kinds.length - bare - count;
  const beds = kinds.filter((k) => k.row).length;
  const stem = new T.CylinderGeometry(0.29, 0.5, 1, 13, 10, true).translate(
    0,
    0.5,
    0,
  );
  const p = stem.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      flare =
        1 +
        0.36 * Math.exp(-y * 18) +
        0.049 * Math.sin(6.28 * 5 * stem.attributes.uv.getX(i) + y * 2.2);
    p.setXYZ(i, p.getX(i) * flare + bendAt(y), y, p.getZ(i) * flare);
  }
  stem.computeVertexNormals();
  const broad = broadLeaves(),
    willows = willowLeaves();
  const wood = batch(parent, stem, n, bark());
  const fork = batch(
    parent,
    new T.CylinderGeometry(0.267, 0.5, 1, 6, 1, true),
    Math.max(1, 55 * green + 95 * bare + 114 * count),
    bark(false),
  );
  const evergreen = batch(
    parent,
    broad.geometry,
    Math.max(1, green * 25),
    foliage(broad.map, clock),
  );
  const deciduous = batch(
    parent,
    broad.geometry,
    Math.max(1, bare * 25),
    foliage(broad.map, clock),
  );
  const twigs = batch(
    parent,
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    Math.max(
      1,
      bare * 25 + count * 30 + kinds.filter((k) => k.low).length * 20,
    ),
    bareBranches(),
  );
  const bed = batch(
    parent,
    treeBed(),
    Math.max(1, beds),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  const veil = batch(
    parent,
    willows.geometry,
    Math.max(1, count * 96),
    foliage(willows.map, clock, true),
  );
  const willowTop = batch(
    parent,
    broad.geometry,
    Math.max(1, count * 30),
    foliage(broad.map, clock, false, true),
  );
  const groups = [
    wood,
    fork,
    evergreen,
    deciduous,
    twigs,
    veil,
    willowTop,
    bed,
  ];
  const owners = new Map<T.Object3D, Tree[]>();
  for (const { mesh } of groups) owners.set(mesh, []);
  for (const { mesh } of groups) {
    mesh.castShadow = mesh !== twigs.mesh;
    mesh.receiveShadow = true;
  }
  // Shade and leaf litter are painted onto the actual sloping terrain.
  const pos = ground.getAttribute("position");
  const cover = new T.BufferAttribute(new Float32Array(pos.count), 1);
  ground.setAttribute("northCover", cover);
  const near: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    if (
      pos.getX(i) > 263 &&
      pos.getX(i) < 590 &&
      pos.getZ(i) > 300 &&
      pos.getZ(i) < 570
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
    const style = styles.get(id)!;
    const form = treeForm(tree, style);
    const { willow, winter, spread, phase, rise, lean, diameter } = form;
    const r = rng(form.seed ^ 78121);
    const color = [0x495843, 0x4e633d, 0x677341, 0x40533d, 0x606c40][tone];
    if (form.row)
      bed.put(
        x,
        y + 0.045,
        z,
        1,
        1,
        1,
        0xffffff,
        ...bedAngles(g, x, z, style.yaw ?? 0),
      );
    wood.put(
      x,
      y - 0.115,
      z,
      diameter,
      rise,
      diameter,
      0x604d42,
      phase,
      0,
      lean,
    );
    for (const i of near) {
      const dx = pos.getX(i) - x,
        dz = pos.getZ(i) - z;
      if (Math.abs(dx) > spread * 1.8 || Math.abs(dz) > spread * 1.8) continue;
      const d = (dx * dx + dz * dz) / (spread * spread);
      cover.setX(i, Math.max(cover.getX(i), Math.max(0, 1 - d * 0.33) ** 2));
    }
    for (const { a, b, diameter: w } of form.limbs) {
      const v = b.clone().sub(a);
      fork.put(
        x + (a.x + b.x) / 2,
        y + (a.y + b.y) / 2,
        z + (a.z + b.z) / 2,
        w,
        v.length() + w * 0.39,
        w,
        willow ? 0x584a3d : 0x504438,
        Math.atan2(v.x, v.z),
        Math.atan2(Math.hypot(v.x, v.z), v.y),
      );
    }
    const crown = willow ? willowTop : winter ? deciduous : evergreen;
    function cluster(
      { tip, angle, size }: (typeof form.shoots)[number],
      inner: boolean,
    ) {
      const d = spread * size * (willow ? 0.53 : inner ? 1.11 : 0.815);
      const tint = willow
        ? willowColors[tone][0]
        : inner
          ? color
          : [color, color, 0x617543, 0x52673d, 0x697548][Math.floor(5 * r())];
      crown.put(
        x + tip.x,
        y + tip.y,
        z + tip.z,
        d,
        d * (0.65 + 0.26 * r()),
        d * (0.89 + 0.2 * r()),
        tint,
        angle,
        r() * 0.53 - 0.28,
        r() * 0.49 - 0.26,
      );
    }
    for (const joint of form.hearts) cluster(joint, true);
    for (const joint of form.shoots) cluster(joint, false);
    if (winter || willow) {
      for (const { tip, angle } of [
        ...form.hearts,
        ...form.shoots,
        ...form.understorey,
      ]) {
        twigs.put(
          x + tip.x,
          y + tip.y,
          z + tip.z,
          spread * (0.65 + 0.47 * r()),
          h * (willow ? 0.06 + 0.114 * r() : 0.2 + 0.15 * r()),
          1,
          willow ? 0x867341 : 0x514437,
          angle,
          0.39,
          (r() - 0.5) * 1.32,
        );
      }
    }
    for (const { tip, angle, size } of form.sprays) {
      const d = tip.y / h;
      const length = Math.min(
        Math.max(0.07, d - 0.154),
        size * (0.31 + 0.35 * r()),
      );
      const width = spread * (0.14 + r() * 0.138);
      veil.put(
        x + tip.x,
        y + tip.y,
        z + tip.z,
        width,
        h * length,
        1,
        willowColors[tone][1 + Math.floor(5 * r())],
        angle + r() * 3.6,
        (r() - 0.5) * 0.21,
        (r() - 0.5) * 0.23,
      );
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
    evergreen.mesh.material.color.setHex(
      [0xecdfb9, 0xe3f9b5, 0xf5ffdf, 0xf0dbab][s],
    );
    evergreen.mesh.material.alphaTest = [0.29, 0.251, 0.227, 0.265][s];
    deciduous.mesh.material.color.setHex([0, 0xc2e773, 0xe1ee8a, 0xff963c][s]);
    deciduous.mesh.visible = s !== 0;
    twigs.mesh.visible = s === 0 || s === 3;
    willowTop.mesh.material.alphaTest = [0.55, 0.36, 0.25, 0.44][s];
    willowTop.mesh.material.color.setHex(
      [0xffdf99, 0xeaff94, 0xbbef91, 0xf6ba64][s],
    );
    veil.mesh.material.color.setHex(
      [0xfff3c2, 0xeaff91, 0xb6e582, 0xffc561][s],
    );
    veil.mesh.material.alphaTest = [0.139, 0.087, 0.076, 0.115][s];
  }
  return { ids, owners, clear, add, update, season };
}
