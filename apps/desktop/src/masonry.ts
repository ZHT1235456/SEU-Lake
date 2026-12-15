import * as T from "three";
import { batch } from "./land";
import type { Point } from "../../../packages/geo";
import { bearing, place } from "../../../packages/geo/library";
import { rng } from "../../../packages/geo/grove";

// Project masonry joints in metres. Filter using the physical footprint
// of a screen pixel so the thin joints disappear in the overhead view.
function masonry(day: { value: number }) {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = day;
    shader.vertexShader =
      "varying vec3 slab;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    vec4 centre=vec4(position,1.);
    #ifdef USE_INSTANCING
    centre=instanceMatrix*centre;
    #endif
    slab=(modelMatrix*centre).xyz;`,
      );
    shader.fragmentShader =
      `varying vec3 slab;
    uniform float dusk;
    float detailHash(vec2 p){ vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z); }
    float joints(vec2 st){
      vec2 pix=max(fwidth(st),vec2(.0001));
      vec2 g=abs(fract(st+.5)-.5);
      vec2 f=(vec2(1.)-smoothstep(vec2(0.),pix+.009,g))*clamp(.018/pix,0.,1.);
      return max(f.x,f.y);
    }
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec2 groundPos=mat2(.99814,.06099,-.06099,.99814)*(slab.xz-vec2(392.1,607.95));
    vec3 vN=abs(normalize(cross(dFdx(slab),dFdy(slab))));
    vec2 p=vN.y>.68 ? groundPos : vec2(vN.x>vN.z ? groundPos.y:groundPos.x, slab.y);
    bool shrub=diffuseColor.g>diffuseColor.r*1.26&&diffuseColor.g>diffuseColor.b*1.36;
    bool pane=diffuseColor.b>diffuseColor.r*1.38&&diffuseColor.b>diffuseColor.g;
    vec2 st=p/(vN.y>.68?vec2(.88,.44):vec2(1.24,.84));
    float j=joints(st);
    float attenuation=1.-smoothstep(.4,1.4,length(fwidth(st)));
    float fleck=detailHash(floor(p*64.));
    float mote=detailHash(floor(p*16.));
    float a=1.-smoothstep(.008,.045,length(fwidth(p)));
    float n=(fleck-.5)*a+(mote-.5)*attenuation;
    float patchTone=detailHash(floor(st));
    if(shrub){
      diffuseColor.rgb*=.94+.69*n+.095*sin(17.*p.x+5.*p.y);
    }else if(pane){
      float band=fract(st.y*.204);
      diffuseColor.rgb*=.72+.28*vN.y+.34*band+.36*smoothstep(.38,.9,patchTone)*attenuation;
      diffuseColor.rgb+=vec3(.043,.059,.074)*max(0.,sin(.76*p.x+1.2*slab.y));
    }else{
      diffuseColor.rgb*=1.+.19*n+((patchTone-.5)*.139-.55*j)*attenuation;
      // Water marks darken the vertical faces of low granite courses.
      float tide=1.-smoothstep(.055,.305,slab.y+.04*mote);
      diffuseColor.rgb*=1.-.59*tide*(1.-vN.y);
      diffuseColor.rgb*=1.-.09*attenuation*(.5+.5*sin(6.*p.x+2.*sin(p.y)))*(1.-vN.y);
    }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      if(pane)outgoingLight+=vec3(.48,.342,.185)*dusk*step(.58,detailHash(floor(p/vec2(3.,4.1))));
      #include <opaque_fragment>`,
        );
  };
  return mat;
}
export function structure(
  parent: T.Group,
  night: { value: number },
  seed: number,
  budget: number,
) {
  const r = rng(seed);
  const stone = masonry(night);
  const solid = batch(parent, new T.BoxGeometry(), budget, stone);
  const round = batch(
    parent,
    new T.IcosahedronGeometry(1, 0),
    4600,
    new T.MeshLambertMaterial({ flatShading: true }),
  );
  const shafts = batch(parent, new T.CylinderGeometry(0.5, 0.5, 1, 8), 2500);
  const glass = batch(
    parent,
    new T.BoxGeometry(),
    670,
    new T.MeshLambertMaterial({
      transparent: true,
      opacity: 0.245,
      depthWrite: false,
    }),
  );
  const box = solid.put;
  const blocks = (
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
  ) => {
    const [x, z] = place(u, v);
    box(x, y, z, w, h, d, color, bearing + angle);
  };
  const flower = (
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => {
    const [x, z] = place(u, v);
    round.put(x, y, z, w, h, d, color, r() * 6, 0, (r() - 0.5) * 0.23);
  };
  const quadPos: number[] = [],
    quadCol: number[] = [];
  const tint = new T.Color();
  // Plan points are [east, south, height]. All ribbon walls share vertices
  // at the bend even where the path changes width.
  function quad(a: Point, b: Point, c: Point, d: Point, color: number) {
    tint.setHex(color);
    for (const p of [a, b, d, b, c, d]) {
      quadPos.push(p[0], p[2], p[1]);
      quadCol.push(tint.r, tint.g, tint.b);
    }
  }
  function beam(
    a: Point,
    b: Point,
    h: number,
    wide: number,
    thick: number,
    color: number,
    put = box,
  ) {
    const x = b[0] - a[0],
      z = b[1] - a[1];
    put(
      a[0] + x * 0.5,
      h,
      a[1] + z * 0.5,
      wide,
      thick,
      Math.hypot(x, z),
      color,
      Math.atan2(x, z),
    );
  }
  function slab(
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    top: number,
    base: number,
    color: number,
    side: number,
  ) {
    quad([...a, top], [...b, top], [...c, top], [...d, top], color);
    quad([...a, base], [...b, base], [...b, top], [...a, top], side);
    quad([...d, base], [...c, base], [...c, top], [...d, top], side);
  }
  function legend(
    u: number,
    v: number,
    h: number,
    w: number,
    tall: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 256;
    draw(canvas.getContext("2d")!);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const sign = new T.Mesh(
      new T.PlaneGeometry(w, tall),
      new T.MeshBasicMaterial({
        map: tex,
        side: T.DoubleSide,
        alphaTest: 0.29,
      }),
    );
    const [x, z] = place(u, v);
    sign.position.set(x, h, z);
    sign.rotation.y = bearing;
    parent.add(sign);
  }
  function finish() {
    if (quadPos.length) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(quadPos, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(quadCol, 3));
      g.computeVertexNormals();
      const mat = masonry(night);
      mat.vertexColors = true;
      parent.add(new T.Mesh(g, mat));
    }
    for (const layer of [solid, round, shafts, glass]) {
      if (layer.mesh.count > layer.mesh.instanceMatrix.count)
        throw Error("场景批次容量不足 " + layer.mesh.count);
      if (!layer.mesh.count) parent.remove(layer.mesh);
      else layer.mesh.computeBoundingSphere();
    }
  }
  return {
    box,
    blocks,
    round: round.put,
    pole: shafts.put,
    glass: glass.put,
    beam,
    flower,
    legend,
    quad,
    slab,
    finish,
    r,
  };
}
export type Stone = ReturnType<typeof structure>;
