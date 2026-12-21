import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rng } from "../../../packages/geo/grove";

// 14:42:59. Several small sprays with openings between them, including
// skylight behind the lower half of the evergreen crown.
export function broadLeaves(hedge = false) {
  const r = rng(hedge ? 48564 : 81777);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = hedge ? 256 : 512;
  const c = canvas.getContext("2d")!;
  if (hedge) c.scale(0.5, 0.5);
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4,
      d = 195 * Math.sqrt((i + 0.2) / 34);
    const cx = 256 + d * Math.sin(a),
      cy = 256 + 0.91 * d * Math.cos(a);
    c.beginPath();
    c.moveTo(256, 279);
    c.quadraticCurveTo(cx, cy + 38, cx, cy);
    c.lineWidth = 2;
    c.strokeStyle = "#86765b";
    c.stroke();
    for (let j = 0; j < 61; j++) {
      const radius = 56 * Math.sqrt(r()),
        angle = 6.28 * r();
      const x = cx + Math.cos(angle) * radius,
        y = cy + Math.sin(angle) * radius * 0.89;
      const light = Math.floor(172 + r() * 82 - (cy / 512) * 32);
      c.fillStyle = "rgb(" + light + "," + light + "," + (light - 7) + ")";
      c.beginPath();
      c.ellipse(
        x,
        y,
        4.21 + r() * 5.5,
        2.09 + 2.09 * r(),
        angle + 0.62 * r(),
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const sheets = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      t = i / 6,
      d = i === 6 ? 0 : 0.145 + 0.135 * r();
    const width = 0.73 + 0.16 * r();
    const face = new T.CircleGeometry(0.5, 7);
    face.scale(width, width * (0.75 + 0.24 * r()), 1);
    // Shallow curved sprays keep the silhouette soft when viewed edge-on.
    face.attributes.position.setZ(0, 0.089);
    for (let j = 1; j < 8; j++)
      face.attributes.position.setZ(j, 0.11 * (r() - 0.5));
    face.attributes.position.setZ(8, face.attributes.position.getZ(1));
    face
      .rotateZ(r() * 1.7)
      .rotateX((t - 0.48) * 1.74 + 0.36 * r())
      .rotateY(a)
      .translate(Math.sin(a) * d, (t - 0.5) * 0.48, Math.cos(a) * d);
    const pos = face.getAttribute("position"),
      norm = face.getAttribute("normal");
    const colors = [];
    for (let j = 0; j < pos.count; j++) {
      if (hedge) pos.setY(j, Math.min(0.407 + 0.035 * r(), pos.getY(j) * 1.6));
      const v = new T.Vector3().fromBufferAttribute(pos, j);
      v.y += 0.119;
      v.normalize();
      norm.setXYZ(j, v.x, v.y, v.z);
      const value = 0.6 + 0.52 * t + 0.42 * pos.getY(j) + 0.145 * r();
      colors.push(value * 1.03, value, value * 0.92);
    }
    face.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    sheets.push(face);
  }
  return { map, geometry: mergeGeometries(sheets) };
}

export function foliage(
  map: T.Texture,
  clock: { value: number },
  willow = false,
  willowTop = false,
) {
  const mat = new T.MeshLambertMaterial({
    map,
    vertexColors: !willow,
    side: T.DoubleSide,
    alphaTest: willow ? 0.18 : 0.39,
  });
  mat.customProgramCacheKey = () =>
    willow ? "stream-willow" : willowTop ? "stream-buds" : "stream-broad";
  mat.onBeforeCompile = (s) => {
    s.uniforms.leafTime = clock;
    s.vertexShader =
      "uniform float leafTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float sway=sin(leafTime*1.31+dot(root.xz,vec2(.54,.24))+.29*root.y);
      ${
        willow
          ? `
        // The plane pivots at its top. Bend the draping ends more than
        // the top, with a short wave travelling down each spray.
        float fall=1.-uv.y;
        transformed.x+=.128*fall*sin(root.x*14.8+fall*3.5);
        transformed.x+=fall*fall*(.073*sway+.04*sin(3.3*leafTime+root.z-6.*fall));
        transformed.z+=fall*fall*(.042*sway+.028*sin(2.1*leafTime-root.x+fall*4.));
      `
          : `
        transformed.x+=.009*sway*uv.y*uv.y;
      `
      }
    `,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
      vec4 leafTexel=texture2D(map,vMapUv);
      diffuseColor.a*=leafTexel.a;
      ${
        willow
          ? ""
          : `
        // Feather the card edge before mip filtering turns it into
        // an opaque blade. Keep only scattered tips on winter willows.
        vec2 du=dFdx(vMapUv),dv=dFdy(vMapUv);
        float aspect=2.*abs(du.x*dv.y-du.y*dv.x)/max(dot(du,du)+dot(dv,dv),1.e-10);
        diffuseColor.a*=smoothstep(.135,.59,aspect);
        vec2 radial=vMapUv*2.-1.;
        diffuseColor.a*=1.-smoothstep(.37,.91,dot(radial,radial));
        ${willowTop ? "diffuseColor.a*=.51+.55*leafTexel.g;" : ""}
      `
      }
      // Only the texture luminance shades the leaves. Recover a little
      // transmitted light on fine twigs against the winter sky.
      diffuseColor.rgb*=${willow ? ".51+1.17" : ".48+1.19"}*leafTexel.g;
    `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
       outgoingLight+=diffuseColor.rgb*(.093+.18*leafTexel.g)*
         min(1.,dot(irradiance,vec3(.22,.58,.2)));
       #include <opaque_fragment>
    `,
      );
  };
  return mat;
}

// The late December willow has visible, golden strings and clear air
// between them. Each spray starts at a branch tip, never at the crown centre.
export function willowLeaves() {
  const r = rng(70531);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  for (let i = 0; i < 11; i++) {
    const l = i === 0 ? 1014 : 348 + 662 * r(),
      width = (r() - 0.5) * 209,
      phase = 6.28 * r();
    const x = (v: number) =>
      128 +
      width * (1 - Math.exp(-v / 129)) +
      2.3 * Math.sin(v * 0.015 + phase) +
      v * 0.017 * Math.sin(phase);
    c.beginPath();
    c.moveTo(128, 0);
    for (let y = 5; y < l; y += 5) c.lineTo(x(y), y);
    c.lineWidth = 0.91 + 0.43 * r();
    c.strokeStyle = "#ba9959";
    c.stroke();
    for (let y = 29; y < l - 7; y += 8 + r() * 19) {
      const side = r() < 0.5 ? 1 : -1;
      const a = (0.07 + 0.58 * r()) * side;
      const v = 120 + Math.floor(135 * r());
      c.beginPath();
      c.fillStyle = "rgb(" + v + "," + v + "," + (v - 20) + ")";
      c.ellipse(
        x(y) + side * 2.57,
        y + 5,
        1.03 + 0.88 * r(),
        4.4 + 6.23 * r(),
        -a,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new T.PlaneGeometry(1, 1, 1, 7).translate(0, -0.5, 0);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i);
    p.setZ(
      i,
      0.09 * Math.sin(t * Math.PI) + 0.064 * Math.sin(t * 5 + p.getX(i)) * t,
    );
  }
  geometry.computeVertexNormals();
  return { map, geometry };
}
