import * as T from "three";
import { formation, sampleHz } from "../../../packages/vessel/formation";
import {
  trackSeconds,
  propEffort,
  trackHz,
  type TrackSample,
} from "../../../packages/geo/motion";
import { type World, type explore } from "./explore";
type BoatLayer = ReturnType<typeof explore>["updateBoat"];

export function fleetView(world: World, updateBoat: BoatLayer) {
  const sim = formation(),
    root = new T.Group(),
    camera = new T.PerspectiveCamera(44, 1, 0.08, 3600);
  root.name = "五艇编队 · 仿真";
  root.visible = false;
  world.scene.add(root);
  const tracks: TrackSample[][] = sim.state.map(() => []);
  const boats = sim.state.map((_, i) => {
    const body = new T.Group();
    if (world.craft) {
      const v = world.craft.build();
      v.root.position.z = -world.craft.shape.centre;
      v.paint(String(i + 1));
      body.add(v.root);
    } else {
      for (const child of world.launch.children) body.add(child.clone(true));
    }
    root.add(body);
    return body;
  });
  let paused = false,
    selection = 0,
    view = 0,
    orbit = 0,
    tilt = 0.65,
    zoom = 1;
  const focus = new T.Vector3(),
    goal = new T.Vector3(),
    offset = new T.Vector3();
  let wakeTick = -1,
    init = true,
    review = -1;
  function seek(index: number) {
    if (index >= sim.frames.length || index < -1 || (index >= 0 && !paused))
      return;
    review = index;
    init = true;
    wakeTick = -1;
  }
  function replayTracks(): TrackSample[][] {
    // The history is recorded at 10 Hz. Resample at the wake generator's
    // native rate and unwrap heading across north.
    return boats.map((_, i) => {
      const path: TrackSample[] = [];
      for (let j = 0; j < trackHz * trackSeconds; j++) {
        const tick = Math.floor(sim.frames[review].t * trackHz + 1e-7) - j;
        const k = Math.min(review, (tick * sampleHz) / trackHz);
        if (k < 0) break;
        const a = sim.frames[Math.floor(k)].boats[i],
          b = sim.frames[Math.ceil(k)].boats[i];
        const f = k - Math.floor(k);
        const dh = ((b.heading - a.heading + 540) % 360) - 180;
        path.push([
          a.x + (b.x - a.x) * f,
          a.z + (b.z - a.z) * f,
          -T.MathUtils.degToRad(a.heading + dh * f),
          a.speed + (b.speed - a.speed) * f,
          propEffort(a) + (propEffort(b) - propEffort(a)) * f,
          tick,
          a.port + (b.port - a.port) * f,
          a.starboard + (b.starboard - a.starboard) * f,
        ]);
      }
      return path;
    });
  }
  function reset() {
    review = -1;
    tracks.forEach((t) => (t.length = 0));
    sim.reset();
    wakeTick = -1;
    init = true;
  }
  function aim(mode: number) {
    view = mode;
    orbit = 0;
    tilt = mode === 2 ? 1.54 : mode === 1 ? 0.27 : 0.65;
    zoom = 1;
  }
  function update(dt: number, wave: number, aspect: number, reserved: number) {
    if (!paused)
      sim.advance(dt, (states, step) => {
        if (step % (60 / trackHz) !== 0) return;
        states.forEach((s, i) => {
          const line = tracks[i];
          line.unshift([
            s.x,
            s.z,
            s.yaw,
            Math.hypot(s.u, s.v),
            propEffort(s),
            step / (60 / trackHz),
            s.port,
            s.starboard,
          ]);
          if (line.length > trackSeconds * trackHz) line.pop();
        });
      });
    // All five trails deposit into one patch, once per simulated 1/30 s.
    const past = sim.frames[review],
      time = past?.t ?? sim.time;
    const poses = past
      ? past.boats.map((b) => ({
          x: b.x,
          z: b.z,
          yaw: -T.MathUtils.degToRad(b.heading),
        }))
      : sim.state;
    const next = Math.floor(time * 30 + 1e-7);
    if (wakeTick !== next) {
      updateBoat(
        time * 1000,
        wave,
        past
          ? {
              tracks: replayTracks(),
              age: time - Math.floor(time * trackHz + 1e-7) / trackHz,
            }
          : { tracks, age: sim.trackAge },
      );
      wakeTick = next;
    }
    goal.set(0, 0, 0);
    poses.forEach((s, i) => {
      const obj = boats[i],
        t = time + 0.61 * i;
      obj.position.set(
        s.x,
        world.water.position.y +
          (world.craft?.shape.heave ?? 0.04) +
          0.018 * wave * Math.sin(3 * t),
        s.z,
      );
      obj.rotation.set(
        0.035 * wave * Math.cos(3 * t),
        s.yaw,
        0.06 * wave * Math.sin(2 * t),
        "YXZ",
      );
      goal.addScaledVector(obj.position, 0.2);
    });
    if (view === 1) goal.copy(boats[selection].position);
    const k = init ? 1 : 1 - Math.exp(-5 * dt);
    focus.lerp(goal, k);
    const azimuth =
      orbit + (view === 2 ? 0 : poses[view === 1 ? selection : 0].yaw);
    const distance =
      zoom *
      (view === 1 ? 4.5 : view === 2 ? 17 : 16) *
      Math.max(1, (view === 1 ? 0.78 : 1.035) / (aspect * (1 - reserved)));
    offset
      .setFromSphericalCoords(distance, Math.PI * 0.5 - tilt, azimuth)
      .add(focus);
    camera.position.lerp(offset, k);
    camera.lookAt(focus);
    // Equal side panels leave the optical axis centred on the group.
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    init = false;
    return camera;
  }
  return {
    sim,
    boats,
    camera,
    aim,
    reset,
    update,
    seek,
    get review() {
      return review;
    },
    get paused() {
      return paused;
    },
    set paused(b: boolean) {
      if (!b && review >= 0) seek(-1);
      paused = b;
    },
    get view() {
      return view;
    },
    get selected() {
      return selection;
    },
    set selected(i: number) {
      selection = i;
    },
    show(active: boolean) {
      root.visible = active;
      if (active) {
        init = true;
        wakeTick = -1;
        world.launch.visible = false;
      }
    },
    drag(dx: number, dy: number) {
      orbit -= dx * 0.005;
      tilt = T.MathUtils.clamp(tilt + dy * 0.004, 0.12, 1.565);
    },
    scroll(dy: number) {
      zoom = T.MathUtils.clamp(zoom * Math.exp(dy * 0.001), 0.47, 2.5);
    },
  };
}
export type FleetView = ReturnType<typeof fleetView>;
