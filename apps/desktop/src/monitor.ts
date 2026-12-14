import * as T from "three";
import {
  course,
  progress,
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
          'H355" stroke="#47695835"/><text x="22" y="' +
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
  const pos = ({ x, z }: { x: number; z: number }) =>
    x.toFixed(2) + " " + z.toFixed(2);
  $("track-water").setAttribute(
    "d",
    "M" + world.g.lake.map((p) => p.join(" ")).join("L") + "Z",
  );
  $("course-line").setAttribute("d", "M" + pos(course.a) + "L" + pos(course.b));
  $("track-points").innerHTML = [course.a, course.b]
    .map(
      (pt, i) =>
        `<g transform="translate(${pos(pt)})">
       <circle r="4.5" fill="#3f6b2d" stroke="white" stroke-width="1.5"/>
       <text x="12" y="4" fill="#26453a" font-weight="bold" font-size="12">${i ? "B" : "A"}</text>
     </g>`,
    )
    .join("");
  $("route-length").textContent = "全程 " + course.length.toFixed(1) + " m";
  const traces = $("track-paths");
  traces.innerHTML =
    polyline() +
    '<circle r="3.2" fill="#2a5133" stroke="white" stroke-width="1.1"/>';
  const paths = traces.querySelectorAll("path");
  const slots = $("slot-points");
  slots.innerHTML = palette
    .map(
      (c) =>
        `<g stroke="${c}"><circle r="4.4" fill="none" stroke-width="1.1"/>
       <circle r="2.6" fill="${c}" stroke="white" stroke-width=".6"/></g>`,
    )
    .join("");
  function select(i: number) {
    if (!fleet) return;
    fleet.selected = i;
    last = undefined;
    panel.style.setProperty("--detail", palette[i]);
    $("selection-name").textContent = "USV " + ids[i];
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
    $("review-strip").hidden = !f.paused;
    $("pause-fleet").textContent = f.sim.done
      ? "重航"
      : f.paused
        ? "继续"
        : "暂停";
    $("sim-status").textContent =
      index >= 0
        ? "仿真回看"
        : f.sim.done
          ? "仿真完成"
          : f.paused
            ? "仿真暂停"
            : "静水仿真";
    choices.forEach(
      (b) => (b.disabled = index >= 0 || f.sim.time >= course.latestChange),
    );
  };
  timeline.oninput = () => review(+timeline.value);
  $("return-now").onclick = () => review(-1);
  $("reset-fleet").onclick = () => {
    fleet!.reset();
    review(-1);
  };
  $("pause-fleet").onclick = () => {
    const f = fleet!;
    if (f.sim.done) f.reset();
    f.paused = !f.paused;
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
    margin =
      !active || innerWidth <= 700
        ? 0
        : innerWidth - panel.getBoundingClientRect().left;
  }
  window.addEventListener("resize", size);
  function toggle() {
    nav.clear();
    closeOthers();
    active = !active;
    document.body.classList.toggle("monitoring", active);
    open.textContent = active ? "返回水域" : "上位机";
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
    choices.forEach((btn, i) => {
      pressed(btn, patterns[i] === pattern);
      btn.disabled = f.review >= 0 || f.sim.time >= course.latestChange;
      btn.title =
        f.review >= 0
          ? "回到末帧后切换队形"
          : btn.disabled
            ? "已进入接近终点阶段，重置后可变队"
            : patterns[i];
    });
    const ratio = progress(frame);
    ($("route-progress") as HTMLProgressElement).value = ratio;
    $("route-percent").textContent = (ratio * 100).toFixed(1) + "%";
    $("remaining").textContent =
      "剩余 " + ((1 - ratio) * course.length).toFixed(1) + " m";
    $("phase").textContent =
      t >= course.stop
        ? "已抵达"
        : t >= course.duration
          ? "稳停"
          : t >= course.duration - course.ramp
            ? "减速"
            : t < course.ramp
              ? "起航"
              : blend < 1
                ? "变队"
                : "巡航";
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
    const cx = boats.reduce((sum, v) => sum + v.x, 0) / boats.length;
    const cz = boats.reduce((sum, v) => sum + v.z, 0) / boats.length;
    traces.lastElementChild!.setAttribute(
      "transform",
      `translate(${cx} ${cz})`,
    );
    const local = (p: { x: number; z: number }) =>
      `translate(${5 * (p.x - cx)} ${2 + 5 * (p.z - cz)})`;
    boats.forEach((s, i) => {
      const fields = list[i].children;
      fields[1].textContent = s.speed.toFixed(2);
      fields[2].textContent = s.heading.toFixed(1);
      fields[3].textContent = s.error.toFixed(3);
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
      const slot = slots.children[i];
      slot.firstElementChild!.setAttribute("transform", local(s.target));
      slot.lastElementChild!.setAttribute("transform", local(s));
      slot.lastElementChild!.setAttribute(
        "r",
        i === f.selected ? "3.4" : "2.5",
      );
    });
    speed(history, f.selected);
    error(history, f.selected);
  }
  const point = new T.Vector3();
  function update(dt: number, wave: number) {
    const f = fleet!,
      hidden = document.body.classList.contains("clean");
    if (!hidden && !margin && innerWidth > 700) size();
    const cam = f.update(
      dt,
      wave,
      innerWidth / innerHeight,
      hidden ? 0 : Math.min(0.74, (2 * margin) / innerWidth),
    );
    if (f.sim.done && !f.paused) {
      f.paused = true;
      review(-1);
    }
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
        x < margin + 16 ||
        x > innerWidth - margin - 16 ||
        y < 92 ||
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
