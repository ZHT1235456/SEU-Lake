import * as T from "three";
import { droneSite } from "../../../packages/geo/drone";
import { place } from "../../../packages/geo/library";
import type { DroneFlight } from "../../../packages/geo/drone-flight";

const el = (id: string) => document.getElementById(id)!;
const presets: Record<string, number[]> = {
  pad: [droneSite.foot[0], droneSite.foot[2]],
  lawn: place(-14, 91),
  west: [-95, 187],
};

export function droneControls(
  flight: DroneFlight,
  view: {
    togglePlacement(): void;
    placed(quick: boolean): void;
    look(underside?: boolean): void;
    detail(): "top" | "bottom" | null;
    follow(): void;
    removed(): void;
  },
) {
  const status = el("drone-status"),
    menu = el("drone-site") as HTMLSelectElement;
  const placeButton = el("place-drone"),
    look = el("drone-look"),
    underside = el("drone-under"),
    takeoff = el("takeoff");
  const follow = el("drone-follow"),
    land = el("land-drone"),
    retrieve = el("retrieve-drone");
  const pin = el("drone-pin"),
    bar = el("drone-tools");
  const a = flight.pose;
  const option = Array.from((el("places") as HTMLSelectElement).options).find(
    (o) => o.text === droneSite.name,
  )!;
  let error = "",
    deployed = false;
  function deploy(x: number, z: number, quick = false) {
    error = flight.place(x, z);
    if (error) return;
    deployed = true;
    view.placed(quick);
  }
  function pick(ray: T.Ray) {
    const point = flight.pick(ray.origin, ray.direction);
    if (typeof point === "string") error = point;
    else deploy(point.x, point.z);
  }
  placeButton.onclick = () => {
    error = "";
    view.togglePlacement();
  };
  menu.onchange = () => {
    const point = presets[menu.value];
    menu.value = "";
    menu.blur();
    if (point) deploy(point[0], point[1], true);
  };
  takeoff.onclick = () => {
    flight.takeoff();
    if (flight.airborne()) {
      deployed = true;
      view.follow();
    }
  };
  land.onclick = () => flight.land();
  retrieve.onclick = () => {
    flight.retrieve();
    deployed = false;
    view.removed();
  };
  pin.onclick = look.onclick = () =>
    flight.airborne() ? view.follow() : view.look();
  underside.onclick = () => view.look(true);
  follow.onclick = view.follow;

  const projected = new T.Vector3();
  function refresh(
    placing: boolean,
    orbit: boolean,
    piloting: boolean,
    mode: number,
    camera: T.Camera,
  ) {
    const flying = flight.airborne();
    const label =
      a.phase === "stored" ||
      (a.x === droneSite.foot[0] && a.z === droneSite.foot[2])
        ? droneSite.name
        : "无人机 · 当前位置";
    if (option.text !== label) option.text = label;
    const show =
      !placing && (orbit || deployed || flying) && a.phase !== "stored";
    bar.hidden = mode === 3;
    placeButton.hidden = flying;
    placeButton.textContent = placing ? "取消放置" : "放置无人机";
    takeoff.hidden = look.hidden = !show || flying;
    const detail = view.detail();
    look.textContent = orbit
      ? detail === "top"
        ? "看全机"
        : "看机顶"
      : "查看";
    underside.hidden = !show || !orbit || flying;
    underside.textContent = detail === "bottom" ? "看全机" : "看机腹";
    menu.hidden = !placing;
    land.hidden = follow.hidden = !flying;
    follow.textContent = piloting ? "退出跟随" : "跟随无人机";
    land.textContent = a.phase === "landing" ? "取消降落" : "降落";
    retrieve.hidden = !show;
    status.hidden = !show && !placing;
    if (!status.hidden) {
      const warning = placing ? error : a.notice;
      status.dataset.warning = String(Boolean(warning));
      const label =
        a.phase === "rising"
          ? "起飞中"
          : a.phase === "landing"
            ? "降落中"
            : Math.hypot(a.vx, a.vy, a.vz) < 0.05
              ? "悬停"
              : "飞行中";
      status.textContent =
        warning ||
        (placing
          ? "单击空地放置"
          : !flying
            ? "无人机 · 已就位"
            : "无人机 · " +
              label +
              "　离地 " +
              Math.max(0, a.y - a.floor).toFixed(1) +
              " m　" +
              Math.hypot(a.vx, a.vz).toFixed(1) +
              " m/s");
    }
    pin.hidden = true;
    if (
      (!show && !(mode === 2 && !placing && a.phase !== "stored")) ||
      orbit ||
      piloting ||
      mode === 3
    )
      return;
    camera.updateMatrixWorld();
    projected.set(a.x, a.y + 0.31, a.z).project(camera);
    if (
      Math.abs(projected.z) > 1 ||
      Math.abs(projected.x) > 0.94 ||
      Math.abs(projected.y) > 0.83
    )
      return;
    pin.hidden = false;
    pin.style.left = (projected.x + 1) * 50 + "%";
    pin.style.top = "calc(" + (1 - projected.y) * 50 + "% - 6px)";
  }
  return { refresh, pick };
}
