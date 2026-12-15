import { wakePass } from "./wake-gpu";
import * as T from "three";
import { rng } from "../../../packages/geo/grove";
import type { World } from "./explore";
import type { createBoat, TrackSample } from "../../../packages/geo/motion";
import { wakeField, spacing, resolution } from "../../../packages/geo/wake";

export function boatVisuals(
  world: World,
  boat: ReturnType<typeof createBoat>,
  renderer?: T.WebGLRenderer,
) {
  const { water, launch } = world;
  const { b, shape } = boat;
  const field = wakeField(boat.shape?.length ?? 1.5, boat.shape?.width ?? 0.7);
  const map = new T.DataTexture(field.data, resolution, resolution);
  map.magFilter = map.minFilter = T.LinearFilter;
  let pass: ReturnType<typeof wakePass> | undefined;
  const patch = new T.Vector4(0, 0, 1 / (resolution * spacing), 0);
  const shader = water.material;
  shader.uniforms.wakePatch = { value: patch };
  shader.uniforms.wakeMap = { value: map };
  const random = rng(819);
  const speckle = new T.DataTexture(
    Uint8Array.from({ length: 128 * 128 * 4 }, () => random() * 256),
    128,
    128,
  );
  speckle.wrapS = speckle.wrapT = T.RepeatWrapping;
  speckle.magFilter = T.LinearFilter;
  speckle.minFilter = T.LinearMipmapLinearFilter;
  speckle.generateMipmaps = true;
  speckle.needsUpdate = true;
  shader.uniforms.bubbles = { value: speckle };
  const light = "vec3 diffuseLight = vec3(0.0);";
  const output = "gl_FragColor =";
  // Both the stock lake and the field reconstruction share Water.js. Keep
  // its normal-based reflection and apply aeration before fog and tone mapping.
  if (
    !shader.fragmentShader.includes(light) ||
    !/gl_FragColor\s*=/.test(shader.fragmentShader)
  )
    throw Error("湖面材质缺少尾流渲染位置");
  shader.fragmentShader =
    `
    uniform vec4 wakePatch;
    uniform sampler2D wakeMap,bubbles;
  ` +
    shader.fragmentShader
      .replace(
        light,
        `
    vec2 wakeUV=(worldPosition.xz-wakePatch.xy)*wakePatch.z;
    vec2 ripple=vec2(0.);
    float foam=0., slick=0.;
    if(wakePatch.w>.5 && max(abs(wakeUV.x-.5),abs(wakeUV.y-.5))<.497) {
      vec3 grain=texture2D(bubbles,worldPosition.xz*.033+vec2(-.006,.004)*time).xyz-.5;
      vec3 flecks=texture2D(bubbles,worldPosition.xz*.161+vec2(.023,-.016)*time).xyz-.5;
      vec3 fines=texture2D(bubbles,worldPosition.zx*.46-vec2(.08,.16)*time).xyz-.5;
      vec2 eddy=texture2D(bubbles,worldPosition.zx*.011+vec2(.0011,-.002)*time).xy-.5;
      vec2 u=wakeUV+(.118*eddy+.047*grain.xy+.015*flecks.xy+.004*fines.xy)*wakePatch.z;
      vec2 del=vec2(1./${resolution}.,0.);
      vec3 trace=texture2D(wakeMap,u).rgb;
      ripple=vec2(texture2D(wakeMap,u-del.xy).r-texture2D(wakeMap,u+del.xy).r,
                  texture2D(wakeMap,u-del.yx).r-texture2D(wakeMap,u+del.yx).r);
      ripple*=max(.05,1.+1.03*grain.z+.66*flecks.y+.28*fines.z+.42*eddy.x);
      float spray=.92+flecks.x*1.35+fines.y*2.25+grain.x*.76;
      foam=smoothstep(.055,.79,trace.g*spray);
      slick=trace.b;
      ripple+=slick*(.15*flecks.xy+.057*grain.xy+.065*fines.xy);
      surfaceNormal.xz=surfaceNormal.xz*(1.-.73*slick)+.184*ripple+.40*trace.g*fines.xy;
      surfaceNormal=normalize(surfaceNormal);
    }
    ${light}`,
      )
      .replace(
        /gl_FragColor\s*=/,
        `
    if(wakePatch.w>.5){
      float slope=dot(ripple,eyeDirection.xz)+.45*dot(ripple,vec2(.6,-.8));
      float illum=.025+.975*clamp(sunDirection.y*6.,0.,1.);
      outgoingLight*=1.-.165*slick-.6*clamp(slope,0.,1.);
      outgoingLight+=vec3(.55,.68,.75)*illum*(.22*max(0.,-slope)+.04*length(ripple));
      outgoingLight=mix(outgoingLight,vec3(.78,.85,.85)*illum,.66*foam);
    }
    ${output}`,
      );
  shader.needsUpdate = true;
  return function update(
    now: number,
    wave: number,
    fleet?: { tracks: TrackSample[][]; age: number },
  ) {
    launch.visible = !fleet && b.exists;
    launch.position.set(
      b.x,
      world.water.position.y +
        (shape?.heave ?? 0.04) +
        wave * (shape ? 0.018 : 0.035) * Math.sin(now * 0.003),
      b.z,
    );
    launch.rotation.set(
      wave * 0.035 * Math.cos(now * 0.003),
      b.yaw,
      wave * 0.06 * Math.sin(now * 0.002),
      "YXZ",
    );

    if (renderer && (fleet || b.exists)) pass ??= wakePass(renderer);
    patch.w = (
      fleet
        ? field.update([], fleet.age, undefined, fleet.tracks, pass)
        : field.update(boat.track, boat.trackAge, boat.current, undefined, pass)
    )
      ? 1
      : 0;
    if (patch.w) {
      patch.set(field.origin.x, field.origin.z, patch.z, 1);
      if (pass) shader.uniforms.wakeMap.value = pass.render();
      else {
        shader.uniforms.wakeMap.value = map;
        map.needsUpdate = true;
      }
    }
  };
}
