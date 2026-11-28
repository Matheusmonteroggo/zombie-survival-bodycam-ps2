import * as THREE from 'three';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

export function hashSeed(input) {
  const str = String(input || Date.now());
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRNG {
  constructor(seedInput) {
    this.seed = hashSeed(seedInput);
    this.state = this.seed || 123456789;
  }

  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatTimeMMSS(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function quantizeChannel(value, x, y, levels = 14) {
  const threshold = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * (255 / levels);
  const v = clamp(value + threshold, 0, 255);
  const step = 255 / (levels - 1);
  return Math.round(Math.round(v / step) * step);
}

function createPixelCanvasTexture(size, repeatX, repeatY, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = painter(x, y, size);
      const idx = (y * size + x) * 4;
      data[idx] = quantizeChannel(r, x, y, 14);
      data[idx + 1] = quantizeChannel(g, x, y, 14);
      data[idx + 2] = quantizeChannel(b, x, y, 14);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function pixelNoise(x, y, salt = 17) {
  let n = Math.imul(x * 374761393 + y * 668265263 + salt * 1442695041, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  return (n & 0xffff) / 0xffff;
}

function smoothCellNoise(x, y, scale, salt) {
  const gx = x / scale;
  const gy = y / scale;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const n00 = pixelNoise(x0, y0, salt);
  const n10 = pixelNoise(x0 + 1, y0, salt);
  const n01 = pixelNoise(x0, y0 + 1, salt);
  const n11 = pixelNoise(x0 + 1, y0 + 1, salt);
  const nx0 = lerp(n00, n10, fx);
  const nx1 = lerp(n01, n11, fx);
  return lerp(nx0, nx1, fy);
}

export function applyBoxWorldUVs(geometry, sx, sy, sz, tileMeters = 1.6) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uv = geometry.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i) + sx * 0.5;
    const y = pos.getY(i) + sy * 0.5;
    const z = pos.getZ(i) + sz * 0.5;

    if (ny > 0.5) {
      uv.setXY(i, x / tileMeters, z / tileMeters);
    } else if (nx > 0.5) {
      uv.setXY(i, z / tileMeters, y / tileMeters);
    } else {
      uv.setXY(i, x / tileMeters, y / tileMeters);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

export function createPS2TextureLibrary() {
  const woodPlanks = createPixelCanvasTexture(64, 1, 1, (x, y) => {
    const plank = Math.floor(y / 16);
    const seamY = y % 16 === 0;
    const jointX = (x + plank * 23) % 64 === 0;
    const grain = Math.sin(x * 0.42 + plank * 1.9) * 10 + (pixelNoise(x, y, 3) - 0.5) * 20;
    const tone = (plank % 3) * 7;
    if (seamY || jointX) return [48, 35, 24];
    return [142 - tone + grain, 108 - tone + grain * 0.8, 76 - tone * 0.7 + grain * 0.5];
  });

  const logWall = createPixelCanvasTexture(64, 1, 1, (x, y) => {
    const row = y % 16;
    const curve = Math.sin((row / 16) * Math.PI);
    const n = (pixelNoise(x, y, 11) - 0.5) * 22;
    const moss = smoothCellNoise(x, y, 6, 91) > 0.72 ? 14 : 0;
    if (row === 0 || row === 15) return [44, 34, 24];
    return [
      86 + curve * 52 + n * 0.7,
      68 + curve * 40 + moss + n * 0.6,
      48 + curve * 28 + n * 0.5
    ];
  });

  const plasterWall = createPixelCanvasTexture(64, 1, 1, (x, y) => {
    const n = (pixelNoise(x, y, 29) - 0.5) * 20;
    const damp = y < 14 ? (14 - y) * 2.2 : 0;
    const stain = smoothCellNoise(x, y, 8, 41) > 0.72 ? 22 : 0;
    return [174 - damp - stain + n, 168 - damp - stain * 0.8 + n, 148 - damp - stain + n];
  });

  const stoneWall = createPixelCanvasTexture(64, 1, 1, (x, y) => {
    const row = Math.floor(y / 16);
    const offset = (row % 2) * 14;
    const mortar = y % 16 <= 1 || (x + offset) % 28 <= 1;
    const n = (pixelNoise(x, y, 53) - 0.5) * 24;
    if (mortar) return [68 + n * 0.3, 70 + n * 0.3, 64 + n * 0.3];
    const blockTint = (pixelNoise(Math.floor((x + offset) / 28), row, 71) - 0.5) * 26;
    return [126 + blockTint + n, 128 + blockTint + n, 118 + blockTint + n];
  });

  const roofShingles = createPixelCanvasTexture(64, 5, 4, (x, y) => {
    const row = Math.floor(y / 8);
    const edge = y % 8 === 0 || (x + row * 9) % 12 === 0;
    const n = (pixelNoise(x, y, 67) - 0.5) * 18;
    if (edge) return [38, 42, 40];
    return [84 + n, 90 + n, 84 + n];
  });

  const forestGround = createPixelCanvasTexture(128, 1, 1, (x, y) => {
    const macro = smoothCellNoise(x, y, 14, 83);
    const mid = smoothCellNoise(x, y, 5, 87);
    const fine = (pixelNoise(x, y, 89) - 0.5) * 24;
    if (macro > 0.58) {
      return [74 + mid * 22 + fine * 0.6, 102 + mid * 28 + fine * 0.8, 64 + mid * 18 + fine * 0.5];
    }
    if (macro < 0.30) {
      return [102 + mid * 20 + fine * 0.7, 84 + mid * 18 + fine * 0.6, 62 + mid * 14 + fine * 0.5];
    }
    return [84 + mid * 20 + fine * 0.6, 94 + mid * 24 + fine * 0.7, 66 + mid * 16 + fine * 0.5];
  });

  const dirtTrail = createPixelCanvasTexture(64, 1, 2, (x, y) => {
    const wear = smoothCellNoise(x, y, 7, 99) * 18;
    const n = (pixelNoise(x, y, 101) - 0.5) * 22;
    const pebble = pixelNoise(x, y, 107) > 0.94 ? 28 : 0;
    return [116 + wear + n + pebble, 98 + wear * 0.8 + n + pebble, 74 + wear * 0.6 + n + pebble];
  });

  const bark = createPixelCanvasTexture(32, 1, 2, (x, y) => {
    const groove = Math.sin(x * 0.9 + pixelNoise(x, y >> 2, 113) * 3) * 15;
    const n = (pixelNoise(x, y, 127) - 0.5) * 16;
    return [96 + groove + n, 76 + groove * 0.8 + n, 58 + groove * 0.6 + n];
  });

  const foliage = createPixelCanvasTexture(32, 2, 2, (x, y) => {
    const n = (pixelNoise(x, y, 131) - 0.5) * 28;
    return [56 + n * 0.5, 98 + n * 0.9, 62 + n * 0.6];
  });

  const rustMetal = createPixelCanvasTexture(32, 1, 1, (x, y) => {
    const rust = smoothCellNoise(x, y, 4, 149) > 0.48;
    const n = (pixelNoise(x, y, 151) - 0.5) * 22;
    return rust ? [146 + n, 88 + n * 0.7, 62 + n * 0.5] : [118 + n, 124 + n, 122 + n];
  });

  // Madeira trabalhada de marcenaria (moveis, portas, vigas, degraus e caixotes — sem casca de arvore nem frestas de piso)
  const woodGrain = createPixelCanvasTexture(64, 1, 1, (x, y) => {
    const ring = Math.sin(x * 0.42 + smoothCellNoise(x, y, 8, 171) * 2.8) * 10;
    const streak = (pixelNoise(x, y >> 2, 173) - 0.5) * 12;
    const fine = (pixelNoise(x, y, 179) - 0.5) * 8;
    return [134 + ring + streak + fine, 102 + ring * 0.8 + streak * 0.8 + fine, 74 + ring * 0.6 + streak * 0.6 + fine];
  });

  // Ferro/aco escovado escuro para ferragens, torneiras, cubas, trincos e grelha (sem ferrugem laranja)
  const brushedMetal = createPixelCanvasTexture(32, 1, 1, (x, y) => {
    const brush = (pixelNoise(x >> 2, y, 181) - 0.5) * 14;
    const wear = smoothCellNoise(x, y, 6, 191) * 12;
    const fine = (pixelNoise(x, y, 193) - 0.5) * 8;
    const v = 98 + brush + wear + fine;
    return [v, v + 3, v + 5];
  });

  // Pintura esmaltada fosca / baquelite para cupulas de luminarias e interruptores
  const paintedEnamel = createPixelCanvasTexture(32, 1, 1, (x, y) => {
    const patina = (smoothCellNoise(x, y, 7, 197) - 0.5) * 14;
    const fine = (pixelNoise(x, y, 199) - 0.5) * 8;
    const v = 168 + patina + fine;
    return [v, v, v - 4];
  });

  const fabricDirty = createPixelCanvasTexture(32, 1, 1, (x, y) => {
    const weave = ((x + y) & 1) * 6;
    const stain = smoothCellNoise(x, y, 6, 163) > 0.68 ? -24 : 0;
    const n = (pixelNoise(x, y, 167) - 0.5) * 14;
    return [156 + weave + stain + n, 148 + weave + stain + n, 132 + weave + stain + n];
  });

  // Textura 32x32 com canal alfa real para tufos de capim/samambaia PS2 (alphaTest)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 32;
  grassCanvas.height = 32;
  const gCtx = grassCanvas.getContext('2d');
  const gImg = gCtx.createImageData(32, 32);
  const blades = [4, 9, 14, 19, 24, 28];
  for (let y = 0; y < 32; y++) {
    const hFrac = 1 - y / 31; // 0 na base (y=31), 1 no topo (y=0)
    for (let x = 0; x < 32; x++) {
      let hit = false;
      for (let b = 0; b < blades.length; b++) {
        const tipHeight = 0.58 + (b % 3) * 0.16;
        if (hFrac > tipHeight) continue;
        const bend = Math.sin(hFrac * 2.1 + b) * (b % 2 === 0 ? 2.2 : -2.2) * hFrac;
        const center = blades[b] + bend;
        const halfWidth = Math.max(0.55, (1 - hFrac / tipHeight) * 2.1);
        if (Math.abs(x - center) <= halfWidth) {
          hit = true;
          break;
        }
      }
      const idx = (y * 32 + x) * 4;
      if (hit) {
        const shade = 0.62 + hFrac * 0.48;
        gImg.data[idx] = quantizeChannel(74 * shade, x, y, 12);
        gImg.data[idx + 1] = quantizeChannel(116 * shade, x, y, 12);
        gImg.data[idx + 2] = quantizeChannel(68 * shade, x, y, 12);
        gImg.data[idx + 3] = 255;
      } else {
        gImg.data[idx + 3] = 0;
      }
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  const grassBlades = new THREE.CanvasTexture(grassCanvas);
  grassBlades.magFilter = THREE.NearestFilter;
  grassBlades.minFilter = THREE.NearestFilter;
  grassBlades.generateMipmaps = false;
  grassBlades.colorSpace = THREE.SRGBColorSpace;
  grassBlades.needsUpdate = true;

  return {
    woodPlanks,
    logWall,
    plasterWall,
    stoneWall,
    roofShingles,
    forestGround,
    dirtTrail,
    bark,
    foliage,
    rustMetal,
    woodGrain,
    brushedMetal,
    paintedEnamel,
    fabricDirty,
    grassBlades
  };
}

export function jitterGeometry(geometry, amount = 0.04, rng = null) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const r1 = rng ? rng.next() - 0.5 : Math.sin(i * 12.9898) * 0.5;
    const r2 = rng ? rng.next() - 0.5 : Math.cos(i * 78.233) * 0.5;
    const r3 = rng ? rng.next() - 0.5 : Math.sin(i * 39.425) * 0.5;
    pos.setXYZ(
      i,
      pos.getX(i) + r1 * amount,
      pos.getY(i) + r2 * amount * 0.6,
      pos.getZ(i) + r3 * amount
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class CollisionSystem {
  constructor() {
    this.boxes = [];
    this.obbs = [];
    this.cylinders = [];
    this.floors = [];
    this.ramps = [];
    this.terrainHeightFn = () => 0;
    this.cabinBounds = { minX: -6.0, maxX: 6.0, minZ: -5.0, maxZ: 5.0 };
  }

  addBox(minX, maxX, minY, maxY, minZ, maxZ, tag = 'solid') {
    const box = { minX, maxX, minY, maxY, minZ, maxZ, active: true, tag };
    this.boxes.push(box);
    return box;
  }

  addCenteredBox(cx, cy, cz, sx, sy, sz, tag = 'solid') {
    return this.addBox(
      cx - sx * 0.5,
      cx + sx * 0.5,
      cy - sy * 0.5,
      cy + sy * 0.5,
      cz - sz * 0.5,
      cz + sz * 0.5,
      tag
    );
  }

  addOrientedBox(cx, cy, cz, sx, sy, sz, rotY = 0, tag = 'solid') {
    if (Math.abs(rotY) < 1e-4) {
      return this.addCenteredBox(cx, cy, cz, sx, sy, sz, tag);
    }
    const obb = {
      cx,
      cz,
      hx: sx * 0.5,
      hz: sz * 0.5,
      minY: cy - sy * 0.5,
      maxY: cy + sy * 0.5,
      rotY,
      cos: Math.cos(rotY),
      sin: Math.sin(rotY),
      active: true,
      tag
    };
    this.obbs.push(obb);
    return obb;
  }

  addCylinder(x, z, r, minY = -2, maxY = 8, tag = 'cylinder') {
    const cyl = { x, z, r, minY, maxY, active: true, tag };
    this.cylinders.push(cyl);
    return cyl;
  }

  addFloor(minX, maxX, minZ, maxZ, y, hole = null) {
    this.floors.push({ minX, maxX, minZ, maxZ, y, hole });
  }

  addRamp(minX, maxX, minZ, maxZ, yAtMinZ, yAtMaxZ) {
    this.ramps.push({ minX, maxX, minZ, maxZ, yAtMinZ, yAtMaxZ });
  }

  getSupportHeight(x, z, currentY) {
    const maxStep = currentY + 0.52;
    let best = -Infinity;

    const outsideCabin =
      x < this.cabinBounds.minX ||
      x > this.cabinBounds.maxX ||
      z < this.cabinBounds.minZ ||
      z > this.cabinBounds.maxZ;

    if (outsideCabin) {
      const th = this.terrainHeightFn(x, z);
      if (th <= maxStep && th > best) best = th;
    }

    for (let i = 0; i < this.floors.length; i++) {
      const f = this.floors[i];
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        if (f.hole && x > f.hole.minX && x < f.hole.maxX && z > f.hole.minZ && z < f.hole.maxZ) {
          continue;
        }
        if (f.y <= maxStep && f.y > best) best = f.y;
      }
    }

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t = clamp((z - r.minZ) / (r.maxZ - r.minZ), 0, 1);
        const ry = lerp(r.yAtMinZ, r.yAtMaxZ, t);
        if (ry <= maxStep && ry > best) best = ry;
      }
    }

    return best === -Infinity ? this.terrainHeightFn(x, z) : best;
  }

  canStandUp(x, y, z, radius, standHeight) {
    const checkMinY = y + 1.08;
    const checkMaxY = y + standHeight;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.active) continue;
      if (b.maxY <= checkMinY || b.minY >= checkMaxY) continue;
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return false;
      }
    }
    for (let i = 0; i < this.obbs.length; i++) {
      const o = this.obbs[i];
      if (!o.active) continue;
      if (o.maxY <= checkMinY || o.minY >= checkMaxY) continue;
      const rx = x - o.cx;
      const rz = z - o.cz;
      const lx = rx * o.cos - rz * o.sin;
      const lz = rx * o.sin + rz * o.cos;
      if (Math.abs(lx) < o.hx + radius && Math.abs(lz) < o.hz + radius) {
        return false;
      }
    }
    return true;
  }

  resolveHorizontal(pos, radius, footY, height) {
    const bodyMinY = footY + 0.28;
    const bodyMaxY = footY + height;

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.active) continue;
      if (b.maxY <= bodyMinY || b.minY >= bodyMaxY) continue;

      const closestX = clamp(pos.x, b.minX, b.maxX);
      const closestZ = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(pos.x - b.maxX);
          const penBack = Math.abs(pos.z - b.minZ);
          const penFront = Math.abs(pos.z - b.maxZ);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penBack) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }

    for (let i = 0; i < this.obbs.length; i++) {
      const o = this.obbs[i];
      if (!o.active) continue;
      if (o.maxY <= bodyMinY || o.minY >= bodyMaxY) continue;

      // Em Three.js rotation.y = rotY: world = (lx*cos + lz*sin, -lx*sin + lz*cos)
      // Inversa (world -> local): lx = rx*cos - rz*sin, lz = rx*sin + rz*cos
      const rx = pos.x - o.cx;
      const rz = pos.z - o.cz;
      const lx = rx * o.cos - rz * o.sin;
      const lz = rx * o.sin + rz * o.cos;

      const clX = clamp(lx, -o.hx, o.hx);
      const clZ = clamp(lz, -o.hz, o.hz);
      const dx = lx - clX;
      const dz = lz - clZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        let pushLX = 0;
        let pushLZ = 0;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pushLX = (dx / dist) * push;
          pushLZ = (dz / dist) * push;
        } else {
          const penX = o.hx - Math.abs(lx);
          const penZ = o.hz - Math.abs(lz);
          if (penX < penZ) {
            pushLX = (lx < 0 ? -1 : 1) * (penX + radius);
          } else {
            pushLZ = (lz < 0 ? -1 : 1) * (penZ + radius);
          }
        }
        pos.x += pushLX * o.cos + pushLZ * o.sin;
        pos.z += -pushLX * o.sin + pushLZ * o.cos;
      }
    }

    for (let i = 0; i < this.cylinders.length; i++) {
      const c = this.cylinders[i];
      if (!c.active) continue;
      if (c.maxY <= bodyMinY || c.minY >= bodyMaxY) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minDist = radius + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }
}
