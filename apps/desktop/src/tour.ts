import type { explore, World } from "./explore";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const el = (s: string) => document.getElementById(s) as HTMLInputElement;
export async function tour(
  nav: ReturnType<typeof explore>,
  world: World,
  log: (report: object) => Promise<unknown>,
) {
  await world.details;
  await sleep(1800);
  function check(v: boolean, name: string) {
    if (!v) throw Error(name);
  }
  const { b } = nav.boat;
  const samples: object[] = [];
  async function step(
    mode: number,
    weather: number,
    month: number,
    hour: number,
  ) {
    const start = performance.now();
    el("weather").value = String(weather);
    el("date").value = "2026-" + String(month).padStart(2, "0") + "-14";
    el("hour").value = String(hour * 60);
    el("hour").dispatchEvent(new Event("input"));
    nav.switchTo(mode);
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    const transition = performance.now() - start;
    await sleep(1200);
    check(nav.mode === mode, "camera");
    samples.push({
      mode,
      weather,
      month,
      hour,
      transition,
      season: el("season").textContent,
      x: b.x,
      z: b.z,
      speed: b.speed,
    });
  }
  await step(0, 0, 4, 17);
  check(!el("launch").hidden, "west launch");
  el("launch").click();
  if (world.field)
    check(
      b.exists &&
        world.g.site!.bank.coordinates(b.x, b.z).inland < 0 &&
        Math.hypot(
          b.x - world.g.site!.marks.west[0],
          b.z - world.g.site!.marks.west[1],
        ) < 15,
      "west bank landing",
    );
  await step(3, 1, 10, 17);
  const x = b.x,
    z = b.z,
    time = el("stamp").textContent;
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
  await sleep(1700);
  window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
  check(
    Math.hypot(x - b.x, z - b.z) > 2 && time === el("stamp").textContent,
    "paused time driving",
  );
  el("aboard").click();
  await step(3, 3, 7, 21);
  el("aboard").click();
  await step(1, 4, 1, 9);
  await step(2, 2, 6, 12);
  await step(1, 0, 7, 12);
  await sleep(1900);
  check(b.exists && b.speed === 0, "coast");
  const last = [b.x, b.z];
  nav.select(3);
  await sleep(1250);
  await step(3, 0, 4, 12);
  check(b.x === last[0] && b.z === last[1], "return");
  el("edit").click();
  el("westTree").click();
  el("height").value = "10";
  el("apply").click();
  el("regen").click();
  check(Number(el("height").value) === 10, "edit");
  el("resetTree").click();
  el("edit").click();
  await log({
    event: "tour",
    samples,
    returnPosition: last,
    revision: el("revision").textContent,
    origin: el("state").textContent,
  });
}
