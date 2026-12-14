import * as T from "three";
import type { Shape } from "../../../packages/geo";

// Inferred from the repeated bays and shallow eaves in the 04:28 walk.
// Use a continuous facade coordinate across collinear OSM edges, including
// outlines split by a path junction. It stays perpendicular to the normal
// even where x+z used to give zero width.
export function campusShell(b: Shape & { height: number }, roofs: number[]) {
  const shape = new T.Shape(b.points.map(([x, z]) => new T.Vector2(x, -z)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: b.height + 2.4,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
  const { position: p, normal: n } = geo.attributes;
  const layout = new Float32Array(p.count * 3);
  const floors = Math.max(1, Math.round(b.height / 3.8));
  for (let i = 0; i < p.count; i++) {
    const u = n.getZ(i),
      v = -n.getX(i);
    const span = b.points.map(([x, z]) => u * x + v * z);
    const lo = Math.min(...span),
      width = Math.max(0.01, Math.max(...span) - lo);
    const bays = Math.max(1, Math.round(width / 3.62));
    layout[3 * i] = ((p.getX(i) * u + p.getZ(i) * v - lo) / width - 0.5) * bays;
    layout[3 * i + 1] = ((p.getY(i) - 2.4) / b.height) * floors;
    layout[3 * i + 2] = floors;
  }
  geo.setAttribute("bay", new T.BufferAttribute(layout, 3));
  // The three teaching wings share a long rectangular plan. Bound the hip
  // planes by their four real outer corners, without filling any courtyard.
  if (["300030302", "300030306", "300030321"].includes(b.id)) {
    const pts = b.points.map(([x, z]) => new T.Vector3(x, b.height + 2.4, z));
    const a = pts[0],
      c = pts[1],
      j = b.id === "300030306" ? 2 : 4;
    const d = pts[j],
      e = pts[j + 1];
    const left = a.clone().lerp(c, 0.5),
      right = d.clone().lerp(e, 0.5);
    const inset = (a.distanceTo(c) * 0.45) / left.distanceTo(right);
    const l = left.clone().lerp(right, inset),
      r = right.clone().lerp(left, inset);
    l.y += 2.15;
    r.y += 2.15;
    for (const point of [a, c, l, c, d, r, c, r, l, d, e, r, e, a, l, e, l, r])
      roofs.push(...point.toArray());
  }
  return geo;
}
export function campusFinish(
  material: T.MeshLambertMaterial,
  night: { value: number },
) {
  material.onBeforeCompile = (s) => {
    s.uniforms.night = night;
    s.vertexShader =
      "attribute vec3 bay;varying vec3 facade;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfacade=bay;",
      );
    s.fragmentShader =
      `
      varying vec3 facade;
      uniform float night;
      // Analytical box filtering keeps the frames stable in flight.
      float cycleArea(float x,float a,float b){
        return floor(x)*(b-a)+clamp(fract(x)-a,0.,b-a);
      }
      float strip(float x,float w,float a,float b){
        return clamp((cycleArea(x+.5*w,a,b)-cycleArea(x-.5*w,a,b))/w,0.,1.);
      }
    ` +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 grid=facade.xy+vec2(.5,0.);
      vec2 width=max(1.3*fwidth(grid),vec2(.001));
      if(abs((vec4(normal,0.)*viewMatrix).y)<.55){
        float top=facade.z-facade.y;
        float core=(1.-smoothstep(.59-width.x*.5,.59+width.x*.5,abs(facade.x)))*step(3.,facade.z);
        float inset=strip(grid.x,width.x,.126,.874);
        float opening=strip(grid.y,width.y,.226,.808);
        float pane=inset*opening;
        float details=1.-smoothstep(.14,.79,max(width.x,width.y));
        float edge=smoothstep(.0,.08,fract(grid.x))*smoothstep(.0,.08,fract(grid.y));
        float variation=fract(sin(dot(floor(grid),vec2(13.41,51.2)))*1212.);
        float k=mix(.52,variation,details*edge);
        float glint=pow(clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        vec3 glass=mix(vec3(.027,.052,.078),vec3(.28,.39,.49),
          .39*k+.25*glint+.16*mix(.5,fract(grid.y),details))*(1.-.92*night);
        glass+=night*vec3(1.,.61,.32)*mix(.32,k*step(.56,k),details);
        float rail=strip(grid.y,width.y,.633,.663);
        float frame=strip(4.*grid.x,4.*width.x,.451,.549);
        float pilaster=strip(grid.x,width.x,.061,.939);
        float recess=strip(grid.y,width.y,.724,.808);
        vec3 stone=outgoingLight*vec3(1.05,1.065,1.13);
        stone*=1.-.2*pilaster-.19*strip(grid.x,width.x,.06,.114);
        stone*=1.-.38*inset*strip(grid.y,width.y,.167,.213);
        stone*=.62+.38*smoothstep(-.15,.3,facade.y);
        stone*=.55+.45*smoothstep(.05,.27,top);
        vec3 window=glass*(1.-.48*rail)*(1.-.68*frame)*(1.-.55*recess);
        vec3 wall=mix(stone,window,pane);
        float stair=strip(grid.y*3.,width.y*3.,.04,.955);
        wall=mix(wall,glass*(.38+.51*stair)*(1.-.48*frame),core);
        float ledge=strip(grid.y,width.y,.87,.906);
        wall*=1.-.21*ledge;
        outgoingLight=mix(wall,stone*1.5,1.-smoothstep(.045,.06+width.y*.3,top));
      } else {outgoingLight*=vec3(.34,.42,.51);}
      #include <opaque_fragment>`,
      );
  };
}
