import * as T from "three";
export function route(index: number, t: number) {
  const a = t * 2 * Math.PI;
  const pos = new T.Vector3(),
    target = new T.Vector3();
  if (index === 0) {
    pos.set(
      -86 + 4 * Math.sin(a),
      3.3 - 0.85 * Math.sin(a),
      185 - 8 * Math.sin(a),
    );
    target.set(30, 1, 168 + 27 * Math.sin(a));
  } else if (index === 1) {
    pos.set(-42 + 14 * Math.cos(a), 0.83, 195 + 45 * Math.sin(a));
    target.set(58, 6, 178 + 26 * Math.sin(a));
  } else {
    pos.set(
      10 + 470 * Math.sin(a),
      510 + 100 * Math.cos(a * 2),
      175 + 515 * Math.cos(a),
    );
    target.set(10, 0, 175);
  }
  return { pos, target };
}
export function benchmark(
  mode: string,
  renderer: T.WebGLRenderer,
  effects: (i: number) => void,
  log: (data: object) => Promise<unknown>,
  exit: () => void,
  weather: (i: number) => void,
  extended = false,
) {
  let phase = 0,
    start = -1,
    prev = 0;
  const frames: number[] = [],
    quick = mode === "effects",
    stress = mode === "stress",
    locked = mode === "locked",
    duration = quick ? 5000 : (stress || locked) && !extended ? 10000 : 60000;
  const count =
    mode === "water" || mode === "fleet"
      ? 1
      : quick
        ? 4
        : stress || (locked && !extended)
          ? 3
          : 9;
  return (now: number, camera: T.PerspectiveCamera) => {
    if (phase >= count) return;
    const index = mode === "water" ? 1 : quick ? 0 : phase % 3;
    if (start < 0) {
      start = now + 2000;
      effects(quick ? phase : 0);
      if (stress) weather(index);
    }
    const elapsed = now - start;
    const { pos, target } = route(
      index,
      quick ? 0 : Math.max(0, elapsed / duration),
    );
    if (mode !== "fleet") {
      camera.position.copy(pos);
      camera.lookAt(target);
    }
    if (elapsed >= 0) frames.push(now - prev);
    prev = now;
    if (elapsed < duration) return;
    let consecutive = 0,
      streak = 0;
    for (const dt of frames) {
      streak = dt > 50 ? streak + 1 : 0;
      consecutive = Math.max(streak, consecutive);
    }
    const tenths = extended
      ? frames.map((dt) => Math.round(dt * 10))
      : undefined;
    frames.sort((a, b) => a - b);
    const pct = (q: number) => frames[Math.ceil(q * frames.length) - 1];
    const report = {
      event: mode,
      phase,
      index,
      duration,
      frames: frames.length,
      fps: (frames.length * 1000) / frames.reduce((a, b) => a + b, 0),
      p95: pct(0.95),
      p99: pct(0.99),
      worst: pct(1),
      over50: frames.filter((f) => f > 50).length,
      ...(extended ? { consecutive, tenths } : {}),
      ...renderer.info.memory,
      ...renderer.info.render,
      width: renderer.domElement.width,
      height: renderer.domElement.height,
    };
    phase++;
    start = -1;
    frames.length = 0;
    void log(report).then(() => {
      if (phase === count) exit();
    });
  };
}
