import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.3.0';
import { clamp, lerp } from './utils.js?v=0.3.0';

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
    skinColor: 0x7b8c73,
    shirtColor: 0x8ea184,
    pantsColor: 0x6b7c8e,
    eyeColor: 0xcbd69c,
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
    skinColor: 0x8a746d,
    shirtColor: 0xb84c44,
    pantsColor: 0x626a78,
    eyeColor: 0xff4938,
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
    skinColor: 0x6c7564,
    shirtColor: 0x85735e,
    pantsColor: 0x65705c,
    eyeColor: 0xff8830,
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
    skinColor: 0x786b63,
    shirtColor: 0x8c9178,
    pantsColor: 0x6e6058,
    eyeColor: 0xdbe070,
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
    skinColor: 0x688765,
    shirtColor: 0x6d9976,
    pantsColor: 0x5c6e63,
    eyeColor: 0x6bff4a,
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
    skinColor: 0xa8b3ac,
    shirtColor: 0xc8d1cc,
    pantsColor: 0x9aa39e,
    eyeColor: 0xf4ff9e,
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
    skinColor: 0x454f54,
    shirtColor: 0x4e5861,
    pantsColor: 0x3e464d,
    eyeColor: 0x8ef5ff,
    barricadeMult: 1.15,
    staggerResist: 0.25
  }
};

// Texturas pixeladas com manchas coerentes, sem sangue embutido (gore pode ser desligado).
function createZombieTexture(baseHex, seedOffset, kind = 'skin') {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  let seed = (baseHex ^ seedOffset ^ 0x9e3779b9) >>> 0;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const coarse = Array.from({ length: 81 }, () => rand());
  const stains = Array.from({ length: kind === 'skin' ? 9 : 13 }, () => ({
    x: rand() * size, y: rand() * size, rx: 3 + rand() * 9, ry: 3 + rand() * 12, strength: 0.08 + rand() * 0.18
  }));
  const base = [(baseHex >> 16) & 255, (baseHex >> 8) & 255, baseHex & 255];
  const sample = (x, y) => coarse[(y % 8) * 9 + (x % 8)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x / 8, gy = y / 8, ix = Math.floor(gx), iy = Math.floor(gy);
      const fx = gx - ix, fy = gy - iy;
      const a = lerp(sample(ix, iy), sample(ix + 1, iy), fx);
      const b = lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), fx);
      const blotch = lerp(a, b, fy);
      let shade = 0.76 + blotch * 0.38 + (((x + y) & 1) ? -0.018 : 0.018);
      for (const stain of stains) {
        const dx = (x - stain.x) / stain.rx, dy = (y - stain.y) / stain.ry;
        const distance = dx * dx + dy * dy;
        if (distance < 1) shade -= stain.strength * (1 - distance);
      }
      // Trama sutil de tecido e linhas de desgaste, visiveis sem ruido aleatorio excessivo.
      if (kind !== 'skin') shade += ((x % 4 === 0 ? -0.045 : 0) + (y % 7 === 0 ? 0.025 : 0));
      else if ((x + Math.floor(y / 7) * 3 + seedOffset) % 31 === 0 && blotch < 0.48) shade -= 0.10;
      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(base[0] * shade, 0, 255);
      img.data[idx + 1] = clamp(base[1] * shade * (kind === 'skin' ? 1.015 : 1), 0, 255);
      img.data[idx + 2] = clamp(base[2] * shade, 0, 255);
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

// Torax e rosto facetados, com cintura e mandibula mais estreitas que os ombros/maças do rosto.
function shapedZombieGeometry(kind, width, height, depth) {
  const geometry = kind === 'torso'
    ? new THREE.CylinderGeometry(width * 0.5, width * 0.39, height, 8, 3).scale(1, 1, depth / width * 1.65)
    : new THREE.SphereGeometry(width * 0.58, 9, 7).scale(0.92, 1.12, 0.94);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    if (kind === 'torso') {
      const factor = y > height * 0.10 ? 1.06 : 0.94;
      positions.setX(i, positions.getX(i) * factor);
    } else {
      const jaw = y < -width * 0.04 ? 0.82 : 1;
      positions.setX(i, positions.getX(i) * jaw);
      if (y < -width * 0.10) positions.setZ(i, positions.getZ(i) * 0.88);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Grade A* 2D centrada na cabana [-24..24] com passo 0.80m (61x61 celulas)
class CabinNavGrid {
  constructor() {
    this.minX = -24.0;
    this.minZ = -24.0;
    this.cellSize = 0.80;
    this.cols = 61;
    this.rows = 61;
    this.costs = new Uint8Array(this.cols * this.rows); // 0 = bloqueado, 1 = livre, 8 = porta/janela fechada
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

  rebuild(collision, entryPoints) {
    this.costs.fill(1);

    // Marca paredes estaticas e moveis pesados do terreo (0.25m..1.6m) como bloqueados
    for (let cz = 0; cz < this.rows; cz++) {
      const wz = this.minZ + cz * this.cellSize;
      for (let cx = 0; cx < this.cols; cx++) {
        const wx = this.minX + cx * this.cellSize;
        let blocked = false;
        for (const b of collision.boxes) {
          if (b.tag === 'door') continue;
          // Ignora pisos/tetos planos
          if (b.maxY <= 0.32 || b.minY >= 1.65) continue;
          if (
            wx >= b.minX - 0.28 &&
            wx <= b.maxX + 0.28 &&
            wz >= b.minZ - 0.28 &&
            wz <= b.maxZ + 0.28
          ) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          this.costs[cz * this.cols + cx] = 0;
        }
      }
    }

    // Abre canais nas portas exteriores e janelas terreas (custo 1 se aberta, 9 se fechada/barricada)
    for (const ep of entryPoints) {
      const passable = ep.isPassable();
      const cost = passable ? 1 : 9;
      for (let t = 0; t <= 4; t++) {
        const u = t / 4;
        const px = lerp(ep.outsidePos.x, ep.insidePos.x, u);
        const pz = lerp(ep.outsidePos.z, ep.insidePos.z, u);
        const { cx, cz } = this.worldToCell(px, pz);
        this.costs[cz * this.cols + cx] = cost;
      }
    }
  }

  findPath(startX, startZ, goalX, goalZ) {
    const s = this.worldToCell(startX, startZ);
    const g = this.worldToCell(goalX, goalZ);
    const total = this.cols * this.rows;

    // Garante que celula inicial/final seja alcancavel procurando vizinho livre se necessario
    const ensureWalkable = (cell) => {
      if (this.costs[cell.cz * this.cols + cell.cx] > 0) return cell;
      for (let r = 1; r <= 3; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = clamp(cell.cx + dx, 0, this.cols - 1);
            const nz = clamp(cell.cz + dz, 0, this.rows - 1);
            if (this.costs[nz * this.cols + nx] > 0) {
              return { cx: nx, cz: nz };
            }
          }
        }
      }
      return cell;
    };

    const start = ensureWalkable(s);
    const goal = ensureWalkable(g);
    const startIdx = start.cz * this.cols + start.cx;
    const goalIdx = goal.cz * this.cols + goal.cx;
    if (startIdx === goalIdx) return [];

    const gScore = new Float32Array(total);
    gScore.fill(1e9);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);

    const openIdx = [startIdx];
    const openF = [Math.hypot(goal.cx - start.cx, goal.cz - start.cz)];
    gScore[startIdx] = 0;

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

    while (openIdx.length > 0 && iterations < 650) {
      iterations++;
      let minPos = 0;
      for (let i = 1; i < openF.length; i++) {
        if (openF[i] < openF[minPos]) minPos = i;
      }
      const curr = openIdx[minPos];
      openIdx.splice(minPos, 1);
      openF.splice(minPos, 1);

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

      for (const [dx, dz, stepLen] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= this.cols || nz < 0 || nz >= this.rows) continue;
        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;
        const cellCost = this.costs[nIdx];
        if (cellCost === 0) continue;

        // Evita cortar quinas diagonais de parede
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
          openIdx.push(nIdx);
          openF.push(tentativeG + h);
        }
      }
    }

    const waypoints = [];
    let trace = bestIdx;
    while (trace !== -1 && trace !== startIdx && waypoints.length < 48) {
      const wx = trace % this.cols;
      const wz = (trace / this.cols) | 0;
      waypoints.push(this.cellToWorld(wx, wz));
      trace = parent[trace];
    }
    waypoints.reverse();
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
    this.navRebuildTimer = 0;

    // Controle de ondas noturnas e horda da floresta (>12m a noite)
    this.waveNumber = 0;
    this.wasNight = false;
    this.nightSpawnTimer = 0;
    this.nightSpawnsRemaining = 0;
    this.ambientCheckTimer = 2.0;
    this.hordeActive = false;
    this.hordeCooldown = 0;
    this.totalKills = 0;

    // Callbacks para UI/Combate
    this.onWaveStart = null;
    this.onHordeTriggered = null;
    this.onScreamerAlert = null;
    this.onZombieKilled = null;
    this.onBarricadeAttacked = null;

    this.sharedMaterials = this.buildSharedClassMaterials();
    this.navGrid.rebuild(this.collision, this.entryPoints);
  }

  buildSharedClassMaterials() {
    const mats = {};
    for (const key of Object.keys(ZOMBIE_CLASSES)) {
      const cfg = ZOMBIE_CLASSES[key];
      const isStalker = key === 'STALKER';
      const skinTex = createZombieTexture(cfg.skinColor, 101 + Object.keys(ZOMBIE_CLASSES).indexOf(key), 'skin');
      const shirtTex = createZombieTexture(0xcacaca, 201 + Object.keys(ZOMBIE_CLASSES).indexOf(key), 'cloth');
      const pantsTex = createZombieTexture(0xc3c3c3, 301 + Object.keys(ZOMBIE_CLASSES).indexOf(key), 'cloth');

      mats[key] = {
        skin: new THREE.MeshStandardMaterial({
          map: skinTex,
          roughness: 0.88,
          flatShading: true,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        shirt: new THREE.MeshStandardMaterial({
          map: shirtTex,
          color: cfg.shirtColor,
          roughness: 0.92,
          flatShading: true,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        pants: new THREE.MeshStandardMaterial({
          map: pantsTex,
          color: cfg.pantsColor,
          roughness: 0.94,
          flatShading: true,
          transparent: isStalker,
          opacity: isStalker ? 0.72 : 1.0
        }),
        dark: new THREE.MeshStandardMaterial({ color: 0x252923, roughness: 1, flatShading: true }),
        teeth: new THREE.MeshStandardMaterial({ color: 0xaaa991, roughness: 0.9, flatShading: true }),
        eye: new THREE.MeshBasicMaterial({
          color: cfg.eyeColor
        }),
        wound: new THREE.MeshStandardMaterial({
          color: key === 'SPITTER' ? 0x57eb38 : 0x7c1714,
          emissive: key === 'SPITTER' ? 0x267514 : 0x1a0303,
          emissiveIntensity: key === 'SPITTER' ? 0.75 : 0.25,
          roughness: 0.65,
          flatShading: true
        })
      };
    }
    return mats;
  }

  createZombieMesh(classKey, zombieId) {
    const cfg = ZOMBIE_CLASSES[classKey];
    const baseMats = this.sharedMaterials[classKey];
    // Stalker clona material de pele/roupa para variar opacidade individualmente no bote!
    const skinMat = classKey === 'STALKER' ? baseMats.skin.clone() : baseMats.skin;
    const shirtMat = classKey === 'STALKER' ? baseMats.shirt.clone() : baseMats.shirt;
    const pantsMat = classKey === 'STALKER' ? baseMats.pants.clone() : baseMats.pants;

    const root = new THREE.Group();
    const bodyRig = new THREE.Group();
    root.add(bodyRig);

    const hitboxes = [];
    const tagHitbox = (mesh, zone) => {
      mesh.userData.zombieId = zombieId;
      mesh.userData.hitZone = zone;
      hitboxes.push(mesh);
      return mesh;
    };

    const isCrawler = classKey === 'CRAWLER';
    const isBrute = classKey === 'BRUTE';

    // Torso articulado
    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = isCrawler ? 0.22 : 0.92;
    bodyRig.add(torsoPivot);

    const chestW = isBrute ? 0.56 : 0.40;
    const chestH = isBrute ? 0.62 : 0.54;
    const chestD = isBrute ? 0.34 : 0.24;

    const torsoMesh = tagHitbox(
      new THREE.Mesh(shapedZombieGeometry('torso', chestW, chestH, chestD), shirtMat),
      'body'
    );
    torsoMesh.position.y = chestH * 0.42;
    torsoPivot.add(torsoMesh);

    // Silhueta mais humana: quadril, gola e cintura sobre o tronco.
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(chestW * 0.43, 8, 6).scale(1, 0.46, 0.68), pantsMat);
    pelvis.position.y = -0.02;
    torsoPivot.add(pelvis);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 7), skinMat);
    neck.position.y = chestH * 0.88;
    torsoPivot.add(neck);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.06, 8), shirtMat);
    collar.position.y = chestH * 0.82;
    torsoPivot.add(collar);

    // Panos irregulares na barra e lapelas: variam por individuo sem alterar as hitboxes.
    const hemShape = new THREE.Shape();
    hemShape.moveTo(-chestW * 0.39, 0.03);
    hemShape.lineTo(chestW * 0.39, 0.03);
    hemShape.lineTo(chestW * 0.34, -0.07 - (zombieId % 3) * 0.015);
    hemShape.lineTo(chestW * 0.14, -0.035);
    hemShape.lineTo(-chestW * 0.02, -0.10);
    hemShape.lineTo(-chestW * 0.23, -0.045);
    hemShape.lineTo(-chestW * 0.38, -0.09);
    const hem = new THREE.Mesh(new THREE.ShapeGeometry(hemShape), shirtMat);
    hem.position.z = chestD * 0.58;
    torsoPivot.add(hem);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.18, 0.13, 0.018), pantsMat);
      lapel.position.set(side * chestW * 0.18, chestH * 0.72, chestD * 0.56);
      lapel.rotation.z = side * 0.35;
      torsoPivot.add(lapel);
    }

    // Detalhes visuais exclusivos por classe
    if (isBrute) {
      // Ombros hipertrofiados e placas musculares expostas do Brutamontes
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6).scale(1, 0.55, 0.75), skinMat);
      hump.position.set(0, chestH * 0.82, -0.04);
      torsoPivot.add(hump);
    } else if (classKey === 'SPITTER') {
      // Pustulas bioluminescentes acidas nas costas/peito do Cuspidor
      for (const [px, py, pz, r] of [
        [0.10, 0.34, -0.13, 0.085],
        [-0.09, 0.22, -0.12, 0.075],
        [0.06, 0.28, 0.13, 0.068],
        [-0.12, 0.42, 0.08, 0.060]
      ]) {
        const sac = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 6), baseMats.wound);
        sac.position.set(px, py, pz);
        torsoPivot.add(sac);
      }

    }

    // Cabeca articulada + mandibula (zona de HEADSHOT 2.4x!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, chestH * 0.88, 0.02);
    torsoPivot.add(headPivot);

    const headSize = isBrute ? 0.30 : 0.26;
    const headMesh = tagHitbox(
      new THREE.Mesh(shapedZombieGeometry('head', headSize, headSize, headSize), skinMat),
      'head'
    );
    headMesh.position.y = headSize * 0.52;
    headPivot.add(headMesh);

    // Cabelo fragmentado, sobrancelhas e volumes faciais facetados criam silhuetas diferentes.
    if (zombieId % 4 !== 0 && classKey !== 'SCREAMER') {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(headSize * 0.58, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.40).scale(0.94, 1.05, 0.96), baseMats.dark);
      hair.position.y = headSize * 0.53;
      hair.rotation.z = (zombieId % 3 - 1) * 0.08;
      headPivot.add(hair);
    }
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 4).scale(1, 0.60, 0.45), skinMat);
      cheek.position.set(side * headSize * 0.29, headSize * 0.36, headSize * 0.40);
      headPivot.add(cheek);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.025), skinMat);
      brow.position.set(side * 0.061, headSize * 0.71, headSize * 0.48);
      brow.rotation.z = side * 0.16;
      headPivot.add(brow);
    }

    for (const ex of [-0.06, 0.06]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 5).scale(1, 0.6, 0.25), baseMats.dark);
      socket.position.set(ex, headSize * 0.59, headSize * 0.485);
      headPivot.add(socket);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.02), baseMats.eye);
      eye.position.set(ex, headSize * 0.58, headSize * 0.505);
      headPivot.add(eye);
    }

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.029, 0.075, 5), skinMat);
    nose.rotation.x = 0.4;
    nose.position.set(0, headSize * 0.43, headSize * 0.54);
    headPivot.add(nose);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.033, 6, 5).scale(0.5, 1.2, 0.75), skinMat);
      ear.position.set(side * headSize * 0.51, headSize * 0.53, 0);
      headPivot.add(ear);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5).scale(1, 0.23, 0.18), baseMats.dark);
    mouth.position.set(0, headSize * 0.18, headSize * 0.48);
    headPivot.add(mouth);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.015, 0.01), baseMats.teeth);
    teeth.position.set(0, headSize * 0.19, headSize * 0.49);
    headPivot.add(teeth);

    const jawMesh = new THREE.Mesh(
      new THREE.BoxGeometry(headSize * 0.76, 0.08, headSize * 0.72),
      skinMat
    );
    jawMesh.position.set(0, 0.02, 0.03);
    headPivot.add(jawMesh);

    // Bracos articulados
    const armLen = isBrute ? 0.68 : 0.58;
    const armThick = isBrute ? 0.16 : 0.115;

    const leftArmPivot = new THREE.Group();
    const rightArmPivot = new THREE.Group();
    leftArmPivot.position.set(-(chestW * 0.5 + armThick * 0.52), chestH * 0.78, 0);
    rightArmPivot.position.set(chestW * 0.5 + armThick * 0.52, chestH * 0.78, 0);
    torsoPivot.add(leftArmPivot, rightArmPivot);
    const elbows = [];
    for (const [arm, zone, side] of [[leftArmPivot, 'leftArm', -1], [rightArmPivot, 'rightArm', 1]]) {
      const upperLen = armLen * 0.48, lowerLen = armLen * 0.47;
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(armThick * 0.72, 7, 5), shirtMat);
      arm.add(shoulder);
      const upper = tagHitbox(new THREE.Mesh(new THREE.CylinderGeometry(armThick * 0.62, armThick * 0.5, upperLen, 7), shirtMat), zone);
      upper.position.y = -upperLen / 2;
      arm.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -upperLen;
      arm.add(elbow);
      elbows.push(elbow);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(armThick * 0.5, 7, 5), skinMat);
      elbow.add(joint);
      const forearm = tagHitbox(new THREE.Mesh(new THREE.CylinderGeometry(armThick * 0.49, armThick * 0.36, lowerLen, 7), skinMat), zone);
      forearm.position.y = -lowerLen / 2;
      elbow.add(forearm);
      const hand = tagHitbox(new THREE.Mesh(new THREE.SphereGeometry(armThick * 0.52, 7, 5).scale(0.85, 1.05, 0.65), skinMat), zone);
      hand.position.y = -lowerLen;
      elbow.add(hand);
      for (let finger = 0; finger < 3; finger++) {
        const digit = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, armThick * 0.48, 5), skinMat);
        digit.position.set((finger - 1) * armThick * 0.27, -lowerLen - armThick * 0.62, 0);
        digit.rotation.z = side * (finger - 1) * 0.08;
        elbow.add(digit);
      }
    }

    // Pernas articuladas (ou tocos mutilados no Rastejante!)
    const leftLegPivot = new THREE.Group();
    const rightLegPivot = new THREE.Group();
    const knees = [];
    bodyRig.add(leftLegPivot, rightLegPivot);

    if (isCrawler) {
      // Rastejante: tronco inclinado rente ao chao + pernas dilaceradas curtas atras
      torsoPivot.rotation.x = Math.PI * 0.44;
      headPivot.rotation.x = -Math.PI * 0.36;
      leftLegPivot.position.set(-0.11, 0.16, -0.18);
      rightLegPivot.position.set(0.11, 0.16, -0.18);
      const stumpL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.24, 7), skinMat);
      stumpL.rotation.x = Math.PI * 0.48;
      stumpL.position.z = -0.10;
      const stumpR = stumpL.clone();
      leftLegPivot.add(stumpL);
      rightLegPivot.add(stumpR);
    } else {
      const legLen = 0.88;
      const legW = isBrute ? 0.19 : 0.14;
      leftLegPivot.position.set(-chestW * 0.26, 0.88, 0);
      rightLegPivot.position.set(chestW * 0.26, 0.88, 0);

      for (const [leg, zone] of [[leftLegPivot, 'leftLeg'], [rightLegPivot, 'rightLeg']]) {
        const upperLen = legLen * 0.50, lowerLen = legLen * 0.47;
        const thigh = tagHitbox(new THREE.Mesh(new THREE.CylinderGeometry(legW * 0.68, legW * 0.49, upperLen, 7), pantsMat), zone);
        thigh.position.y = -upperLen / 2;
        leg.add(thigh);
        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        leg.add(knee);
        knees.push(knee);
        const kneecap = new THREE.Mesh(new THREE.SphereGeometry(legW * 0.48, 7, 5), pantsMat);
        knee.add(kneecap);
        const shin = tagHitbox(new THREE.Mesh(new THREE.CylinderGeometry(legW * 0.49, legW * 0.37, lowerLen, 7), pantsMat), zone);
        shin.position.y = -lowerLen / 2;
        knee.add(shin);
        const foot = tagHitbox(new THREE.Mesh(new THREE.SphereGeometry(legW * 0.58, 7, 5).scale(1, 0.55, 1.8), baseMats.dark), zone);
        foot.position.set(0, -lowerLen + 0.04, 0.055);
        knee.add(foot);
      }
    }

    root.scale.setScalar(cfg.scale);

    return {
      root,
      bodyRig,
      torsoPivot,
      headPivot,
      jawMesh,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      elbows,
      knees,
      hitboxes,
      stalkerMaterials: classKey === 'STALKER' ? [skinMat, shirtMat, pantsMat] : null
    };
  }

  spawnZombie(classKey, position, opts = {}) {
    // Toda criacao passa por esta guarda, inclusive reforcos do Gritador.
    if ((!opts.networkId && !this.isEnvironmentNight()) || this.zombies.length >= CONFIG.MAX_ACTIVE_ZOMBIES) return null;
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

    const zombie = {
      id,
      classKey: cfg.id,
      cfg,
      rig,
      position: rig.root.position,
      velocityY: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: cfg.maxHp * (opts.hpMult || 1.0),
      maxHp: cfg.maxHp * (opts.hpMult || 1.0),
      state: opts.forceChase ? 'CHASE' : 'WANDER',
      animTime: Math.random() * 10,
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
      legDamage: { leftLeg: 0, rightLeg: 0 },
      hitReaction: null
    };

    this.zombies.push(zombie);
    return zombie;
  }

  pickWaveClass(waveNum) {
    const r = Math.random();
    if (waveNum <= 1) {
      if (r < 0.52) return 'WALKER';
      if (r < 0.72) return 'RUNNER';
      if (r < 0.85) return 'CRAWLER';
      if (r < 0.93) return 'SPITTER';
      return 'STALKER';
    }
    if (r < 0.30) return 'WALKER';
    if (r < 0.52) return 'RUNNER';
    if (r < 0.65) return 'CRAWLER';
    if (r < 0.77) return 'SPITTER';
    if (r < 0.86) return 'SCREAMER';
    if (r < 0.94) return 'STALKER';
    return 'BRUTE';
  }

  findSafeSpawnAround(centerPos, minDist, maxDist) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const sx = clamp(centerPos.x + Math.cos(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      const sz = clamp(centerPos.z + Math.sin(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      // Nunca spawna dentro da cabana
      if (Math.abs(sx) < 7.8 && Math.abs(sz) < 6.8) continue;
      return new THREE.Vector3(sx, 0, sz);
    }
    return new THREE.Vector3(0, 0, 26);
  }

  notifyNoise(sourcePos, radius, _kind = 'generic') {
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.state === 'TRAPPED') continue;
      const d = Math.hypot(z.position.x - sourcePos.x, z.position.z - sourcePos.z);
      if (d <= radius) {
        if (d <= radius * 0.58) {
          z.state = 'CHASE';
        } else if (z.state === 'IDLE' || z.state === 'WANDER') {
          z.state = 'INVESTIGATE';
          z.investigatePos = sourcePos.clone();
        }
      }
    }
  }

  damageZombie(zombieId, amount, opts = {}) {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.hp <= 0) return { hit: false };
    if (this.remoteDamageHandler) {
      this.remoteDamageHandler(zombieId, amount, opts);
      return { hit: true, killed: false, isHeadshot: opts.hitZone === 'head', zombie: z, damage: amount };
    }

    const isHeadshot = opts.hitZone === 'head';
    const mult = isHeadshot ? CONFIG.HEADSHOT_MULTIPLIER : 1.0;
    const finalDmg = amount * mult;
    z.hp -= finalDmg;

    if (!isHeadshot && (opts.hitZone === 'leftLeg' || opts.hitZone === 'rightLeg')) {
      z.legDamage[opts.hitZone] += finalDmg;
    }
    z.hitReaction = { zone: opts.hitZone || 'body', time: 0.32 };

    if (z.state !== 'TRAPPED' && z.state !== 'SCREAMING') {
      z.state = 'CHASE';
    }

    // Stagger e recuo fisico
    if (z.hp > 0 && Math.random() > z.cfg.staggerResist) {
      z.staggerTimer = Math.max(z.staggerTimer, opts.staggerSec || 0.22);
    }
    if (opts.knockDir) {
      const k = (opts.knockForce || 0.45) * (1 - z.cfg.staggerResist * 0.65);
      z.position.x += opts.knockDir.x * k;
      z.position.z += opts.knockDir.z * k;
      this.collision.resolveHorizontal(z.position, z.cfg.radius, z.position.y, z.cfg.height);
    }

    const killed = z.hp <= 0;
    if (killed) {
      this.killZombie(z, {
        isHeadshot,
        hitZone: opts.hitZone || 'body',
        canSever: !!opts.canSever,
        knockForce: opts.knockForce || 0.45,
        hitPoint: opts.hitPoint || z.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
        knockDir: opts.knockDir || new THREE.Vector3(0, 0, 1)
      });
    }

    return {
      hit: true,
      killed,
      isHeadshot,
      damage: Math.round(finalDmg),
      zombie: z
    };
  }

  trapZombie(zombie, durationSec, damageAmount, hit = {}) {
    if (!zombie || zombie.hp <= 0) return;
    zombie.trapTimer = Math.max(zombie.trapTimer, durationSec);
    zombie.state = 'TRAPPED';
    this.damageZombie(zombie.id, damageAmount, { hitZone: hit.hitZone || 'body', hitPoint: hit.hitPoint, staggerSec: 0.4 });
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

  spawnAcidSpit(fromPos, targetPos, damage) {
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
      life: 2.8
    });
  }

  triggerForestHorde(playerPos) {
    this.hordeActive = true;
    this.hordeCooldown = 48.0;

    const available = Math.max(0, CONFIG.MAX_ACTIVE_ZOMBIES - this.zombies.length);
    const toSpawn = Math.min(CONFIG.HORDE_SIZE, available);
    const hordeClasses = ['RUNNER', 'WALKER', 'RUNNER', 'STALKER', 'CRAWLER', 'SPITTER', 'SCREAMER', 'BRUTE'];

    for (let i = 0; i < toSpawn; i++) {
      const ang = (i / Math.max(1, toSpawn)) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 16.5 + Math.random() * 11.0;
      const sx = clamp(playerPos.x + Math.cos(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      const sz = clamp(playerPos.z + Math.sin(ang) * dist, -CONFIG.WORLD_RADIUS + 4, CONFIG.WORLD_RADIUS - 4);
      if (Math.abs(sx) < 7.2 && Math.abs(sz) < 6.2) continue;

      const cls = hordeClasses[i % hordeClasses.length];
      this.spawnZombie(cls, new THREE.Vector3(sx, 0, sz), { forceChase: true });
    }

    // Todos os zumbis ja existentes na floresta tambem convergem!
    for (const z of this.zombies) {
      if (z.state !== 'TRAPPED') z.state = 'CHASE';
    }

    if (this.onHordeTriggered) {
      this.onHordeTriggered(toSpawn);
    }
  }

  updateSpitProjectiles(dt, player) {
    for (let i = this.spitProjectiles.length - 1; i >= 0; i--) {
      const p = this.spitProjectiles[i];
      p.life -= dt;
      p.vel.y -= 7.2 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      const playerCenterY = player.position.y + player.currentHeight * 0.58;
      const distToPlayer = Math.hypot(
        p.mesh.position.x - player.position.x,
        p.mesh.position.y - playerCenterY,
        p.mesh.position.z - player.position.z
      );

      const groundY = this.collision.getSupportHeight(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y);
      let hitWall = false;
      for (const b of this.collision.boxes) {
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

      if (distToPlayer < 0.68 && !player.isDead) {
        player.takeDamage(p.damage, { bleedChance: 0.12, source: 'spitter_acid' });
        this.projectileGroup.remove(p.mesh);
        this.spitProjectiles.splice(i, 1);
      } else if (p.life <= 0 || p.mesh.position.y <= groundY || hitWall) {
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

  updateWaveAndHordeDirector(dt, player) {
    const isNight = this.isEnvironmentNight();

    if (this.hordeCooldown > 0) {
      this.hordeCooldown = Math.max(0, this.hordeCooldown - dt);
    }

    // Transicao Dia -> Noite inicia nova onda escalonada!
    if (isNight && !this.wasNight) {
      this.waveNumber = Math.max(this.waveNumber + 1, this.environment.dayNumber || 1);
      this.nightSpawnsRemaining = Math.min(26, 8 + this.waveNumber * 4);
      this.nightSpawnTimer = 1.2;
      if (this.onWaveStart) this.onWaveStart(this.waveNumber);
    }
    if (!isNight && this.wasNight) {
      this.hordeActive = false;
      this.nightSpawnsRemaining = 0;
    }
    this.wasNight = isNight;

    // Gatilho da Horda Noturna (> 12m fora das paredes da cabana durante a noite!)
    const cabinDist = this.cabin.getDistanceFromCabin(player.position);
    if (isNight && cabinDist > CONFIG.HORDE_TRIGGER_DISTANCE) {
      if (!this.hordeActive && this.hordeCooldown <= 0) {
        this.triggerForestHorde(player.position);
      }
    } else if (cabinDist <= CONFIG.HORDE_TRIGGER_DISTANCE - 2.0) {
      this.hordeActive = false;
    }

    // Spawns da onda noturna
    if (isNight && this.nightSpawnsRemaining > 0) {
      this.nightSpawnTimer -= dt;
      if (this.nightSpawnTimer <= 0) {
        this.nightSpawnTimer = 2.4;
        const batch = Math.min(2, this.nightSpawnsRemaining);
        for (let b = 0; b < batch; b++) {
          const cls = this.pickWaveClass(this.waveNumber);
          const pos = this.findSafeSpawnAround(new THREE.Vector3(0, 0, 0), 20, 36);
          this.spawnZombie(cls, pos, { forceChase: true });
          this.nightSpawnsRemaining--;
        }
      }
    }

    // Populacao ambiente somente durante a noite. Sobreviventes permanecem ao amanhecer.
    if (!isNight) return;
    this.ambientCheckTimer -= dt;
    if (this.ambientCheckTimer <= 0) {
      this.ambientCheckTimer = 4.5;
      const targetAmbient = 10;
      if (this.zombies.length < targetAmbient) {
        const dayClasses = ['WALKER', 'WALKER', 'CRAWLER', 'RUNNER', 'SPITTER', 'STALKER'];
        const cls = dayClasses[Math.floor(Math.random() * dayClasses.length)];
        const pos = this.findSafeSpawnAround(new THREE.Vector3(0, 0, 0), 22, 46);
        this.spawnZombie(cls, pos, { forceChase: false });
      }
    }
  }

  evaluateSenses(z, player) {
    if (player.isDead) return;
    const dx = player.position.x - z.position.x;
    const dz = player.position.z - z.position.z;
    const dist = Math.hypot(dx, dz);

    // 1. Olfato (triplica alcance quando o jogador esta sangrando!)
    const smellRange = player.isBleeding ? 17.5 : 5.2;
    if (dist <= smellRange) {
      z.state = 'CHASE';
      return;
    }

    // 2. Visao escalada pela exposicao de luz das 7 lampadas da cabana (reduzida por barricadas!) + lanterna + postura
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

    if (dist <= sightRange) {
      const fx = Math.sin(z.yaw);
      const fz = Math.cos(z.yaw);
      const dot = (dx / Math.max(0.01, dist)) * fx + (dz / Math.max(0.01, dist)) * fz;
      if (dot > -0.15 || dist < 4.5) {
        z.state = 'CHASE';
      }
    }
  }

  chooseTargetPoint(z, player) {
    const zInside = Math.abs(z.position.x) < 5.85 && Math.abs(z.position.z) < 4.85;
    const pInside = Math.abs(player.position.x) < 5.85 && Math.abs(player.position.z) < 4.85;

    // Se o zumbi esta fora da cabana e o jogador esta dentro, escolhe a porta/janela mais vantajosa!
    if (!zInside && pInside && this.entryPoints.length > 0) {
      let bestEp = null;
      let bestScore = Infinity;
      for (const ep of this.entryPoints) {
        const d = Math.hypot(ep.outsidePos.x - z.position.x, ep.outsidePos.z - z.position.z);
        const penalty = ep.isPassable() ? 0 : 3.2;
        if (d + penalty < bestScore) {
          bestScore = d + penalty;
          bestEp = ep;
        }
      }
      if (bestEp) {
        z.targetEntry = bestEp;
        const distOut = Math.hypot(bestEp.outsidePos.x - z.position.x, bestEp.outsidePos.z - z.position.z);
        if (distOut < 1.35) {
          if (bestEp.isPassable()) {
            return bestEp.insidePos;
          }
          z.state = 'ATTACK_ENTRY';
          return bestEp.outsidePos;
        }
        return bestEp.outsidePos;
      }
    }

    z.targetEntry = null;

    // Se ambos na cabana mas em andares diferentes, guia ate o pe/topo da escada correspondente!
    if (zInside && pInside) {
      const dy = player.position.y - z.position.y;
      if (dy > 1.5 && z.position.y < 1.2) {
        // Jogador no sotao -> pe da escada do sotao (x=1.8, z=4.05)
        if (Math.hypot(z.position.x - 1.8, z.position.z - 4.05) > 0.9) {
          return new THREE.Vector3(1.8, 0, 4.05);
        }
        return new THREE.Vector3(1.8, 3.0, 0.9);
      }
      if (dy < -1.5 && z.position.y > -0.5) {
        // Jogador no porao -> topo da escada do porao
        if (Math.hypot(z.position.x - -4.9, z.position.z - -1.2) > 1.0) {
          return new THREE.Vector3(-4.9, 0, -1.2);
        }
      }
    }

    return player.position;
  }

  animateZombieRig(z, dt, movingSpeed, distToPlayer) {
    z.animTime += dt * (2.5 + movingSpeed * 1.65);
    const t = z.animTime;
    const rig = z.rig;

    // Stalker camufla parcialmente longe (>5.5m) e se materializa no bote!
    if (rig.stalkerMaterials) {
      const targetOp = distToPlayer < 5.2 ? 0.98 : 0.42;
      for (const m of rig.stalkerMaterials) {
        m.opacity = lerp(m.opacity, targetOp, clamp(dt * 6, 0, 1));
      }
    }

    if (z.classKey === 'CRAWLER') {
      rig.elbows[0].rotation.x = 0.3 + Math.sin(t * 1.4) * 0.25;
      rig.elbows[1].rotation.x = 0.3 - Math.sin(t * 1.4) * 0.25;
      const crawl = Math.sin(t * 1.4);
      rig.leftArmPivot.rotation.x = -1.35 + crawl * 0.65;
      rig.rightArmPivot.rotation.x = -1.35 - crawl * 0.65;
      rig.bodyRig.position.y = Math.abs(crawl) * 0.04;
      rig.headPivot.rotation.y = Math.sin(t * 0.7) * 0.18;
      return;
    }

    if (z.state === 'SCREAMING') {
      // Gritador abre os bracos e joga a cabeca para tras urrando!
      rig.leftArmPivot.rotation.set(0.35, 0, 0.85);
      rig.rightArmPivot.rotation.set(0.35, 0, -0.85);
      rig.headPivot.rotation.x = -0.65;
      rig.jawMesh.position.y = -0.04 + Math.sin(t * 18) * 0.015;
      return;
    }

    const gait = clamp(movingSpeed / Math.max(0.1, z.cfg.speed), 0, 1);
    const stride = Math.sin(t) * gait;
    const limp = clamp((z.legDamage.leftLeg - z.legDamage.rightLeg) / z.maxHp, -0.7, 0.7);
    rig.bodyRig.position.y = Math.abs(stride) * 0.035;
    rig.bodyRig.rotation.z = Math.sin(t) * 0.045 * gait + limp * 0.18;
    rig.torsoPivot.rotation.z = -Math.sin(t) * 0.07 * gait;
    rig.headPivot.rotation.y = Math.sin(t * 0.48) * 0.10;
    rig.headPivot.rotation.x = Math.sin(t * 0.6) * 0.06;
    const legAmp = z.classKey === 'RUNNER' ? 0.85 : z.classKey === 'BRUTE' ? 0.52 : 0.62;
    rig.leftLegPivot.rotation.x = stride * legAmp * (1 - Math.max(0, limp));
    rig.rightLegPivot.rotation.x = -stride * legAmp * (1 + Math.min(0, limp));
    rig.knees[0].rotation.x = Math.max(0, -stride) * 0.58;
    rig.knees[1].rotation.x = Math.max(0, stride) * 0.58;
    rig.elbows[0].rotation.x = -0.28 - Math.max(0, stride) * 0.2;
    rig.elbows[1].rotation.x = -0.34 - Math.max(0, -stride) * 0.2;

    // Animacao de golpe de ataque
    const atkPulse = z.attackTimer > z.cfg.attackCooldown - 0.36
      ? Math.sin(((z.cfg.attackCooldown - z.attackTimer) / 0.36) * Math.PI)
      : 0;

    if (z.classKey === 'RUNNER') {
      rig.torsoPivot.rotation.x = 0.28;
      rig.leftArmPivot.rotation.x = -0.95 - stride * 0.55 - atkPulse * 0.95;
      rig.rightArmPivot.rotation.x = -0.95 + stride * 0.55 - atkPulse * 0.95;
    } else if (z.classKey === 'BRUTE') {
      rig.torsoPivot.rotation.x = 0.18;
      rig.leftArmPivot.rotation.x = -0.65 - atkPulse * 1.25 + stride * 0.25;
      rig.rightArmPivot.rotation.x = -0.65 - atkPulse * 1.25 - stride * 0.25;
    } else {
      rig.torsoPivot.rotation.x = 0.14 + Math.sin(t * 0.5) * 0.05;
      rig.leftArmPivot.rotation.x = -1.28 + Math.sin(t * 0.8) * 0.16 - atkPulse * 0.85;
      rig.rightArmPivot.rotation.x = -1.22 - Math.sin(t * 0.8) * 0.16 - atkPulse * 0.85;
    }

    rig.leftArmPivot.rotation.z = 0.08;
    rig.rightArmPivot.rotation.z = -0.08;
    if (z.hitReaction && z.hitReaction.time > 0) {
      z.hitReaction.time = Math.max(0, z.hitReaction.time - dt);
      const flinch = Math.sin((z.hitReaction.time / 0.32) * Math.PI);
      if (z.hitReaction.zone === 'head') rig.headPivot.rotation.x -= flinch * 0.55;
      else if (z.hitReaction.zone === 'leftArm') rig.leftArmPivot.rotation.z += flinch * 0.5;
      else if (z.hitReaction.zone === 'rightArm') rig.rightArmPivot.rotation.z -= flinch * 0.5;
      else rig.torsoPivot.rotation.x -= flinch * 0.22;
    }
    rig.headPivot.rotation.z = (z.classKey === 'WALKER' ? 0.18 : 0) + Math.sin(t * 0.4) * 0.05;
    rig.jawMesh.position.y = 0.02 - atkPulse * 0.035;
  }

  update(dt, player, otherPlayers = []) {
    this.navRebuildTimer -= dt;
    if (this.navRebuildTimer <= 0) {
      this.navRebuildTimer = 0.65;
      this.navGrid.rebuild(this.collision, this.entryPoints);
    }

    this.updateWaveAndHordeDirector(dt, player);
    this.updateSpitProjectiles(dt, player);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.hp <= 0) continue;
      const candidates = [player, ...otherPlayers].filter(p => !p.isDead);
      const target = candidates.reduce((best, p) => !best || p.position.distanceToSquared(z.position) < best.position.distanceToSquared(z.position) ? p : best, null) || player;

      if (z.attackTimer > 0) z.attackTimer = Math.max(0, z.attackTimer - dt);
      if (z.spitTimer > 0) z.spitTimer = Math.max(0, z.spitTimer - dt);
      if (z.screamCooldown > 0) z.screamCooldown = Math.max(0, z.screamCooldown - dt);

      const distToPlayer = Math.hypot(
        target.position.x - z.position.x,
        target.position.z - z.position.z
      );
      const dyPlayer = Math.abs(target.position.y - z.position.y);

      // Estado: preso em armadilha de urso!
      if (z.trapTimer > 0) {
        z.trapTimer = Math.max(0, z.trapTimer - dt);
        if (z.trapTimer <= 0) z.state = 'CHASE';
        this.animateZombieRig(z, dt, 0, distToPlayer);
        continue;
      }

      // Estado: atordoado por impacto
      if (z.staggerTimer > 0) {
        z.staggerTimer = Math.max(0, z.staggerTimer - dt);
        this.animateZombieRig(z, dt, 0, distToPlayer);
        continue;
      }

      // Estado: Gritador urrando para convocar reforcos!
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

      // Habilidade especial do Gritador ao avistar o jogador
      if (
        z.classKey === 'SCREAMER' &&
        z.state === 'CHASE' &&
        z.screamCooldown <= 0 &&
        distToPlayer < 19.0
      ) {
        z.state = 'SCREAMING';
        z.screamCastTimer = 1.05;
        z.screamCooldown = z.cfg.screamCooldown;
        continue;
      }

      // Habilidade especial do Cuspidor Acido a media distancia
      if (
        z.classKey === 'SPITTER' &&
        z.state === 'CHASE' &&
        z.spitTimer <= 0 &&
        distToPlayer > 3.6 &&
        distToPlayer <= z.cfg.spitRange &&
        dyPlayer < 2.4 &&
        !target.isDead
      ) {
        const zInside = Math.abs(z.position.x) < 5.85 && Math.abs(z.position.z) < 4.85;
        const pInside = Math.abs(target.position.x) < 5.85 && Math.abs(target.position.z) < 4.85;
        if (zInside === pInside) {
          z.spitTimer = z.cfg.spitCooldown;
          const mouthPos = z.position.clone().add(new THREE.Vector3(0, 1.45, 0));
          const aimPos = target.position.clone().add(new THREE.Vector3(0, target.currentHeight * 0.65, 0));
          this.spawnAcidSpit(mouthPos, aimPos, z.cfg.spitDamage);
        }
      }

      let moveGoal = null;
      let moveSpeed = z.cfg.speed;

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
        if (z.targetEntry.isPassable()) {
          z.state = 'CHASE';
        } else if (z.attackTimer <= 0) {
          z.attackTimer = z.cfg.attackCooldown;
          const res = this.cabin.zombieStrikeEntry(
            z.targetEntry,
            z.cfg.damage * z.cfg.barricadeMult
          );
          if (this.onBarricadeAttacked) this.onBarricadeAttacked(res);
          if (res.breached) {
            this.navGrid.rebuild(this.collision, this.entryPoints);
            z.state = 'CHASE';
          }
        }
      } else {
        // CHASE / ATTACK_PLAYER
        if (distToPlayer <= z.cfg.attackRange && dyPlayer < 1.45 && !target.isDead) {
          moveSpeed = 0;
          const faceX = target.position.x - z.position.x;
          const faceZ = target.position.z - z.position.z;
          z.yaw = Math.atan2(faceX, faceZ);
          z.rig.root.rotation.y = z.yaw;

          if (z.attackTimer <= 0) {
            z.attackTimer = z.cfg.attackCooldown;
            const knockDir = new THREE.Vector3(faceX, 0, faceZ).normalize();
            target.takeDamage(z.cfg.damage, {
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
              Math.abs(z.position.x) < 22 &&
              Math.abs(z.position.z) < 22 &&
              Math.abs(targetPt.x) < 22 &&
              Math.abs(targetPt.z) < 22;

            if (nearCabin) {
              z.pathTimer -= dt;
              if (z.pathTimer <= 0) {
                z.pathTimer = 0.48 + Math.random() * 0.25;
                z.path = this.navGrid.findPath(z.position.x, z.position.z, targetPt.x, targetPt.z);
              }
              while (
                z.path.length > 0 &&
                Math.hypot(z.path[0].x - z.position.x, z.path[0].z - z.position.z) < 0.58
              ) {
                z.path.shift();
              }
              moveGoal = z.path.length > 0 ? z.path[0] : targetPt;
            } else {
              moveGoal = targetPt;
            }
          }
        }
      }

      const legInjury = Math.max(z.legDamage.leftLeg, z.legDamage.rightLeg) / z.maxHp;
      moveSpeed *= Math.max(0.42, 1 - legInjury * 0.8);
      let actualSpeed = 0;
      if (moveGoal && moveSpeed > 0.01) {
        let vx = moveGoal.x - z.position.x;
        let vz = moveGoal.z - z.position.z;
        const vLen = Math.hypot(vx, vz);
        if (vLen > 0.05) {
          vx /= vLen;
          vz /= vLen;

          // Separacao suave entre zumbis para nao empilharem no mesmo ponto
          for (let j = 0; j < this.zombies.length; j++) {
            if (i === j) continue;
            const o = this.zombies[j];
            const sx = z.position.x - o.position.x;
            const sz = z.position.z - o.position.z;
            const sd = Math.hypot(sx, sz);
            const minSep = z.cfg.radius + o.cfg.radius + 0.12;
            if (sd > 0.001 && sd < minSep) {
              const push = ((minSep - sd) / minSep) * 1.1;
              vx += (sx / sd) * push;
              vz += (sz / sd) * push;
            }
          }

          const nLen = Math.hypot(vx, vz) || 1;
          vx /= nLen;
          vz /= nLen;

          const prevX = z.position.x;
          const prevZ = z.position.z;
          z.position.x += vx * moveSpeed * dt;
          z.position.z += vz * moveSpeed * dt;
          this.collision.resolveHorizontal(z.position, z.cfg.radius, z.position.y, z.cfg.height);

          actualSpeed = Math.hypot(z.position.x - prevX, z.position.z - prevZ) / Math.max(0.001, dt);
          const targetYaw = Math.atan2(vx, vz);
          let yawDiff = targetYaw - z.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          z.yaw += yawDiff * clamp(dt * 9, 0, 1);
          z.rig.root.rotation.y = z.yaw;
        }
      }

      // Gravidade e suporte de piso/escadas
      const supportY = this.collision.getSupportHeight(z.position.x, z.position.z, z.position.y);
      if (z.position.y <= supportY + 0.06) {
        z.position.y = lerp(z.position.y, supportY, clamp(dt * 16, 0, 1));
        z.velocityY = 0;
      } else {
        z.velocityY -= 19.6 * dt;
        z.position.y = Math.max(supportY, z.position.y + z.velocityY * dt);
      }

      this.animateZombieRig(z, dt, actualSpeed, distToPlayer);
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
      z.rig.root.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
      if (z.rig.stalkerMaterials) z.rig.stalkerMaterials.forEach(mat => mat.dispose());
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
