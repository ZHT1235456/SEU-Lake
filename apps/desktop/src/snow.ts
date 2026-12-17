import * as T from "three";
import type { World } from "./explore";
import { rng } from "../../../packages/geo/grove";

// Accumulation is an appearance preset. Keep hydrodynamics, height queries,
// navigation markers, windows and the boat itself independent of the snow.
export function snowfall(world: World) {
  const amount = { value: 0 },
    daylight = { value: 1 },
    clock = { value: 0 };
  const buried = new Set<T.Material>([world.trees.meadow.material]);
  const seen = new WeakSet<T.Material>();
  function coat(mat: T.Material, exposure: boolean) {
    if (
      seen.has(mat) ||
      !(
        mat instanceof T.MeshLambertMaterial ||
        mat instanceof T.MeshStandardMaterial ||
        mat instanceof T.MeshPhongMaterial
      )
    )
      return;
    if (mat.transparent && !mat.alphaTest) return;
    seen.add(mat);
    const original = mat.onBeforeCompile;
    const cache = mat.customProgramCacheKey();
    const foliage = mat.alphaTest > 0;
    // At macro distances the per-vertex exposure controls the whole coating.
    const patchy = exposure && !mat.userData.smoothSnow;
    mat.customProgramCacheKey = () =>
      cache +
      "-snow-" +
      foliage +
      (patchy ? "-patchy" : exposure ? "-exposure" : "");
    mat.onBeforeCompile = function (shader, renderer) {
      original.call(this, shader, renderer);
      if (exposure) {
        shader.vertexShader =
          "attribute float snowExposure; varying float vExposure;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvExposure=snowExposure;",
          );
        shader.fragmentShader =
          "varying float vExposure;\n" + shader.fragmentShader;
      }
      shader.uniforms.snowCover = amount;
      shader.uniforms.snowDay = daylight;
      shader.fragmentShader =
        "uniform float snowCover,snowDay;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        if(snowCover>0.){
          vec3 winterNormal=inverseTransformDirection(normal,viewMatrix);
          vec3 worldPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          float up=winterNormal.y;
          float noiseSnow=sin(worldPoint.x*1.47+sin(worldPoint.z*.79))*.32+.18*sin(worldPoint.z*.49+worldPoint.x*.23)
                         +sin(worldPoint.z*2.97+worldPoint.x*.73)*.3
                         +sin(worldPoint.x*6.2+worldPoint.z*4.35)*.2;
          float greenSnow=step(diffuseColor.r*1.07,diffuseColor.g)*step(diffuseColor.b*1.15,diffuseColor.g);
          float cap=smoothstep(.23,.80,up+.18*noiseSnow);
          float frost= ${foliage ? "0.60+0.23*noiseSnow" : "greenSnow*(.27+.13*noiseSnow)"};
          float mask=max(cap,frost)*smoothstep(-.035,.10,worldPoint.y);
          ${
            patchy
              ? `
          // Small, irregular patches on racks and bodywork at walking distance.
          vec3 grain=worldPoint*61.;
          float dust=sin(grain.x+sin(grain.z))*cos(grain.z*1.3+grain.y)+.5*sin(grain.z*4.3+grain.x*3.6);
          mask*=vExposure*smoothstep(-.76,-.1,dust+.16);`
              : exposure
                ? "mask*=vExposure;"
                : ""
          }
          float baseLight=dot(outgoingLight,vec3(.24,.68,.08));
          vec3 powder=mix(vec3(.51,.65,.82),vec3(.94,.98,1.),clamp(up+.09*noiseSnow,0.,1.));
          powder*= (.046+.73*snowDay)*(.84+.095*noiseSnow+.26*min(baseLight,1.));
          outgoingLight=mix(outgoingLight,powder,snowCover*mask*.94);
        }
        #include <opaque_fragment>`,
        );
    };
    mat.needsUpdate = true;
  }
  // Install on the campus only, before the fleet and HUD are added.
  function scan(root: T.Object3D) {
    if (root === world.launch) return;
    if (root instanceof T.Mesh) {
      const materials = Array.isArray(root.material)
        ? root.material
        : [root.material];
      for (const mat of materials) {
        if (mat.name === "MownGrass" || root.name === "WaterlineGrass")
          buried.add(mat);
        else coat(mat, root.geometry.hasAttribute("snowExposure"));
      }
    }
    for (const child of root.children) scan(child);
  }
  scan(world.scene);
  const random = rng(261216);
  const positions = Float32Array.from({ length: 13000 * 3 }, () => random());
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  const flakes = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { seconds: clock, snowDay: daylight },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float seconds;
      varying float opacity;
      void main(){
        float seed=fract(position.x*61.13+position.z*13.77);
        vec3 box=vec3(48.,32.,48.);
        vec3 drift=vec3(.36*seconds+.45*sin(seconds*1.3+seed*32.),
          -seconds*(.76+seed*.87),.18*seconds+.35*cos(seconds+seed*49.));
        vec3 delta=mod(position*box+drift-cameraPosition+box*.5,box)-box*.5;
        vec4 eye=viewMatrix*vec4(cameraPosition+delta,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((15.+seed*32.)/max(-eye.z,.5),1.,8.);
        opacity=(1.-smoothstep(12.,23.,length(delta)))*smoothstep(.35,1.75,-eye.z)*(.42+.52*seed);
      }`,
      fragmentShader: `
      uniform float snowDay;
      varying float opacity;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(vec3(.89,.94,1.)*(.26+.74*snowDay),opacity*(1.-smoothstep(.12,.5,r)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  flakes.frustumCulled = false;
  flakes.visible = false;
  world.scene.add(flakes);
  return (active: boolean, now: number, camera: T.Camera) => {
    if (active !== Boolean(amount.value))
      for (const material of buried) material.visible = !active;
    amount.value = active ? 1 : 0;
    daylight.value = 1 - world.night.value;
    flakes.visible = active && camera.position.y < 100;
    clock.value = now * 0.001;
  };
}
