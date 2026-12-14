import * as T from "three";
import {
  course,
  patterns,
  sampleHz,
  exportTracks,
  type Frame,
} from "../../../packages/vessel/formation";
import { fleetView, type FleetView } from "./fleet-view";
import type { World, explore } from "./explore";
import layout from "./fleet.html?raw";
import "./fleet.css";
const $ = (id: string) => document.getElementById(id)!;
const palette = ["#467724", "#2060a9", "#ac4e2b", "#774caa", "#047b78"];
const digits = (n: number) => String(n).padStart(2, "0");
function pressed(el: Element, active: boolean) {
  el.setAttribute("aria-pressed", String(active));
}
function rows(id: string, labels: string[]) {
  const parent = $(id);
  return labels.map((label, i) => {
    const b = document.createElement("button");
    b.style.setProperty("--ship", palette[i]);
    b.textContent = label;
    parent.append(b);
    return b;
  });
}
function polyline() {
  return palette
    .map(
      (c) =>
        '<path fill="none" stroke="' +
        c +
        '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>',
    )
    .join("");
}
function graph(metric: "speed" | "error", scale: number) {
  const node = $("fleet-" + metric);
  node.innerHTML =
    [0, 0.5, 1]
      .map((f) => {
        const y = 57 - 50 * f;
        return (
          '<path d="M28 ' +
          y +
          'H355" stroke="#d9e3db"/><text x="22" y="' +
          (y + 3) +
          '" text-anchor="end">' +
          Number((scale * f).toFixed(2)) +
          "</text>"
        );
      })
      .join("") +
    '<text x="28" y="73">−30 s</text><text x="191" y="73" text-anchor="middle">−15 s</text><text x="355" y="73" text-anchor="end">现在</text><g>' +
    polyline() +
    "</g>";
  const paths = node.querySelectorAll("g path");
  return (frames: Frame[], selected: number) => {
    const f = frames[frames.length - 1],
      value = f.boats[selected][metric];
    $(metric + "-value").textContent =
      "0" +
      (selected + 1) +
      " 艇　" +
      value.toFixed(metric === "error" ? 3 : 2);
    paths.forEach((line, i) => {
      line.setAttribute("opacity", i === selected ? "1" : ".48");
      line.setAttribute("stroke-width", i === selected ? "2.3" : "1.25");
      line.setAttribute(
        "d",
        frames
          .slice(-30 * sampleHz - 1)
          .map(
            (row, j) =>
              (j ? "L" : "M") +
              (355 - ((f.t - row.t) * 327) / 30).toFixed(1) +
              " " +
              (57 - 50 * Math.min(1, row.boats[i][metric] / scale)).toFixed(2),
          )
          .join(" "),
      );
    });
    paths[selected].parentNode!.appendChild(paths[selected]);
  };
}

export function monitor(
  world: World,
  nav: ReturnType<typeof explore>,
  canvas: HTMLCanvasElement,
  closeOthers: () => void,
) {
  document.body.insertAdjacentHTML("beforeend", layout);
  const open = $("fleet-open"),
    panel = $("fleet-panel");
  let fleet: FleetView | undefined,
    active = false,
    last: Frame | undefined,
    margin = 0;
  const ids = palette.map((_, i) => digits(i + 1));
  const list = rows("fleet-rows", ids),
    tags = rows("fleet-tags", ids),
    choices = rows("pattern", [...patterns]);
  const views =
    document.querySelectorAll<HTMLButtonElement>("#viewpoint button");
  const speed = graph("speed", 3),
    error = graph("error", 0.6);
  const traces = $("track-paths");
  traces.innerHTML =
    polyline() +
    palette
      .map(
        (c) =>
          '<polygon points="0,-5 3.4,4 0,2.6 -3.4,4" fill="' +
          c +
          '" stroke="white" stroke-width=".8"/>',
      )
      .join("");
  const paths = traces.querySelectorAll("path"),
    arrows = traces.querySelectorAll("polygon");
  function select(i: number) {
    if (!fleet) return;
    fleet.selected = i;
    last = undefined;
    panel.style.setProperty("--detail", palette[i]);
    list.forEach((b, k) => {
      pressed(b, k === i);
      pressed(tags[k], k === i);
    });
  }
  list.forEach((row, i) => {
    row.className = "columns";
    row.innerHTML =
      "<span>" + ids[i] + "</span><span></span><span></span><span></span>";
    tags[i].setAttribute("aria-label", "选择 " + ids[i] + " 艇");
    row.onclick = tags[i].onclick = () => select(i);
  });
  choices.forEach(
    (b, i) =>
      (b.onclick = () => {
        fleet!.sim.change(patterns[i]);
        last = undefined;
      }),
  );
  views.forEach(
    (b, i) =>
      (b.onclick = () => {
        fleet!.aim(i);
        last = undefined;
      }),
  );
  const timeline = $("fleet-time") as HTMLInputElement;
  const review = (index: number) => {
    const f = fleet!;
    f.seek(index);
    last = undefined;
    const end = f.sim.frames.length - 1;
    timeline.max = String(end);
    timeline.value = String(index < 0 ? end : index);
    $("review-time").textContent =
      index < 0 ? "末帧" : ((index - end) / sampleHz).toFixed(1) + " s";
    $("sim-status").textContent =
      index >= 0 ? "仿真回看" : f.paused ? "仿真暂停" : "静水仿真";
    choices.forEach((b) => (b.disabled = index >= 0));
  };
  timeline.oninput = () => review(+timeline.value);
  $("return-now").onclick = () => review(-1);
  $("reset-fleet").onclick = () => {
    fleet!.reset();
    review(-1);
  };
  $("pause-fleet").onclick = () => {
    const f = fleet!;
    f.paused = !f.paused;
    $("pause-fleet").textContent = f.paused ? "继续" : "暂停";
    $("review-strip").hidden = !f.paused;
    review(-1);
    $("sim-status").dataset.paused = String(f.paused);
  };
  $("save-fleet").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([exportTracks(fleet!.sim.frames)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    a.download = "SEU-Lake-sim-" + Math.floor(fleet!.sim.time * 10) + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  function size() {
    margin = innerWidth - panel.getBoundingClientRect().left;
  }
  window.addEventListener("resize", size);
  function toggle() {
    nav.clear();
    closeOthers();
    active = !active;
    document.body.classList.toggle("monitoring", active);
    open.textContent = active ? "返回漫游" : "编队";
    open.blur();
    open.title = active ? "退出监控，保留仿真进度 (Esc)" : "五艇编队与监控";
    pressed(open, active);
    if (active) {
      fleet ??= fleetView(world, nav.updateBoat);
      select(fleet.selected);
      size();
    }
    fleet?.show(active);
  }
  open.onclick = toggle;
  open.hidden = false;
  window.addEventListener("keydown", (e) => {
    if (!active || e.repeat || e.defaultPrevented) return;
    if (e.code === "Escape") toggle();
    if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      $("pause-fleet").click();
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (active) {
        e.stopImmediatePropagation();
        e.preventDefault();
        fleet!.scroll(e.deltaY);
      }
    },
    { capture: true, passive: false },
  );
  function display(f: FleetView, frame: Frame) {
    const { boats, t } = frame,
      b = boats[f.selected];
    const pattern = f.review >= 0 ? frame.pattern : f.sim.pattern,
      blend = f.review >= 0 ? frame.blend : f.sim.blend;
    views.forEach((btn, i) => pressed(btn, f.view === i));
    choices.forEach((btn, i) => pressed(btn, patterns[i] === pattern));
    $("formation-state").textContent =
      pattern +
      (blend < 1 ? " · 变队 " + Math.floor(100 * blend) + "%" : " · 5 艘");
    $("fleet-clock").textContent =
      digits(Math.floor(t / 60)) +
      ":" +
      digits(Math.floor(t % 60)) +
      "." +
      (Math.round(10 * t) % 10);
    $("mean-sog").textContent = (
      boats.reduce((s, b) => s + b.speed, 0) / boats.length
    ).toFixed(2);
    $("min-spacing").textContent = frame.separation.toFixed(2);
    $("max-error").textContent = Math.max(...boats.map((b) => b.error)).toFixed(
      3,
    );
    $("fleet-position").textContent =
      b.east.toFixed(1) + " / " + b.north.toFixed(1);
    $("fleet-thrust").textContent =
      b.port.toFixed(1) + " / " + b.starboard.toFixed(1);
    $("fleet-turn").textContent = b.r.toFixed(2);
    const history =
      f.review >= 0 ? f.sim.frames.slice(0, f.review + 1) : f.sim.frames;
    boats.forEach((s, i) => {
      const fields = list[i].children;
      fields[1].textContent = s.speed.toFixed(2);
      fields[2].textContent = s.heading.toFixed(1);
      fields[3].textContent = s.error.toFixed(3);
      const pos = (p: { x: number; z: number }) =>
        (86 + (p.x - course.x) * 2).toFixed(2) +
        " " +
        (86 + (p.z - course.z) * 2).toFixed(2);
      paths[i].setAttribute(
        "d",
        history
          .filter((_, k) => k % 4 === 0)
          .map((row, k) => (k ? "L" : "M") + pos(row.boats[i]))
          .join(" ") +
          "L" +
          pos(s),
      );
      paths[i].setAttribute("opacity", i === f.selected ? "1" : ".64");
      arrows[i].setAttribute(
        "transform",
        "translate(" + pos(s) + ") rotate(" + s.heading + ")",
      );
    });
    speed(history, f.selected);
    error(history, f.selected);
  }
  const point = new T.Vector3();
  function update(dt: number, wave: number) {
    const f = fleet!,
      hidden = document.body.classList.contains("clean");
    if (!hidden && !margin) size();
    const cam = f.update(
      dt,
      wave,
      innerWidth / innerHeight,
      hidden ? 0 : Math.min(0.55, margin / innerWidth),
    );
    if (hidden) return cam;
    const frame = f.sim.frames.at(f.review)!;
    if (last !== frame) {
      display(f, frame);
      last = frame;
    }
    tags.forEach((tag, i) => {
      point.copy(f.boats[i].position);
      point.y += 0.42;
      point.project(cam);
      const x = ((point.x + 1) * innerWidth) / 2,
        y = ((1 - point.y) * innerHeight) / 2;
      tag.hidden =
        Math.abs(point.z) > 1 ||
        x < 15 ||
        x > innerWidth - margin - 16 ||
        y < 45 ||
        y > innerHeight;
      tag.style.transform =
        "translate(" +
        Math.round(x) +
        "px," +
        Math.round(y - 15) +
        "px) translate(-50%,-100%)";
    });
    return cam;
  }
  return {
    get active() {
      return active;
    },
    get camera() {
      return fleet?.camera;
    },
    get fleet() {
      return fleet;
    },
    update,
    drag: (x: number, y: number) => fleet?.drag(x, y),
  };
}
