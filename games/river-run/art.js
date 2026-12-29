// art.js — everything River Run draws: the boat, what floats in the river, the
// banks, the sky and the icons. AI-made stand-ins until Yev's own pieces
// (docs/planning/readiness.md). Colors: docs/planning/art-direction.md.
//
// Nothing here decides a hit. Every shape carries a fixed box in userData.hit, the
// size of the plain shape it replaced, so a new drawing never changes the game.

const THREE = globalThis.THREE;   // the page loads it before this module

const PLUM = 0x3a1030, CREAM = 0xffe3b8, GOLD = 0xffd166, CORAL = 0xff8570;

// ── Building shapes ──────────────────────────────────────────────────────────

/** Repeatable "random" numbers, so a rock looks the same every time. */
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Joins [geometry, color] pairs into one flat-shaded geometry with colors in it. */
function join(parts) {
  const positions = [], colors = [], color = new THREE.Color();
  for (const [geometry, tone] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const at = flat.attributes.position;
    color.set(tone);
    for (let i = 0; i < at.count; i++) {
      positions.push(at.getX(i), at.getY(i), at.getZ(i));
      colors.push(color.r, color.g, color.b);
    }
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  joined.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  joined.computeVertexNormals();
  return joined;
}

/** A gray that lightens (above 1) or darkens the material's own color. */
const tone = k => new THREE.Color(k, k, k);

/** Skins rings of [x, z] points at rising heights, and closes the top and bottom. */
function loft(rings) {
  const positions = [];
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  // Either way round will do: rings the other way are turned, so the faces look out.
  const area = rings[0].points.reduce((sum, [x, z], i, all) => {
    const [nx, nz] = all[(i + 1) % all.length];
    return sum + x * nz - nx * z;
  }, 0);
  const solid = rings.map(({ y, points }) => (area < 0 ? points.slice().reverse() : points).map(([x, z]) => [x, y, z]));
  const count = solid[0].length;
  for (let r = 0; r < solid.length - 1; r++) {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count, low = solid[r], high = solid[r + 1];
      tri(low[i], high[i], low[j]);
      tri(low[j], high[i], high[j]);
    }
  }
  const cap = (ring, up) => {
    const middle = ring.reduce((sum, p) => sum.map((v, k) => v + p[k] / count), [0, 0, 0]);
    for (let i = 0; i < count; i++) {
      const a = ring[i], b = ring[(i + 1) % count];
      if (up) tri(middle, b, a); else tri(middle, a, b);
    }
  };
  cap(solid[0], false);
  cap(solid[solid.length - 1], true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}
const scaled = (points, k, dz = 0) => points.map(([x, z]) => [x * k, z * k + dz]);
const circle = (radius, count, wobble = () => 1) => Array.from({ length: count }, (_, i) => {
  const turn = i / count * Math.PI * 2, r = radius * wobble(i);
  return [Math.cos(turn) * r, Math.sin(turn) * r];
});

/** The same shape a little larger, seen from inside: a plum line around it. */
const lineMaterial = new THREE.MeshBasicMaterial({ color: PLUM, side: THREE.BackSide });
function outline(geometry, width) {
  const at = geometry.attributes.position, normal = geometry.attributes.normal;
  const key = i => [at.getX(i), at.getY(i), at.getZ(i)].map(v => v.toFixed(3)).join();
  const sums = new Map();
  for (let i = 0; i < at.count; i++) {
    const sum = sums.get(key(i)) || new THREE.Vector3();
    sums.set(key(i), sum.add(new THREE.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i))));
  }
  const positions = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const out = sums.get(key(i)).clone().normalize().multiplyScalar(width);
    positions.set([at.getX(i) + out.x, at.getY(i) + out.y, at.getZ(i) + out.z], i * 3);
  }
  const line = new THREE.BufferGeometry();
  line.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return line;
}

const paintedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const foamMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
const FOAM_Y = -0.2;   // just over the river bed's plane

/** A body that takes the material's color, painted details, a line and foam, as one mesh. */
function assemble(shape, material) {
  const mesh = new THREE.Mesh(shape.body, material);
  mesh.userData.hit = shape.hit;
  if (shape.details) mesh.add(new THREE.Mesh(shape.details, paintedMaterial));
  for (const line of shape.lines) mesh.add(new THREE.Mesh(line, lineMaterial));
  if (shape.foam) mesh.add(new THREE.Mesh(shape.foam, foamMaterial));
  return mesh;
}

const boxOf = geometry => { geometry.computeBoundingBox(); return geometry.boundingBox; };

/** Where a mesh can be hit: its fixed box, wherever it has moved, turned or grown to. */
export function hitBox(box, mesh) {
  if (!mesh.userData.hit) return box.setFromObject(mesh);
  mesh.updateWorldMatrix(false, false);
  return box.copy(mesh.userData.hit).applyMatrix4(mesh.matrixWorld);
}

function foamAround(points, width, y = FOAM_Y) {
  const outer = points.map(([x, z]) => {
    const far = Math.hypot(x, z), k = (far + width) / far;
    return [x * k, z * k];
  });
  const positions = [];
  points.forEach((a, i) => {
    const j = (i + 1) % points.length, b = points[j], c = outer[i], d = outer[j];
    positions.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1], b[0], y, b[1], c[0], y, c[1], d[0], y, d[1]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

// ── The boat: 1 wide, 2 long, its bow toward +z ──────────────────────────────

const HULL = [[0, 1], [0.27, 0.72], [0.45, 0.3], [0.5, -0.2], [0.44, -0.8], [0.32, -0.97], [-0.32, -0.97], [-0.44, -0.8], [-0.5, -0.2], [-0.45, 0.3], [-0.27, 0.72]];

export function buildBoat() {
  const ring = (y, k, dz = 0) => ({ y, points: scaled(HULL, k, dz) });
  const body = join([
    [loft([ring(-0.25, 0.72), ring(0.02, 0.96)]), tone(0.82)],
    [loft([ring(0.02, 0.96), ring(0.16, 1)]), tone(1)]
  ]);
  const move = (geometry, x, y, z) => geometry.translate(x, y, z);
  const pole = (r1, r2, h, sides) => new THREE.CylinderGeometry(r1, r2, h, sides);
  const pennant = loft([
    { y: 0, points: [[-0.012, 0], [0.012, 0], [0.012, -0.02], [-0.012, -0.02]] },
    { y: 0.11, points: [[-0.012, 0], [0.012, 0], [0.012, -0.42], [-0.012, -0.42]] },
    { y: 0.22, points: [[-0.012, 0], [0.012, 0], [0.012, -0.02], [-0.012, -0.02]] }
  ]);
  const details = join([
    [loft([ring(0.15, 1.03), ring(0.2, 1.03)]), CREAM],                         // the rim
    [loft([ring(0.2, 0.88), ring(0.215, 0.88)]), 0xa45b36],                     // the deck
    [move(new THREE.BoxGeometry(0.62, 0.08, 0.2), 0, 0.26, -0.62), 0xffb074],   // the bench
    [pole(0.07, 0.09, 0.42, 8).rotateX(Math.PI / 2).translate(0, 0.32, 0.62), 0x4a3390],
    [pole(0.095, 0.095, 0.08, 8).rotateX(Math.PI / 2).translate(0, 0.32, 0.82), GOLD],
    // Whoever is steering: a teal coat and a straw hat.
    [pole(0.14, 0.24, 0.44, 8).translate(0, 0.44, -0.28), 0x2a9d9a],
    [pole(0.155, 0.155, 0.07, 8).translate(0, 0.66, -0.28), CORAL],
    [new THREE.IcosahedronGeometry(0.17, 1).translate(0, 0.8, -0.28), 0xf2b98a],
    [pole(0.31, 0.34, 0.05, 12).translate(0, 0.9, -0.28), GOLD],
    [pole(0.17, 0.2, 0.06, 10).translate(0, 0.95, -0.28), 0xff5570],
    [pole(0.12, 0.17, 0.12, 10).translate(0, 1.03, -0.28), GOLD],
    [pole(0.02, 0.02, 0.8, 5).translate(0.3, 0.6, -0.82), CREAM],
    [pennant.rotateY(-0.9).translate(0.3, 0.76, -0.82), 0xff5570]
  ]);
  const boat = assemble({
    body, details, lines: [outline(body, 0.05), outline(details, 0.028)],
    hit: boxOf(new THREE.BoxGeometry(1, 0.5, 2))
  }, new THREE.MeshLambertMaterial({ color: 0xff8a3d, vertexColors: true }));

  // The wake opens behind the stern.
  const wake = new THREE.BufferGeometry(), arms = [];
  for (const side of [-1, 1]) {
    arms.push(side * 0.36, FOAM_Y, 0.35, side * 0.62, FOAM_Y, -0.5, side * 1.5, FOAM_Y, -3.4);
    arms.push(side * 0.36, FOAM_Y, 0.35, side * 1.5, FOAM_Y, -3.4, side * 0.4, FOAM_Y, -0.9);
  }
  wake.setAttribute('position', new THREE.Float32BufferAttribute(arms, 3));
  boat.userData.wake = new THREE.Mesh(wake, foamMaterial);
  boat.add(boat.userData.wake);
  return boat;
}

// ── What floats down the river. Size 1; the page scales each one ─────────────

function rockShape(seed) {
  const random = seeded(seed), dents = new Map();
  const stone = new THREE.IcosahedronGeometry(0.62, 1), at = stone.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map(v => v.toFixed(2)).join();
    if (!dents.has(key)) dents.set(key, 0.8 + random() * 0.18);
    const k = dents.get(key);
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * 1.05, at.getZ(i) * k);
  }
  const body = join([[stone, tone(1)]]);
  // Light on top, dark at the waterline.
  const normal = body.attributes.normal, color = body.attributes.color;
  for (let i = 0; i < normal.count; i++) {
    const k = normal.getY(i) > 0.55 ? 1.22 : normal.getY(i) > 0 ? 1 : 0.7;
    color.setXYZ(i, k, k, k);
  }
  return { body, lines: [outline(body, 0.05)], foam: foamAround(circle(0.5, 12), 0.24) };
}

function logShape() {
  const bark = new THREE.CylinderGeometry(0.25, 0.25, 2.44, 10).rotateX(Math.PI / 2);
  const body = join([
    [bark, tone(1)],
    [new THREE.CylinderGeometry(0.26, 0.26, 0.14, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), tone(0.72)],
    [new THREE.CylinderGeometry(0.26, 0.26, 0.14, 10).rotateX(Math.PI / 2).translate(0, 0, -0.62), tone(0.72)]
  ]);
  const disc = (r, z, color) => [new THREE.CylinderGeometry(r, r, 0.03, 10).rotateX(Math.PI / 2).translate(0, 0, z), color];
  const leaf = (x, turn) => new THREE.SphereGeometry(0.1, 6, 4).scale(1.7, 0.4, 0.8).rotateZ(turn).translate(x, 0.44, 0.1);
  const details = join([
    disc(0.2, 1.225, 0xf0c48a), disc(0.1, 1.24, 0xb5703f), disc(0.2, -1.225, 0xf0c48a), disc(0.1, -1.24, 0xb5703f),
    [new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6).translate(0, 0.32, 0.1), 0x9c6238],
    [leaf(0.13, 0.5), 0x57c98a], [leaf(-0.13, -0.5), 0x3fae78]
  ]);
  const edge = [[0.3, -1.3], [-0.3, -1.3], [-0.34, 0], [-0.3, 1.3], [0.3, 1.3], [0.34, 0]];
  return { body, details, lines: [outline(body, 0.045), outline(details, 0.025)], foam: foamAround(edge, 0.2) };
}

function floeShape() {
  const random = seeded(77), shore = circle(1.2, 9, () => 0.86 + random() * 0.14);
  const body = join([
    [loft([{ y: -0.25, points: shore }, { y: 0.16, points: scaled(shore, 0.96) }]), new THREE.Color(0.56, 0.76, 0.94)],
    [loft([{ y: 0.16, points: scaled(shore, 0.96) }, { y: 0.24, points: scaled(shore, 0.88) }]), tone(1.05)]
  ]);
  const lump = (r, x, z) => new THREE.IcosahedronGeometry(r, 0).scale(1, 1.2, 1).translate(x, 0.32, z);
  const crack = (w, l, x, z, turn) => new THREE.BoxGeometry(w, 0.02, l).rotateY(turn).translate(x, 0.245, z);
  const details = join([
    [lump(0.26, 0.42, 0.3), 0xd4efff], [lump(0.16, 0.12, 0.52), 0xffffff],
    [crack(0.05, 0.7, -0.3, -0.1, 0.5), 0x7cc4f0], [crack(0.05, 0.4, -0.35, 0.25, -0.7), 0x7cc4f0]
  ]);
  return { body, details, lines: [outline(body, 0.05)], foam: foamAround(shore, 0.24) };
}

/** Jaws toward -z, where the boat is. */
function snapperShape() {
  const back = (y, k) => ({ y, points: scaled([[0, 1.05], [0.22, 0.75], [0.46, 0.2], [0.48, -0.25], [0.3, -0.6], [-0.3, -0.6], [-0.48, -0.25], [-0.46, 0.2], [-0.22, 0.75]], k) });
  const jaw = (y0, y1, tip) => loft([
    { y: y0, points: [[0.3, -0.5], [0.24, tip], [-0.24, tip], [-0.3, -0.5]] },
    { y: y1, points: [[0.28, -0.5], [0.2, tip + 0.05], [-0.2, tip + 0.05], [-0.28, -0.5]] }
  ]);
  const body = join([
    [loft([back(-0.25, 0.9), back(0.05, 1)]), tone(0.75)],
    [loft([back(0.05, 1), back(0.3, 0.68)]), tone(1)],
    [jaw(0.14, 0.32, -1.15), tone(1.12)],
    [jaw(-0.2, -0.04, -1.08), tone(0.8)]
  ]);
  const cone = (r, h, x, y, z, tilt = 0) => new THREE.ConeGeometry(r, h, 4).rotateX(tilt).translate(x, y, z);
  const eye = x => [
    [new THREE.IcosahedronGeometry(0.12, 1).translate(x, 0.4, -0.55), GOLD],
    [new THREE.BoxGeometry(0.05, 0.15, 0.05).translate(x, 0.41, -0.66), PLUM]
  ];
  const details = join([
    ...eye(0.2), ...eye(-0.2),
    ...[-0.18, -0.06, 0.06, 0.18].map(x => [cone(0.05, 0.14, x, 0.08, -1.08, Math.PI), 0xffffff]),
    ...[[0, 0.42, -0.2, 0.2], [0, 0.4, 0.15, 0.18], [0, 0.34, 0.45, 0.14]].map(([x, y, z, r]) => [cone(r * 0.6, r * 1.6, x, y, z, 0.35), CORAL]),
    [new THREE.BoxGeometry(0.44, 0.02, 0.5).translate(0, 0.03, -0.78), 0xc93a5a]
  ]);
  const edge = [[0, 1.1], [-0.3, 0.75], [-0.5, 0.1], [-0.42, -0.7], [-0.2, -1.2], [0.2, -1.2], [0.42, -0.7], [0.5, 0.1], [0.3, 0.75]];
  return { body, details, lines: [outline(body, 0.045), outline(details, 0.02)], foam: foamAround(edge, 0.2) };
}

const KINDS = {
  rock: {
    light: 0x8d93b8, dark: 0x9a94c8, shapes: [rockShape(11), rockShape(202), rockShape(3003)],
    hit: boxOf(new THREE.SphereGeometry(0.6, 8, 6)), scale: size => [size, size, size]
  },
  log: {
    light: 0xa8683c, dark: 0xb8764a, shapes: [logShape()],
    hit: boxOf(new THREE.BoxGeometry(0.5, 0.5, 2.5)), scale: size => [size, size, size]
  },
  floe: {
    light: 0xffffff, dark: 0xe0efff, shapes: [floeShape()],
    hit: boxOf(new THREE.CylinderGeometry(1.1, 1.25, 0.5, 7)), scale: size => [size, 1, size]
  },
  snapper: {
    light: 0x5f9e3f, dark: 0x7cbf5a, shapes: [snapperShape()],
    hit: boxOf(new THREE.ConeGeometry(0.55, 2.4, 5).rotateX(-Math.PI / 2)), scale: size => [size, size, size]
  }
};
for (const kind of Object.values(KINDS)) {
  kind.material = new THREE.MeshLambertMaterial({ color: kind.dark, vertexColors: true });
  for (const shape of kind.shapes) shape.hit = kind.hit;
}

export function buildObstacle(kind, size) {
  const { shapes, material, scale } = KINDS[kind];
  const mesh = assemble(shapes[Math.floor(Math.random() * shapes.length)], material);
  mesh.scale.set(...scale(size));
  return mesh;
}

export function colorObstacles(dark) {
  for (const kind of Object.values(KINDS)) kind.material.color.set(dark ? kind.dark : kind.light);
}

// ── A crate of shots. A teal ring instead of the plum line: this one is good to hit ─

const crateRing = new THREE.MeshBasicMaterial({ color: 0x6ff5d0, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
const crateShape = (wood, band) => {
  const board = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), sides = [-1, 1];
  const shot = (x, y, z) => [new THREE.IcosahedronGeometry(0.19, 1).translate(x, y, z), GOLD];
  return join([
    [board(0.8, 0.46, 0.8, 0, 0.05, 0), wood],
    ...sides.flatMap(a => sides.map(b => [board(0.14, 0.56, 0.14, a * 0.38, 0.07, b * 0.38), band])),
    ...sides.flatMap(a => [[board(0.86, 0.1, 0.06, 0, 0.27, a * 0.4), band], [board(0.06, 0.1, 0.86, a * 0.4, 0.27, 0), band]]),
    shot(-0.18, 0.36, -0.16), shot(0.18, 0.36, -0.16), shot(0, 0.36, 0.17), shot(0, 0.6, -0.04)
  ]);
};
const crateShapes = {};
const crateHit = new THREE.Box3(new THREE.Vector3(-0.4, -0.25, -0.4), new THREE.Vector3(0.4, 0.5, 0.4));
export function buildCrate(gold) {
  const mesh = new THREE.Mesh(crateShapes[gold] ||= gold ? crateShape(0xffd166, 0xffffff) : crateShape(0xc98a52, CREAM), paintedMaterial);
  mesh.add(new THREE.Mesh(crateShapes.ring ||= new THREE.RingGeometry(0.72, 0.92, 24).rotateX(-Math.PI / 2).translate(0, FOAM_Y + 0.03, 0), crateRing));
  mesh.userData.hit = crateHit;
  return mesh;
}

// ── Visitors (bubbles.js). No plum line, because nothing here can sink the boat ─

const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz).translate(x, y, z);
const beak = (r, l, y, z) => new THREE.ConeGeometry(r, l, 5).rotateX(Math.PI / 2).translate(0, y, z);
const duck = (body, wing) => join([
  [ball(0.3, 0, 0.12, 0, 0.8, 0.65, 1.15), body],
  [new THREE.ConeGeometry(0.14, 0.24, 5).rotateX(-Math.PI / 2.6).translate(0, 0.22, -0.34), body],
  [ball(0.18, 0, 0.18, -0.02, 1.45, 0.6, 1.1), wing],
  [ball(0.17, 0, 0.46, 0.22), body],
  [beak(0.07, 0.18, 0.44, 0.44), 0xff8a3d],
  [ball(0.03, 0.12, 0.52, 0.32), PLUM], [ball(0.03, -0.12, 0.52, 0.32), PLUM]
]);
const fish = (body, fin) => join([
  [ball(0.2, 0, 0, 0, 0.6, 0.9, 1.7), body],
  [new THREE.ConeGeometry(0.2, 0.28, 4).scale(0.35, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.4), fin],
  [new THREE.ConeGeometry(0.12, 0.2, 4).scale(0.3, 1, 1).translate(0, 0.22, 0), fin],
  [ball(0.03, 0.09, 0.05, 0.22), PLUM], [ball(0.03, -0.09, 0.05, 0.22), PLUM]
]);
const tail = () => join([
  [new THREE.CylinderGeometry(0.13, 0.36, 1.2, 8).translate(0, 0.5, 0), 0x7a63c9],
  ...[1, -1].map(side => [new THREE.IcosahedronGeometry(0.42, 1).scale(1.25, 0.3, 0.6).rotateZ(side * 0.45).translate(side * 0.45, 1.24, 0), 0x8f7ae0])
]);
const VISITOR_SHAPES = {
  fish0: () => fish(0xff8570, GOLD), fish1: () => fish(GOLD, CORAL), fish2: () => fish(0x6ff5d0, 0x2a9d9a),
  duck: () => duck(0xffffff, CREAM), duckling: () => duck(GOLD, 0xffb074), whale: tail
};
const visitorShapes = {};
/** A visitor's mesh. Shapes are made once and kept. */
export const buildVisitor = name => new THREE.Mesh(visitorShapes[name] ||= VISITOR_SHAPES[name](), paintedMaterial);
export function buildBubble(r, color) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false }));
  mesh.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.18, 8, 6).translate(r * 0.4, r * 0.5, -r * 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  return mesh;
}

// ── The banks: one shape for each kind of place, tinted by the page ──────────

const cone = (r, h, sides, y) => new THREE.ConeGeometry(r, h, sides).translate(0, y + h / 2, 0);
const trunk = new THREE.Color(1.9, 0.75, 0.75);
const pine = () => [
  [new THREE.CylinderGeometry(0.14, 0.18, 0.6, 6).translate(0, 0.3, 0), trunk],
  [cone(1, 1.3, 7, 0.45), tone(0.82)], [cone(0.8, 1.15, 7, 1.15), tone(1)], [cone(0.55, 1, 7, 1.85), tone(1.25)]
];
function mesa() {
  const random = seeded(9), foot = circle(1.25, 8, () => 0.85 + random() * 0.3);
  const layer = (y, h, k0, k1, k) => [loft([{ y, points: scaled(foot, k0) }, { y: y + h, points: scaled(foot, k1) }]), tone(k)];
  return [layer(0, 0.9, 1.15, 0.92, 0.85), layer(0.9, 0.5, 0.86, 0.84, 1.25), layer(1.4, 1, 0.84, 0.7, 0.95), layer(2.4, 0.4, 0.78, 0.74, 1.35)];
}
function crystals() {
  const spike = (r, h, x, z, lean, k) => [new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), tone(k)];
  return [spike(0.5, 2.6, 0, 0, 0.06, 1.15), spike(0.38, 1.7, 0.6, 0.2, -0.3, 0.92), spike(0.34, 1.4, -0.55, 0.25, 0.35, 1), spike(0.3, 1, 0.1, -0.6, 0.1, 0.85)];
}
function boulders() {
  const random = seeded(31);
  const stone = (r, x, y, z, k) => [new THREE.IcosahedronGeometry(r, 0).rotateY(random() * 3).translate(x, y, z), new THREE.Color(k * 1.5, k * 1.2, k * 1.5)];
  return [...pine().map(([g, c]) => [g.translate(0.2, 0, 0), c]), stone(0.55, -0.9, 0.25, -0.3, 0.9), stone(0.35, -0.3, 0.15, -0.95, 1.1)];
}
function reeds() {
  const random = seeded(5), parts = [];
  for (let i = 0; i < 9; i++) {
    const x = (random() - 0.5) * 1.6, z = (random() - 0.5) * 1.6, h = 1.3 + random() * 1.1, lean = (random() - 0.5) * 0.3;
    parts.push([new THREE.ConeGeometry(0.09, h, 4).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), tone(0.9 + random() * 0.7)]);
    if (i % 3 === 0) parts.push([new THREE.CylinderGeometry(0.1, 0.1, 0.45, 6).translate(0, h, 0).rotateZ(lean).translate(x, 0, z), new THREE.Color(1.8, 0.9, 1)]);
  }
  parts.push([new THREE.IcosahedronGeometry(0.75, 1).scale(1.2, 0.6, 1).translate(0, 0.2, 0), tone(0.75)]);
  return parts;
}
const BANKS = Object.fromEntries(Object.entries({ woods: pine(), canyon: mesa(), ice: crystals(), rapids: boulders(), marsh: reeds() })
  .map(([place, parts]) => [place, join(parts)]));
export const bankShape = place => BANKS[place] || BANKS.woods;

// ── The sky: sun or moon, clouds or stars, and hills far away ────────────────

export const BACKDROP = { width: 270, height: 48, canvasWidth: 2160, canvasHeight: 384 };

const RIDGES = {
  woods: { heights: [9, 7], step: 34, shape: 'round' },
  canyon: { heights: [13, 8], step: 150, shape: 'flat' },
  ice: { heights: [17, 9], step: 120, shape: 'peak' },
  rapids: { heights: [15, 10], step: 90, shape: 'peak' },
  marsh: { heights: [4.5, 3], step: 60, shape: 'round' },
  sea: { heights: [2.6, 0], step: 210, shape: 'round' }
};

/** Paints the far sky onto a canvas that hangs behind the river. */
export function paintBackdrop(ctx, place, colors, dark) {
  const { canvasWidth: w, canvasHeight: h, height } = BACKDROP;
  const unit = h / height, horizon = h - 5 * unit;   // the horizon is at the camera's height
  const random = seeded(place.length * 97 + 13);
  ctx.clearRect(0, 0, w, h);

  const disc = (x, y, r, color, alpha = 1) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  };
  if (dark) for (let i = 0; i < 150; i++) disc(random() * w, random() * horizon * 0.8, 0.8 + random() * 1.3, '#fff4dc', 0.35 + random() * 0.6);

  const low = place === 'sea' || place === 'canyon';
  const x = w / 2 + (place === 'sea' ? 0 : 230), y = horizon - (low ? 9 : 14) * unit, r = (low ? 5.2 : 3.4) * unit;
  disc(x, y, r * 1.5, dark ? '#c9c2ff' : '#fff6d8', 0.14);
  disc(x, y, r * 1.22, dark ? '#c9c2ff' : '#fff6d8', 0.22);
  disc(x, y, r, dark ? '#fdf3dc' : low ? '#ffd166' : '#fff3c4');
  if (dark) { disc(x - r * 0.3, y - r * 0.2, r * 0.2, '#e6d8cf'); disc(x + r * 0.32, y + r * 0.25, r * 0.28, '#e6d8cf'); }

  if (!dark) for (let i = 0; i < 9; i++) {
    const cx = (i + 0.2 + random() * 0.6) / 9 * w, cy = horizon - (13 + random() * 20) * unit, s = (1 + random()) * unit;
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (const [dx, dy, k] of [[-3, 0, 1.3], [-1, -1, 1.9], [1.4, -0.4, 1.6], [3.2, 0.2, 1.1]]) {
      ctx.moveTo(cx + (dx + k) * s, cy + dy * s);
      ctx.arc(cx + dx * s, cy + dy * s, k * s, 0, 7);
    }
    ctx.rect(cx - 3 * s, cy, 6.2 * s, 1.3 * s);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const { heights, step, shape } = RIDGES[place];
  const mix = new THREE.Color(), far = new THREE.Color(colors.haze), near = new THREE.Color(place === 'sea' ? '#5b6fa8' : colors.trees);
  heights.forEach((tall, layer) => {
    if (!tall) return;
    const top = '#' + mix.copy(far).lerp(near, layer ? 0.5 : 0.26).getHexString();
    const fill = ctx.createLinearGradient(0, horizon - tall * unit, 0, horizon + 2 * unit);
    fill.addColorStop(0, top); fill.addColorStop(0.45, top); fill.addColorStop(1, colors.haze);
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(-step, h);
    for (let at = -step; at < w + step; at += step) {
      const peak = horizon - tall * unit * (0.45 + random() * 0.55);
      if (shape === 'peak') { ctx.lineTo(at, horizon - tall * unit * 0.15); ctx.lineTo(at + step / 2, peak); }
      else if (shape === 'flat') {
        const wide = step * (0.35 + random() * 0.4);
        ctx.lineTo(at, horizon - unit); ctx.lineTo(at + step * 0.08, peak); ctx.lineTo(at + wide, peak); ctx.lineTo(at + wide + step * 0.1, horizon - unit);
      } else { ctx.lineTo(at, horizon - tall * unit * 0.2); ctx.quadraticCurveTo(at + step / 2, peak - tall * unit * 0.4, at + step, horizon - tall * unit * 0.2); }
    }
    ctx.lineTo(w + step, h); ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = colors.haze;
  ctx.fillRect(0, horizon + 1.5 * unit, w, h);
}

// ── Small pictures: ripples, sparks and icons ────────────────────────────────

function dot(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(32, 32, width, height, 0, 0, 7); ctx.fill();
  return new THREE.CanvasTexture(canvas);   // white on black, for an alphaMap
}
export const ripple = () => dot(31, 5);
export const spark = () => dot(30, 30);

/** A small bubble: a ring, a little light inside, and a glint. */
export function bubble() {
  const texture = dot(28, 28), ctx = texture.image.getContext('2d');
  ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(32, 32, 21, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(40, 24, 6, 0, 7); ctx.fill();
  return texture;
}

const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const SPEAKER = '<path fill="currentColor" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>';
export const ICONS = {
  left: icon('<path d="M14.5 5 7.5 12l7 7"/>'),
  right: icon('<path d="m9.5 5 7 7-7 7"/>'),
  fire: icon('<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>'),
  soundOn: icon(SPEAKER + '<path d="M15.5 9.200a4 4 0 0 1 0 5.6M18.3 6.500a8 8 0 0 1 0 11"/>'),
  soundOff: icon(SPEAKER + '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
  shield: icon('<path fill="#2a9d9a" stroke="#6ff5d0" d="M12 3 5 5.5v5.800c0 4.3 2.9 7.7 7 9.2 4.1-1.5 7-4.9 7-9.2V5.5z"/>'),
  spread: icon('<g stroke="#ffd166"><path d="M12 20V5M9.5 7.5 12 5l2.5 2.5M9.5 19.5 4.5 9M4 12.2 4.5 9l3 1.2M14.5 19.5l5-10.5M20 12.2 19.5 9l-3 1.2"/></g>'),
  ammo: icon('<g fill="#ffd166" stroke="#ffe3b8" stroke-width="1.6"><circle cx="12" cy="7.5" r="4"/><circle cx="7.5" cy="15.5" r="4"/><circle cx="16.5" cy="15.5" r="4"/></g>')
};

/** The same rewards, drawn on a sign's canvas. */
export function drawReward(ctx, name, x, y, size) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 24, size / 24);
  ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
  if (name === 'shield') {
    const path = new Path2D('M12 3 5 5.5v5.800c0 4.3 2.9 7.7 7 9.2 4.1-1.5 7-4.9 7-9.2V5.5z');
    ctx.fillStyle = '#2a9d9a'; ctx.fill(path);
    ctx.strokeStyle = '#6ff5d0'; ctx.stroke(path);
  } else if (name === 'ammo') {
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#ffe3b8'; ctx.lineWidth = 1.6;
    for (const [cx, cy] of [[12, 7.5], [7.5, 15.5], [16.5, 15.5]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#ffd166';
    ctx.stroke(new Path2D('M12 20V5M9.5 7.5 12 5l2.5 2.5M9.5 19.5 4.5 9M4 12.2 4.5 9l3 1.2M14.5 19.5l5-10.5M20 12.2 19.5 9l-3 1.2'));
  }
  ctx.restore();
}
