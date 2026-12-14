import type { MapData, Point } from "./index.ts";
import deck from "./deck-fit.json" with { type: "json" };
import field from "./terrace-fit.json" with { type: "json" };
import original from "./west-fit.json" with { type: "json" };

// All positions below are relative to a versioned shore or bridge, never to a camera.
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const unit = (s: number) => Math.min(1, Math.max(0, s));
function interpolate(keys: number[], values: number[], at: number) {
  let i = 1;
  while (i < keys.length - 1 && at > keys[i]) i++;
  return mix(
    values[i - 1],
    values[i],
    unit((at - keys[i - 1]) / (keys[i] - keys[i - 1])),
  );
}
export function westLayout(map: MapData, detailed = false, survey = false) {
  const data = survey ? { ...field, ...deck } : null;
  const ref = field.views.find((v) => v.key === "D27")!;
  const fit = data
    ? {
        ...original,
        revision: "west-m18.1",
        spans: 3,
        eastPierFraction: 2 / 3,
        front: data.front,
        glass: data.glass,
        terrace: data.terrace,
        deck: data.deck,
        structure: {
          ...original.structure,
          stepRun: data.run,
          stepCount: Math.ceil((data.terrace[0] - data.foot) / 0.15),
          crownDepth: data.crownDepth,
          springHeight: 0.42,
          halfPier: 0.78,
        },
        trunkStations: [-17, -12.45, -8.48, -4.71, 38.05],
        rocks: [
          ...original.rocks,
          [-6.3, 1.65, 1.07, 0.73, 0.67],
          [5.65, 0.12, 1.12, 0.66, 0.43],
          [7.5, 0.19, 1.31, 0.73, 0.5],
          [8.95, 0.24, 0.59, 0.5, 0.29],
          [13.53, -0.02, 0.47, 0.55, 0.21],
          [-4.68, 1.22, 0.87, 0.61, 0.72],
        ],
        eye: ref.eye,
        projection: { angles: ref.angles, vfov: ref.vfov },
      }
    : original;
  const lake = map.water.find((w) => w.id === map.lakeId)!.points;
  const road = map.roads.find((r) => r.id === "912640875" && r.bridge);
  const footprint = map.buildings.find((b) => b.id === "1056927538");
  if (
    !road ||
    !footprint ||
    road.points.length !== 2 ||
    map.origin[0] !== 118.81 ||
    map.origin[1] !== 31.894
  )
    throw Error("西岸推测层缺少匹配的地理基准");
  // Interpolate along the western ring. Offsets are metres inland and south along shore.
  const segments = lake
    .map((a, i) => [a, lake[(i + 1) % lake.length]])
    .filter(
      ([a, b]) =>
        Math.max(a[0], b[0]) < -40 &&
        Math.min(a[0], b[0]) > -130 &&
        Math.min(a[1], b[1]) < 210 &&
        Math.max(a[1], b[1]) > 140,
    );
  function atZ(z: number) {
    const line = segments.find(
      ([a, b]) => a[1] !== b[1] && (a[1] - z) * (b[1] - z) <= 0,
    );
    if (!line) throw Error("西岸断面缺失");
    const [a, b] = line;
    const k = (b[0] - a[0]) / (b[1] - a[1]);
    return { x: a[0] + (z - a[1]) * k, z, k };
  }
  const centre = atZ(fit.shoreZ);
  const scale = Math.hypot(1, centre.k);
  function station(along: number, inland = 0) {
    const { x, z, k } = atZ(centre.z + along / scale);
    const n = Math.hypot(1, k);
    return [x - inland / n, z + (inland * k) / n];
  }
  function coordinates(x: number, z: number) {
    const u = x - centre.x,
      v = z - centre.z;
    return {
      along: (u * centre.k + v) / scale,
      inland: (-u + v * centre.k) / scale,
    };
  }
  // Relative to the local water plane. These three profiles are hypotheses.
  const {
    sections,
    knots,
    halfPier,
    treeInland,
    walkMargin,
    zone,
    waterLevel,
  } = fit.structure;
  function profile(along: number, d: number) {
    return interpolate(
      sections.map((p) => p.along),
      sections.map((p) => interpolate(knots, p.height, d)),
      along,
    );
  }
  function height(x: number, z: number, d: number, old: number) {
    if (data) {
      // Grade the land against the sides of the two approach slabs.
      if (z > 107 && z < 154 && d > 0) {
        const s = (x - a[0]) * dx + (z - a[1]) * dz - offset,
          across = Math.abs((z - a[1]) * dx - (x - a[0]) * dz);
        const walkout = Math.max(-s, s - length);
        if (walkout >= 0 && walkout < 18.9) {
          const v =
            unit((17 - across) / 11) * unit(d / 3) * unit(walkout / 2.85);
          const bound = fit.deck - 0.15 - ((fit.deck - 2.2) * walkout) / 19;
          old = mix(old, Math.max(old, bound), v);
        }
      }
      // Level the two path strips across the bank normal. The original
      // waterline and all land outside this narrow strip are untouched.
      if (x > -9 && x < 100 && z > 138 && z < 444 && d < 13) {
        const apron =
          unit((z - 138) / 7) * unit((444 - z) / 5) * unit((100 - x) / 16);
        const plaza = unit((222 - z) / 13);
        const y = 1.01 + 0.36 * plaza;
        const blend =
          apron * unit((d - 0.3) / 1.66) * unit((11 - d + plaza * 2) / 3.9);
        old = mix(old, y, blend);
      }
      // The path below the restaurant is at the base of a separate set
      // of wide steps. A continuous ramp here would hide the lower windows.
      const [, edge, start, end] = data.terrace;
      if (x > -4 && x < 56 && z > start - 1 && z < end + 21) {
        const apron =
          unit((z - start + 1) / 5) *
          unit((end + 21 - z) / 10) *
          unit((56 - x) / 8) *
          unit((x + 4) / 4);
        const plaza = data.lower - 0.055 - 0.45 * unit((edge - 1.3 - x) / 3.2);
        old = mix(old, plaza, apron * unit(d / 2.6));
      }
      const stair = start - data.run;
      const plateau =
        unit((7 - Math.abs(x - edge - 1.85)) / 4) *
        unit((8 - Math.abs(z - stair + 1)) / 5);
      if (plateau > 0) return mix(old, data.foot, plateau * unit(d / 3));
      if (x < -83 && z > 202 && z < 270 && d < 26) {
        const upper =
          unit((8 - Math.abs(z - 259)) / 4) *
          unit((8 - Math.abs(x + 112)) / 4) *
          unit(((x + 117.6) * 0.723 - (z - 264.7) * 0.692 - 0.5) / 2.6);
        old = mix(old, 3.39, upper * unit(d / 4));
        const stair = (x + 110.65) * 0.86 - (z - 258.03) * 0.51;
        if (
          Math.abs((z - 258.03) * 0.86 + (x + 110.65) * 0.51) < 2.4 &&
          stair > 0 &&
          stair < 13.5
        )
          old = Math.min(old, 3.28 - 0.19 * stair);
      }
      if (x < -83 && z > 202 && z < 261 && d < 10) {
        // Lower the narrow shelf below the promenade, preserving y=0.
        const shelf =
          unit((10 - d) / 3) * unit((z - 202) / 4) * unit((261 - z) / 5);
        old = mix(old, Math.min(old, 0.93), shelf);
      }
    }
    if (
      Math.abs(x - centre.x) <= 32 &&
      Math.abs(z - centre.z) <= 32 &&
      d <= 22
    ) {
      const { along } = coordinates(x, z);
      const influence = unit((24 - Math.abs(along)) / 11) * unit((22 - d) / 10);
      old = mix(old, profile(along, d), influence);
    }
    if (!data || d <= 0 || x >= -50 || x <= -122 || z <= 123 || z >= 206)
      return old;
    // A measured image height constrains relative relief only. Keep the
    // waterline and the original normalized launch cross sections at the toe.
    const blend =
      unit((z - 123) / 12) * unit((206 - z) / 6) * unit((122 + x) / 18);
    const north = unit((180 - z) / 22);
    const crown = unit((d - 5.2) / 7.5);
    const ridge =
      3.27 +
      0.79 * north +
      0.16 * north * Math.exp(-((x + 79) ** 2) / 26) +
      0.14 * Math.sin(z * 0.23) +
      0.06 * Math.sin(x * 0.86 + z * 0.65);
    const target = mix(old, ridge, crown);
    const bankGrade = interpolate(
      [0, 0.55, 2, 5.2, 9.8, 13.8],
      [0, 0.1, 0.46, 1.41, 2.31 + 0.72 * north, ridge],
      d,
    );
    const strip = unit((202 - z) / 4) * unit((z - 182) / 6);
    const y = mix(target, bankGrade, Math.max(strip, 0.97 * north));
    const folds =
      (0.041 * Math.sin(x * 1.42 + z * 0.86) +
        0.063 * Math.cos(z * 0.82 - x * 0.37)) *
      unit(d / 0.41) *
      unit((6.5 - d) / 2.2);
    const worn =
      0.072 *
      Math.exp(-((coordinates(x, z).along - d * 0.39) ** 2) / 0.63) *
      unit(d / 0.8) *
      unit((7 - d) / 3);
    const bridgeDeck = 1 - unit((151 - z) / 9) * unit((17 - d) / 11);
    return mix(old, Math.max(0.02, y + folds - worn), blend * bridgeDeck);
  }
  const rocks = fit.rocks.map(([s, d, w, l, y], i) => {
    const points = [
      [-0.95, -0.44],
      [-0.51, -1],
      [0.37, -0.87],
      [1, -0.3],
      [0.85, 0.54],
      [0.48, 0.91],
      [-0.46, 1],
      [-1, 0.26],
    ].map(([u, v]) => station(s + w * u, d + l * v));
    return { id: "S" + (i + 1), points, top: y, centre: station(s, d) };
  });
  const [a, b] = road.points;
  const roadLength = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const length = roadLength * (data?.bridgeScale ?? 1);
  const offset = (roadLength - length) * 0.5 + (data?.bridgeOffset ?? 0);
  const dx = (b[0] - a[0]) / roadLength,
    dz = (b[1] - a[1]) / roadLength;
  const axis = (s: number, d = 0) => [
    a[0] + dx * (s + offset) - dz * d,
    a[1] + dz * (s + offset) + dx * d,
  ];
  const stops = Array.from(
    { length: fit.spans + 1 },
    (_, i) =>
      length * (i === fit.spans - 1 ? fit.eastPierFraction : i / fit.spans),
  );
  const piers = stops.map((s, i) => {
    const w = road.width / 2;
    return {
      id: "A-pier-" + i,
      points: [
        axis(s - halfPier, -w),
        axis(s + halfPier, -w),
        axis(s + halfPier, w),
        axis(s - halfPier, w),
      ],
    };
  });
  const arches = stops.slice(1).map((end, i) => ({
    start: stops[i] + halfPier,
    end: end - halfPier,
    crown: fit.deck - fit.structure.crownDepth,
    spring: fit.structure.springHeight,
  }));
  const bridge = {
    id: road.id,
    axis,
    dx,
    dz,
    length,
    halfPier,
    piers,
    arches,
    width: road.width,
    deck: fit.deck,
  };
  const [front, north, south] = fit.front;
  const shop = data?.storefront[0] ?? front;
  const [top, edge, start, end] = fit.terrace;
  const rear = data ? data.wing[5] : footprint.points[0][0] + 1.3;
  const returnX = data ? rear : front + 3,
    returnZ = data ? south : south + 9;
  const facade = {
    id: "west-face",
    points: data
      ? [
          [shop, north],
          [rear, north],
          [rear, south],
          [shop, south],
        ]
      : [
          [front, north],
          [rear, north],
          [rear, returnZ],
          [returnX, returnZ],
          [returnX, south],
          [front, south],
        ],
    height: fit.glass[1],
    name: "临湖玻璃立面 · 推测",
    returnX,
    returnZ,
  };
  const terrace = {
    top,
    edge,
    start,
    end,
    front: shop,
    stepRun: fit.structure.stepRun,
    width: fit.structure.stairWidth,
    lowerSteps: data
      ? Array.from({ length: 4 }, (_, i) => ({
          x: edge - 4.5 + i * 0.8,
          width: 0.8,
          north: start + 2.3,
          south: end + 8,
          y: data.lower - 0.45 + (0.45 * (i + 1)) / 4,
        }))
      : [],
    count: fit.structure.stepCount,
  };
  const supports = [] as {
    id: string;
    name: string;
    points: Point[];
    height: number;
  }[];
  const shelter = { x: -1.24, z: 213.3, width: 1.14, span: 2.42 };
  if (data) {
    const [wx, wn, ws, , , back] = data.wing;
    const block = (cx: number, cz: number, w: number, d: number) => {
      const a = w / 2,
        b = d / 2;
      supports.push({
        id: "hall-support-" + supports.length,
        name: "架空层轮廓 · 推测",
        height: data.wing[4],
        points: [
          [cx - a, cz - b],
          [cx + a, cz - b],
          [cx + a, cz + b],
          [cx - a, cz + b],
        ],
      });
    };
    block(wx + 17, wn + 14, 17, 27);
    block((wx + back) / 2, south - 2, wx - back + 1, 14);
    block(wx + 18, wn - 1, 38, 13);
    block(wx + 9, ws - 6, 22, 14);
    for (let i = 0; i < 4; i++) block(wx + 1.7, wn + 5 + 10.1 * i, 0.68, 0.62);
  }
  if (data) {
    const { x, z, width, span } = shelter;
    supports.push({
      id: "east-timber",
      name: "东岸木构 · 外形推测",
      height: 3.2,
      points: [
        [x - width / 2, z - span / 2],
        [x + width / 2, z - span / 2],
        [x + width / 2, z + span / 2],
        [x - width / 2, z + span / 2],
      ],
    });
  }
  // Four slender trees seen across two angles plus the waterside tree by the rail.
  const trees = fit.trunkStations.map((s, i) =>
    station(s, data ? [6.07, 5.67, 4.47, 3.62, 0.68][i] : treeInland),
  );
  const bank = {
    station,
    coordinates,
    profile,
    sections,
    knots,
    height,
    rocks,
    centre,
    trees,
    zone,
    waterLevel,
    walkMargin,
  };
  const marks = {
    west: station(0, walkMargin),
    bridge: axis(length / 2),
    dining: [shop, (north + south) / 2],
  };
  const fence = data
    ? { id: "F1", a: [atZ(149.8).x - 0.62, 149.8], b: [-69.1, 136.4] }
    : detailed
      ? { id: "F1", a: [atZ(154).x - 0.42, 154], b: [atZ(144).x - 6.1, 144] }
      : null;
  const block = map.buildings.find((o) => o.id === "300030325");
  const skyline =
    detailed && block
      ? {
          id: "L2",
          x: block.points[0][0] + 16.2,
          z: block.points[0][1] + 19,
          bottom: block.height + 2.4,
          width: 29.4,
          depth: 21,
          top: 40.2,
        }
      : null;
  return {
    field: data,
    shelter,
    supports,
    fit,
    bank,
    bridge,
    facade,
    terrace,
    marks,
    detailed,
    fence,
    skyline,
  };
}
export type WestLayout = ReturnType<typeof westLayout>;

// Bisect only edges whose midpoint falls near the west bank. Both adjacent
// triangles make the same edge decision, even across original tile boundaries.
export function refineBank(raw: Int32Array, site: WestLayout) {
  const { x, z } = site.bank.centre;
  const out: number[] = [];
  function split(a: Point, b: Point, c: Point) {
    const pts = [a, b, c];
    let index = -1,
      longest = 0;
    for (let i = 0; i < 3; i++) {
      const u = pts[i],
        v = pts[(i + 1) % 3];
      const distance = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2;
      const ex = (u[0] + v[0]) / 2,
        ez = (u[1] + v[1]) / 2;
      const close =
        site.field && ex > -103000 && ex < -62800 && ez > 138000 && ez < 201000;
      const stair =
        site.field &&
        ((Math.abs(ex + 104000) < 15500 && Math.abs(ez - 233000) < 31000) ||
          (ex > -14000 && ex < 100000 && ez > 135000 && ez < 450000));
      if (
        distance <= longest ||
        distance <= (close ? 470 * 470 : 1100 * 1100) ||
        (!close &&
          !stair &&
          (Math.abs((u[0] + v[0]) / 2 - 1000 * x) > 24500 ||
            Math.abs((u[1] + v[1]) / 2 - 1000 * z) > 24500))
      )
        continue;
      longest = distance;
      index = i;
    }
    if (index < 0) {
      out.push(...a, ...b, ...c);
      return;
    }
    const u = pts[index],
      v = pts[(index + 1) % 3],
      w = pts[(index + 2) % 3];
    const mid = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
    split(u, mid, w);
    split(mid, v, w);
  }
  for (let i = 0; i < raw.length; i += 6)
    split(
      [raw[i], raw[i + 1]],
      [raw[i + 2], raw[i + 3]],
      [raw[i + 4], raw[i + 5]],
    );
  return new Float64Array(out);
}
