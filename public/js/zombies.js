import * as THREE from 'three';
import { CONFIG } from './config.js?v=1.6.2';
import { clamp, lerp } from './utils.js?v=1.6.2';

export const ZOMBIE_CLASSES = {
  WALKER: {
    id: 'WALKER',
    namePt: 'Andarilho',
    nameEn: 'Walker',
    maxHp: 80,
    speed: 1.95,
    damage: 14,
    attackRange: 1.48,
    attackCooldown: 1.15,
    bleedChance: 0.24,
    scale: 1.0,
    radius: 0.36,
    height: 1.76,
    skinColor: 0x848f7b,
    shirtColor: 0x62735f,
    pantsColor: 0x4b5868,
    eyeColor: 0xd9e0c5,
    barricadeMult: 1.0,
    staggerResist: 0.0
  },
  RUNNER: {
    id: 'RUNNER',
    namePt: 'Corredor',
    nameEn: 'Runner',
    maxHp: 60,
    speed: 4.25,
    damage: 12,
    attackRange: 1.42,
    attackCooldown: 0.78,
    bleedChance: 0.36,
    scale: 0.96,
    radius: 0.34,
    height: 1.72,
    skinColor: 0x937971,
    shirtColor: 0x943832,
    pantsColor: 0x464d57,
    eyeColor: 0xff4433,
    barricadeMult: 0.9,
    staggerResist: 0.1
  },
  BRUTE: {
    id: 'BRUTE',
    namePt: 'Brutamontes',
    nameEn: 'Brute',
    maxHp: 260,
    speed: 1.42,
    damage: 30,
    attackRange: 1.82,
    attackCooldown: 1.55,
    bleedChance: 0.45,
    scale: 1.36,
    radius: 0.52,
    height: 2.28,
    skinColor: 0x767c6d,
    shirtColor: 0x6f5e4b,
    pantsColor: 0x4e5748,
    eyeColor: 0xf0822b,
    barricadeMult: 2.35,
    staggerResist: 0.72
  },
  CRAWLER: {
    id: 'CRAWLER',
    namePt: 'Rastejante',
    nameEn: 'Crawler',
    maxHp: 48,
    speed: 2.10,
    damage: 11,
    attackRange: 1.35,
    attackCooldown: 0.95,
    bleedChance: 0.42,
    scale: 0.94,
    radius: 0.36,
    height: 0.58,
    skinColor: 0x7d7066,
    shirtColor: 0x707560,
    pantsColor: 0x564942,
    eyeColor: 0xd4d975,
    barricadeMult: 0.75,
    staggerResist: 0.2
  },
  SPITTER: {
    id: 'SPITTER',
    namePt: 'Cuspidor',
    nameEn: 'Spitter',
    maxHp: 72,
    speed: 1.85,
    damage: 10,
    spitDamage: 14,
    spitRange: 13.5,
    spitCooldown: 3.4,
    attackRange: 1.45,
    attackCooldown: 1.25,
    bleedChance: 0.18,
    scale: 1.0,
    radius: 0.36,
    height: 1.74,
    skinColor: 0x6f8769,
    shirtColor: 0x567a60,
    pantsColor: 0x46544b,
    eyeColor: 0x6dff47,
    barricadeMult: 0.85,
    staggerResist: 0.0
  },
  SCREAMER: {
    id: 'SCREAMER',
    namePt: 'Gritador',
    nameEn: 'Screamer',
    maxHp: 58,
    speed: 2.05,
    damage: 10,
    attackRange: 1.42,
    attackCooldown: 1.2,
    screamCooldown: 20.0,
    bleedChance: 0.20,
    scale: 1.02,
    radius: 0.34,
    height: 1.78,
    skinColor: 0xb0bab4,
    shirtColor: 0xa4aeaa,
    pantsColor: 0x7b8580,
    eyeColor: 0xf0fa9e,
    barricadeMult: 0.7,
    staggerResist: 0.0
  },
  STALKER: {
    id: 'STALKER',
    namePt: 'Espreitador',
    nameEn: 'Stalker',
    maxHp: 95,
    speed: 3.65,
    damage: 19,
    attackRange: 1.52,
    attackCooldown: 0.88,
    bleedChance: 0.50,
    scale: 1.02,
    radius: 0.35,
    height: 1.78,
    skinColor: 0x4c575d,
    shirtColor: 0x3e474f,
    pantsColor: 0x323940,
    eyeColor: 0x8ef5ff,
    barricadeMult: 1.15,
    staggerResist: 0.25
  }
};

// Texturas 64x64 estilo PS2 com sombreamento anatomico, veias necroticas, dobras de tecido e sujeira nas barras
function createZombieTexture(baseHex, seedOffset, kind = 'skin') {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  let seed = (baseHex ^ seedOffset ^ 0x9e3779b9) >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const coarse = Array.from({ length: 81 }, () => rand());
  const stains = Array.from({ length: kind === 'skin' ? 12 : 16 }, () => ({
    x: rand() * size,
    y: rand() * size,
    rx: 3 + rand() * 8,
    ry: 3 + rand() * 11,
    strength: 0.09 + rand() * 0.20,
    bruise: rand() > 0.55
  }));

  const base = [(baseHex >> 16) & 255, (baseHex >> 8) & 255, baseHex & 255];
  const sample = (x, y) => coarse[(y % 8) * 9 + (x % 8)];

  // Matriz Bayer 2x2 sutil para estetica autentica de PS2
  const bayer2 = [
    [-0.022, 0.014],
    [0.022, -0.014]
  ];

  for (let y = 0; y < size; y++) {
    const vNorm = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const gx = x / 8;
      const gy = y / 8;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const a = lerp(sample(ix, iy), sample(ix + 1, iy), fx);
      const b = lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), fx);
      const blotch = lerp(a, b, fy);

      let shade = 0.78 + blotch * 0.34 + bayer2[y & 1][x & 1];
      let purpleTint = 0;

      for (const stain of stains) {
        const dx = (x - stain.x) / stain.rx;
        const dy = (y - stain.y) / stain.ry;
        const distance = dx * dx + dy * dy;
        if (distance < 1) {
          const falloff = 1 - distance;
          shade -= stain.strength * falloff;
          if (kind === 'skin' && stain.bruise) {
            purpleTint += 0.14 * falloff;
          }
        }
      }

      if (kind !== 'skin') {
        // Dobras verticais de tecido + barra inferior suja de lama/umidade
        const fold = Math.sin((x / size) * Math.PI * 6 + blotch * 1.6) * 0.055;
        const hemMud = vNorm > 0.72 ? (vNorm - 0.72) * 0.65 : 0;
        const weave = (x % 3 === 0 ? -0.032 : 0) + (y % 5 === 0 ? 0.022 : 0);
        shade += fold + weave - hemMud;
      } else {
        // Veias subcutaneas escuras e sombra de costelas/tendoes na pele necrotica
        const veinWave = Math.abs(Math.sin(x * 0.31 + Math.sin(y * 0.19) * 2.4 + seedOffset));
        if (veinWave < 0.075 && blotch < 0.58) {
          shade -= 0.13;
          purpleTint += 0.10;
        }
        const ribContour = Math.sin(y * 0.62) * 0.035;
        shade += ribContour;
      }

      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(base[0] * shade + purpleTint * 18, 0, 255);
      img.data[idx + 1] = clamp(base[1] * shade * (kind === 'skin' ? 1.01 : 1) - purpleTint * 14, 0, 255);
      img.data[idx + 2] = clamp(base[2] * shade + purpleTint * 24, 0, 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Geometrias anatomicas esculpidas low-poly (cranio cadaverico, caixa toracica corcunda, membros musculares e botas)
function shapedZombieGeometry(kind, width, height, depth, classKey = 'WALKER') {
  if (kind === 'torso') {
    const segR = 10;
    const segH = 5;
    const geometry = new THREE.CylinderGeometry(width * 0.50, width * 0.38, height, segR, segH);
    const pos = geometry.attributes.position;
    const isBrute = classKey === 'BRUTE';
    const isSpitter = classKey === 'SPITTER';
    const depthRatio = (depth / Math.max(0.05, width)) * 1.55;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i) * depthRatio;
      const yn = y / Math.max(0.05, height); // -0.5 .. +0.5

      if (yn > 0.22) {
        // Ombros / claviculas largos e arredondados (sem trapézio reto quadrado!)
        x *= isBrute ? 1.12 : 1.07;
        z *= isBrute ? 1.06 : 0.98;
        z -= 0.012;
      } else if (yn > -0.08) {
        // Caixa toracica volumosa + corcunda dorsal zumbi
        x *= isBrute ? 1.10 : 1.04;
        if (z < 0) z *= 1.18; // costas arqueadas
        else z *= isBrute ? 1.08 : 0.96;
      } else {
        // Cintura/abdomen encovado e cadaverico (ou inchado no Cuspidor)
        const waistMult = isSpitter ? 1.08 : isBrute ? 0.86 : 0.76;
        x *= waistMult;
        if (z > 0 && !isSpitter && !isBrute) {
          z *= 0.80; // barriga funda de cadaver faminto
        }
      }

      // Curvatura organica da coluna (corcunda)
      const hunch = Math.sin((yn + 0.5) * Math.PI) * (isBrute ? 0.028 : 0.022);
      z -= hunch * 0.45;

      pos.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  if (kind === 'head') {
    const geometry = new THREE.SphereGeometry(width * 0.54, 12, 9);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) * 0.91;
      let y = pos.getY(i) * 1.12;
      let z = pos.getZ(i) * 0.96;
      const yn = y / Math.max(0.05, width); // aprox -0.6 .. +0.6

      if (yn > 0.22) {
        // Abobada craniana arredondada
        x *= 0.96;
        z *= 1.02;
      } else if (yn > 0.04 && z > 0) {
        // Crista supraorbital (testa/supercilio saltado de cranio)
        z *= 1.12;
        x *= 0.98;
      } else if (yn > -0.10 && z > 0) {
        // Orbitas oculares fundas + zigomatico (maca do rosto) marcado
        if (Math.abs(x) > width * 0.16) {
          x *= 1.08; // osso zigomatico
        } else {
          z *= 0.90; // orbita ocular funda
        }
      } else if (yn <= -0.10) {
        // Bochechas fundas cadavericas e maxilar estreito
        x *= 0.72;
        if (z > 0) z *= 0.84;
        else z *= 0.86;
      }

      pos.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  if (kind === 'jaw') {
    const geometry = new THREE.CylinderGeometry(width * 0.34, width * 0.25, height, 8, 1);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i) * 1.22;
      if (z > 0) {
        x *= 0.82; // queixo mais fino na frente
      }
      pos.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  if (kind === 'limb') {
    // Membro com volume muscular no terco superior e afinamento tendinoso no pulso/tornozelo
    const geometry = new THREE.CylinderGeometry(width * 0.56, depth * 0.44, height, 8, 3);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      const yn = y / Math.max(0.05, height); // -0.5 base .. +0.5 topo
      const muscle = yn > 0.02 && yn < 0.34 ? 1.12 : yn < -0.25 ? 0.88 : 1.0;
      x *= muscle;
      z *= muscle * 1.04;
      if (z < 0 && yn > 0.0) z *= 1.08; // panturrilha / triceps
      pos.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  if (kind === 'foot') {
    // Base SphereGeometry (mantem geometry.type === 'SphereGeometry' para raycasts precisos nos pes!)
    // esculpida em formato real de bota/pe com sola reta, calcanhar e biqueira
    const geometry = new THREE.SphereGeometry(width, 8, 6);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) * 0.92;
      let y = pos.getY(i) * 0.58;
      let z = pos.getZ(i) * 1.75;
      if (y < -width * 0.22) {
        y = -width * 0.28; // sola plana apoiada no chao!
      }
      if (z > width * 0.35 && y > 0) {
        y *= 0.62; // peito do pe / biqueira mais baixa
        x *= 0.88;
      }
      if (z < -width * 0.45) {
        z = -width * 0.58; // calcanhar reto de bota
      }
      pos.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  return new THREE.BoxGeometry(width, height, depth);
}

// Grade A* 2D de alta resolucao centrada na cabana [-24..24] com passo 0.40m (121x121 celulas)
class CabinNavGrid {
  constructor() {
    this.minX = -24.0;
    this.minZ = -24.0;
    this.cellSize = 0.40;
    this.cols = 121;
    this.rows = 121;
    const total = this.cols * this.rows;
    this.costs = new Uint8Array(total); // 0 = bloqueado, 1 = livre, 9 = porta/janela fechada
    this._gScore = new Float32Array(total);
    this._parent = new Int32Array(total);
    this._closed = new Uint8Array(total);
    this._heapIdx = new Int32Array(total + 4);
    this._heapF = new Float32Array(total + 4);
  }

  worldToCell(x, z) {
    const cx = clamp(Math.round((x - this.minX) / this.cellSize), 0, this.cols - 1);
    const cz = clamp(Math.round((z - this.minZ) / this.cellSize), 0, this.rows - 1);
    return { cx, cz };
  }

  cellToWorld(cx, cz) {
    return {
      x: this.minX + cx * this.cellSize,
      z: this.minZ + cz * this.cellSize
    };
  }

  // Impede ensureWalkable de atravessar paredes divisórias ou externas da cabana
  sameWallPartition(ax, az, bx, bz) {
    const crossesX = (wallX, minZ, maxZ) =>
      (ax < wallX) !== (bx < wallX) &&
      Math.min(az, bz) <= maxZ + 0.05 &&
      Math.max(az, bz) >= minZ - 0.05;
    const crossesZ = (wallZ, minX, maxX) =>
      (az < wallZ) !== (bz < wallZ) &&
      Math.min(ax, bx) <= maxX + 0.05 &&
      Math.max(ax, bx) >= minX - 0.05;

    if (crossesX(-6.0, -5.0, 5.0) || crossesX(6.0, -5.0, 5.0)) return false;
    if (crossesZ(-5.0, -6.0, 6.0) || crossesZ(5.0, -6.0, 6.0)) return false;
    if (crossesZ(-0.2, -6.0, -1.2)) return false;
    if (crossesX(-1.2, -5.0, -0.2)) return false;
    if (crossesX(1.5, -5.0, -1.8)) return false;
    if (crossesZ(-1.8, -1.2, 1.5)) return false;
    return true;
  }

  carveSegment(ax, az, bx, bz, cost, steps = 6) {
    for (let t = 0; t <= steps; t++) {
      const u = t / steps;
      const px = lerp(ax, bx, u);
      const pz = lerp(az, bz, u);
      const { cx, cz } = this.worldToCell(px, pz);
      this.costs[cz * this.cols + cx] = cost;
    }
  }

  rebuild(collision, entryPoints = [], interiorPortals = []) {
    this.costs.fill(1);
    const invCell = 1 / this.cellSize;

    if (collision.boxes) {
      for (let i = 0; i < collision.boxes.length; i++) {
        const b = collision.boxes[i];
        if (b.active === false) continue;
        if (b.maxY <= 0.32 || b.minY >= 1.65) continue;
        const tag = String(b.tag || '');
        if (
          tag === 'door' ||
          tag.startsWith('window-') ||
          tag.startsWith('door-barricade-')
        ) {
          continue;
        }
        const cx0 = Math.max(0, Math.ceil((b.minX - 0.21 - this.minX) * invCell));
        const cx1 = Math.min(this.cols - 1, Math.floor((b.maxX + 0.21 - this.minX) * invCell));
        const cz0 = Math.max(0, Math.ceil((b.minZ - 0.21 - this.minZ) * invCell));
        const cz1 = Math.min(this.rows - 1, Math.floor((b.maxZ + 0.21 - this.minZ) * invCell));
        for (let cz = cz0; cz <= cz1; cz++) {
          const rowOff = cz * this.cols;
          for (let cx = cx0; cx <= cx1; cx++) {
            this.costs[rowOff + cx] = 0;
          }
        }
      }
    }

    if (collision.obbs) {
      for (let i = 0; i < collision.obbs.length; i++) {
        const o = collision.obbs[i];
        if (o.active === false) continue;
        if (o.maxY <= 0.32 || o.minY >= 1.65) continue;
        const isDoorLeaf = String(o.tag || '').startsWith('door-leaf-');
        const margin = isDoorLeaf ? 0.08 : 0.20;
        const rad = Math.hypot(o.hx + margin, o.hz + margin);
        const cx0 = Math.max(0, Math.ceil((o.cx - rad - this.minX) * invCell));
        const cx1 = Math.min(this.cols - 1, Math.floor((o.cx + rad - this.minX) * invCell));
        const cz0 = Math.max(0, Math.ceil((o.cz - rad - this.minZ) * invCell));
        const cz1 = Math.min(this.rows - 1, Math.floor((o.cz + rad - this.minZ) * invCell));
        for (let cz = cz0; cz <= cz1; cz++) {
          const wz = this.minZ + cz * this.cellSize;
          const rowOff = cz * this.cols;
          for (let cx = cx0; cx <= cx1; cx++) {
            const wx = this.minX + cx * this.cellSize;
            const rx = wx - o.cx;
            const rz = wz - o.cz;
            const lx = rx * o.cos - rz * o.sin;
            const lz = rx * o.sin + rz * o.cos;
            if (Math.abs(lx) <= o.hx + margin && Math.abs(lz) <= o.hz + margin) {
              this.costs[rowOff + cx] = 0;
            }
          }
        }
      }
    }

    if (collision.cylinders) {
      for (let i = 0; i < collision.cylinders.length; i++) {
        const c = collision.cylinders[i];
        if (c.active === false) continue;
        if (c.maxY <= 0.32 || c.minY >= 1.65) continue;
        const r = c.r + 0.20;
        const rSq = r * r;
        const cx0 = Math.max(0, Math.ceil((c.x - r - this.minX) * invCell));
        const cx1 = Math.min(this.cols - 1, Math.floor((c.x + r - this.minX) * invCell));
        const cz0 = Math.max(0, Math.ceil((c.z - r - this.minZ) * invCell));
        const cz1 = Math.min(this.rows - 1, Math.floor((c.z + r - this.minZ) * invCell));
        for (let cz = cz0; cz <= cz1; cz++) {
          const wz = this.minZ + cz * this.cellSize;
          const dz = wz - c.z;
          const rowOff = cz * this.cols;
          for (let cx = cx0; cx <= cx1; cx++) {
            const wx = this.minX + cx * this.cellSize;
            const dx = wx - c.x;
            if (dx * dx + dz * dz <= rSq) {
              this.costs[rowOff + cx] = 0;
            }
          }
        }
      }
    }

    const portalGridCost = (p) => {
      if (p.isPassable()) return 1;
      const planks = p.barricade ? p.barricade.planks.length : 0;
      if (p.kind === 'door' && p.door && p.door.isLocked) return 10 + planks;
      if (planks > 0) return 7 + planks;
      if (p.kind === 'window') return 5;
      return 3;
    };

    for (const ep of entryPoints) {
      const cost = portalGridCost(ep);
      if (ep.thresholdPos) {
        this.carveSegment(ep.outsidePos.x, ep.outsidePos.z, ep.thresholdPos.x, ep.thresholdPos.z, cost, 5);
        this.carveSegment(ep.thresholdPos.x, ep.thresholdPos.z, ep.insidePos.x, ep.insidePos.z, cost, 5);
      } else {
        this.carveSegment(ep.outsidePos.x, ep.outsidePos.z, ep.insidePos.x, ep.insidePos.z, cost, 8);
      }
    }

    for (const ip of interiorPortals) {
      const cost = portalGridCost(ip);
      this.carveSegment(ip.roomPos.x, ip.roomPos.z, ip.thresholdPos.x, ip.thresholdPos.z, cost, 5);
      if (ip.clearancePos) {
        this.carveSegment(ip.thresholdPos.x, ip.thresholdPos.z, ip.clearancePos.x, ip.clearancePos.z, cost, 4);
        this.carveSegment(ip.clearancePos.x, ip.clearancePos.z, ip.hallPos.x, ip.hallPos.z, cost, 4);
      } else {
        this.carveSegment(ip.thresholdPos.x, ip.thresholdPos.z, ip.hallPos.x, ip.hallPos.z, cost, 5);
      }
    }
  }

  findPath(startX, startZ, goalX, goalZ) {
    const s = this.worldToCell(startX, startZ);
    const g = this.worldToCell(goalX, goalZ);

    const ensureWalkable = (cell, origX, origZ) => {
      if (this.costs[cell.cz * this.cols + cell.cx] > 0) return cell;
      let bestCell = null;
      let bestDistSq = Infinity;
      for (let r = 1; r <= 4; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = clamp(cell.cx + dx, 0, this.cols - 1);
            const nz = clamp(cell.cz + dz, 0, this.rows - 1);
            if (this.costs[nz * this.cols + nx] === 0) continue;
            const w = this.cellToWorld(nx, nz);
            if (!this.sameWallPartition(origX, origZ, w.x, w.z)) continue;
            const dSq = (w.x - origX) * (w.x - origX) + (w.z - origZ) * (w.z - origZ);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestCell = { cx: nx, cz: nz };
            }
          }
        }
        if (bestCell) return bestCell;
      }
      for (let r = 1; r <= 4; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = clamp(cell.cx + dx, 0, this.cols - 1);
            const nz = clamp(cell.cz + dz, 0, this.rows - 1);
            if (this.costs[nz * this.cols + nx] > 0) return { cx: nx, cz: nz };
          }
        }
      }
      return cell;
    };

    const start = ensureWalkable(s, startX, startZ);
    const goal = ensureWalkable(g, goalX, goalZ);
    const startIdx = start.cz * this.cols + start.cx;
    const goalIdx = goal.cz * this.cols + goal.cx;
    if (startIdx === goalIdx) return [];

    const gScore = this._gScore;
    const parent = this._parent;
    const closed = this._closed;
    const heapIdx = this._heapIdx;
    const heapF = this._heapF;
    gScore.fill(1e9);
    parent.fill(-1);
    closed.fill(0);

    let heapSize = 0;
    const heapPush = (nodeIdx, fVal) => {
      let i = ++heapSize;
      while (i > 1) {
        const p = i >> 1;
        if (heapF[p] <= fVal) break;
        heapIdx[i] = heapIdx[p];
        heapF[i] = heapF[p];
        i = p;
      }
      heapIdx[i] = nodeIdx;
      heapF[i] = fVal;
    };
    const heapPop = () => {
      const top = heapIdx[1];
      const lastIdx = heapIdx[heapSize];
      const lastF = heapF[heapSize];
      heapSize--;
      if (heapSize > 0) {
        let i = 1;
        const half = heapSize >> 1;
        while (i <= half) {
          let c = i << 1;
          if (c < heapSize && heapF[c + 1] < heapF[c]) c++;
          if (lastF <= heapF[c]) break;
          heapIdx[i] = heapIdx[c];
          heapF[i] = heapF[c];
          i = c;
        }
        heapIdx[i] = lastIdx;
        heapF[i] = lastF;
      }
      return top;
    };

    gScore[startIdx] = 0;
    heapPush(startIdx, Math.hypot(goal.cx - start.cx, goal.cz - start.cz));

    const dirs = [
      [1, 0, 1.0],
      [-1, 0, 1.0],
      [0, 1, 1.0],
      [0, -1, 1.0],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414]
    ];

    let iterations = 0;
    let bestIdx = startIdx;
    let bestDist = 1e9;

    while (heapSize > 0 && iterations < 2800) {
      iterations++;
      const curr = heapPop();

      if (closed[curr]) continue;
      closed[curr] = 1;

      if (curr === goalIdx) {
        bestIdx = curr;
        break;
      }

      const cx = curr % this.cols;
      const cz = (curr / this.cols) | 0;
      const distToGoal = Math.hypot(goal.cx - cx, goal.cz - cz);
      if (distToGoal < bestDist) {
        bestDist = distToGoal;
        bestIdx = curr;
      }

      for (let d = 0; d < 8; d++) {
        const dx = dirs[d][0];
        const dz = dirs[d][1];
        const stepLen = dirs[d][2];
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= this.cols || nz < 0 || nz >= this.rows) continue;
        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;
        const cellCost = this.costs[nIdx];
        if (cellCost === 0) continue;

        if (dx !== 0 && dz !== 0) {
          if (this.costs[cz * this.cols + nx] === 0 || this.costs[nz * this.cols + cx] === 0) {
            continue;
          }
        }

        const tentativeG = gScore[curr] + stepLen * cellCost;
        if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          parent[nIdx] = curr;
          const h = Math.hypot(goal.cx - nx, goal.cz - nz);
          heapPush(nIdx, tentativeG + h);
        }
      }
    }

    const waypoints = [];
    let trace = bestIdx;
    while (trace !== -1 && trace !== startIdx && waypoints.length < 96) {
      const wx = trace % this.cols;
      const wz = (trace / this.cols) | 0;
      waypoints.push(this.cellToWorld(wx, wz));
      trace = parent[trace];
    }
    waypoints.reverse();

    // Poda waypoints que ficaram ATRÁS da posição exata da entidade (evita volta 180° em portas!)
    while (waypoints.length >= 2) {
      const w0 = waypoints[0];
      const w1 = waypoints[1];
      const segX = w1.x - w0.x;
      const segZ = w1.z - w0.z;
      const segLenSq = segX * segX + segZ * segZ;
      if (segLenSq < 0.0001) {
        waypoints.shift();
        continue;
      }
      const relX = startX - w0.x;
      const relZ = startZ - w0.z;
      const proj = (relX * segX + relZ * segZ) / segLenSq;
      const perp = Math.abs(relX * segZ - relZ * segX) / Math.sqrt(segLenSq);
      if (proj >= -0.02 && perp < 0.48) {
        waypoints.shift();
      } else {
        break;
      }
    }
    return waypoints;
  }
}

export class ZombieManager {
  constructor(scene, collision, cabin, environment, textures, settings) {
    this.scene = scene;
    this.collision = collision;
    this.cabin = cabin;
    this.environment = environment;
    this.textures = textures;
    this.settings = settings;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.projectileGroup = new THREE.Group();
    this.scene.add(this.projectileGroup);

    this.zombies = [];
    this.hitboxMeshes = [];
    this.spitProjectiles = [];
    this.nextZombieId = 1;

    this.navGrid = new CabinNavGrid();
    this.entryPoints = this.cabin.getCabinEntryPoints();
    this.interiorPortals = this.cabin.getInteriorDoorPortals
      ? this.cabin.getInteriorDoorPortals()
      : [];
    this.lastNavSignature = '';
    this.navRebuildTimer = 0;

    // Controle balanceado de ondas noturnas progressivas e horda da floresta (>12m a noite)
    this.waveNumber = 0;
    this.subWavesTriggeredInNight = 0;
    this.wasNight = false;
    this.nightSpawnTimer = 0;
    this.nightSpawnsRemaining = 0;
    this.ambientCheckTimer = 12.0;
    this.hordeActive = false;
    this.hordeCooldown = 0;
    this.hordeWarnTimer = 0;
    this.hordeWarnNotified = false;
    this.totalKills = 0;
    this.difficultyMult = { count: 1.0, hp: 1.0, dmg: 1.0, speed: 1.0 };

    // Callbacks para UI/Combate
    this.onWaveStart = null;
    this.onHordeWarning = null;
    this.onHordeTriggered = null;
    this.onScreamerAlert = null;
    this.onZombieKilled = null;
    this.onZombieLimbSevered = null;
    this.onBarricadeAttacked = null;

    this.sharedMaterials = this.buildSharedClassMaterials();
    this.navGrid.rebuild(this.collision, this.entryPoints, this.interiorPortals);
    this.lastNavSignature = this.cabin.getNavStateSignature
      ? this.cabin.getNavStateSignature()
      : '';
  }

  buildSharedClassMaterials() {
    if (ZombieManager._cachedClassMaterials) {
      return ZombieManager._cachedClassMaterials;
    }
    const mats = {};
    const classKeys = Object.keys(ZOMBIE_CLASSES);
    for (let k = 0; k < classKeys.length; k++) {
      const key = classKeys[k];
      const cfg = ZOMBIE_CLASSES[key];
      const isStalker = key === 'STALKER';
      const skinTex = createZombieTexture(cfg.skinColor, 101 + k, 'skin');
      const shirtTex = createZombieTexture(0xd2d2ce, 201 + k, 'cloth');
      const pantsTex = createZombieTexture(0xc8c8c4, 301 + k, 'cloth');

      mats[key] = {
        skin: new THREE.MeshStandardMaterial({
          map: skinTex,
          roughness: 0.86,
          flatShading: true,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        shirt: new THREE.MeshStandardMaterial({
          map: shirtTex,
          color: cfg.shirtColor,
          roughness: 0.92,
          flatShading: true,
          side: THREE.DoubleSide,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        pants: new THREE.MeshStandardMaterial({
          map: pantsTex,
          color: cfg.pantsColor,
          roughness: 0.94,
          flatShading: true,
          side: THREE.DoubleSide,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        dark: new THREE.MeshStandardMaterial({
          color: 0x1c1f1b,
          roughness: 0.96,
          flatShading: true
        }),
        boot: new THREE.MeshStandardMaterial({
          color: 0x262320,
          roughness: 0.88,
          flatShading: true
        }),
        teeth: new THREE.MeshStandardMaterial({
          color: 0xbcb699,
          roughness: 0.78,
          flatShading: true
        }),
        bone: new THREE.MeshStandardMaterial({
          color: 0xd6cfb8,
          roughness: 0.72,
          flatShading: true
        }),
        eye: new THREE.MeshBasicMaterial({
          color: cfg.eyeColor
        }),
        wound: new THREE.MeshStandardMaterial({
          color: key === 'SPITTER' ? 0x57eb38 : 0x72110e,
          emissive: key === 'SPITTER' ? 0x267514 : 0x1e0303,
          emissiveIntensity: key === 'SPITTER' ? 0.78 : 0.22,
          roughness: 0.52,
          flatShading: true
        })
      };
    }
    ZombieManager._cachedClassMaterials = mats;
    return mats;
  }

  createZombieMesh(classKey, zombieId) {
    const cfg = ZOMBIE_CLASSES[classKey];
    const baseMats = this.sharedMaterials[classKey];
    const skinMat = classKey === 'STALKER' ? baseMats.skin.clone() : baseMats.skin;
    const shirtMat = classKey === 'STALKER' ? baseMats.shirt.clone() : baseMats.shirt;
    const pantsMat = classKey === 'STALKER' ? baseMats.pants.clone() : baseMats.pants;

    const root = new THREE.Group();
    const bodyRig = new THREE.Group();
    root.add(bodyRig);

    const hitboxes = [];
    const tagHitbox = (mesh, zone, subZone = zone) => {
      mesh.userData.zombieId = zombieId;
      mesh.userData.hitZone = zone;
      mesh.userData.subZone = subZone;
      hitboxes.push(mesh);
      return mesh;
    };

    const markGore = (obj) => {
      obj.userData.goreDecoration = true;
      obj.visible = this.settings.gore !== false;
      return obj;
    };

    const isCrawler = classKey === 'CRAWLER';
    const isBrute = classKey === 'BRUTE';
    const isScreamer = classKey === 'SCREAMER';
    const isSpitter = classKey === 'SPITTER';

    // 1. TRONCO ANATOMICO ESCULPIDO + COLUNA + PELVE
    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = isCrawler ? 0.22 : 0.92;
    bodyRig.add(torsoPivot);

    const chestW = isBrute ? 0.56 : isScreamer ? 0.35 : 0.40;
    const chestH = isBrute ? 0.62 : 0.54;
    const chestD = isBrute ? 0.34 : isScreamer ? 0.20 : 0.24;

    const torsoMesh = tagHitbox(
      new THREE.Mesh(shapedZombieGeometry('torso', chestW, chestH, chestD, classKey), shirtMat),
      'body',
      'torso'
    );
    torsoMesh.position.y = chestH * 0.42;
    torsoPivot.add(torsoMesh);

    // Pelve / quadril encaixando sem vao com as coxas
    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(chestW * 0.37, chestW * 0.34, 0.16, 8).scale(1, 1, 0.68),
      pantsMat
    );
    pelvis.position.y = -0.01;
    torsoPivot.add(pelvis);

    // Cinto gasto / cós da calca
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(chestW * 0.38, chestW * 0.38, 0.038, 8).scale(1, 1, 0.70),
      baseMats.boot
    );
    belt.position.y = 0.06;
    torsoPivot.add(belt);

    // Pescoco tendinoso inclinado para a frente (postura cadaverica)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.082, 0.13, 7), skinMat);
    neck.position.set(0, chestH * 0.87, 0.018);
    neck.rotation.x = 0.22;
    torsoPivot.add(neck);

    // Gola rasgada envolvendo o pescoco (sem planos flutuando longe do peito!)
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.155, 0.075, 8, 1, true).scale(1.08, 1, 0.85),
      shirtMat
    );
    collar.position.set(0, chestH * 0.80, 0.01);
    torsoPivot.add(collar);

    // Farpas irregulares de camisa rasgada rentes a cintura (ShapeGeometry exigida em testes e visualmente colada ao corpo)
    const hemShape = new THREE.Shape();
    const hw = chestW * 0.36;
    hemShape.moveTo(-hw, 0.04);
    hemShape.lineTo(hw, 0.04);
    hemShape.lineTo(hw * 0.92, -0.055 - (zombieId % 3) * 0.014);
    hemShape.lineTo(hw * 0.42, -0.015);
    hemShape.lineTo(hw * 0.08, -0.085);
    hemShape.lineTo(-hw * 0.30, -0.022);
    hemShape.lineTo(-hw * 0.74, -0.078);
    hemShape.lineTo(-hw, -0.025);
    hemShape.closePath();

    const hemFront = new THREE.Mesh(new THREE.ShapeGeometry(hemShape), shirtMat);
    hemFront.position.set(0, 0.09, chestD * 0.39);
    hemFront.rotation.x = 0.08;
    torsoPivot.add(hemFront);

    // Vertebras dorsais saltadas nas costas dos zumbis esqualidos
    if (!isBrute && !isSpitter) {
      for (let v = 0; v < 4; v++) {
        const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), skinMat);
        knob.position.set(0, chestH * (0.34 + v * 0.13), -chestD * 0.49);
        torsoPivot.add(knob);
      }
    }

    // Costelas expostas / ferimento visceral toracico embutido rente ao esterno (respeita gore toggle!)
    if (classKey === 'WALKER' || classKey === 'RUNNER' || isScreamer) {
      const woundPatch = markGore(new THREE.Group());
      const wx = isScreamer ? 0 : zombieId % 2 === 0 ? 0.042 : -0.042;
      const wz = chestD * 0.40;
      const cavity = new THREE.Mesh(
        new THREE.SphereGeometry(0.064, 7, 5).scale(1.05, 1.25, 0.16),
        baseMats.wound
      );
      cavity.position.set(wx, chestH * 0.43, wz);
      woundPatch.add(cavity);
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.012, 0.012), baseMats.bone);
        rib.position.set(wx, chestH * 0.47 - r * 0.030, wz + 0.010);
        rib.rotation.z = (zombieId % 2 === 0 ? -1 : 1) * 0.12;
        woundPatch.add(rib);
      }
      torsoPivot.add(woundPatch);
    }

    // Assinaturas anatomicas exclusivas de cada classe
    if (isBrute) {
      // Trapezio mutante assimetrico + peitorais definidos + laceracao muscular embutida com clavicula exposta
      const trapL = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 6).scale(1.12, 0.68, 0.88),
        skinMat
      );
      trapL.position.set(-0.13, chestH * 0.84, -0.02);
      const trapR = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 8, 6).scale(1.18, 0.78, 0.94),
        skinMat
      );
      trapR.position.set(0.14, chestH * 0.87, -0.01);
      torsoPivot.add(trapL, trapR);

      for (const px of [-0.105, 0.105]) {
        const pec = new THREE.Mesh(
          new THREE.SphereGeometry(0.125, 8, 6).scale(1.08, 0.76, 0.48),
          shirtMat
        );
        pec.position.set(px, chestH * 0.64, chestD * 0.36);
        torsoPivot.add(pec);
      }

      const bruteTrauma = markGore(new THREE.Group());
      const gash = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 7, 5).scale(1.15, 0.75, 0.18),
        baseMats.wound
      );
      gash.position.set(0.11, chestH * 0.66, chestD * 0.44);
      gash.rotation.z = -0.35;
      const brokenRib = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.016), baseMats.bone);
      brokenRib.position.set(0.11, chestH * 0.67, chestD * 0.46);
      brokenRib.rotation.z = -0.30;
      bruteTrauma.add(gash, brokenRib);
      torsoPivot.add(bruteTrauma);

      // Correia/suspensorio industrial cruzado por fora do torax
      const crossBelt = new THREE.Mesh(
        new THREE.CylinderGeometry(chestW * 0.47, chestW * 0.44, 0.055, 10, 1, true).scale(1, 1, 0.74),
        baseMats.boot
      );
      crossBelt.position.set(0, chestH * 0.45, 0);
      crossBelt.rotation.z = 0.48;
      torsoPivot.add(crossBelt);
    } else if (isSpitter) {
      // Papo caustico organico sob o queixo + cacho de pustulas acidas assimetricas nas costas/pescoco
      const throatSac = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 8, 6).scale(1.05, 0.88, 0.78),
        baseMats.wound
      );
      throatSac.position.set(0.025, chestH * 0.81, chestD * 0.38);
      torsoPivot.add(throatSac);

      for (const [px, py, pz, r] of [
        [0.11, 0.40, -0.13, 0.076],
        [-0.09, 0.28, -0.12, 0.064],
        [0.065, 0.66, 0.095, 0.042],
        [-0.08, 0.56, 0.09, 0.036],
        [-0.11, 0.46, -0.09, 0.058],
        [0.01, 0.48, -0.14, 0.072]
      ]) {
        const sac = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), baseMats.wound);
        sac.position.set(px, py, pz);
        torsoPivot.add(sac);
      }
    } else if (classKey === 'STALKER') {
      // Gola alta rasgada envolvendo o pescoco do Espreitador
      const cowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.175, 0.14, 8, 1, true),
        shirtMat
      );
      cowl.position.set(0, chestH * 0.86, -0.01);
      torsoPivot.add(cowl);
    }

    // 2. CABECA ESCULPIDA (CRANIO CADAVERICO + ORBITAS FUNDAS + MANDIBULA ARTICULADA)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, chestH * 0.90, 0.03);
    torsoPivot.add(headPivot);

    const headSize = isBrute ? 0.29 : isScreamer ? 0.245 : 0.255;

    // Base cervical / laringe anatomica na juncao do pescoco (abaixo da mandibula)
    const throatBase = new THREE.Mesh(
      new THREE.SphereGeometry(headSize * 0.22, 7, 5),
      skinMat
    );
    throatBase.scale.set(0.92, 0.72, 0.88);
    throatBase.position.set(0, 0.012, 0.005);
    headPivot.add(throatBase);

    const craniumGroup = new THREE.Group();
    headPivot.add(craniumGroup);

    const headMesh = tagHitbox(
      new THREE.Mesh(shapedZombieGeometry('head', headSize, headSize, headSize, classKey), skinMat),
      'head',
      'head'
    );
    headMesh.position.y = headSize * 0.52;
    craniumGroup.add(headMesh);

    // Variacao individual de couro cabeludo / mechas sujas / bandagem (com folga real p/ ZERO Z-fighting!)
    if (classKey === 'STALKER') {
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(headSize * 0.56, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(0.91, 1.12, 1.02),
        shirtMat
      );
      hood.position.set(0, headSize * 0.56, -0.014);
      hood.rotation.x = -0.22;
      craniumGroup.add(hood);
    } else if (zombieId % 4 === 1 && !isBrute) {
      // Bandagem suja enrolada na testa
      const headWrap = new THREE.Mesh(
        new THREE.CylinderGeometry(headSize * 0.51, headSize * 0.50, 0.058, 9).scale(0.94, 1, 0.98),
        baseMats.bone
      );
      headWrap.position.set(0, headSize * 0.68, 0.005);
      headWrap.rotation.z = 0.11;
      craniumGroup.add(headWrap);
    } else if (zombieId % 3 !== 0 && !isScreamer) {
      // Fiapos/tufos irregulares na nuca e topo sem interceptar a testa
      const scalp = new THREE.Mesh(
        new THREE.SphereGeometry(headSize * 0.578, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.40).scale(0.96, 1.07, 1.01),
        baseMats.dark
      );
      scalp.position.set(0, headSize * 0.605, -0.022);
      scalp.rotation.x = -0.32;
      scalp.rotation.z = ((zombieId % 3) - 1) * 0.07;
      craniumGroup.add(scalp);
    }

    // Orbitas oculares profundas + globos oculares pequenos e assustadores (dentro de craniumGroup p/ explodir junto com o cranio!)
    const eyeballs = [];
    for (const side of [-1, 1]) {
      const ex = side * headSize * 0.21;
      const socket = new THREE.Mesh(
        new THREE.SphereGeometry(headSize * 0.145, 7, 5).scale(1.05, 0.78, 0.45),
        baseMats.dark
      );
      socket.position.set(ex, headSize * 0.56, headSize * 0.43);
      craniumGroup.add(socket);

      // Um olho pode estar caido/menor para assimetria macabra
      const eyeRadius = side === 1 && zombieId % 3 === 0 ? 0.013 : 0.016;
      const eyeball = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 6, 5), baseMats.eye);
      eyeball.position.set(ex, headSize * 0.56, headSize * 0.455);
      craniumGroup.add(eyeball);
      eyeballs.push(eyeball);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(headSize * 0.28, 0.018, 0.024),
        skinMat
      );
      brow.position.set(ex, headSize * 0.66, headSize * 0.455);
      brow.rotation.z = side * (classKey === 'RUNNER' || isBrute ? -0.22 : 0.12);
      craniumGroup.add(brow);

      const ear = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 6, 4).scale(0.42, 1.25, 0.72),
        skinMat
      );
      ear.position.set(side * headSize * 0.48, headSize * 0.50, -0.01);
      craniumGroup.add(ear);
    }

    // Osso nasal quebrado / cavidade nasal cadaverica + arcada dentaria superior (todos no craniumGroup!)
    const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.058, 4), skinMat);
    noseBridge.rotation.x = 0.48;
    noseBridge.rotation.z = ((zombieId % 3) - 1) * 0.09;
    noseBridge.position.set(0, headSize * 0.45, headSize * 0.485);
    craniumGroup.add(noseBridge);

    const nasalCavity = new THREE.Mesh(
      new THREE.ConeGeometry(0.016, 0.028, 4),
      baseMats.dark
    );
    nasalCavity.position.set(0, headSize * 0.39, headSize * 0.475);
    craniumGroup.add(nasalCavity);

    // Cavidade bucal escura + arcada dentaria superior irregular
    const mouthCavity = new THREE.Mesh(
      new THREE.SphereGeometry(headSize * 0.24, 7, 5).scale(0.95, 0.55, 0.48),
      baseMats.dark
    );
    mouthCavity.position.set(0, headSize * 0.20, headSize * 0.38);
    craniumGroup.add(mouthCavity);

    for (let tIdx = -2; tIdx <= 2; tIdx++) {
      const tooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.0065, 0.018, 4),
        baseMats.teeth
      );
      tooth.rotation.x = Math.PI;
      tooth.position.set(tIdx * 0.015, headSize * 0.245, headSize * 0.43 - Math.abs(tIdx) * 0.005);
      craniumGroup.add(tooth);
    }

    // Mandibula inferior esculpida articulada + dentes inferiores
    const jawMesh = new THREE.Group();
    jawMesh.position.set(0, isScreamer ? -0.018 : 0.02, 0.02);
    const jawBone = new THREE.Mesh(
      shapedZombieGeometry('jaw', headSize, isScreamer ? 0.095 : 0.072, headSize),
      isSpitter ? baseMats.wound : skinMat
    );
    jawBone.position.set(0, headSize * 0.09, headSize * 0.14);
    jawMesh.add(jawBone);

    for (let tIdx = -2; tIdx <= 2; tIdx++) {
      if ((tIdx + zombieId) % 4 === 0) continue; // falha de dente podre!
      const bTooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.006, 0.016, 4),
        baseMats.teeth
      );
      bTooth.position.set(tIdx * 0.014, headSize * 0.14, headSize * 0.39 - Math.abs(tIdx) * 0.005);
      jawMesh.add(bTooth);
    }
    headPivot.add(jawMesh);

    // 3. BRACOS ARTICULADOS (OMBRO -> BRACO -> COTOVELO -> ANTEBRACO -> MAO COM GARRAS CURVADAS)
    const armLen = isBrute ? 0.68 : isScreamer ? 0.62 : 0.58;
    const armThick = isBrute ? 0.16 : isScreamer ? 0.098 : 0.115;

    const leftArmPivot = new THREE.Group();
    const rightArmPivot = new THREE.Group();
    leftArmPivot.position.set(-(chestW * 0.48 + armThick * 0.42), chestH * 0.78, 0);
    rightArmPivot.position.set(chestW * 0.48 + armThick * 0.42, chestH * 0.78, 0);
    torsoPivot.add(leftArmPivot, rightArmPivot);

    const elbows = [];
    for (const [arm, zone, side] of [
      [leftArmPivot, 'leftArm', -1],
      [rightArmPivot, 'rightArm', 1]
    ]) {
      const upperLen = armLen * 0.48;
      const lowerLen = armLen * 0.47;
      const prefix = side < 0 ? 'left' : 'right';

      const deltoid = new THREE.Mesh(
        new THREE.SphereGeometry(armThick * 0.66, 8, 6).scale(0.95, 1.08, 0.95),
        shirtMat
      );
      arm.add(deltoid);

      const upper = tagHitbox(
        new THREE.Mesh(shapedZombieGeometry('limb', armThick, upperLen, armThick, classKey), shirtMat),
        zone,
        `${prefix}UpperArm`
      );
      upper.position.y = -upperLen * 0.5;
      arm.add(upper);

      // Manga rasgada no meio do braco
      const sleeveCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(armThick * 0.56, armThick * 0.62, 0.055, 7, 1, true),
        shirtMat
      );
      sleeveCuff.position.y = -upperLen * 0.78;
      sleeveCuff.rotation.z = side * 0.12;
      arm.add(sleeveCuff);

      const elbow = new THREE.Group();
      elbow.position.y = -upperLen;
      arm.add(elbow);
      elbows.push(elbow);

      const joint = new THREE.Mesh(new THREE.SphereGeometry(armThick * 0.44, 7, 5), skinMat);
      elbow.add(joint);

      const forearm = tagHitbox(
        new THREE.Mesh(
          shapedZombieGeometry('limb', armThick * 0.86, lowerLen, armThick * 0.74, classKey),
          skinMat
        ),
        zone,
        `${prefix}Forearm`
      );
      forearm.position.y = -lowerLen * 0.5;
      elbow.add(forearm);

      // Palma da mao + polegar + 4 dedos curvados em garra (fim dos "garfos" retos!)
      const handGroup = new THREE.Group();
      handGroup.position.y = -lowerLen;
      elbow.add(handGroup);

      const palm = tagHitbox(
        new THREE.Mesh(
          new THREE.SphereGeometry(armThick * 0.44, 7, 5).scale(0.86, 1.05, 0.48),
          skinMat
        ),
        zone,
        `${prefix}Hand`
      );
      palm.position.y = -armThick * 0.18;
      handGroup.add(palm);

      const thumb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.006, armThick * 0.36, 5),
        skinMat
      );
      thumb.position.set(-side * armThick * 0.34, -armThick * 0.24, 0.018);
      thumb.rotation.set(0.35, 0, side * 0.58);
      handGroup.add(thumb);

      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * armThick * 0.19;
        const fLen = armThick * (f === 1 || f === 2 ? 0.42 : 0.35);
        const knuckle = new THREE.Group();
        knuckle.position.set(fx, -armThick * 0.44, 0.006);
        knuckle.rotation.x = 0.52 + (f % 2) * 0.14;
        knuckle.rotation.z = (f - 1.5) * 0.06;

        const phalanx1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0075, 0.006, fLen * 0.58, 5),
          skinMat
        );
        phalanx1.position.y = -fLen * 0.29;
        knuckle.add(phalanx1);

        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.006, fLen * 0.48, 5),
          baseMats.dark
        );
        tip.position.set(0, -fLen * 0.72, 0.010);
        tip.rotation.x = Math.PI + 0.55;
        knuckle.add(tip);

        handGroup.add(knuckle);
      }
    }

    // 4. PERNAS ARTICULADAS (COXA -> JOELHO -> PANTURRILHA -> BOTA ESCULPIDA)
    const leftLegPivot = new THREE.Group();
    const rightLegPivot = new THREE.Group();
    const knees = [];
    bodyRig.add(leftLegPivot, rightLegPivot);

    if (isCrawler) {
      torsoPivot.rotation.x = Math.PI * 0.44;
      headPivot.rotation.x = -Math.PI * 0.36;
      leftLegPivot.position.set(-0.11, 0.16, -0.18);
      rightLegPivot.position.set(0.11, 0.16, -0.18);

      for (const [legPiv, sSide] of [
        [leftLegPivot, -1],
        [rightLegPivot, 1]
      ]) {
        const raggedThigh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.072, 0.052, 0.24, 7),
          pantsMat
        );
        raggedThigh.rotation.x = Math.PI * 0.48;
        raggedThigh.position.z = -0.10;
        legPiv.add(raggedThigh);

        const stumpGore = markGore(new THREE.Group());
        const flesh = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), baseMats.wound);
        flesh.position.set(0, -0.01, -0.22);
        const boneTip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.07, 6), baseMats.bone);
        boneTip.rotation.x = Math.PI * 0.48;
        boneTip.position.set(sSide * 0.005, -0.015, -0.255);
        stumpGore.add(flesh, boneTip);
        legPiv.add(stumpGore);
      }
    } else {
      const legLen = 0.88;
      const legW = isBrute ? 0.19 : 0.14;
      leftLegPivot.position.set(-chestW * 0.24, 0.88, 0);
      rightLegPivot.position.set(chestW * 0.24, 0.88, 0);

      for (const [leg, zone, side] of [
        [leftLegPivot, 'leftLeg', -1],
        [rightLegPivot, 'rightLeg', 1]
      ]) {
        const upperLen = legLen * 0.50;
        const lowerLen = legLen * 0.47;
        const prefix = side < 0 ? 'left' : 'right';

        const hipCap = new THREE.Mesh(new THREE.SphereGeometry(legW * 0.56, 7, 5), pantsMat);
        leg.add(hipCap);

        const thigh = tagHitbox(
          new THREE.Mesh(shapedZombieGeometry('limb', legW * 1.12, upperLen, legW * 0.92, classKey), pantsMat),
          zone,
          `${prefix}Thigh`
        );
        thigh.position.y = -upperLen * 0.5;
        leg.add(thigh);

        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        leg.add(knee);
        knees.push(knee);

        const kneecap = new THREE.Mesh(
          new THREE.SphereGeometry(legW * 0.45, 7, 5).scale(0.95, 0.9, 1.05),
          zombieId % 2 === 0 && side > 0 ? skinMat : pantsMat
        );
        knee.add(kneecap);

        const shin = tagHitbox(
          new THREE.Mesh(shapedZombieGeometry('limb', legW * 0.90, lowerLen, legW * 0.72, classKey), pantsMat),
          zone,
          `${prefix}Shin`
        );
        shin.position.y = -lowerLen * 0.5;
        knee.add(shin);

        // Barra desfiada da calca acima do tornozelo
        const pantCuff = new THREE.Mesh(
          new THREE.CylinderGeometry(legW * 0.44, legW * 0.50, 0.055, 7, 1, true),
          pantsMat
        );
        pantCuff.position.y = -lowerLen * 0.84;
        knee.add(pantCuff);

        // Bota / pe esculpido com sola plana (mantem SphereGeometry p/ deteccao independente de tiro no pe!)
        const foot = tagHitbox(
          new THREE.Mesh(
            shapedZombieGeometry('foot', legW * 0.54, legW * 0.45, legW * 0.95, classKey),
            isScreamer ? skinMat : baseMats.boot
          ),
          zone,
          `${prefix}Foot`
        );
        foot.position.set(0, -lowerLen + 0.028, 0.048);
        knee.add(foot);
      }
    }

    root.scale.setScalar(cfg.scale);

    return {
      root,
      bodyRig,
      torsoPivot,
      headPivot,
      craniumGroup,
      eyeballs,
      headMesh,
      jawMesh,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      elbows,
      knees,
      hitboxes,
      liveStumps: [],
      stalkerMaterials: classKey === 'STALKER' ? [skinMat, shirtMat, pantsMat] : null
    };
  }

  spawnZombie(classKey, position, opts = {}) {
    // Regra estrita: NENHUM zumbi nasce durante o DIA (apenas a noite ou replicacao de rede valida)
    if ((!opts.networkId && !this.isEnvironmentNight()) || this.zombies.length >= CONFIG.MAX_ACTIVE_ZOMBIES) {
      return null;
    }
    const cfg = ZOMBIE_CLASSES[classKey] || ZOMBIE_CLASSES.WALKER;
    const id = opts.networkId || this.nextZombieId++;
    if (opts.networkId) this.nextZombieId = Math.max(this.nextZombieId, id + 1);
    const rig = this.createZombieMesh(cfg.id, id);

    const groundY = this.collision.getSupportHeight(position.x, position.z, position.y || 0);
    rig.root.position.set(position.x, groundY, position.z);
    this.group.add(rig.root);

    for (const hb of rig.hitboxes) {
      this.hitboxMeshes.push(hb);
    }

    const hpScale = (opts.hpMult || 1.0) * (opts.networkId ? 1.0 : this.difficultyMult.hp);
    const zombie = {
      id,
      classKey: cfg.id,
      cfg,
      rig,
      position: rig.root.position,
      velocityY: 0,
      knockVelX: 0,
      knockVelZ: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: cfg.maxHp * hpScale,
      maxHp: cfg.maxHp * hpScale,
      state: opts.forceChase ? 'CHASE' : 'WANDER',
      animTime: Math.random() * 10,
      animSeed: (id * 1.6180339) % (Math.PI * 2),
      attackTimer: 0,
      spitTimer: 1.2 + Math.random() * 1.5,
      screamCooldown: opts.readyToScream !== false ? 0 : cfg.screamCooldown,
      screamCastTimer: 0,
      staggerTimer: 0,
      trapTimer: 0,
      path: [],
      pathTimer: Math.random() * 0.4,
      wanderTarget: new THREE.Vector3(
        position.x + (Math.random() - 0.5) * 14,
        0,
        position.z + (Math.random() - 0.5) * 14
      ),
      wanderTimer: 2 + Math.random() * 4,
      investigatePos: null,
      targetEntry: null,
      insideCabinState: null,
      activePortalTransit: null,
      portalCooldown: 0,
      inDoorwayTransit: false,
      lastTargetPt: null,
      stuckTimer: 0,
      legDamage: { leftLeg: 0, rightLeg: 0 },
      armDamage: { leftArm: 0, rightArm: 0 },
      severedLive: { leftLeg: false, rightLeg: false, leftArm: false, rightArm: false },
      forcedCrawler: false,
      crawlTransition: 0,
      hitReaction: null
    };

    this.zombies.push(zombie);
    return zombie;
  }

  setDifficultyMultipliers({ waveCountMult = 1, zombieHpMult = 1, zombieDmgMult = 1, zombieSpeedMult = 1 } = {}) {
    this.difficultyMult = {
      count: waveCountMult,
      hp: zombieHpMult,
      dmg: zombieDmgMult,
      speed: zombieSpeedMult
    };
  }

  // Balanceamento progressivo de classes por onda:
  // Onda 1: apenas Andarilhos (82%) e alguns Rastejantes (18%) — sem Corredores/Cuspidores/Brutamontes logo de cara!
  // Onda 2: introduz Corredores moderados
  // Onda 3: introduz Cuspidor e Espreitador
  // Onda 4+: introduz Gritador e Chefe Brutamontes!
  pickWaveClass(waveNum) {
    const r = Math.random();
    if (waveNum <= 1) {
      return r < 0.82 ? 'WALKER' : 'CRAWLER';
    }
    if (waveNum === 2) {
      if (r < 0.62) return 'WALKER';
      if (r < 0.82) return 'CRAWLER';
      return 'RUNNER';
    }
    if (waveNum === 3) {
      if (r < 0.46) return 'WALKER';
      if (r < 0.68) return 'RUNNER';
      if (r < 0.82) return 'CRAWLER';
      if (r < 0.92) return 'SPITTER';
      return 'STALKER';
    }
    if (r < 0.32) return 'WALKER';
    if (r < 0.54) return 'RUNNER';
    if (r < 0.67) return 'CRAWLER';
    if (r < 0.79) return 'SPITTER';
    if (r < 0.87) return 'SCREAMER';
    if (r < 0.94) return 'STALKER';
    return 'BRUTE';
  }

  getMaxConcurrentForWave(waveNum) {
    if (waveNum <= 1) return Math.max(4, Math.round(5 * this.difficultyMult.count));
    if (waveNum === 2) return Math.round(8 * this.difficultyMult.count);
    if (waveNum === 3) return Math.round(11 * this.difficultyMult.count);
    return Math.min(CONFIG.MAX_ACTIVE_ZOMBIES, Math.round((10 + waveNum * 3) * this.difficultyMult.count));
  }

  shoveZombies(origin, forward, range = 2.25, forceMult = 1.0) {
    let pushedCount = 0;
    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      const dx = z.position.x - origin.x;
      const dz = z.position.z - origin.z;
      const dy = Math.abs(z.position.y - origin.y);
      const dist = Math.hypot(dx, dz);
      if (dist > range || dy > 1.65) continue;

      const dot = dist > 0.05 ? (dx / dist) * forward.x + (dz / dist) * forward.z : 1.0;
      if (dot < 0.22 && dist > 0.85) continue;

      const dir = dist > 0.05 ? new THREE.Vector3(dx / dist, 0, dz / dist) : forward.clone().setY(0).normalize();
      // Separacao imediata minima apenas para descolar capsulas sobrepostas (~0.44m) + velocidade fisica amortecida sem teletransporte
      const contactClear = (z.classKey === 'BRUTE' ? 0.18 : 0.45) * Math.min(1.15, forceMult);
      z.position.x += dir.x * contactClear;
      z.position.z += dir.z * contactClear;
      this.collision.resolveHorizontal(z.position, z.cfg.radius, z.position.y, z.forcedCrawler ? 0.58 : z.cfg.height);

      const shoveSpeed = (z.classKey === 'BRUTE' ? 1.85 : 4.35) * forceMult;
      z.knockVelX = dir.x * shoveSpeed;
      z.knockVelZ = dir.z * shoveSpeed;

      z.staggerTimer = Math.max(z.staggerTimer, (z.classKey === 'BRUTE' ? 0.38 : 0.95) * forceMult);
      z.hitReaction = { zone: 'body', subZone: 'torso', time: 0.38, maxTime: 0.38 };
      if (z.state !== 'TRAPPED') z.state = 'CHASE';
      pushedCount++;
    }
    return pushedCount;
  }

  findSafeSpawnAround(centerPos, minDist, maxDist) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const sx = clamp(centerPos.x + Math.cos(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      const sz = clamp(centerPos.z + Math.sin(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      if (Math.abs(sx) < 7.8 && Math.abs(sz) < 6.8) continue;
      return new THREE.Vector3(sx, 0, sz);
    }
    return new THREE.Vector3(0, 0, 26);
  }

  notifyNoise(sourcePos, radius, _kind = 'generic') {
    const weatherEv = this.environment?.activeEvent;
    const tornadoTouch = this.environment?.tornado?.phase === 'TOUCHDOWN';
    const weatherDamp = tornadoTouch ? 0.55 : weatherEv === 'STORM' || weatherEv === 'HEAVY_RAIN' ? 0.76 : 1.0;
    const effRadius = radius * weatherDamp;

    for (const z of this.zombies) {
      if (z.hp <= 0 || z.state === 'TRAPPED') continue;
      const d = Math.hypot(z.position.x - sourcePos.x, z.position.z - sourcePos.z);
      if (d <= effRadius) {
        if (d <= effRadius * 0.58) {
          z.state = 'CHASE';
        } else if (z.state === 'IDLE' || z.state === 'WANDER') {
          z.state = 'INVESTIGATE';
          z.investigatePos = sourcePos.clone();
        }
      }
    }
  }

  // Amputacao em tempo real SOMENTE no membro especifico que sofreu trauma pesado em combate!
  severLiveLimb(z, zone, knockDir = null) {
    if (this.settings.gore === false || z.severedLive[zone]) return false;
    const rig = z.rig;
    const baseMats = this.sharedMaterials[z.classKey];
    let subPart = null;
    let parentPart = null;
    let isLeg = false;

    if (zone === 'leftLeg' && rig.knees[0] && z.classKey !== 'CRAWLER') {
      subPart = rig.knees[0];
      parentPart = rig.leftLegPivot;
      isLeg = true;
    } else if (zone === 'rightLeg' && rig.knees[1] && z.classKey !== 'CRAWLER') {
      subPart = rig.knees[1];
      parentPart = rig.rightLegPivot;
      isLeg = true;
    } else if (zone === 'leftArm' && rig.elbows[0]) {
      subPart = rig.elbows[0];
      parentPart = rig.leftArmPivot;
    } else if (zone === 'rightArm' && rig.elbows[1]) {
      subPart = rig.elbows[1];
      parentPart = rig.rightArmPivot;
    }

    if (!subPart || !parentPart) return false;

    z.severedLive[zone] = true;
    subPart.updateWorldMatrix(true, true);
    const partWorldPos = subPart.getWorldPosition(new THREE.Vector3());
    const partQuat = subPart.getWorldQuaternion(new THREE.Quaternion());

    // Desativa hitboxes da parte amputada para que tiros futuros passem no vazio!
    const removedHitboxes = [];
    subPart.traverse((obj) => {
      if (obj.userData && obj.userData.zombieId === z.id) {
        const idx = this.hitboxMeshes.indexOf(obj);
        if (idx !== -1) {
          this.hitboxMeshes.splice(idx, 1);
          removedHitboxes.push(obj);
        }
      }
    });
    subPart.visible = false;

    // Coto anatomico com musculo dilacerado e osso quebrado exposto
    const stumpGroup = new THREE.Group();
    stumpGroup.position.copy(subPart.position);
    stumpGroup.userData.goreDecoration = true;

    const fleshCollar = new THREE.Mesh(
      new THREE.SphereGeometry(isLeg ? 0.064 : 0.050, 7, 5).scale(1, 0.55, 1),
      baseMats.wound
    );
    const boneCore = new THREE.Mesh(
      new THREE.CylinderGeometry(isLeg ? 0.020 : 0.015, isLeg ? 0.017 : 0.013, 0.075, 6),
      baseMats.bone
    );
    boneCore.position.y = -0.032;
    stumpGroup.add(fleshCollar, boneCore);
    parentPart.add(stumpGroup);

    rig.liveStumps.push({ zone, subPart, parentPart, stumpGroup, removedHitboxes });

    // Se perdeu uma perna/pe, o zumbi desaba no chao e passa a RASTEJAR sangrando!
    if (isLeg) {
      z.forcedCrawler = true;
      z.staggerTimer = Math.max(z.staggerTimer, 0.45);
    }

    if (this.onZombieLimbSevered) {
      this.onZombieLimbSevered(z, {
        zone,
        isLeg,
        subPart,
        stumpGroup,
        worldPos: partWorldPos,
        worldQuat: partQuat,
        knockDir: knockDir || new THREE.Vector3(0, 0, 1)
      });
    }
    return true;
  }

  restoreLiveSeveredLimbs(z) {
    for (const entry of z.rig.liveStumps) {
      entry.subPart.visible = true;
      if (entry.stumpGroup.parent) entry.stumpGroup.parent.remove(entry.stumpGroup);
      entry.stumpGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      if (z.hp > 0) {
        for (const hb of entry.removedHitboxes) {
          if (!this.hitboxMeshes.includes(hb)) this.hitboxMeshes.push(hb);
        }
      }
      z.severedLive[entry.zone] = false;
    }
    z.rig.liveStumps = [];
  }

  damageZombie(zombieId, amount, opts = {}) {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.hp <= 0) return { hit: false };
    if (this.remoteDamageHandler) {
      this.remoteDamageHandler(zombieId, amount, opts);
      return { hit: true, killed: false, isHeadshot: opts.hitZone === 'head', zombie: z, damage: amount };
    }

    const zone = opts.hitZone || 'body';
    const subZone = opts.subZone || zone;
    const isHeadshot = zone === 'head';
    const mult = isHeadshot ? CONFIG.HEADSHOT_MULTIPLIER : 1.0;
    const finalDmg = amount * mult;
    z.hp -= finalDmg;

    let limbSeveredNow = false;
    if (zone === 'leftLeg' || zone === 'rightLeg') {
      z.legDamage[zone] += finalDmg;
      if (
        z.hp > 0 &&
        opts.allowLiveSever &&
        this.settings.gore !== false &&
        z.legDamage[zone] >= z.maxHp * 0.46
      ) {
        limbSeveredNow = this.severLiveLimb(z, zone, opts.knockDir);
      }
    } else if (zone === 'leftArm' || zone === 'rightArm') {
      z.armDamage[zone] += finalDmg;
      if (
        z.hp > 0 &&
        opts.allowLiveSever &&
        this.settings.gore !== false &&
        z.armDamage[zone] >= z.maxHp * 0.44
      ) {
        limbSeveredNow = this.severLiveLimb(z, zone, opts.knockDir);
      }
    }

    const reactionDur = zone === 'leftLeg' || zone === 'rightLeg' ? 0.46 : 0.34;
    z.hitReaction = {
      zone,
      subZone,
      time: reactionDur,
      maxTime: reactionDur
    };

    if (z.state !== 'TRAPPED' && z.state !== 'SCREAMING') {
      z.state = 'CHASE';
    }

    if (z.hp > 0 && Math.random() > z.cfg.staggerResist) {
      const legBuckleBonus = zone === 'leftLeg' || zone === 'rightLeg' ? 0.14 : 0;
      z.staggerTimer = Math.max(z.staggerTimer, (opts.staggerSec || 0.22) + legBuckleBonus);
    }

    const killed = z.hp <= 0;

    // ZERO teletransporte instantaneo de posicao ao levar dano ou morrer:
    // Em golpes nao-letais, aplica velocidade horizontal amortecida (knockVelX/Z) integrada por dt;
    // Em golpes letais, preserva a coordenada exata do corpo e deixa o RagdollSystem tombar fisicamente do local real!
    if (!killed && opts.knockDir && z.state !== 'TRAPPED' && z.state !== 'CLIMB_WINDOW') {
      const resist = 1 - z.cfg.staggerResist * 0.65;
      const addSpeed = Math.min(2.6, (opts.knockForce || 0.45) * resist * 3.4);
      z.knockVelX = (z.knockVelX || 0) + opts.knockDir.x * addSpeed;
      z.knockVelZ = (z.knockVelZ || 0) + opts.knockDir.z * addSpeed;
      const maxKnockSpeed = z.classKey === 'BRUTE' ? 1.55 : 3.45;
      const curMag = Math.hypot(z.knockVelX, z.knockVelZ);
      if (curMag > maxKnockSpeed) {
        z.knockVelX = (z.knockVelX / curMag) * maxKnockSpeed;
        z.knockVelZ = (z.knockVelZ / curMag) * maxKnockSpeed;
      }
    }

    if (killed) {
      z.knockVelX = 0;
      z.knockVelZ = 0;
      z.rig.root.updateMatrixWorld(true);
      this.killZombie(z, {
        isHeadshot,
        hitZone: zone,
        subZone,
        canSever: !!opts.canSever && !z.severedLive[zone],
        heavyHeadshot: !!(isHeadshot && opts.heavyHeadshot),
        knockForce: opts.knockForce || 0.45,
        hitPoint: opts.hitPoint || z.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
        knockDir: opts.knockDir || new THREE.Vector3(0, 0, 1)
      });
    }

    return {
      hit: true,
      killed,
      isHeadshot,
      limbSevered: limbSeveredNow,
      damage: Math.round(finalDmg),
      zombie: z
    };
  }

  trapZombie(zombie, durationSec, damageAmount, hit = {}) {
    if (!zombie || zombie.hp <= 0) return;
    zombie.trapTimer = Math.max(zombie.trapTimer, durationSec);
    zombie.state = 'TRAPPED';
    this.damageZombie(zombie.id, damageAmount, {
      hitZone: hit.hitZone || 'body',
      hitPoint: hit.hitPoint,
      allowLiveSever: !!hit.allowLiveSever,
      staggerSec: 0.45
    });
  }

  killZombie(z, deathInfo = {}) {
    z.hp = 0;
    this.totalKills++;

    for (const hb of z.rig.hitboxes) {
      const idx = this.hitboxMeshes.indexOf(hb);
      if (idx !== -1) this.hitboxMeshes.splice(idx, 1);
    }
    this.group.remove(z.rig.root);

    const zIdx = this.zombies.indexOf(z);
    if (zIdx !== -1) this.zombies.splice(zIdx, 1);

    if (this.onZombieKilled) {
      this.onZombieKilled(z, deathInfo);
    }
  }

  spawnAcidSpit(fromPos, targetPos, damage, isRemote = false) {
    const dir = new THREE.Vector3().subVectors(targetPos, fromPos);
    const dist = Math.max(0.5, dir.length());
    dir.normalize();

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x72ff47 })
    );
    mesh.position.copy(fromPos);
    this.projectileGroup.add(mesh);

    const speed = 13.5;
    this.spitProjectiles.push({
      mesh,
      vel: new THREE.Vector3(dir.x * speed, dir.y * speed + Math.min(2.6, dist * 0.14), dir.z * speed),
      damage,
      isRemote,
      life: 2.8
    });
    if (this.onZombieSound) this.onZombieSound('acid_spit', fromPos);
    if (!isRemote && this.onAcidSpitFired) {
      this.onAcidSpitFired(fromPos, targetPos, damage);
    }
  }

  triggerForestHorde(playerPos) {
    if (!this.isEnvironmentNight()) return;
    this.hordeActive = true;
    this.hordeCooldown = 62.0;

    const waveCap = this.waveNumber <= 1 ? 10 : this.waveNumber === 2 ? 18 : CONFIG.HORDE_SIZE;
    const desired = Math.round(waveCap * this.difficultyMult.count);
    const available = Math.max(0, CONFIG.MAX_ACTIVE_ZOMBIES - this.zombies.length);
    const toSpawn = Math.min(desired, available);
    const hordeClasses =
      this.waveNumber <= 1
        ? ['WALKER', 'WALKER', 'CRAWLER', 'RUNNER']
        : ['RUNNER', 'WALKER', 'RUNNER', 'STALKER', 'CRAWLER', 'SPITTER', 'SCREAMER', 'BRUTE'];

    for (let i = 0; i < toSpawn; i++) {
      const ang = (i / Math.max(1, toSpawn)) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 18.5 + Math.random() * 11.0;
      const sx = clamp(playerPos.x + Math.cos(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      const sz = clamp(playerPos.z + Math.sin(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      if (Math.abs(sx) < 7.2 && Math.abs(sz) < 6.2) continue;

      const cls = hordeClasses[i % hordeClasses.length];
      this.spawnZombie(cls, new THREE.Vector3(sx, 0, sz), { forceChase: true });
    }

    for (const z of this.zombies) {
      if (z.state !== 'TRAPPED') z.state = 'CHASE';
    }

    if (this.onHordeTriggered) {
      this.onHordeTriggered(toSpawn);
    }
  }

  updateSpitProjectiles(dt, player, otherPlayers = []) {
    const targets = [player, ...otherPlayers].filter((t) => t && !t.isDead);
    for (let i = this.spitProjectiles.length - 1; i >= 0; i--) {
      const p = this.spitProjectiles[i];
      p.life -= dt;
      p.vel.y -= 7.2 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let hitTarget = null;
      if (!p.isRemote) {
        for (const t of targets) {
          const centerY = t.position.y + (t.currentHeight || 1.7) * 0.58;
          const dist = Math.hypot(
            p.mesh.position.x - t.position.x,
            p.mesh.position.y - centerY,
            p.mesh.position.z - t.position.z
          );
          if (dist < 0.68) {
            hitTarget = t;
            break;
          }
        }
      }

      const groundY = this.collision.getSupportHeight(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y);
      let hitWall = false;
      for (const b of this.collision.boxes) {
        if (b.active === false) continue;
        if (
          p.mesh.position.x >= b.minX &&
          p.mesh.position.x <= b.maxX &&
          p.mesh.position.y >= b.minY &&
          p.mesh.position.y <= b.maxY &&
          p.mesh.position.z >= b.minZ &&
          p.mesh.position.z <= b.maxZ
        ) {
          hitWall = true;
          break;
        }
      }

      if (hitTarget) {
        hitTarget.takeDamage(p.damage, { bleedChance: 0.12, source: 'spitter_acid' });
        if (this.onZombieSound) this.onZombieSound('acid_hit', p.mesh.position.clone());
        this.projectileGroup.remove(p.mesh);
        this.spitProjectiles.splice(i, 1);
      } else if (p.life <= 0 || p.mesh.position.y <= groundY || hitWall) {
        if (p.life > 0 && this.onZombieSound) {
          this.onZombieSound('acid_hit', p.mesh.position.clone());
        }
        this.projectileGroup.remove(p.mesh);
        this.spitProjectiles.splice(i, 1);
      }
    }
  }

  isEnvironmentNight() {
    if (!this.environment) return false;
    if (typeof this.environment.phase === 'string') return this.environment.phase === 'NIGHT';
    if (typeof this.environment.getCycleState === 'function') return Boolean(this.environment.getCycleState().isNight);
    return Boolean(this.environment.isNight);
  }

  startNightSubWave() {
    this.waveNumber += 1;
    this.subWavesTriggeredInNight += 1;
    const baseTable = [0, 4, 6, 8, 11, 14, 17, 20];
    const baseCount =
      this.waveNumber < baseTable.length
        ? baseTable[this.waveNumber]
        : Math.min(26, Math.round(8 + this.waveNumber * 2.5));
    const bloodMoonMult = this.environment && this.environment.activeEvent === 'BLOOD_MOON' ? 1.2 : 1.0;
    this.nightSpawnsRemaining = Math.max(2, Math.round(baseCount * this.difficultyMult.count * bloodMoonMult));
    this.nightSpawnTimer = 1.4;
    if (this.onWaveStart) this.onWaveStart(this.waveNumber);
  }

  updateWaveAndHordeDirector(dt, player) {
    const isNight = this.isEnvironmentNight();

    if (this.hordeCooldown > 0) {
      this.hordeCooldown = Math.max(0, this.hordeCooldown - dt);
    }

    if (isNight && !this.wasNight) {
      this.subWavesTriggeredInNight = 0;
      this.startNightSubWave();
    }
    if (!isNight && this.wasNight) {
      this.hordeActive = false;
      this.hordeWarnTimer = 0;
      this.hordeWarnNotified = false;
      this.nightSpawnsRemaining = 0;
    }
    this.wasNight = isNight;

    // Durante o DIA nao ha NENHUM spawn de zumbi (exploracao e fortificacao tensa)!
    if (!isNight) return;

    // 3 ondas progressivas cadenciadas ao longo dos 10 minutos (600s) da noite (0:00, 3:20, 6:40)
    const nightElapsed = typeof this.environment?.phaseElapsed === 'number' ? this.environment.phaseElapsed : 0;
    if (this.subWavesTriggeredInNight === 1 && nightElapsed >= 200 && this.nightSpawnsRemaining === 0) {
      this.startNightSubWave();
    } else if (this.subWavesTriggeredInNight === 2 && nightElapsed >= 400 && this.nightSpawnsRemaining === 0) {
      this.startNightSubWave();
    }

    const cabinDist = this.cabin.getDistanceFromCabin(player.position);
    if (cabinDist > CONFIG.HORDE_TRIGGER_DISTANCE) {
      if (!this.hordeActive && this.hordeCooldown <= 0) {
        if (!this.hordeWarnNotified) {
          this.hordeWarnNotified = true;
          if (this.onHordeWarning) this.onHordeWarning();
        }
        this.hordeWarnTimer += dt;
        if (this.hordeWarnTimer >= 3.2) {
          this.hordeWarnTimer = 0;
          this.triggerForestHorde(player.position);
        }
      }
    } else {
      this.hordeWarnTimer = Math.max(0, this.hordeWarnTimer - dt * 2.0);
      if (cabinDist <= CONFIG.HORDE_TRIGGER_DISTANCE - 1.5) {
        this.hordeActive = false;
        this.hordeWarnNotified = false;
      }
    }

    const maxConcurrent = this.getMaxConcurrentForWave(this.waveNumber);

    if (this.nightSpawnsRemaining > 0) {
      this.nightSpawnTimer -= dt;
      if (this.nightSpawnTimer <= 0) {
        const interval = this.waveNumber <= 1 ? 7.8 : this.waveNumber === 2 ? 5.8 : 4.4;
        this.nightSpawnTimer = interval;

        if (this.zombies.length < maxConcurrent) {
          const batch = this.waveNumber >= 4 ? Math.min(2, this.nightSpawnsRemaining) : 1;
          for (let b = 0; b < batch; b++) {
            if (this.zombies.length >= maxConcurrent) break;
            const cls = this.pickWaveClass(this.waveNumber);
            const pos = this.findSafeSpawnAround(new THREE.Vector3(0, 0, 0), 26, 42);
            this.spawnZombie(cls, pos, { forceChase: true });
            this.nightSpawnsRemaining--;
          }
        }
      }
    }

    this.ambientCheckTimer -= dt;
    if (this.ambientCheckTimer <= 0) {
      this.ambientCheckTimer = this.waveNumber <= 1 ? 15.0 : 10.0;
      const targetAmbient =
        this.waveNumber <= 1
          ? Math.min(2, maxConcurrent)
          : Math.min(maxConcurrent - 1, 2 + this.waveNumber);
      if (this.zombies.length < targetAmbient && this.nightSpawnsRemaining === 0) {
        const cls =
          this.waveNumber <= 1
            ? 'WALKER'
            : ['WALKER', 'WALKER', 'CRAWLER', 'RUNNER'][Math.floor(Math.random() * 4)];
        const pos = this.findSafeSpawnAround(new THREE.Vector3(0, 0, 0), 28, 48);
        this.spawnZombie(cls, pos, { forceChase: false });
      }
    }
  }

  evaluateSenses(z, player) {
    if (player.isDead) return;
    const dx = player.position.x - z.position.x;
    const dz = player.position.z - z.position.z;
    const dist = Math.hypot(dx, dz);

    const smellRange = player.isBleeding ? 17.5 : 5.2;
    if (dist <= smellRange) {
      z.state = 'CHASE';
      return;
    }

    const isNight = this.isEnvironmentNight();
    const cabinLit = this.cabin.getLightExposureRatio(player.flashlightOn, isNight);
    const playerInside = this.cabin.getLocationTag(player.position) !== 'FOREST';

    let sightRange = isNight ? 12.5 : 21.0;
    if (playerInside && isNight) {
      sightRange = 7.5 + cabinLit * 16.0;
    } else if (player.flashlightOn) {
      sightRange += 8.5;
    }
    if (player.isCrouching) sightRange *= 0.68;
    const weatherEv = this.environment?.activeEvent;
    if (this.environment?.tornado?.phase === 'TOUCHDOWN') sightRange *= 0.68;
    else if (weatherEv === 'STORM' || weatherEv === 'HEAVY_RAIN') sightRange *= 0.80;

    if (dist <= sightRange) {
      const fx = Math.sin(z.yaw);
      const fz = Math.cos(z.yaw);
      const dot = (dx / Math.max(0.01, dist)) * fx + (dz / Math.max(0.01, dist)) * fz;
      if (dot > -0.15 || dist < 4.5) {
        z.state = 'CHASE';
      }
    }
  }

  getZombieRoomZone(z) {
    if (this.cabin && typeof this.cabin.getCabinRoomZone === 'function') {
      const zone = this.cabin.getCabinRoomZone(z.position, z.insideCabinState ?? null);
      z.insideCabinState = zone !== 'OUTSIDE';
      return zone;
    }
    const inside = Math.abs(z.position.x) < 5.88 && Math.abs(z.position.z) < 4.88;
    z.insideCabinState = inside;
    return inside ? 'MAIN_FLOOR' : 'OUTSIDE';
  }

  getPlayerRoomZone(player) {
    if (this.cabin && typeof this.cabin.getCabinRoomZone === 'function') {
      return this.cabin.getCabinRoomZone(player.position, null);
    }
    const inside = Math.abs(player.position.x) < 5.92 && Math.abs(player.position.z) < 4.92;
    return inside ? 'MAIN_FLOOR' : 'OUTSIDE';
  }

  canDirectStrikePlayer(z, target) {
    const zZone = this.getZombieRoomZone(z);
    const pZone = this.getPlayerRoomZone(target);
    if (zZone === pZone) return true;

    const checkList = [this.entryPoints, this.interiorPortals];
    for (let g = 0; g < checkList.length; g++) {
      const list = checkList[g] || [];
      for (let i = 0; i < list.length; i++) {
        const ep = list[i];
        if (!ep || !ep.isPassable()) continue;
        const th = ep.thresholdPos || ep.insidePos;
        if (
          Math.hypot(z.position.x - th.x, z.position.z - th.z) < 1.32 &&
          Math.hypot(target.position.x - th.x, target.position.z - th.z) < 1.32
        ) {
          return true;
        }
      }
    }
    return false;
  }

  hasDirectOpenDoorSight(zPos, pPos, doorPortal) {
    if (!doorPortal || doorPortal.kind !== 'door' || !doorPortal.isPassable()) return false;
    const door = doorPortal.door;
    if (!door) return false;
    const minClearX = door.hingeX + 0.24;
    const maxClearX = door.hingeX + door.width - 0.24;
    return (
      zPos.x >= minClearX &&
      zPos.x <= maxClearX &&
      pPos.x >= minClearX - 0.25 &&
      pPos.x <= maxClearX + 0.25 &&
      Math.abs(zPos.z - door.hingeZ) < 1.85 &&
      Math.abs(pPos.z - door.hingeZ) < 1.85 &&
      Math.hypot(pPos.x - zPos.x, pPos.z - zPos.z) < 2.35
    );
  }

  getEntryBreachPenalty(ep, z) {
    if (!ep || ep.isPassable()) return 0;
    const planks = ep.barricade ? ep.barricade.planks.length : 0;
    let pen = 1.9;
    if (ep.kind === 'door' && ep.door) {
      if (ep.door.isLocked) {
        const hpRatio = clamp(
          (ep.door.lockHp ?? CONFIG.LOCKED_DOOR_MAX_HP) / (ep.door.maxLockHp || CONFIG.LOCKED_DOOR_MAX_HP),
          0.15,
          1
        );
        pen = 2.5 + hpRatio * 1.15 + planks * 0.50;
      } else if (planks > 0) {
        pen = 2.1 + planks * 0.50;
      } else {
        pen = 0.75; // porta fechada destrancada abre em 1 golpe!
      }
    } else {
      pen = planks > 0 ? 2.1 + planks * 0.50 : 1.75; // janela (80 HP) < barricada (100..500 HP) < porta trancada (650 HP)
    }
    if (z && z.classKey === 'BRUTE') pen *= 0.55;
    return pen;
  }

  startPortalTransit(z, portal, waypoints) {
    z.activePortalTransit = {
      portal,
      waypoints: waypoints.map((pt) => pt.clone()),
      idx: 0,
      timer: 3.6
    };
    z.targetEntry = portal;
    z.directStairMove = true;
    z.inDoorwayTransit = true;
    z.path.length = 0;
    z.pathTimer = 0;
    return z.activePortalTransit.waypoints[0];
  }

  traverseInteriorDoor(z, portal, toHall) {
    const startSide = toHall ? portal.roomPos : portal.hallPos;
    const approachSide = toHall ? portal.roomPos : portal.clearancePos || portal.hallPos;
    const distStart = Math.hypot(startSide.x - z.position.x, startSide.z - z.position.z);
    const distThresh = Math.hypot(
      portal.thresholdPos.x - z.position.x,
      portal.thresholdPos.z - z.position.z
    );

    if (distStart < 1.05 || distThresh < 1.15) {
      if (!portal.isPassable()) {
        z.targetEntry = portal;
        z.state = 'ATTACK_ENTRY';
        return approachSide;
      }
      const wps = toHall
        ? [
            portal.thresholdPos,
            ...(portal.clearancePos ? [portal.clearancePos] : []),
            portal.hallPos
          ]
        : [
            ...(portal.clearancePos ? [portal.clearancePos] : []),
            portal.thresholdPos,
            portal.roomPos
          ];
      return this.startPortalTransit(z, portal, wps);
    }

    z.targetEntry = portal;
    return startSide;
  }

  chooseTargetPoint(z, player) {
    z.directStairMove = false;
    z.onAtticRamp = false;
    z.inDoorwayTransit = false;

    // 0. Se o zumbi está no meio de uma travessia comprometida de porta, vai até o fim sem voltar!
    if (z.activePortalTransit) {
      const tr = z.activePortalTransit;
      if (!tr.portal || !tr.portal.isPassable()) {
        const failedPortal = tr.portal;
        z.activePortalTransit = null;
        if (failedPortal) {
          z.targetEntry = failedPortal;
          z.state = 'ATTACK_ENTRY';
          return z.position;
        }
      } else if (this.hasDirectOpenDoorSight(z.position, player.position, tr.portal)) {
        z.activePortalTransit = null;
        z.directStairMove = true;
        z.inDoorwayTransit = true;
        return player.position;
      } else {
        while (
          tr.idx < tr.waypoints.length &&
          Math.hypot(
            tr.waypoints[tr.idx].x - z.position.x,
            tr.waypoints[tr.idx].z - z.position.z
          ) < 0.34
        ) {
          tr.idx++;
        }
        if (tr.idx < tr.waypoints.length && tr.timer > 0) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return tr.waypoints[tr.idx];
        }
        // Travessia concluida com sucesso: atualiza estado interno/externo e aplica histerese!
        z.activePortalTransit = null;
        if (this.cabin && typeof this.cabin.getCabinRoomZone === 'function') {
          z.insideCabinState = this.cabin.getCabinRoomZone(z.position, null) !== 'OUTSIDE';
        }
        z.portalCooldown = 1.35;
        z.path.length = 0;
        z.pathTimer = 0;
      }
    }

    const zZone = this.getZombieRoomZone(z);
    const pZone = this.getPlayerRoomZone(player);
    const zInside = zZone !== 'OUTSIDE';
    const pInside = pZone !== 'OUTSIDE';

    const nav = this.cabin?.atticStairNav || {
      minX: 1.18,
      maxX: 2.56,
      centerX: 1.87,
      topZ: -0.45,
      bottomZ: 2.95,
      bottomEntryZ: 3.62,
      topExitZ: -1.05,
      clearWestX: 0.52
    };

    const zInAttic = zInside && z.position.y >= 2.65;
    const zOnAtticRamp =
      zInside &&
      !zInAttic &&
      z.position.y > 0.06 &&
      z.position.x >= nav.minX - 0.18 &&
      z.position.x <= nav.maxX + 0.18 &&
      z.position.z >= nav.topZ - 0.35 &&
      z.position.z <= nav.bottomZ + 0.35;

    // 1. Zumbi FORA da cabana e Jogador DENTRO da cabana
    if (!zInside && pInside && this.entryPoints.length > 0) {
      for (let i = 0; i < this.entryPoints.length; i++) {
        const ep = this.entryPoints[i];
        if (this.hasDirectOpenDoorSight(z.position, player.position, ep)) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
      }

      if ((z.portalCooldown || 0) > 0 && z.targetEntry) {
        return z.targetEntry.outsidePos;
      }

      const bedPortal = this.interiorPortals.find((p) => p.id === 'bedroom_door');
      const bedLocked = Boolean(bedPortal && bedPortal.door && bedPortal.door.isLocked && !bedPortal.door.isOpen);

      let bestEp = null;
      let bestScore = Infinity;
      for (const ep of this.entryPoints) {
        const d = Math.hypot(ep.outsidePos.x - z.position.x, ep.outsidePos.z - z.position.z);
        let penalty = this.getEntryBreachPenalty(ep, z);
        if (z.targetEntry === ep) penalty -= 1.35; // histerese para não alternar entre 2 entradas!
        if (ep.insideZone === 'BEDROOM') {
          if (pZone === 'BEDROOM') penalty -= 1.4;
          else if (bedLocked) penalty += 1.6;
        }
        if (d + penalty < bestScore) {
          bestScore = d + penalty;
          bestEp = ep;
        }
      }

      if (bestEp) {
        z.targetEntry = bestEp;
        const distOut = Math.hypot(bestEp.outsidePos.x - z.position.x, bestEp.outsidePos.z - z.position.z);
        const distThresh = bestEp.thresholdPos
          ? Math.hypot(bestEp.thresholdPos.x - z.position.x, bestEp.thresholdPos.z - z.position.z)
          : distOut;
        if (distOut < 1.25 || distThresh < 1.10) {
          if (bestEp.isPassable()) {
            if (bestEp.kind === 'window' && z.state !== 'CLIMB_WINDOW') {
              z.state = 'CLIMB_WINDOW';
              z.climbTimer = 0;
              z.climbDuration = z.forcedCrawler ? 1.15 : 0.88;
              z.climbStart = z.position.clone();
              z.climbEnd = bestEp.insidePos.clone();
              return bestEp.insidePos;
            }
            if (bestEp.kind === 'door') {
              return this.startPortalTransit(z, bestEp, [
                bestEp.thresholdPos || bestEp.insidePos,
                bestEp.insidePos
              ]);
            }
            return bestEp.insidePos;
          }
          z.state = 'ATTACK_ENTRY';
          return bestEp.outsidePos;
        }
        return bestEp.outsidePos;
      }
    }

    // 2. Zumbi dentro da cabana em nivel vertical diferente do que precisa (Sotao ou Porao)
    const targetInAttic = pInside && player.position.y >= 2.15;
    const targetInBasement = pInside && player.position.y <= -1.25;

    // 2a. Zumbi no Porão precisando subir ao Térreo
    if (zInside && z.position.y < -0.35 && !targetInBasement) {
      z.targetEntry = null;
      z.directStairMove = true;
      const inBaseChannel =
        z.position.x >= 4.26 &&
        z.position.x <= 5.54 &&
        z.position.z >= 0.25 &&
        z.position.z <= 4.55;
      if (!inBaseChannel) {
        if (z.position.x < 4.05 && z.position.z > 1.45) {
          return new THREE.Vector3(3.65, -2.6, 0.32);
        }
        return new THREE.Vector3(4.90, -2.6, 0.38);
      }
      return new THREE.Vector3(4.90, 0.0, 4.50);
    }

    // 2b. Zumbi no Sótão ou na rampa do Sótão precisando descer ao Térreo (jogador desceu ou saiu!)
    if ((zInAttic || zOnAtticRamp) && !targetInAttic) {
      z.targetEntry = null;
      z.directStairMove = true;
      const inTopOrRampChannel =
        z.position.x >= nav.minX + 0.10 &&
        z.position.x <= nav.maxX - 0.10 &&
        z.position.z >= nav.topExitZ - 0.45 &&
        z.position.z <= nav.bottomZ + 0.35;
      if (zInAttic && !inTopOrRampChannel) {
        if (z.position.x < 1.04 && z.position.z > nav.topZ - 0.08) {
          return new THREE.Vector3(nav.clearWestX, 3.0, nav.topExitZ);
        }
        return new THREE.Vector3(nav.centerX, 3.0, nav.topExitZ);
      }
      z.onAtticRamp = true;
      return new THREE.Vector3(nav.centerX, 0.0, nav.bottomEntryZ);
    }

    // 3. Zumbi preso dentro do QUARTO ou BANHEIRO quando o jogador está em outro lugar (Sala, Sótão, Porão ou Fora!)
    if (zZone === 'BEDROOM' && pZone !== 'BEDROOM') {
      const bedPortal = this.interiorPortals.find((p) => p.id === 'bedroom_door');
      if (bedPortal) {
        if (this.hasDirectOpenDoorSight(z.position, player.position, bedPortal)) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
        return this.traverseInteriorDoor(z, bedPortal, true);
      }
    }

    if (zZone === 'BATHROOM' && pZone !== 'BATHROOM') {
      const bathPortal = this.interiorPortals.find((p) => p.id === 'bathroom_door');
      if (bathPortal) {
        if (this.hasDirectOpenDoorSight(z.position, player.position, bathPortal)) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
        return this.traverseInteriorDoor(z, bathPortal, true);
      }
    }

    // 4. Zumbi DENTRO da cabana (no Térreo Principal) e Jogador FORA da cabana!
    if (zInside && !pInside && this.entryPoints.length > 0) {
      const extDoors = this.entryPoints.filter((ep) => ep.kind === 'door');
      for (let i = 0; i < extDoors.length; i++) {
        if (this.hasDirectOpenDoorSight(z.position, player.position, extDoors[i])) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
      }

      let bestExit = null;
      let bestScore = Infinity;
      for (const ep of extDoors) {
        const dZombie = Math.hypot(ep.insidePos.x - z.position.x, ep.insidePos.z - z.position.z);
        const dPlayer = Math.hypot(ep.outsidePos.x - player.position.x, ep.outsidePos.z - player.position.z);
        let penalty = this.getEntryBreachPenalty(ep, z);
        if (z.targetEntry === ep) penalty -= 1.35;
        const score = dZombie + dPlayer * 0.45 + penalty;
        if (score < bestScore) {
          bestScore = score;
          bestExit = ep;
        }
      }

      if (bestExit) {
        z.targetEntry = bestExit;
        if ((z.portalCooldown || 0) > 0) {
          return bestExit.insidePos;
        }
        const distIn = Math.hypot(bestExit.insidePos.x - z.position.x, bestExit.insidePos.z - z.position.z);
        const distThresh = bestExit.thresholdPos
          ? Math.hypot(bestExit.thresholdPos.x - z.position.x, bestExit.thresholdPos.z - z.position.z)
          : distIn;
        if (distIn < 1.15 || distThresh < 1.05) {
          if (bestExit.isPassable()) {
            return this.startPortalTransit(z, bestExit, [
              bestExit.thresholdPos || bestExit.outsidePos,
              bestExit.outsidePos
            ]);
          }
          z.state = 'ATTACK_ENTRY';
          return bestExit.insidePos;
        }
        return bestExit.insidePos;
      }
    }

    // 5. Zumbi no Térreo Principal e Jogador dentro do QUARTO ou BANHEIRO: entrar pela porta interna!
    if (zZone === 'MAIN_FLOOR' && pZone === 'BEDROOM') {
      const bedPortal = this.interiorPortals.find((p) => p.id === 'bedroom_door');
      if (bedPortal) {
        if (this.hasDirectOpenDoorSight(z.position, player.position, bedPortal)) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
        return this.traverseInteriorDoor(z, bedPortal, false);
      }
    }

    if (zZone === 'MAIN_FLOOR' && pZone === 'BATHROOM') {
      const bathPortal = this.interiorPortals.find((p) => p.id === 'bathroom_door');
      if (bathPortal) {
        if (this.hasDirectOpenDoorSight(z.position, player.position, bathPortal)) {
          z.directStairMove = true;
          z.inDoorwayTransit = true;
          return player.position;
        }
        return this.traverseInteriorDoor(z, bathPortal, false);
      }
    }

    z.targetEntry = null;

    // 6. Navegacao vertical interna (Subir ao Sótão ou Descer ao Porão a partir do Térreo Principal)
    if (zInside && pInside) {
      if (targetInAttic) {
        if (!zInAttic) {
          const alignedAtMouth =
            Math.abs(z.position.x - nav.centerX) <= 0.44 &&
            z.position.z >= nav.bottomZ - 0.25 &&
            z.position.z <= nav.bottomEntryZ + 0.58;

          if (zOnAtticRamp || alignedAtMouth) {
            z.directStairMove = true;
            z.onAtticRamp = true;
            return new THREE.Vector3(nav.centerX, 3.0, nav.topExitZ);
          }

          const distToMouth = Math.hypot(
            z.position.x - nav.centerX,
            z.position.z - nav.bottomEntryZ
          );
          if (distToMouth < 1.35 && z.position.z >= nav.bottomZ - 0.10) {
            z.directStairMove = true;
          }
          return new THREE.Vector3(nav.centerX, 0.0, nav.bottomEntryZ);
        }

        // Zumbi já está no piso do Sótão (Y ~ 3.0): navegação limpa contornando o guarda-corpo da escada!
        z.directStairMove = true;
        if (
          z.position.x > 0.95 &&
          z.position.z > nav.topExitZ + 0.28 &&
          (player.position.x < 1.12 || player.position.z > nav.topZ)
        ) {
          return new THREE.Vector3(nav.centerX, 3.0, nav.topExitZ);
        }
        if (
          z.position.x > 0.82 &&
          player.position.x < 1.08 &&
          Math.max(z.position.z, player.position.z) > nav.topZ - 0.08
        ) {
          return new THREE.Vector3(nav.clearWestX, 3.0, nav.topExitZ);
        }
        if (
          z.position.x < 1.08 &&
          player.position.x > 2.66 &&
          Math.max(z.position.z, player.position.z) > nav.topZ - 0.08
        ) {
          return new THREE.Vector3(nav.clearWestX, 3.0, nav.topExitZ);
        }
        return player.position;
      }

      if (targetInBasement && z.position.y > -0.35) {
        const inBaseTop =
          Math.abs(z.position.x - 4.90) <= 0.48 &&
          z.position.z >= 0.65 &&
          z.position.z <= 4.72;
        if (inBaseTop || z.position.y < -0.06) {
          z.directStairMove = true;
          return new THREE.Vector3(4.90, -2.6, 0.35);
        }
        return new THREE.Vector3(4.90, 0.0, 4.48);
      }
    }

    return player.position;
  }

  animateZombieRig(z, dt, movingSpeed, distToPlayer) {
    const seed = z.animSeed || 0;
    z.animTime += dt * (2.2 + movingSpeed * 1.85);
    const t = z.animTime + seed;
    const rig = z.rig;

    // Camuflagem espectral do Stalker
    if (rig.stalkerMaterials) {
      const targetOp = distToPlayer < 5.2 ? 0.98 : 0.42;
      for (const m of rig.stalkerMaterials) {
        m.opacity = lerp(m.opacity, targetOp, clamp(dt * 6, 0, 1));
      }
    }

    // Pulso de ataque visceral (wind-up -> bote -> retorno)
    const atkElapsed = z.cfg.attackCooldown - z.attackTimer;
    const atkPulse =
      z.attackTimer > 0 && atkElapsed >= 0 && atkElapsed < 0.42
        ? Math.sin((atkElapsed / 0.42) * Math.PI)
        : 0;

    // 1. MODO RASTEJANTE (nativo CRAWLER ou zumbi que teve a perna/pe destruido em combate!)
    if (z.classKey === 'CRAWLER' || z.forcedCrawler) {
      if (z.forcedCrawler && z.classKey !== 'CRAWLER') {
        z.crawlTransition = clamp((z.crawlTransition || 0) + dt * 5.2, 0, 1);
        const ct = z.crawlTransition;
        rig.torsoPivot.position.y = lerp(0.92, 0.25, ct);
        rig.torsoPivot.rotation.x = lerp(0.2, Math.PI * 0.43, ct);
        rig.leftLegPivot.position.y = lerp(0.88, 0.20, ct);
        rig.rightLegPivot.position.y = lerp(0.88, 0.20, ct);
        rig.leftLegPivot.rotation.x = lerp(0, Math.PI * 0.46, ct);
        rig.rightLegPivot.rotation.x = lerp(0, Math.PI * 0.46, ct);
        if (rig.knees[0]) rig.knees[0].rotation.x = 0.25 + Math.sin(t * 1.4) * 0.18;
        if (rig.knees[1]) rig.knees[1].rotation.x = 0.25 - Math.sin(t * 1.4) * 0.18;
      }

      const crawl = Math.sin(t * 1.45);
      const pullL = z.severedLive.leftArm ? 0.15 : 1.0;
      const pullR = z.severedLive.rightArm ? 0.15 : 1.0;
      rig.leftArmPivot.rotation.set(-1.42 + crawl * 0.68 * pullL - atkPulse * 0.55, 0, 0.14);
      rig.rightArmPivot.rotation.set(-1.42 - crawl * 0.68 * pullR - atkPulse * 0.55, 0, -0.14);
      rig.elbows[0].rotation.x = -0.45 + Math.max(0, -crawl) * 0.52;
      rig.elbows[1].rotation.x = -0.45 + Math.max(0, crawl) * 0.52;
      rig.torsoPivot.rotation.y = crawl * 0.16;
      rig.torsoPivot.rotation.z = -crawl * 0.09;
      rig.bodyRig.position.y = Math.abs(crawl) * 0.042;
      rig.headPivot.rotation.set(-Math.PI * 0.34 - atkPulse * 0.2, Math.sin(t * 0.7) * 0.20, crawl * 0.08);
      rig.jawMesh.position.y = 0.01 - atkPulse * 0.04;
      return;
    }

    // 2. GRITADOR CONVOCANDO REFORCOS
    if (z.state === 'SCREAMING') {
      rig.leftArmPivot.rotation.set(0.32, 0, 0.88);
      rig.rightArmPivot.rotation.set(0.32, 0, -0.88);
      rig.elbows[0].rotation.x = -0.55;
      rig.elbows[1].rotation.x = -0.55;
      rig.torsoPivot.rotation.x = -0.22 + Math.sin(t * 14) * 0.03;
      rig.headPivot.rotation.set(-0.68, Math.sin(t * 11) * 0.08, 0);
      rig.jawMesh.position.y = -0.052 + Math.sin(t * 20) * 0.014;
      return;
    }

    // 2.5. ESCALADA / PULO SOBRE PEITORIL DE JANELA (§7.6)
    if (z.state === 'CLIMB_WINDOW') {
      const p = clamp((z.climbTimer || 0) / Math.max(0.2, z.climbDuration || 0.88), 0, 1);
      const reach = Math.sin(p * Math.PI);
      rig.torsoPivot.rotation.set(0.68 * reach, 0, Math.sin(p * Math.PI * 2) * 0.12);
      rig.leftArmPivot.rotation.set(-2.15 + p * 0.75, 0, 0.18);
      rig.rightArmPivot.rotation.set(-2.05 + p * 0.65, 0, -0.18);
      rig.elbows[0].rotation.x = -0.58;
      rig.elbows[1].rotation.x = -0.52;
      rig.leftLegPivot.rotation.x = -0.95 * reach;
      rig.rightLegPivot.rotation.x = -0.72 * reach;
      if (rig.knees[0]) rig.knees[0].rotation.x = 1.25 * reach;
      if (rig.knees[1]) rig.knees[1].rotation.x = 1.05 * reach;
      rig.headPivot.rotation.set(-0.42 * reach, 0, 0);
      return;
    }

    // 3. LOCOMOCAO BIPEDE COM MANCAR ASSIMETRICO REALISTA E PESO CORPORAL
    const gait = clamp(movingSpeed / Math.max(0.1, z.cfg.speed), 0, 1);
    const leftRatio = clamp(z.legDamage.leftLeg / z.maxHp, 0, 1);
    const rightRatio = clamp(z.legDamage.rightLeg / z.maxHp, 0, 1);
    const limp = clamp((z.legDamage.leftLeg - z.legDamage.rightLeg) / z.maxHp, -0.85, 0.85);
    const anyLegHurt = Math.max(leftRatio, rightRatio);

    // Passo cadaverico assimetrico (hitch-step: uma perna impulsiona, a outra arrasta)
    const hitch = z.classKey === 'RUNNER' || z.classKey === 'STALKER' ? 0.12 : 0.28;
    const rawWave = Math.sin(t) + hitch * Math.sin(t * 2.0 + 0.6);
    const stride = clamp(rawWave / (1 + hitch), -1, 1) * gait;
    const idleSway = (1 - gait) * Math.sin(t * 0.55);

    // Afundamento de quadril quando apoia na perna baleada!
    const limpDip =
      (leftRatio > 0.05 ? Math.max(0, stride) * leftRatio * 0.13 : 0) +
      (rightRatio > 0.05 ? Math.max(0, -stride) * rightRatio * 0.13 : 0);

    if (z.classKey === 'BRUTE' && gait > 0.25 && distToPlayer < 28) {
      const stepIdx = Math.floor(t / Math.PI);
      if (z.lastStepIdx !== undefined && stepIdx !== z.lastStepIdx && this.onZombieSound) {
        this.onZombieSound('brute_step', z.position.clone());
      }
      z.lastStepIdx = stepIdx;
    }

    rig.bodyRig.position.y = Math.abs(stride) * (z.classKey === 'BRUTE' ? 0.052 : 0.038) - limpDip;
    rig.bodyRig.rotation.z =
      Math.sin(t) * (0.058 + anyLegHurt * 0.09) * gait +
      limp * 0.28 +
      idleSway * 0.03;

    // Torcao contraria de ombros/coluna durante a passada
    rig.torsoPivot.rotation.y = -stride * (z.classKey === 'RUNNER' ? 0.18 : 0.12) + atkPulse * 0.14;
    rig.torsoPivot.rotation.z = -Math.sin(t) * 0.075 * gait - limp * 0.11;

    // Pernas e joelhos: perna ferida fica semiflexionada arrastando o pe no chao!
    const legAmp = z.classKey === 'RUNNER' ? 0.92 : z.classKey === 'BRUTE' ? 0.56 : 0.66;
    const leftDrag = 1 - leftRatio * 0.62;
    const rightDrag = 1 - rightRatio * 0.62;

    rig.leftLegPivot.rotation.x = stride * legAmp * leftDrag - leftRatio * 0.26;
    rig.rightLegPivot.rotation.x = -stride * legAmp * rightDrag - rightRatio * 0.26;
    rig.leftLegPivot.rotation.z = -leftRatio * 0.16;
    rig.rightLegPivot.rotation.z = rightRatio * 0.16;

    if (rig.knees[0]) {
      rig.knees[0].rotation.x = Math.max(0, -stride) * 0.72 * leftDrag + leftRatio * 0.58;
    }
    if (rig.knees[1]) {
      rig.knees[1].rotation.x = Math.max(0, stride) * 0.72 * rightDrag + rightRatio * 0.58;
    }

    // Postura de tronco e bracos especifica por classe (respeita braco amputado!)
    const hasLeftArm = !z.severedLive.leftArm;
    const hasRightArm = !z.severedLive.rightArm;

    if (z.classKey === 'RUNNER' || z.classKey === 'STALKER') {
      rig.torsoPivot.rotation.x = 0.34 + Math.abs(stride) * 0.08 + atkPulse * 0.24;
      rig.leftArmPivot.rotation.x = -1.02 - stride * 0.68 - (hasLeftArm ? atkPulse * 1.05 : 0);
      rig.rightArmPivot.rotation.x = -1.02 + stride * 0.68 - (hasRightArm ? atkPulse * 1.05 : 0);
      rig.elbows[0].rotation.x = -0.68 - Math.max(0, stride) * 0.32 + atkPulse * 0.35;
      rig.elbows[1].rotation.x = -0.68 - Math.max(0, -stride) * 0.32 + atkPulse * 0.35;
    } else if (z.classKey === 'BRUTE') {
      rig.torsoPivot.rotation.x = 0.22 + Math.abs(stride) * 0.06 + atkPulse * 0.28;
      rig.leftArmPivot.rotation.x = -0.68 + stride * 0.36 - (hasLeftArm ? atkPulse * 1.38 : 0);
      rig.rightArmPivot.rotation.x = -0.68 - stride * 0.36 - (hasRightArm ? atkPulse * 1.38 : 0);
      rig.elbows[0].rotation.x = -0.44 - atkPulse * 0.25;
      rig.elbows[1].rotation.x = -0.44 - atkPulse * 0.25;
    } else {
      // Andarilho / Cuspidor / Gritador: maos famintas estendidas assimetricamente tentando agarrar
      rig.torsoPivot.rotation.x = 0.20 + Math.sin(t * 0.5) * 0.06 + anyLegHurt * 0.14 + atkPulse * 0.26;
      const reachL = hasLeftArm ? -1.26 + Math.sin(t * 0.85) * 0.22 - atkPulse * 0.92 : -0.35;
      const reachR = hasRightArm ? -1.12 - Math.sin(t * 0.85 + 0.9) * 0.24 - atkPulse * 0.92 : -0.35;
      rig.leftArmPivot.rotation.x = reachL;
      rig.rightArmPivot.rotation.x = reachR;
      rig.elbows[0].rotation.x = -0.36 - Math.sin(t * 1.1) * 0.18 + atkPulse * 0.28;
      rig.elbows[1].rotation.x = -0.44 + Math.sin(t * 1.1) * 0.18 + atkPulse * 0.28;
    }

    rig.leftArmPivot.rotation.z = 0.10 + idleSway * 0.04 - atkPulse * 0.18;
    rig.rightArmPivot.rotation.z = -0.10 - idleSway * 0.04 + atkPulse * 0.18;

    // Cabeca pendendo com movimento secundario atrasado e mandibula estalando no bote
    rig.headPivot.rotation.x = -0.08 + Math.sin(t * 0.62) * 0.08 - atkPulse * 0.18;
    rig.headPivot.rotation.y = Math.sin(t * 0.48) * 0.14 + stride * 0.06;
    rig.headPivot.rotation.z =
      (z.classKey === 'WALKER' ? 0.22 : z.classKey === 'SCREAMER' ? -0.18 : 0.06) +
      Math.sin(t * 0.42) * 0.06;
    rig.jawMesh.position.y =
      (z.classKey === 'SCREAMER' ? -0.022 : 0.02) -
      atkPulse * 0.042 -
      Math.max(0, Math.sin(t * 1.7)) * 0.012;

    // 4. REACAO FISICA LOCALIZADA IMEDIATA AO TIRO / GOLPE (joelho dobra no tiro no pe/perna!)
    if (z.hitReaction && z.hitReaction.time > 0) {
      z.hitReaction.time = Math.max(0, z.hitReaction.time - dt);
      const norm = z.hitReaction.time / Math.max(0.01, z.hitReaction.maxTime || 0.34);
      const flinch = Math.sin(norm * Math.PI);
      const rz = z.hitReaction.zone;

      if (rz === 'head') {
        rig.headPivot.rotation.x -= flinch * 0.72;
        rig.torsoPivot.rotation.x -= flinch * 0.20;
      } else if (rz === 'leftArm') {
        rig.leftArmPivot.rotation.x += flinch * 0.65;
        rig.leftArmPivot.rotation.z += flinch * 0.58;
        rig.torsoPivot.rotation.y += flinch * 0.34;
      } else if (rz === 'rightArm') {
        rig.rightArmPivot.rotation.x += flinch * 0.65;
        rig.rightArmPivot.rotation.z -= flinch * 0.58;
        rig.torsoPivot.rotation.y -= flinch * 0.34;
      } else if (rz === 'leftLeg') {
        rig.leftLegPivot.rotation.x -= flinch * 0.55;
        if (rig.knees[0]) rig.knees[0].rotation.x += flinch * 1.15;
        rig.bodyRig.position.y -= flinch * 0.18;
        rig.bodyRig.rotation.z += flinch * 0.28;
        rig.torsoPivot.rotation.x += flinch * 0.26;
      } else if (rz === 'rightLeg') {
        rig.rightLegPivot.rotation.x -= flinch * 0.55;
        if (rig.knees[1]) rig.knees[1].rotation.x += flinch * 1.15;
        rig.bodyRig.position.y -= flinch * 0.18;
        rig.bodyRig.rotation.z -= flinch * 0.28;
        rig.torsoPivot.rotation.x += flinch * 0.26;
      } else {
        // Impacto no tronco/abdomen dobra o corpo no impacto
        rig.torsoPivot.rotation.x += flinch * 0.32;
        rig.headPivot.rotation.x += flinch * 0.22;
      }
    }
  }

  stepZombieKnockback(z, dt) {
    const kx = z.knockVelX || 0;
    const kz = z.knockVelZ || 0;
    if (Math.abs(kx) < 0.015 && Math.abs(kz) < 0.015) {
      z.knockVelX = 0;
      z.knockVelZ = 0;
      return;
    }
    if (z.state === 'TRAPPED' || z.state === 'CLIMB_WINDOW') {
      z.knockVelX = 0;
      z.knockVelZ = 0;
      return;
    }
    z.position.x += kx * dt;
    z.position.z += kz * dt;
    const colHeight = z.forcedCrawler ? 0.58 : Math.min(z.cfg.height, 2.08);
    this.collision.resolveHorizontal(z.position, z.cfg.radius, z.position.y, colHeight);
    const supportY = this.collision.getSupportHeight(z.position.x, z.position.z, z.position.y);
    if (z.position.y <= supportY + 0.08) {
      z.position.y = lerp(z.position.y, supportY, clamp(dt * 16, 0, 1));
    }
    const damp = Math.exp(-10.5 * dt);
    z.knockVelX = kx * damp;
    z.knockVelZ = kz * damp;
  }

  isNearPassableDoorway(pos) {
    const groups = [this.entryPoints, this.interiorPortals];
    for (let g = 0; g < groups.length; g++) {
      const list = groups[g] || [];
      for (let i = 0; i < list.length; i++) {
        const ep = list[i];
        if (!ep || ep.kind !== 'door' || !ep.isPassable()) continue;
        const th = ep.thresholdPos || ep.insidePos;
        if (Math.hypot(pos.x - th.x, pos.z - th.z) < 1.35) return true;
      }
    }
    return false;
  }

  update(dt, player, otherPlayers = []) {
    const curNavSig = this.cabin?.getNavStateSignature ? this.cabin.getNavStateSignature() : '';
    this.navRebuildTimer -= dt;
    if (
      (curNavSig && curNavSig !== this.lastNavSignature) ||
      (!curNavSig && this.navRebuildTimer <= 0)
    ) {
      this.navRebuildTimer = 2.0;
      this.lastNavSignature = curNavSig;
      this.navGrid.rebuild(this.collision, this.entryPoints, this.interiorPortals);
    }

    this.updateWaveAndHordeDirector(dt, player);
    this.updateSpitProjectiles(dt, player, otherPlayers);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.hp <= 0) continue;

      const candidates = [player, ...otherPlayers].filter((p) => !p.isDead);
      const target =
        candidates.reduce(
          (best, p) =>
            !best || p.position.distanceToSquared(z.position) < best.position.distanceToSquared(z.position)
              ? p
              : best,
          null
        ) || player;

      if (z.attackTimer > 0) z.attackTimer = Math.max(0, z.attackTimer - dt);
      if (z.spitTimer > 0) z.spitTimer = Math.max(0, z.spitTimer - dt);
      if (z.screamCooldown > 0) z.screamCooldown = Math.max(0, z.screamCooldown - dt);
      if (z.portalCooldown > 0) z.portalCooldown = Math.max(0, z.portalCooldown - dt);
      if (z.activePortalTransit) z.activePortalTransit.timer -= dt;

      const distToPlayer = Math.hypot(
        target.position.x - z.position.x,
        target.position.z - z.position.z
      );
      const dyPlayer = Math.abs(target.position.y - z.position.y);

      if (z.trapTimer > 0) {
        z.knockVelX = 0;
        z.knockVelZ = 0;
        z.trapTimer = Math.max(0, z.trapTimer - dt);
        if (z.trapTimer <= 0) z.state = 'CHASE';
        this.animateZombieRig(z, dt, 0, distToPlayer);
        continue;
      }

      this.stepZombieKnockback(z, dt);

      if (z.staggerTimer > 0) {
        z.staggerTimer = Math.max(0, z.staggerTimer - dt);
        this.animateZombieRig(z, dt, 0, distToPlayer);
        continue;
      }

      if (z.state === 'CLIMB_WINDOW' && z.climbStart && z.climbEnd) {
        z.climbTimer = (z.climbTimer || 0) + dt;
        const p = clamp(z.climbTimer / Math.max(0.2, z.climbDuration || 0.88), 0, 1);
        z.position.x = lerp(z.climbStart.x, z.climbEnd.x, p);
        z.position.z = lerp(z.climbStart.z, z.climbEnd.z, p);
        const sillLift = z.forcedCrawler ? 0.55 : 0.86;
        z.position.y = lerp(z.climbStart.y, z.climbEnd.y, p) + Math.sin(p * Math.PI) * sillLift;
        const faceX = z.climbEnd.x - z.climbStart.x;
        const faceZ = z.climbEnd.z - z.climbStart.z;
        z.yaw = Math.atan2(faceX, faceZ);
        z.rig.root.position.copy(z.position);
        z.rig.root.rotation.y = z.yaw;
        this.animateZombieRig(z, dt, z.cfg.speed * 0.85, distToPlayer);
        if (p >= 1) {
          z.position.copy(z.climbEnd);
          z.velocityY = 0;
          z.insideCabinState = true;
          z.portalCooldown = 1.45;
          z.activePortalTransit = null;
          z.targetEntry = null;
          z.path.length = 0;
          z.pathTimer = 0;
          z.state = 'CHASE';
        }
        continue;
      }

      if (z.state === 'SCREAMING') {
        z.screamCastTimer -= dt;
        this.animateZombieRig(z, dt, 0, distToPlayer);
        if (z.screamCastTimer <= 0) {
          z.state = 'CHASE';
          this.notifyNoise(z.position, 42.0, 'scream');
          for (let s = 0; s < 3; s++) {
            const cls = s === 0 ? 'RUNNER' : 'WALKER';
            const pos = this.findSafeSpawnAround(target.position, 17, 26);
            this.spawnZombie(cls, pos, { forceChase: true, readyToScream: false });
          }
          if (this.onScreamerAlert) this.onScreamerAlert(z.position);
        }
        continue;
      }

      if (z.state === 'IDLE' || z.state === 'WANDER' || z.state === 'INVESTIGATE') {
        this.evaluateSenses(z, target);
      }

      if (
        z.classKey === 'SCREAMER' &&
        !z.forcedCrawler &&
        z.state === 'CHASE' &&
        z.screamCooldown <= 0 &&
        distToPlayer < 19.0
      ) {
        z.state = 'SCREAMING';
        z.screamCastTimer = 1.05;
        z.screamCooldown = z.cfg.screamCooldown;
        continue;
      }

      if (
        z.classKey === 'SPITTER' &&
        !z.forcedCrawler &&
        z.state === 'CHASE' &&
        z.spitTimer <= 0 &&
        distToPlayer > 3.6 &&
        distToPlayer <= z.cfg.spitRange &&
        dyPlayer < 2.4 &&
        !target.isDead
      ) {
        if (this.getZombieRoomZone(z) === this.getPlayerRoomZone(target)) {
          z.spitTimer = z.cfg.spitCooldown;
          const mouthPos = z.position.clone().add(new THREE.Vector3(0, 1.45, 0));
          const aimPos = target.position.clone().add(new THREE.Vector3(0, target.currentHeight * 0.65, 0));
          this.spawnAcidSpit(mouthPos, aimPos, z.cfg.spitDamage);
        }
      }

      const bloodMoonSpeed = this.environment?.activeEvent === 'BLOOD_MOON' ? 1.12 : 1.0;
      let moveGoal = null;
      let moveSpeed = z.cfg.speed * this.difficultyMult.speed * bloodMoonSpeed;

      if (z.state === 'WANDER' || z.state === 'IDLE') {
        moveSpeed = z.cfg.speed * 0.42;
        z.wanderTimer -= dt;
        if (
          z.wanderTimer <= 0 ||
          Math.hypot(z.wanderTarget.x - z.position.x, z.wanderTarget.z - z.position.z) < 1.2
        ) {
          z.wanderTimer = 3.5 + Math.random() * 4.5;
          const pos = this.findSafeSpawnAround(z.position, 4, 10);
          z.wanderTarget.copy(pos);
        }
        moveGoal = z.wanderTarget;
      } else if (z.state === 'INVESTIGATE' && z.investigatePos) {
        moveSpeed = z.cfg.speed * 0.78;
        moveGoal = z.investigatePos;
        if (Math.hypot(moveGoal.x - z.position.x, moveGoal.z - z.position.z) < 1.4) {
          z.state = 'WANDER';
          z.investigatePos = null;
        }
      } else if (z.state === 'ATTACK_ENTRY' && z.targetEntry) {
        moveSpeed = 0;
        const zZoneNow = this.getZombieRoomZone(z);
        const pZoneNow = this.getPlayerRoomZone(target);
        const sameInteriorSide = Boolean(z.targetEntry.roomZone && zZoneNow === pZoneNow);
        const sameExteriorSide = Boolean(
          !z.targetEntry.roomZone && (zZoneNow !== 'OUTSIDE') === (pZoneNow !== 'OUTSIDE')
        );

        if (z.targetEntry.isPassable() || sameInteriorSide || sameExteriorSide) {
          z.state = 'CHASE';
          if (sameInteriorSide || sameExteriorSide) z.targetEntry = null;
          z.path.length = 0;
          z.pathTimer = 0;
        } else {
          const th = z.targetEntry.thresholdPos || z.targetEntry.insidePos;
          if (th) {
            z.yaw = Math.atan2(th.x - z.position.x, th.z - z.position.z);
            z.rig.root.rotation.y = z.yaw;
          }
          if (z.attackTimer <= 0) {
            z.attackTimer = z.cfg.attackCooldown;
            const res = this.cabin.zombieStrikeEntry(
              z.targetEntry,
              z.cfg.damage * z.cfg.barricadeMult
            );
            if (this.onBarricadeAttacked) this.onBarricadeAttacked(res);
            if (res.thornsDamage > 0) {
              z.staggerTimer = Math.max(z.staggerTimer, 0.42);
              if (this.onZombieSound) this.onZombieSound('wire', z.position.clone());
              this.damageZombie(z.id, res.thornsDamage, {
                hitZone: 'body',
                hitPoint: z.position.clone().add(new THREE.Vector3(0, 1.05, 0))
              });
              if (z.hp <= 0) continue;
            }
            if (res.breached) {
              this.navGrid.rebuild(this.collision, this.entryPoints, this.interiorPortals);
              this.lastNavSignature = this.cabin?.getNavStateSignature
                ? this.cabin.getNavStateSignature()
                : '';
              z.path.length = 0;
              z.pathTimer = 0;
              z.state = 'CHASE';
            }
          }
        }
      } else {
        if (
          distToPlayer <= z.cfg.attackRange &&
          dyPlayer < 1.45 &&
          !target.isDead &&
          this.canDirectStrikePlayer(z, target)
        ) {
          moveSpeed = 0;
          const faceX = target.position.x - z.position.x;
          const faceZ = target.position.z - z.position.z;
          z.yaw = Math.atan2(faceX, faceZ);
          z.rig.root.rotation.y = z.yaw;

          if (z.attackTimer <= 0) {
            z.attackTimer = z.cfg.attackCooldown;
            if (this.onZombieSound) {
              this.onZombieSound('zombie_attack', z.position.clone(), z.classKey);
            }
            const knockDir = new THREE.Vector3(faceX, 0, faceZ).normalize();
            // Reduz dano de garra se ambos os bracos foram amputados (so morde!)
            const armPenalty =
              z.severedLive.leftArm && z.severedLive.rightArm
                ? 0.55
                : z.severedLive.leftArm || z.severedLive.rightArm
                  ? 0.82
                  : 1.0;
            target.takeDamage(Math.max(4, Math.round(z.cfg.damage * armPenalty)), {
              bleedChance: z.cfg.bleedChance,
              knockDir,
              knockForce: z.classKey === 'BRUTE' ? 6.2 : 2.8,
              source: z.classKey
            });
          }
        } else {
          const targetPt = this.chooseTargetPoint(z, target);
          if (z.state === 'ATTACK_ENTRY') {
            moveSpeed = 0;
          } else {
            const nearCabin =
              !z.directStairMove &&
              Math.abs(z.position.x) < 22 &&
              Math.abs(z.position.z) < 22 &&
              Math.abs(targetPt.x) < 22 &&
              Math.abs(targetPt.z) < 22;

            if (nearCabin) {
              const goalMoved =
                !z.lastTargetPt ||
                Math.hypot(targetPt.x - z.lastTargetPt.x, targetPt.z - z.lastTargetPt.z) > 0.55;
              if (goalMoved) {
                if (!z.lastTargetPt) z.lastTargetPt = targetPt.clone();
                else z.lastTargetPt.copy(targetPt);
                z.pathTimer = 0;
              }
              z.pathTimer -= dt;
              if (z.pathTimer <= 0 || z.path.length === 0) {
                z.pathTimer = 0.42 + Math.random() * 0.18;
                z.path = this.navGrid.findPath(z.position.x, z.position.z, targetPt.x, targetPt.z);
              }
              while (z.path.length > 0) {
                const wp = z.path[0];
                const dWp = Math.hypot(wp.x - z.position.x, wp.z - z.position.z);
                if (dWp < 0.38) {
                  z.path.shift();
                  continue;
                }
                if (z.path.length >= 2) {
                  const nx = z.path[1].x - wp.x;
                  const nz = z.path[1].z - wp.z;
                  const segSq = nx * nx + nz * nz;
                  const proj = (z.position.x - wp.x) * nx + (z.position.z - wp.z) * nz;
                  if (segSq > 0.01 && proj > segSq * 0.45 && dWp < 0.65) {
                    z.path.shift();
                    continue;
                  }
                }
                break;
              }
              moveGoal = z.path.length > 0 ? z.path[0] : targetPt;
            } else {
              z.path.length = 0;
              moveGoal = targetPt;
            }
          }
        }
      }

      if (z.forcedCrawler) {
        // Zumbi sem perna se arrasta lento pelas maos
        const crawlArms = z.severedLive.leftArm && z.severedLive.rightArm ? 0.22 : 0.42;
        moveSpeed = Math.min(moveSpeed, 1.55) * crawlArms * 2.1;
      } else {
        const legInjury = Math.max(z.legDamage.leftLeg, z.legDamage.rightLeg) / z.maxHp;
        moveSpeed *= Math.max(0.38, 1 - legInjury * 0.92);
      }

      let actualSpeed = 0;
      if (moveGoal && moveSpeed > 0.01) {
        let vx = moveGoal.x - z.position.x;
        let vz = moveGoal.z - z.position.z;
        const vLen = Math.hypot(vx, vz);
        if (vLen > 0.05) {
          vx /= vLen;
          vz /= vLen;
          const goalVx = vx;
          const goalVz = vz;

          const nearDoorway = Boolean(
            z.inDoorwayTransit || z.activePortalTransit || this.isNearPassableDoorway(z.position)
          );
          const sepScale = nearDoorway ? 0.22 : z.onAtticRamp ? 0.45 : 0.95;

          let sepX = 0;
          let sepZ = 0;
          for (let j = 0; j < this.zombies.length; j++) {
            if (i === j) continue;
            const o = this.zombies[j];
            if (o.hp <= 0) continue;
            if (Math.abs(z.position.y - o.position.y) > 1.35) continue;
            const sx = z.position.x - o.position.x;
            const sz = z.position.z - o.position.z;
            const sd = Math.hypot(sx, sz);
            const minSep =
              z.cfg.radius + o.cfg.radius + (nearDoorway ? -0.08 : z.onAtticRamp ? 0.04 : 0.10);
            if (sd > 0.001 && sd < minSep) {
              const push = ((minSep - sd) / minSep) * sepScale;
              sepX += (sx / sd) * push * (z.onAtticRamp ? 0.35 : 1.0);
              sepZ += (sz / sd) * push;
            }
          }

          // Impede que o empurrao de vizinhos inverta o vetor de avanco (evita ping-pong em portas/janelas!)
          const sepForward = sepX * goalVx + sepZ * goalVz;
          if (sepForward < -0.35) {
            const excess = sepForward + 0.35;
            sepX -= goalVx * excess;
            sepZ -= goalVz * excess;
          }
          vx += sepX;
          vz += sepZ;

          if (z.onAtticRamp) {
            const navCenterX = this.cabin?.atticStairNav?.centerX ?? 1.87;
            vx += clamp((navCenterX - z.position.x) * 1.65, -0.55, 0.55);
          }

          const nLen = Math.hypot(vx, vz) || 1;
          vx /= nLen;
          vz /= nLen;

          const prevX = z.position.x;
          const prevZ = z.position.z;
          z.position.x += vx * moveSpeed * dt;
          z.position.z += vz * moveSpeed * dt;
          const colHeight = z.forcedCrawler ? 0.58 : Math.min(z.cfg.height, 2.08);
          const colRadius = nearDoorway ? Math.min(z.cfg.radius, 0.37) : z.cfg.radius;
          this.collision.resolveHorizontal(z.position, colRadius, z.position.y, colHeight);

          actualSpeed = Math.hypot(z.position.x - prevX, z.position.z - prevZ) / Math.max(0.001, dt);
          if (z.state === 'CHASE' && moveSpeed > 0.25) {
            if (actualSpeed < moveSpeed * 0.14) {
              z.stuckTimer = (z.stuckTimer || 0) + dt;
              if (z.stuckTimer > 0.85) {
                z.stuckTimer = 0;
                z.path.length = 0;
                z.pathTimer = 0;
                if (z.activePortalTransit && z.activePortalTransit.timer < 2.4) {
                  z.activePortalTransit = null;
                }
                const sideSign = z.id % 2 === 0 ? 1 : -1;
                z.position.x += -goalVz * sideSign * 0.14;
                z.position.z += goalVx * sideSign * 0.14;
                this.collision.resolveHorizontal(z.position, colRadius, z.position.y, colHeight);
              }
            } else {
              z.stuckTimer = Math.max(0, (z.stuckTimer || 0) - dt * 2.0);
            }
          }

          const targetYaw = Math.atan2(vx, vz);
          let yawDiff = targetYaw - z.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          z.yaw += yawDiff * clamp(dt * 9, 0, 1);
          z.rig.root.rotation.y = z.yaw;
        }
      }

      const supportY = this.collision.getSupportHeight(z.position.x, z.position.z, z.position.y);
      if (z.tornadoLiftTimer && z.tornadoLiftTimer > 0) {
        z.tornadoLiftTimer = Math.max(0, z.tornadoLiftTimer - dt);
        z.position.y = Math.max(supportY, z.position.y + z.velocityY * dt);
        z.rig.root.rotation.y = z.yaw;
      } else if (z.position.y <= supportY + 0.08 && z.velocityY <= 0.1) {
        z.position.y = supportY > z.position.y ? lerp(z.position.y, supportY, clamp(dt * 24, 0, 1)) : lerp(z.position.y, supportY, clamp(dt * 16, 0, 1));
        z.velocityY = 0;
      } else {
        z.velocityY -= 19.6 * dt;
        z.position.y = Math.max(supportY, z.position.y + z.velocityY * dt);
      }

      this.animateZombieRig(z, dt, actualSpeed, distToPlayer);
    }
  }

  // Arrasta, ergue em espiral no ar e dilacera zumbis expostos ao vortice do Tornado F4!
  applyTornadoForces(tornado, dt) {
    if (!tornado || tornado.phase !== 'TOUCHDOWN') return;
    const pullRadius = tornado.outerRadius || 26.0;
    const coreRadius = tornado.coreRadius || 7.2;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.hp <= 0) continue;

      // Zumbis abrigados dentro das paredes da cabana ou porao nao sao sugados para o ceu
      const insideCabin = Math.abs(z.position.x) < 5.85 && Math.abs(z.position.z) < 4.85;
      if (insideCabin) continue;

      const dx = tornado.x - z.position.x;
      const dz = tornado.z - z.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > pullRadius || dist < 0.05) continue;

      const nx = dx / dist;
      const nz = dz / dist;
      const tx = -nz;
      const tz = nx;
      const strength = Math.pow(1 - dist / pullRadius, 1.35);
      const massResist = z.classKey === 'BRUTE' ? 0.58 : 1.0;

      // Orbita polar estavel puxando o zumbi para a parede do funil (3.4m..5.8m) sem overshoot centrifugo!
      const relAngle = Math.atan2(z.position.z - tornado.z, z.position.x - tornado.x);
      const angSpeed = (1.6 + strength * 3.8) * massResist;
      const nextAngle = relAngle + angSpeed * dt;
      const targetOrbit = 3.8 + (z.id % 4) * 0.65;
      const pullRate = (3.5 + strength * 8.5) * massResist;
      const nextDist = dist > targetOrbit
        ? Math.max(targetOrbit, dist - pullRate * dt)
        : lerp(dist, targetOrbit, clamp(dt * 3.0, 0, 1));

      z.position.x = tornado.x + Math.cos(nextAngle) * nextDist;
      z.position.z = tornado.z + Math.sin(nextAngle) * nextDist;
      this.collision.resolveHorizontal(z.position, z.cfg.radius, z.position.y, z.cfg.height);

      if (nextDist < coreRadius * 1.55) {
        z.tornadoLiftTimer = 0.35;
        z.staggerTimer = Math.max(z.staggerTimer, 0.25);
        z.velocityY = clamp((z.velocityY || 0) + (16.5 + strength * 18.0) * massResist * dt, -4, 9.5);
        z.position.y = Math.min(14.5, z.position.y + Math.max(0, z.velocityY) * dt * 0.55);
        if (z.position.y >= 14.4) z.velocityY = -2.5;
        z.yaw += dt * (8.5 + strength * 10.0);
        z.rig.root.position.copy(z.position);
        z.rig.root.rotation.y = z.yaw;
        z.tornadoDmgAcc = (z.tornadoDmgAcc || 0) + dt * (26 + strength * 44);
        if (z.tornadoDmgAcc >= 18) {
          const dmg = Math.round(z.tornadoDmgAcc);
          z.tornadoDmgAcc = 0;
          this.damageZombie(z.id, dmg, {
            hitZone: 'body',
            canSever: true,
            knockDir: new THREE.Vector3(tx, 0.35, tz).normalize(),
            knockForce: 1.35
          });
        }
      }
    }
  }

  disposeMaterials() {
    for (const materials of Object.values(this.sharedMaterials)) {
      for (const material of Object.values(materials)) {
        if (material.map) material.map.dispose();
        material.dispose();
      }
    }
  }

  clearAll() {
    for (const z of this.zombies) {
      this.group.remove(z.rig.root);
      z.rig.root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      if (z.rig.stalkerMaterials) z.rig.stalkerMaterials.forEach((mat) => mat.dispose());
    }
    for (const p of this.spitProjectiles) {
      this.projectileGroup.remove(p.mesh);
    }
    this.zombies = [];
    this.hitboxMeshes = [];
    this.spitProjectiles = [];
    this.waveNumber = 0;
    this.wasNight = false;
    this.nightSpawnsRemaining = 0;
    this.hordeActive = false;
    this.hordeCooldown = 0;
    this.totalKills = 0;
  }
}
