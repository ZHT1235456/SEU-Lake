import type { explore, World } from "./explore";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
const click = (id: string) => el(id).click();
function check(v: boolean, reason: string) {
  if (!v) throw Error(reason);
}
function set(id: string, value: string, event = "input") {
  el(id).value = value;
  el(id).dispatchEvent(new Event(event, { bubbles: true }));
}
// Explicit desktop diagnostics run with temporary data and test-only edit keys.
export async function journey(
  nav: ReturnType<typeof explore>,
  w: World,
  create: boolean,
) {
  const craft = w.craft;
  if (!craft) throw Error("missing test vessel");
  await w.details;
  await wait(1550);
  const before = el("stamp").textContent;
  if (create) {
    nav.switchTo(0);
    await wait(1200);
    check(!el("launch").hidden, "shore");
    click("launch");
    await wait(1250);
    check(nav.boat.b.exists, "launch");
    click("fit-open");
    set("fit-device", "BowDisc", "change");
    set("fit-base", "BowHatch", "change");
    click("fit-snap");
    set("fit-bow", "55");
    set("fit-number", "17");
    click("fit-save");
    click("fit-close");
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    await wait(6000);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
    const { b } = nav.boat;
    check(
      w.g.distance(b.x, b.z) < -23 && before === el("stamp").textContent,
      "middle",
    );
    nav.switchTo(1);
  } else {
    click("fit-open");
    set("fit-device", "BowDisc", "change");
    check(
      el("fit-number").value === "17" && el("fit-bow").value === "55",
      "restore panel",
    );
    click("fit-close");
  }
  const layout = craft.active.state.snapshot();
  check(
    layout.number === "17" &&
      layout.angles.BowHatch === 55 &&
      layout.devices.find((d) => d.id === "BowDisc")?.parent === "BowHatch",
    "assembly",
  );
  click("edit");
  click("westTree");
  if (create) {
    set("height", "12");
    click("apply");
    click("regen");
  }
  const treeHeight = el("height").valueAsNumber;
  check(
    treeHeight === 12 &&
      w.trees.active.some(
        (t) => t.id === el("treeName").textContent && t.scale === treeHeight,
      ),
    "tree " + el("height").value,
  );
  click("edit");
  if (create) await wait(4900);
  const { b } = nav.boat;
  check(b.speed === 0, "coast");
  if (create) {
    const x = b.x,
      z = b.z;
    nav.switchTo(3);
    await wait(1100);
    check(x === b.x && z === b.z, "same vessel");
  }
  return {
    event: create ? "journey" : "recall",
    number: layout.number,
    angle: layout.angles.BowHatch,
    attached: "BowHatch",
    treeHeight,
    detail: craft.detail,
    origin: el("state").textContent,
    exists: b.exists,
    distanceFromBank: b.exists ? -w.g.distance(b.x, b.z) : null,
    speed: b.speed,
    clusters: w.banks?.beds,
    plants: w.banks?.plants,
  };
}
