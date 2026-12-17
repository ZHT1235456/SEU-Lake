import * as T from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createDroneFlight } from "../../../packages/geo/drone-flight";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import type { Tree } from "../../../packages/geo/grove";
import { droneSite } from "../../../packages/geo/drone";
import modelUrl from "./models/seu-410.glb?url";

// A removable pad distinguishes this preview from a surveyed campus facility.
// Keep the markings on the pad even after takeoff.
function landingMat() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(512, 512);
  const fill = ctx.createRadialGradient(0, -160, 30, 0, 0, 548);
  fill.addColorStop(0, "#aab5be");
  fill.addColorStop(0.85, "#81939f");
  fill.addColorStop(1, "#596978");
  ctx.fillStyle = fill;
  ctx.fillRect(-512, -512, 1024, 1024);
  function arc(
    r: number,
    width: number,
    color: string,
    from = 0,
    to = 2 * Math.PI,
  ) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, from, to);
    ctx.stroke();
  }
  arc(489, 51, "#223240");
  arc(467, 4, "#f7eee2");
  arc(451, 21, "#f89749");
  arc(358, 4, "#d7e4e9");
  arc(351, 1.5, "#d7e4e9");
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#293a46";
    ctx.fillRect(-51, 437, 102, 28);
    ctx.fillStyle = "#faf9ec";
    for (const d of [-1, 0, 1]) ctx.fillRect(24 * d - 5, 442, 10, 18);
    ctx.beginPath();
    ctx.moveTo(0, 389);
    ctx.lineTo(-24, 418);
    ctx.lineTo(24, 418);
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  ctx.fillStyle = "#eff1eb";
  for (const d of [-1, 1]) ctx.fillRect(84 * d - 18, -134, 36, 268);
  ctx.fillRect(-83, -17, 166, 34);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  const top = new T.Mesh(
    new T.CircleGeometry(0.38, 96),
    new T.MeshLambertMaterial({ map: texture }),
  );
  // Shelter the centre of the pad. The existing campus snow shader
  // interpolates between the centre vertex and the exposed perimeter.
  const cover = new Float32Array(top.geometry.attributes.position.count).fill(
    0.62,
  );
  cover[0] = 0.05;
  top.material.userData.smoothSnow = true;
  top.geometry.setAttribute("snowExposure", new T.BufferAttribute(cover, 1));
  top.rotation.x = -Math.PI / 2;
  const base = new T.Mesh(
    new T.CylinderGeometry(0.38, 0.381, droneSite.thick, 96, 1, true),
    new T.MeshLambertMaterial({ color: 0x27323d }),
  );
  base.position.y = -droneSite.thick / 2;
  return [base, top];
}

function contactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(128, 128);
  ctx.scale(320, 320);
  function shadow(x: number, y: number, w: number, h: number, opacity: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(14,19,28," + opacity + ")");
    g.addColorStop(1, "rgba(14,19,28,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  shadow(0, 0, 0.203, 0.216, 0.54);
  for (const s of [-1, 1]) {
    shadow(0.096 * s, 0, 0.034, 0.168, 0.59);
    for (const y of [-0.108, 0, 0.108]) shadow(0.096 * s, y, 0.017, 0.034, 0.9);
  }

  const shade = new T.Mesh(
    new T.PlaneGeometry(0.8, 0.8),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  return shade;
}

export async function displayDrone(
  scene: T.Scene,
  loader: GLTFLoader,
  g: Ground,
  roads: Paths,
  trees: () => Tree[],
) {
  const flight = createDroneFlight(g, roads, trees);

  const stand = new T.Group();
  stand.name = droneSite.name;
  stand.position.fromArray(droneSite.foot);
  stand.rotation.y = droneSite.bearing;
  const { scene: aircraft } = await loader.loadAsync(modelUrl);
  aircraft.name = "SEU-410";
  // The GLB is authored in metres and includes mount pivots and vertex colours.
  const paint = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x414753,
    shininess: 26,
  });
  paint.userData.smoothSnow = true;
  // A soft sky reflection outlines the graphite parts, including on overcast
  // days. Derive its strength from the existing hemisphere light so the
  // highlight fades with daylight. The campus snow pass wraps this shader.
  paint.onBeforeCompile = (shader) => {
    // _finish is constant across each piece. Millimetre coordinates stay
    // attached to the model as it moves. Fade fine detail before it aliases.
    const surface = "varying vec3 vBody; varying float vFinish;\n";
    shader.vertexShader =
      "attribute float _finish;\n" +
      surface +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBody = 1000. * position; vFinish = _finish;",
      );
    shader.fragmentShader =
      surface +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float pixel = max(length(dFdx(vBody)), length(dFdy(vBody)));
      float fine = 1. - smoothstep(.17, .94, pixel);
      // A fixed grain in the marker foil and the two different case finishes.
      vec3 seed = fract(floor(vBody * 2.6) * vec3(.1031,.103,.0973));
      seed += dot(seed, seed.yzx + 33.33);
      float grain = (fract((seed.x+seed.y)*seed.z) - .5) * fine;
      if (vFinish > .5 && vFinish < 1.5) {
        // Two over, two under. The flat plates and round booms share the twill.
        vec2 p = vBody.xz + vBody.y * vec2(.57,.82);
        vec2 tow = p / 2.15;
        vec2 bands = .5 - .5*cos(tow * 6.283185);
        float over = smoothstep(-.32,.32,sin(1.570796*(tow.x + tow.y)));
        float sheen = mix(.54+.48*bands.x, .85+1.08*bands.y, over);
        outgoingLight *= mix(1., sheen, .84*(1.-smoothstep(.48,1.55,pixel)));
      } else if (vFinish < 2.5 && vFinish > 1.5) {
        outgoingLight *= 1. + .07*grain + .055*cos(.077*vBody.x + .013*vBody.z);
      } else if (vFinish > 2.5 && vFinish < 3.5) {
        outgoingLight *= 1. + .32*grain;
      } else if (vFinish > 3.5) {
        outgoingLight *= 1. + .11*grain;
      }
      vec3 eyeDir = normalize(vViewPosition);
      vec3 bounce = inverseTransformDirection(reflect(-eyeDir, normal), viewMatrix);
      float sky = smoothstep(-.12, .66, bounce.y);
      float rim = pow(1.0 - clamp(dot(normal, eyeDir), 0., 1.), 4.);
      vec3 ambient = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.022));
      outgoingLight += ambient * mix(.2, 1., sky) * (.022 + .13*rim);
      #include <opaque_fragment>
      `,
      );
  };
  aircraft.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    part.material = paint;
    const positions = part.geometry.attributes.position;
    const exposure = new Float32Array(positions.count);
    for (let i = 0; i < exposure.length; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      // Blade vertices are local to the shaft. Keep the thin edges dark.
      if (part.name.startsWith("Rotor_"))
        exposure[i] = 0.08 + 0.19 * T.MathUtils.smoothstep(y, -0.001, 0.002);
      else if (y < 0.15 && Math.abs(x) < 0.084 && Math.abs(z) < 0.095)
        exposure[i] = 0.06;
      else exposure[i] = y < 0.15 ? 0.23 : 0.48;
    }
    part.geometry.setAttribute(
      "snowExposure",
      new T.BufferAttribute(exposure, 1),
    );
  });
  stand.add(...landingMat());
  const shade = contactShadow();
  const vehicle = new T.Group();
  aircraft.position.y = -0.14;
  vehicle.add(aircraft);
  const rotors = ["FL", "FR", "RL", "RR"].map((side) =>
    aircraft.getObjectByName("Rotor_" + side)!,
  );
  const bladePaint = paint.clone();
  bladePaint.onBeforeCompile = paint.onBeforeCompile;
  bladePaint.transparent = true;
  bladePaint.depthWrite = false;
  // A faint swept disk keeps the two thin blades readable at low frame
  // rates. The actual pairs turn about the exported local hub axes.
  const disk = new T.RingGeometry(0.014, 0.122, 48);
  const motion = new T.MeshBasicMaterial({
    color: 0x1e2329,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const sweeps = rotors.map((rotor) => {
    (rotor as T.Mesh).material = bladePaint;
    const sweep = new T.Mesh(disk, motion);
    sweep.rotation.x = -Math.PI / 2;
    rotor.add(sweep);
    return sweep;
  });
  scene.add(stand, vehicle, shade);
  // Only the inspection mesh turns over. The simulated skid position,
  // heading and propeller state stay fixed while inspecting the underside.
  let underside = false;
  const previewLift = 0.14;
  function sync() {
    const a = flight.pose;
    vehicle.visible = a.phase !== "stored";
    vehicle.position.set(a.x, a.y + 0.14 + (underside ? previewLift : 0), a.z);
    vehicle.rotation.set(a.pitch, a.yaw, underside ? Math.PI : a.roll, "YXZ");
    rotors.forEach(
      (rotor, i) => (rotor.rotation.y = (i === 0 || i === 3 ? 1 : -1) * a.spin),
    );
    bladePaint.opacity = 1 - 0.56 * a.spool;
    motion.opacity = 0.1 * a.spool;
    for (const sweep of sweeps) sweep.visible = a.spool > 0;
    const height = Math.max(0, a.y - a.floor);
    shade.visible = vehicle.visible && height < 8 && !underside;
    shade.position.set(a.x, a.floor + 0.003, a.z);
    shade.rotation.set(-Math.PI / 2, a.yaw, 0, "YXZ");
    shade.scale.setScalar(1 + height * 0.38);
    shade.material.opacity = Math.max(0, 1 - height / 8) / (1 + height * 0.9);
  }
  sync();
  return {
    flight,
    sync,
    inspectBottom(active: boolean) {
      underside = active;
      sync();
    },
    get previewOffset() {
      return underside ? previewLift : 0;
    },
  };
}
