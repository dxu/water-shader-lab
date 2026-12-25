import * as T from 'three';

export function undergrowth(scene, ground, shoreRadius, {patchCount = 27, leafCount = 52} = {}) {
  const random = seededRandom(551803);
  const range = (min, max) => min + (max - min) * random();
  const pick = values => values[Math.floor(random() * values.length)];
  // Keep neighbouring patches together so the scene and its reflection can
  // each skip whole stretches of the bank outside their view.
  const sectors = Array.from({length: 12}, () => new GeometryBatch());
  const litter = new GeometryBatch();

  // Closely spaced crowns grow in groups, separated by irregular bare stretches.
  for (let i = 0; i < patchCount; i++) {
    const angle = random() * TAU;
    const reeds = sectors[Math.floor(angle / TAU * sectors.length)];
    const spread = range(.095, .43);
    const bank = range(-.07, .26);
    const height = range(.12, .37);
    const leafColor = new T.Color(pick(GREENS));
    const clumpCount = Math.floor(range(3, 8));
    for (let clump = 0; clump < clumpCount; clump++) {
      const a = angle + range(-1, 1) * spread / 3.6;
      const r = shoreRadius(a) + bank + range(-.13, .19);
      const x = r * Math.sin(a), z = -r * Math.cos(a);
      const y = ground(x, z);
      if (y < -.13 || y > .25) continue;
      const crown = range(.017, .048);
      const n = Math.floor(range(13, 26));
      for (let j = 0; j < n; j++) {
        const yaw = j * 2.39996323 + range(-.53, .53);
        const offset = crown * Math.sqrt(random());
        const h = Math.max(.08, height * range(.55, 1.3));
        const ox = x + offset * Math.sin(yaw), oz = z + offset * Math.cos(yaw);
        const dry = random() < .14;
        const color = (dry ? new T.Color(pick(DRIED)) : leafColor.clone()).multiplyScalar(range(.69, 1.19));
        addBlade(reeds, {
          x: ox, y: ground(ox, oz) - .015, z: oz, yaw,
          h: Math.min(.44, h), bend: h * range(.20, .77),
          width: range(.0021, .0095), twist: range(-1.3, 1.3), color,
          tip: new T.Color(pick(DRIED)), dryTip: dry || random() < .24
        });
      }
      if (random() < .39) {
        const n = Math.floor(range(1, 4));
        for (let j = 0; j < n; j++) {
          const ox = x + range(-.03, .03), oz = z + range(-.03, .03);
          addRush(reeds, ox, ground(ox, oz) - .015, oz, range(.23, .53), range(-.06, .06), range(-.06, .06), random, range, pick);
        }
      }
    }
  }

  for (let i = 0; i < leafCount; i++) {
    const angle = random() * TAU;
    const r = shoreRadius(angle) - (.2 + random() ** 2.8 * 1.35);
    const x = Math.sin(angle) * r, z = -Math.cos(angle) * r;
    if (ground(x, z) > -.018) continue;
    const length = range(.034, .098);
    const color = new T.Color(pick(DRIED)).multiplyScalar(range(.58, 1.03));
    addFallenLeaf(litter, {
      x, z, y: random() < .38 ? range(-.013, -.003) : range(.003, .008),
      yaw: random() * TAU, length, width: length * range(.22, .43),
      curl: range(-.018, .022), warp: range(-.012, .013), color, random
    });
  }

  const grass = material(.84);
  for (const reeds of sectors) {
    if (!reeds.vertexCount) continue;
    const foliage = reeds.mesh(grass);
    foliage.name = 'Shoreline sedge and rush crowns';
    foliage.castShadow = foliage.receiveShadow = true;
    scene.add(foliage);
  }
  const leaves = litter.mesh(material(.54));
  leaves.name = 'Fallen leaves in water';
  leaves.receiveShadow = true;
  scene.add(leaves);
}

function addBlade(mesh, {x, y, z, yaw, h, bend, width, twist, color, tip, dryTip}) {
  const start = mesh.vertexCount;
  const directionX = Math.sin(yaw), directionZ = Math.cos(yaw);
  for (let j = 0; j <= 6; j++) {
    const t = j / 6;
    const shape = Math.max(.018, Math.sin(Math.PI * (.12 + .88 * t))) ** .86;
    const halfWidth = width * shape * .5;
    const radial = bend * (.12 * t + .88 * t ** 2.3);
    const px = x + directionX * radial, pz = z + directionZ * radial;
    const py = y + h * (1.28 * t - .28 * t ** 4);
    const crossAngle = yaw + twist * t * t;
    const crossX = Math.cos(crossAngle), crossZ = -Math.sin(crossAngle);
    const shade = color.clone().multiplyScalar(.39 + .61 * Math.min(1, t * 2.8));
    if (dryTip) shade.lerp(tip, Math.max(0, (t - .70) / .3) ** 1.4);
    mesh.vertex(px - crossX * halfWidth, py - halfWidth * .22, pz - crossZ * halfWidth, shade);
    mesh.vertex(px + directionX * halfWidth * .40, py, pz + directionZ * halfWidth * .40,
      shade.clone().multiplyScalar(1.10));
    mesh.vertex(px + crossX * halfWidth, py - halfWidth * .22, pz + crossZ * halfWidth,
      shade.clone().multiplyScalar(.88));
    if (j > 0) {
      const p = start + j * 3;
      mesh.quad(p - 3, p - 2, p + 1, p);
      mesh.quad(p - 2, p - 1, p + 2, p + 1);
    }
  }
}

function addRush(mesh, x, y, z, h, dx, dz, random, range, pick) {
  const stalk = new T.Color(pick(STALKS)).multiplyScalar(range(.66, 1.22));
  const stem = mesh.vertexCount;
  const radius = range(.0007, .0018);
  for (let j = 0; j <= 4; j++) {
    const t = j / 4;
    const r = radius * (1 - .6 * t);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU;
      mesh.vertex(x + dx * t ** 2 + r * Math.cos(a), y + h * t, z + dz * t ** 2 + r * Math.sin(a),
        stalk.clone().multiplyScalar(.65 + .35 * t));
    }
    if (j > 0) {
      const p = stem + j * 5;
      for (let k = 0; k < 5; k++) {
        const next = (k + 1) % 5;
        mesh.quad(p - 5 + k, p - 5 + next, p + next, p + k);
      }
    }
  }
  const seed = new T.Color(pick(SEEDS));
  const yaw = random() * TAU;
  const headLength = range(.015, .039);
  const n = Math.floor(range(3, 7));
  for (let j = 0; j < n; j++) {
    const t = 1 - .07 * j / n;
    const a = yaw + j * 2.39996323;
    const d = range(.0015, .0065);
    const cx = x + dx * t ** 2 + Math.cos(a) * d;
    const cz = z + dz * t ** 2 + Math.sin(a) * d;
    const cy = y + h * t + range(-.004, .005);
    addSeed(mesh, cx, cy, cz, headLength * range(.2, .57), range(.0015, .0034), a, seed.clone().multiplyScalar(range(.7, 1.1)));
  }
}

function addSeed(mesh, x, y, z, height, radius, angle, color) {
  const start = mesh.vertexCount;
  mesh.vertex(x, y - height * .45, z, color);
  for (let k = 0; k < 5; k++) {
    const a = TAU * k / 5;
    mesh.vertex(x + radius * Math.cos(a), y, z + radius * Math.sin(a), color);
  }
  mesh.vertex(x + Math.cos(angle) * height * .3, y + height * .55, z + Math.sin(angle) * height * .3,
    color.clone().multiplyScalar(1.16));
  for (let k = 0; k < 5; k++) {
    const a = start + 1 + k, b = start + 1 + (k + 1) % 5;
    mesh.triangle(start, b, a);
    mesh.triangle(a, b, start + 6);
  }
}

function addFallenLeaf(mesh, {x, y, z, yaw, length, width, curl, warp, color, random}) {
  const start = mesh.vertexCount;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (let j = 0; j <= 8; j++) {
    const t = j / 8;
    const shape = Math.max(.008, Math.sin(Math.PI * t)) ** .69 * (1.17 - .34 * t);
    const edgeWidth = width * shape * (.93 + .14 * random());
    const along = (t - .5) * length;
    const arch = curl * (t - .36) ** 2 * 2.2;
    for (const side of [-1, -.47, 0, .47, 1]) {
      const lateral = side * edgeWidth * .5;
      const py = y + arch + warp * side * Math.sin(Math.PI * t) + Math.abs(side) ** 1.4 * curl * .32;
      const shade = color.clone().multiplyScalar(side === 0 ? .96 : .76 + random() * .28);
      mesh.vertex(x + cos * along - sin * lateral, py, z + sin * along + cos * lateral, shade);
    }
    if (j > 0) {
      const p = start + j * 5;
      for (let k = 0; k < 4; k++) mesh.quad(p - 5 + k, p + k, p + k + 1, p - 4 + k);
    }
  }
  const stem = mesh.vertexCount;
  const lengthStem = length * .16, py = y + curl * .285;
  mesh.vertex(x - cos * length * .5, py, z - sin * length * .5, color);
  mesh.vertex(x - cos * (length * .5 + lengthStem), py + .001, z - sin * (length * .5 + lengthStem), color);
  mesh.vertex(x - cos * length * .5 - sin * .001, py, z - sin * length * .5 + cos * .001, color);
  mesh.triangle(stem, stem + 1, stem + 2);
}

class GeometryBatch {
  positions = [];
  colors = [];
  indices = [];
  get vertexCount() {
    return this.positions.length / 3;
  }
  vertex(x, y, z, color) {
    this.positions.push(x, y, z);
    this.colors.push(color.r, color.g, color.b);
  }
  triangle(a, b, c) {
    this.indices.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }
  mesh(material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return new T.Mesh(geometry, material);
  }
}

function material(roughness) {
  return new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness, metalness: 0});
}

function seededRandom(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const TAU = 2 * Math.PI;
const GREENS = [0x53622c, 0x687743, 0x3d5831, 0x6c7c38, 0x83924e, 0x4c673e, 0x627045];
const STALKS = [0x747c3c, 0x62714b, 0x8c884d, 0x806439, 0x716040];
const DRIED = [0x987a39, 0x805326, 0x67412b, 0xa18d58, 0x8c6836, 0x734c34, 0x9a713d];
const SEEDS = [0x58452c, 0x746044, 0x806c4c, 0x93734a];
