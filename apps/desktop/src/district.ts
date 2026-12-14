import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Ground, Point } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { batch } from "./land";

// All meshes are built in the same east/up/south coordinates as the collision queries.
export function district(scene: T.Scene, g: Ground, roads: Paths) {
  const site = g.site!;
  const { bridge, bank, fit, terrace } = site;
  const parts = new T.Group();
  parts.name = fit.revision;
  scene.add(parts);
  const concrete = 0xc4c2b6,
    stone = 0xa8a497,
    trim = 0xd9dad4,
    metal = 0x535f62;
  const solids = batch(parts, new T.BoxGeometry(), 2500);
  const box = solids.put;
  solids.mesh.castShadow = solids.mesh.receiveShadow = true;
  const masonry: T.BufferGeometry[] = [];
  const { axis, length, deck, width } = bridge;
  const yaw = Math.atan2(bridge.dx, bridge.dz);
  // Intrados, spandrel and the inset edging share the same arch spring points.
  const archMatrix = new T.Matrix4().makeBasis(
    new T.Vector3(bridge.dx, 0, bridge.dz),
    new T.Vector3(0, 1, 0),
    new T.Vector3(-bridge.dz, 0, bridge.dx),
  );
  archMatrix.setPosition(axis(0)[0], 0, axis(0)[1]);
  const profile = (p: Point[], depth: number, offset: number) => {
    const s = new T.Shape(p.map(([a, b]) => new T.Vector2(a, b)));
    return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false })
      .translate(0, 0, offset)
      .applyMatrix4(archMatrix);
  };
  for (const arch of bridge.arches) {
    const radius = (arch.end - arch.start) / 2;
    const rise = arch.crown - arch.spring;
    const circle = (radius * radius + rise * rise) / (2 * rise);
    const line = Array.from({ length: 33 }, (_, i) => {
      const theta = (Math.PI * i) / 32;
      return [
        arch.start + radius * (1 - Math.cos(theta)),
        site.field
          ? arch.crown -
            circle +
            Math.sqrt(circle * circle - (radius * Math.cos(theta)) ** 2)
          : arch.spring + rise * Math.sin(theta),
      ];
    });
    masonry.push(
      profile(
        [...line, [arch.end, deck - 0.22], [arch.start, deck - 0.22]],
        width,
        -width / 2,
      ),
    );
    for (const side of [-1, 1]) {
      const offset = side * (width / 2 + 0.035);
      masonry.push(
        profile(
          [
            ...line,
            ...line
              .slice()
              .reverse()
              .map(([x, y]) => [x, y + 0.24]),
          ],
          0.08,
          offset - 0.04,
        ),
      );
    }
  }
  for (const p of bridge.piers) {
    const [a, b, c] = p.points;
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const x = (a[0] + c[0]) / 2,
      z = (a[1] + c[1]) / 2;
    box(x, deck / 2 - 0.21, z, width, deck + 0.06, size, stone, yaw);
    box(x, 0.21, z, width + 0.08, 0.54, size, 0x7e7e72, yaw);
  }
  for (const [i, geometry] of masonry.entries()) {
    const normals = geometry.getAttribute("normal");
    const colors = new Float32Array(normals.count * 3);
    const color = new T.Color();
    for (let j = 0; j < normals.count; j++) {
      const below = normals.getY(j) < -0.02;
      color
        .setHex(
          i % 3
            ? trim
            : below
              ? site.detailed
                ? site.field
                  ? 0x111116
                  : 0x1a1917
                : 0x605e59
              : concrete,
        )
        .toArray(colors, j * 3);
    }
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  }
  const vault = new T.Mesh(
    mergeGeometries(masonry),
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  vault.name = "A2";
  vault.castShadow = vault.receiveShadow = true;
  parts.add(vault);
  const at = (
    s: number,
    y: number,
    d: number,
    w: number,
    h: number,
    len: number,
    c: number,
  ) => {
    const p = axis(s, d);
    box(p[0], y, p[1], w, h, len, c, yaw);
  };
  at(
    length / 2,
    deck - 0.12,
    0,
    width + 0.1,
    0.24,
    length + 2 * bridge.halfPier,
    0x858480,
  );
  if (!site.field) {
    const posts = Math.ceil(length / 1.64);
    for (const side of [-1, 1]) {
      const d = side * (width / 2 - 0.14);
      at(length / 2, deck + 0.31, d, 0.23, 0.58, length, stone);
      at(length / 2, deck + 0.88, d, 0.19, 0.14, length, concrete);
      at(
        length / 2,
        deck - 0.25,
        (side * width) / 2,
        0.11,
        0.115,
        length,
        0xcfb875,
      );
      for (let k = 0; k <= posts; k++) {
        at((k / posts) * length, deck + 0.53, d, 0.25, 1.06, 0.22, concrete);
        at((k / posts) * length, deck + 1.075, d, 0.3, 0.06, 0.27, stone);
        if (k < posts)
          at(
            ((k + 0.5) / posts) * length,
            deck + 0.7,
            d,
            0.13,
            0.26,
            0.12,
            stone,
          );
      }
    }
  }
  for (const { a, b } of roads.ramps) {
    const rise = b[2] - a[2],
      run = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      mid = (a[2] + b[2]) / 2;
    const pitch = -Math.atan2(rise, run),
      len = Math.hypot(run, rise);
    box(
      x,
      mid - 0.13 / Math.cos(pitch),
      z,
      width,
      0.26,
      len + 0.08,
      0x858480,
      yaw,
      pitch,
    );
    for (const s of [-1, 1]) {
      const offset = s * (width / 2 - 0.14);
      box(
        x - bridge.dz * offset,
        mid + 0.46,
        z + bridge.dx * offset,
        0.25,
        0.92,
        len,
        stone,
        yaw,
        pitch,
      );
    }
  }
  if (!site.field) {
    // The extension and the old building footprint meet at the latter's western wall.
    const [front, north, south] = fit.front;
    const [sill, roof] = fit.glass;
    const depth = site.facade.points[1][0] - front;
    const glass = batch(
      parts,
      new T.BoxGeometry(),
      320,
      new T.MeshLambertMaterial({ color: 0xffffff }),
    );
    const pane = glass.put;
    glass.mesh.name = "CurtainWall";
    const paneColor = [0x486676, 0x577481, 0x6b8a99, 0x526b79];
    const centerZ = (north + south) / 2;
    box(
      front + depth / 2 + 0.28,
      roof / 2 - 0.2,
      centerZ,
      depth - 0.55,
      roof - 0.4,
      south - north,
      0x394d56,
    );
    const { returnX, returnZ } = site.facade;
    const sideDepth = site.facade.points[1][0] - returnX;
    // Continuous support for the stepped upper floors. Wing extent remains provisional.
    pane(
      returnX + sideDepth / 2,
      roof / 2,
      (south + returnZ) / 2,
      sideDepth,
      roof,
      returnZ - south,
      0x516370,
    );
    for (let z = south; z <= returnZ; z += 1.12)
      box(returnX - 0.12, roof / 2, z, 0.26, roof, 0.12, trim);
    for (let j = 0; j <= 5; j++)
      box(
        returnX - 0.08,
        terrace.top + ((roof - terrace.top) * j) / 5,
        (south + returnZ) / 2,
        0.19,
        0.14,
        returnZ - south,
        trim,
      );
    for (let z = south; z < returnZ; z += 0.86)
      box(returnX - 0.18, 5.2, z, 0.38, 10.4, 0.22, 0x694338);
    const floorHeight = (roof - terrace.top) / 5;
    const bays = 14,
      span = (south - north) / bays;
    for (let i = 0; i < bays; i++) {
      const z = north + (i + 0.5) * span;
      for (let j = 0; j < 5; j++) {
        const y = terrace.top + (j + 0.5) * floorHeight;
        pane(
          front + 0.23,
          y,
          z,
          0.12,
          floorHeight - 0.065,
          span - 0.07,
          paneColor[(i * 3 + j * 7) % 4],
        );
      }
      box(
        front + 0.12,
        (roof + terrace.top) / 2,
        z - span / 2,
        0.16,
        roof - terrace.top,
        0.083,
        0x263538,
      );
    }
    for (let i = 0; i <= 5; i++)
      box(
        front + 0.08,
        terrace.top + floorHeight * i,
        centerZ,
        0.15,
        0.083,
        south - north,
        metal,
      );
    box(
      front - 0.1,
      roof - 0.26,
      centerZ,
      0.74,
      0.52,
      south - north + 0.6,
      trim,
    );
    box(front - 0.2, sill, north + 2.1, 0.8, 0.28, 4.2, trim);
    for (let i = 0; i < 4; i++)
      box(
        front - 0.18,
        (sill + roof) / 2,
        north + i * 1.36,
        0.74,
        roof - sill,
        0.18,
        trim,
      );
    for (let k = 0; k < 3; k++) {
      const z0 = north + 2.4 * (k + 1),
        z1 = south + 9 - k * 1.8;
      const x = front + 3 * (k + 1),
        y = roof + 3.6 * k;
      pane(
        x + (front + depth - x) / 2,
        y + 1.8,
        (z0 + z1) / 2,
        front + depth - x,
        3.6,
        z1 - z0,
        0x596d78,
      );
      box(x - 0.21, y + 3.48, (z0 + z1) / 2, 0.96, 0.24, z1 - z0 + 0.28, trim);
      for (let i = 0; i <= 16; i++)
        box(x - 0.14, y + 1.7, z0 + (i * (z1 - z0)) / 16, 0.44, 3.4, 0.1, trim);
    }
    // Narrow upper storeys visible in the upward winter pan.
    const towerX = front + 12,
      towerZ = north + 10;
    pane(towerX + 11, roof + 17, towerZ, 22, 13, 12, 0x627987);
    for (let i = 0; i < 10; i++)
      box(towerX - 0.14, roof + 17, towerZ - 6 + i * 1.32, 0.44, 13, 0.1, trim);
    for (let i = 0; i < 5; i++)
      box(
        towerX - 0.18,
        roof + 10.8 + i * 3.15,
        towerZ,
        0.61,
        0.21,
        12.3,
        trim,
      );
    const { edge, start, end, top, stepRun, width: stairWidth } = terrace;
    box(
      (edge + front) / 2,
      top - 0.34,
      (start + end) / 2,
      front - edge,
      0.68,
      end - start,
      trim,
    );
    for (let z = start + 0.5; z < end; z += 4.7)
      box(edge + 0.8, top / 2, z, 0.52, top, 0.52, concrete);
    for (let z = start; z <= end; z += 1.4)
      box(edge + 0.1, top + 0.55, z, 0.065, 1.1, 0.065, metal);
    box(
      edge + 0.1,
      top + 1.1,
      (start + end) / 2,
      0.08,
      0.075,
      end - start,
      metal,
    );
    for (const t of roads.treads) {
      box(
        edge + stairWidth / 2,
        t.y / 2,
        (t.lo + t.hi) / 2,
        stairWidth,
        t.y,
        t.hi - t.lo + 0.001,
        concrete,
      );
    }
    const bottom = roads.treads[0].y;
    for (const x of [edge + 0.1, edge + stairWidth - 0.1])
      box(
        x,
        (top + bottom) / 2 + 1,
        start - stepRun / 2,
        0.085,
        0.08,
        Math.hypot(stepRun, top - bottom),
        metal,
        0,
        -Math.atan2(top - bottom, stepRun),
      );
  }
  // Irregular flat ledges. The flat top is the walk surface. The base polygon
  // is also used by the launch and hull distance queries.
  for (const rock of bank.rocks) {
    const shape = new T.Shape(
      rock.points.map(([x, z]) => new T.Vector2(x, -z)),
    );
    const geom = new T.ExtrudeGeometry(shape, {
      depth: rock.top + 0.16,
      bevelEnabled: false,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, -0.16, 0);
    const slab = new T.Mesh(geom, [
      new T.MeshLambertMaterial({ color: 0x99978d }),
      new T.MeshLambertMaterial({ color: 0x575946 }),
    ]);
    slab.name = rock.id;
    slab.castShadow = slab.receiveShadow = true;
    parts.add(slab);
  }
  if (site.field) return parts;
  // Clip the actual terrain triangles to the path so it never cuts through the slope.
  const path: number[] = [];
  const clip = (
    poly: number[][],
    index: number,
    limit: number,
    sign: number,
  ) => {
    const result: number[][] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      const u = (a[index] - limit) * sign,
        v = (b[index] - limit) * sign;
      if (u >= 0) result.push(a);
      if (u * v < 0)
        result.push(a.map((p, k) => p + ((b[k] - p) * u) / (u - v)));
    }
    return result;
  };
  for (let i = 0; i < g.xyz.length; i += 9) {
    if (
      Math.abs(g.xyz[i] - bank.centre.x) > 30 ||
      Math.abs(g.xyz[i + 2] - bank.centre.z) > 30
    )
      continue;
    let poly = [i, i + 3, i + 6].map((k) => {
      const x = g.xyz[k],
        z = g.xyz[k + 2],
        { inland, along } = bank.coordinates(x, z);
      return [x, g.xyz[k + 1] + 0.008, z, inland, along];
    });
    poly = clip(
      clip(clip(clip(poly, 3, 9, 1), 3, 11, -1), 4, -20, 1),
      4,
      20,
      -1,
    );
    for (let j = 1; j + 1 < poly.length; j++)
      for (const p of [poly[0], poly[j], poly[j + 1]])
        path.push(p[0], p[1], p[2]);
  }
  const pavement = new T.BufferGeometry();
  pavement.setAttribute("position", new T.Float32BufferAttribute(path, 3));
  pavement.computeVertexNormals();
  const trail = new T.Mesh(
    pavement,
    new T.MeshLambertMaterial({ color: 0xa49b86, side: T.DoubleSide }),
  );
  trail.receiveShadow = true;
  parts.add(trail);
  return parts;
}
