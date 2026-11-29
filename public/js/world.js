import * as THREE from 'three';
import { CONFIG } from './config.js?v=1.6.1';
import { clamp, lerp, applyBoxWorldUVs } from './utils.js?v=1.6.1';

export class CabinWorld {
  constructor(scene, collision, textures) {
    this.scene = scene;
    this.collision = collision;
    this.textures = textures;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.interactables = [];
    this.occluders = [];
    this.doors = [];
    this.windows = [];
    this.barricades = [];
    this.lamps = [];
    this.daylightProbes = [];
    this.fireplaceLight = null;
    this.emberMeshes = [];
    this.flameMeshes = [];
    this.generator = null;
    this.radio = null;
    this.survivorNpc = null;
    this.loreNotes = [];
    this.storyFragments = [];
    this.eliasBookObj = null;
    this.basementFragmentObj = null;
    this.blackoutActive = false;
    this.timeAcc = 0;

    this.materials = this.createMaterials();
    this.buildCabinStructure();
    this.buildStairsAndSublevels();
    this.buildFireplace();
    this.buildInteriorProps();
    this.buildDoorsAndWindows();
    this.buildCabinLamps();
    this.buildDaylightWindowBounce();
    this.buildGeneratorRadioAndNotes();
  }

  createMaterials() {
    const t = this.textures;
    return {
      woodFloor: new THREE.MeshStandardMaterial({
        map: t.woodPlanks,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true
      }),
      logWall: new THREE.MeshStandardMaterial({
        map: t.logWall,
        roughness: 0.90,
        metalness: 0.02,
        flatShading: true
      }),
      interiorWall: new THREE.MeshStandardMaterial({
        map: t.plasterWall,
        roughness: 0.90,
        metalness: 0.02,
        flatShading: true
      }),
      stone: new THREE.MeshStandardMaterial({
        map: t.stoneWall,
        roughness: 0.92,
        metalness: 0.05,
        flatShading: true
      }),
      sootStone: new THREE.MeshStandardMaterial({
        map: t.stoneWall,
        color: 0x3b3532,
        roughness: 0.98,
        flatShading: true
      }),
      roof: new THREE.MeshStandardMaterial({
        map: t.roofShingles,
        roughness: 0.92,
        metalness: 0.05,
        flatShading: true,
        side: THREE.DoubleSide
      }),
      darkTimber: new THREE.MeshStandardMaterial({
        map: t.woodGrain,
        color: 0x7c5e46,
        roughness: 0.88,
        flatShading: true
      }),
      furnitureWood: new THREE.MeshStandardMaterial({
        map: t.woodGrain,
        color: 0xb08c69,
        roughness: 0.84,
        flatShading: true
      }),
      crateWood: new THREE.MeshStandardMaterial({
        map: t.woodGrain,
        color: 0x9e815f,
        roughness: 0.90,
        flatShading: true
      }),
      doorWood: new THREE.MeshStandardMaterial({
        map: t.woodGrain,
        color: 0x967353,
        roughness: 0.86,
        flatShading: true
      }),
      charredWood: new THREE.MeshStandardMaterial({
        map: t.bark,
        color: 0x382c26,
        roughness: 0.96,
        flatShading: true
      }),
      ironMetal: new THREE.MeshStandardMaterial({
        map: t.brushedMetal,
        color: 0x868c90,
        roughness: 0.62,
        metalness: 0.45,
        flatShading: true
      }),
      rustMetal: new THREE.MeshStandardMaterial({
        map: t.rustMetal,
        roughness: 0.76,
        metalness: 0.35,
        flatShading: true
      }),
      lampShade: new THREE.MeshStandardMaterial({
        map: t.paintedEnamel,
        color: 0x566953,
        roughness: 0.62,
        metalness: 0.18,
        side: THREE.DoubleSide,
        flatShading: true
      }),
      fabricShade: new THREE.MeshStandardMaterial({
        map: t.fabricDirty,
        color: 0xdcc79c,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
        flatShading: true
      }),
      switchPlate: new THREE.MeshStandardMaterial({
        map: t.paintedEnamel,
        color: 0xd2ccb8,
        roughness: 0.72,
        flatShading: true
      }),
      switchRocker: new THREE.MeshStandardMaterial({
        map: t.paintedEnamel,
        color: 0x48433d,
        roughness: 0.68,
        flatShading: true
      }),
      fabric: new THREE.MeshStandardMaterial({
        map: t.fabricDirty,
        color: 0xc9bca8,
        roughness: 0.92,
        flatShading: true
      }),
      rugFabric: new THREE.MeshStandardMaterial({
        map: t.fabricDirty,
        color: 0x7c4f43,
        roughness: 0.95,
        flatShading: true
      }),
      mattressRed: new THREE.MeshStandardMaterial({
        map: t.fabricDirty,
        color: 0x9c4e48,
        roughness: 0.92,
        flatShading: true
      }),
      porcelain: new THREE.MeshStandardMaterial({
        map: t.paintedEnamel,
        color: 0xdedcd2,
        roughness: 0.38,
        metalness: 0.05,
        flatShading: true
      }),
      mirrorGlass: new THREE.MeshStandardMaterial({
        color: 0x9ab0b8,
        roughness: 0.18,
        metalness: 0.65,
        flatShading: true
      }),
      glassPane: new THREE.MeshStandardMaterial({
        color: 0x8ea8ae,
        transparent: true,
        opacity: 0.24,
        roughness: 0.3,
        metalness: 0.1
      }),
      ember: new THREE.MeshBasicMaterial({
        color: 0xff5412
      }),
      flameOuter: new THREE.MeshBasicMaterial({
        color: 0xff7718,
        transparent: true,
        opacity: 0.92
      }),
      flameInner: new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.95
      })
    };
  }

  addBlock(minX, maxX, minY, maxY, minZ, maxZ, material, collide = true, castShadow = false, tileMeters = 1.6, occlude = true) {
    const sx = maxX - minX;
    const sy = maxY - minY;
    const sz = maxZ - minZ;
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return null;

    const geom = applyBoxWorldUVs(new THREE.BoxGeometry(sx, sy, sz), sx, sy, sz, tileMeters);
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);

    if (occlude) {
      this.occluders.push(mesh);
    }

    if (collide) {
      this.collision.addBox(minX, maxX, minY, maxY, minZ, maxZ);
    }
    return mesh;
  }

  addInclinedBeam(xCenter, yStart, zStart, yEnd, zEnd, widthX, heightY, material) {
    const dz = zEnd - zStart;
    const dy = yEnd - yStart;
    const len = Math.hypot(dz, dy);
    const geom = applyBoxWorldUVs(new THREE.BoxGeometry(widthX, heightY, len), widthX, heightY, len, 1.4);
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.set(xCenter, (yStart + yEnd) * 0.5, (zStart + zEnd) * 0.5);
    // Quando local +Z aponta para (0, dy, dz), rotacao em X = -atan2(dy, dz)
    mesh.rotation.x = -Math.atan2(dy, dz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.occluders.push(mesh);
    return mesh;
  }

  addWallZ(z, xStart, xEnd, yBottom, yTop, thickness, material, openings = []) {
    const zMin = z - thickness * 0.5;
    const zMax = z + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.min - b.min);
    let cursor = xStart;

    for (const op of sorted) {
      if (op.min > cursor) {
        this.addBlock(cursor, op.min, yBottom, yTop, zMin, zMax, material, true, true, 1.8);
      }
      if (op.bottom > yBottom) {
        this.addBlock(op.min, op.max, yBottom, op.bottom, zMin, zMax, material, true, true, 1.8);
      }
      if (op.top < yTop) {
        this.addBlock(op.min, op.max, op.top, yTop, zMin, zMax, material, true, true, 1.8);
      }
      cursor = op.max;
    }
    if (cursor < xEnd) {
      this.addBlock(cursor, xEnd, yBottom, yTop, zMin, zMax, material, true, true, 1.8);
    }
  }

  addWallX(x, zStart, zEnd, yBottom, yTop, thickness, material, openings = []) {
    const xMin = x - thickness * 0.5;
    const xMax = x + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.min - b.min);
    let cursor = zStart;

    for (const op of sorted) {
      if (op.min > cursor) {
        this.addBlock(xMin, xMax, yBottom, yTop, cursor, op.min, material, true, true, 1.8);
      }
      if (op.bottom > yBottom) {
        this.addBlock(xMin, xMax, yBottom, op.bottom, op.min, op.max, material, true, true, 1.8);
      }
      if (op.top < yTop) {
        this.addBlock(xMin, xMax, op.top, yTop, op.min, op.max, material, true, true, 1.8);
      }
      cursor = op.max;
    }
    if (cursor < zEnd) {
      this.addBlock(xMin, xMax, yBottom, yTop, cursor, zEnd, material, true, true, 1.8);
    }
  }

  addFloorWithHole(minX, maxX, minZ, maxZ, yBottom, yTop, material, hole) {
    if (!hole) {
      this.addBlock(minX, maxX, yBottom, yTop, minZ, maxZ, material, false, false, 1.8);
      return;
    }
    this.addBlock(minX, hole.minX, yBottom, yTop, minZ, maxZ, material, false, false, 1.8);
    this.addBlock(hole.maxX, maxX, yBottom, yTop, minZ, maxZ, material, false, false, 1.8);
    this.addBlock(hole.minX, hole.maxX, yBottom, yTop, minZ, hole.minZ, material, false, false, 1.8);
    this.addBlock(hole.minX, hole.maxX, yBottom, yTop, hole.maxZ, maxZ, material, false, false, 1.8);
  }

  buildCabinStructure() {
    const m = this.materials;

    // Alicerce perimetral de pedra (colisor ativo ate Y=-0.55 impedindo passagem sob o piso)
    this.addBlock(-6.12, 6.12, -0.55, 0.0, 4.88, 5.14, m.stone, true, true, 1.6);
    this.addBlock(-6.12, 6.12, -0.55, 0.0, -5.14, -4.88, m.stone, true, true, 1.6);
    this.addBlock(-6.14, -5.88, -0.55, 0.0, -5.12, 5.12, m.stone, true, true, 1.6);
    this.addBlock(5.88, 6.14, -0.55, 0.0, -5.12, 5.12, m.stone, true, true, 1.6);

    const basementHole = { minX: 4.2, maxX: 5.6, minZ: 0.8, maxZ: 4.2 };
    this.addFloorWithHole(-6.0, 6.0, -5.0, 5.0, -0.2, 0.0, m.woodFloor, basementHole);
    this.collision.addFloor(-6.0, 6.0, -5.0, 5.0, 0.0, basementHole);

    const atticHole = { minX: 1.18, maxX: 2.56, minZ: -0.45, maxZ: 2.95 };
    this.atticStairNav = {
      minX: 1.18,
      maxX: 2.56,
      centerX: 1.87,
      topZ: -0.45,
      bottomZ: 2.95,
      bottomEntryZ: 3.62,
      topExitZ: -1.05,
      clearWestX: 0.52
    };
    this.addFloorWithHole(-6.0, 6.0, -5.0, 5.0, 2.84, 3.0, m.woodFloor, atticHole);
    this.collision.addFloor(-4.3, 4.3, -4.85, 4.85, 3.0, atticHole);

    this.addWallZ(5.0, -6.0, 6.0, 0.0, 3.0, 0.24, m.logWall, [
      { min: -4.2, max: -2.7, bottom: 0.95, top: 2.05 },
      { min: -0.62, max: 0.62, bottom: 0.0, top: 2.25 },
      { min: 2.7, max: 4.1, bottom: 0.95, top: 2.05 }
    ]);

    this.addWallZ(-5.0, -6.0, 6.0, 0.0, 3.0, 0.24, m.logWall, [
      { min: -4.3, max: -2.8, bottom: 0.95, top: 2.05 },
      { min: 2.65, max: 3.85, bottom: 0.0, top: 2.25 }
    ]);

    this.addWallX(-6.0, -5.0, 5.0, 0.0, 3.0, 0.24, m.logWall, [
      { min: 1.1, max: 2.6, bottom: 0.95, top: 2.05 }
    ]);

    this.addWallX(6.0, -5.0, 5.0, 0.0, 3.0, 0.24, m.logWall, [
      { min: -2.8, max: -1.3, bottom: 0.95, top: 2.05 }
    ]);

    this.addWallZ(-0.2, -6.0, -1.2, 0.0, 2.84, 0.16, m.interiorWall, [
      { min: -2.75, max: -1.65, bottom: 0.0, top: 2.2 }
    ]);
    this.addWallX(-1.2, -5.0, -0.2, 0.0, 2.84, 0.16, m.interiorWall, []);
    this.addWallX(1.5, -5.0, -1.8, 0.0, 2.84, 0.16, m.interiorWall, []);
    this.addWallZ(-1.8, -1.2, 1.5, 0.0, 2.84, 0.16, m.interiorWall, [
      { min: -0.45, max: 0.55, bottom: 0.0, top: 2.2 }
    ]);

    for (let z = -3.6; z <= 3.8; z += 2.4) {
      if (z + 0.07 > atticHole.minZ && z - 0.07 < atticHole.maxZ) {
        this.addBlock(-5.9, atticHole.minX, 2.74, 2.84, z - 0.07, z + 0.07, m.darkTimber, false, false);
        this.addBlock(atticHole.maxX, 5.9, 2.74, 2.84, z - 0.07, z + 0.07, m.darkTimber, false, false);
      } else {
        this.addBlock(-5.9, 5.9, 2.74, 2.84, z - 0.07, z + 0.07, m.darkTimber, false, false);
      }
    }

    // Coluna estrutural maciça do térreo até encostar no telhado inclinado no topo da escada do sótão
    this.addBlock(0.90, 1.14, 0.0, 5.54, -0.57, -0.33, m.darkTimber, true, true, 1.4);

    // Varanda frontal (com base solida sob o deck)
    this.addBlock(-2.8, 2.8, -0.45, -0.02, 5.0, 6.65, m.woodFloor, true, true, 1.8);
    this.collision.addFloor(-2.8, 2.8, 5.0, 6.65, -0.02, null);
    this.collision.addRamp(-1.4, 1.4, 6.65, 7.25, -0.02, -0.16);
    this.addBlock(-1.4, 1.4, -0.35, -0.08, 6.65, 7.2, m.darkTimber, false, true);

    this.addBlock(-2.75, -2.55, -0.02, 2.65, 6.45, 6.65, m.darkTimber, true, true);
    this.addBlock(2.55, 2.75, -0.02, 2.65, 6.45, 6.65, m.darkTimber, true, true);
    this.addBlock(-2.8, -1.25, 0.0, 0.88, 6.5, 6.62, m.darkTimber, true, true);
    this.addBlock(1.25, 2.8, 0.0, 0.88, 6.5, 6.62, m.darkTimber, true, true);
    this.addBlock(-2.8, -2.68, 0.0, 0.88, 5.0, 6.62, m.darkTimber, true, true);
    this.addBlock(2.68, 2.8, 0.0, 0.88, 5.0, 6.62, m.darkTimber, true, true);
    this.addBlock(-2.9, 2.9, 2.62, 2.78, 4.95, 6.75, m.roof, true, true);

    const slopeLen = Math.hypot(6.35, 3.25);
    const slopeAngle = Math.atan2(3.25, 6.35);

    const leftRoof = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(slopeLen, 0.18, 10.7), slopeLen, 0.18, 10.7, 2.0),
      m.roof
    );
    leftRoof.position.set(-3.175, 4.55, 0);
    leftRoof.rotation.z = slopeAngle;
    leftRoof.castShadow = true;
    leftRoof.receiveShadow = true;
    this.group.add(leftRoof);
    this.occluders.push(leftRoof);

    const rightRoof = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(slopeLen, 0.18, 10.7), slopeLen, 0.18, 10.7, 2.0),
      m.roof
    );
    rightRoof.position.set(3.175, 4.55, 0);
    rightRoof.rotation.z = -slopeAngle;
    rightRoof.castShadow = true;
    rightRoof.receiveShadow = true;
    this.group.add(rightRoof);
    this.occluders.push(rightRoof);

    this.buildGableWall(5.0, m.logWall);
    this.buildGableWall(-5.0, m.logWall);

    // Colisores escalonados das águas inclinadas do telhado e oitões (impedem atravessar em pé ou agachado!)
    this.collision.addBox(-3.85, -2.95, 4.18, 5.5, -5.05, 5.05, 'attic-eave');
    this.collision.addBox(2.95, 3.85, 4.18, 5.5, -5.05, 5.05, 'attic-eave');
    this.collision.addBox(-6.05, -3.82, 3.0, 5.5, -5.05, 5.05, 'attic-wall');
    this.collision.addBox(3.82, 6.05, 3.0, 5.5, -5.05, 5.05, 'attic-wall');
    this.collision.addBox(-6.05, 6.05, 3.0, 6.08, 4.88, 5.12, 'attic-gable');
    this.collision.addBox(-6.05, 6.05, 3.0, 6.08, -5.12, -4.88, 'attic-gable');

    this.addBlock(-0.10, 0.10, 5.82, 6.04, -5.0, 5.0, m.darkTimber, false, false, 1.4);
  }

  buildGableWall(zPos, material) {
    const shape = new THREE.Shape();
    shape.moveTo(-6.05, 3.0);
    shape.lineTo(6.05, 3.0);
    shape.lineTo(0, 6.05);
    shape.closePath();

    const winHole = new THREE.Path();
    winHole.moveTo(-0.55, 3.85);
    winHole.lineTo(0.55, 3.85);
    winHole.lineTo(0.55, 4.75);
    winHole.lineTo(-0.55, 4.75);
    winHole.closePath();
    shape.holes.push(winHole);

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
    const uvAttr = extrude.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * 0.55, uvAttr.getY(i) * 0.55);
    }
    const mesh = new THREE.Mesh(extrude, material);
    mesh.position.set(0, 0, zPos - 0.1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.occluders.push(mesh);

    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.86, 0.05), this.materials.glassPane);
    pane.position.set(0, 4.3, zPos);
    this.group.add(pane);
    this.occluders.push(pane);
  }

  buildStairsAndSublevels() {
    const m = this.materials;

    // Piso e paredes de pedra do Porão (todas com colisao e oclusao balistica)
    this.addBlock(-1.65, 5.88, -2.78, -2.6, -3.65, 4.55, m.stone, false, true, 1.6);
    this.collision.addFloor(-1.5, 5.6, -3.5, 4.35, -2.6, null);

    this.addBlock(-1.75, -1.5, -2.6, -0.2, -3.65, 4.55, m.stone, true, true, 1.6);
    this.addBlock(5.60, 5.95, -2.6, -0.2, -3.65, 4.55, m.stone, true, true, 1.6);
    this.addBlock(-1.75, 5.95, -2.6, -0.2, -3.78, -3.5, m.stone, true, true, 1.6);
    this.addBlock(-1.75, 5.95, -2.6, -0.2, 4.35, 4.65, m.stone, true, true, 1.6);
    this.addBlock(4.06, 4.22, -2.6, -0.2, 1.85, 4.38, m.stone, true, true, 1.6);

    // ESCADA DO PORÃO: degraus + espelhos fechados + duas vigas inclinadas laterais (banzos) + pilares de apoio!
    this.collision.addRamp(4.25, 5.55, 0.8, 4.2, -2.6, 0.0);
    const bSteps = 12;
    for (let i = 0; i < bSteps; i++) {
      const t0 = i / bSteps;
      const t1 = (i + 1) / bSteps;
      const z0 = lerp(0.8, 4.2, t0);
      const z1 = lerp(0.8, 4.2, t1);
      const yTop = lerp(-2.6, 0.0, (i + 0.5) / bSteps);
      const yPrev = lerp(-2.6, 0.0, Math.max(0, (i - 0.5) / bSteps));
      // Pisada + espelho fechado
      this.addBlock(4.22, 5.60, yTop - 0.08, yTop, z0, z1 + 0.04, m.furnitureWood, false, true, 1.0);
      this.addBlock(4.24, 5.58, Math.min(yPrev, yTop - 0.24), yTop - 0.07, z0, z0 + 0.08, m.darkTimber, false, false, 1.0);
    }
    this.addInclinedBeam(4.24, -2.55, 0.82, -0.08, 4.20, 0.11, 0.24, m.darkTimber);
    this.addInclinedBeam(5.55, -2.55, 0.82, -0.08, 4.20, 0.11, 0.24, m.darkTimber);
    this.addBlock(4.18, 4.32, -2.6, -1.18, 2.32, 2.48, m.darkTimber, true, true, 1.2);

    this.addBlock(4.08, 4.2, 0.0, 0.92, 0.75, 4.2, m.darkTimber, true, true);
    this.addBlock(4.08, 5.65, 0.0, 0.92, 0.72, 0.84, m.darkTimber, true, true);
    // Guarda lateral da descida do porão (impede cair pela lateral antes do fundo Z=0.8..1.85)
    this.collision.addBox(4.06, 4.22, -1.65, 0.92, 1.55, 4.2, 'basement-stair-guard');

    // ESCADA DO SÓTÃO LARGA E RECUADA (amplo hall livre de ~1.93m na base Z=2.95..4.88 para jogador e zumbis!):
    // - Vão livre de 1.38m de largura (X=1.18..2.56) permitindo passagem fluida de todas as classes de zumbis
    // - 2 vigas inclinadas laterais maciças (banzos) do chão (Z=2.99, Y=0.04) ao piso do sótão (Z=-0.45, Y=2.88)
    // - Espelhos fechados conectando cada degrau + pilares/corrimãos fora do canal de subida
    this.collision.addRamp(1.18, 2.56, -0.45, 2.95, 3.0, 0.0);
    const aSteps = 13;
    for (let i = 0; i < aSteps; i++) {
      const t0 = i / aSteps;
      const t1 = (i + 1) / aSteps;
      const z0 = lerp(-0.45, 2.95, t0);
      const z1 = lerp(-0.45, 2.95, t1);
      const yTop = lerp(3.0, 0.0, (i + 0.5) / aSteps);
      const yNext = lerp(3.0, 0.0, Math.min(1, (i + 1.5) / aSteps));
      // Pisada em madeira + espelho traseiro ligando ao degrau inferior
      this.addBlock(1.18, 2.56, yTop - 0.07, yTop, z0, z1 + 0.04, m.furnitureWood, false, true, 1.0);
      this.addBlock(1.20, 2.54, Math.min(yNext, yTop - 0.25), yTop - 0.05, z1 - 0.04, z1 + 0.04, m.darkTimber, false, false, 1.0);
    }
    // Soleira larga de madeira na base da escada indicando a entrada ampla
    this.addBlock(1.16, 2.58, 0.0, 0.03, 2.92, 3.16, m.furnitureWood, false, false, 1.0);

    // Vigas laterais inclinadas (banzos de sustentação) segurando todos os degraus de ponta a ponta
    this.addInclinedBeam(1.14, 2.88, -0.45, 0.04, 2.99, 0.11, 0.26, m.darkTimber);
    this.addInclinedBeam(2.60, 2.88, -0.45, 0.04, 2.99, 0.11, 0.26, m.darkTimber);

    // Pilares verticais de madeira apoiando a escada no chão + travessas horizontais (sem obstruir o canal!)
    // Par traseiro junto à chegada no sótão (Z = -0.43, Y = 0..2.92)
    this.addBlock(2.58, 2.72, 0.0, 2.92, -0.51, -0.35, m.darkTimber, true, true, 1.2);
    this.addBlock(1.12, 2.66, 2.66, 2.84, -0.50, -0.36, m.darkTimber, false, false, 1.2);

    // Par intermediário de sustentação no meio do vão (Z = 1.11, Y = 0..1.52) + viga transversal visual sob os banzos
    this.addBlock(1.04, 1.17, 0.0, 1.52, 1.04, 1.18, m.darkTimber, true, true, 1.2);
    this.addBlock(2.57, 2.70, 0.0, 1.52, 1.04, 1.18, m.darkTimber, true, true, 1.2);
    this.addBlock(1.04, 2.70, 1.32, 1.48, 1.05, 1.17, m.darkTimber, false, false, 1.2);

    // Mão-francesa / escoras diagonais ligando os pilares intermediários à viga superior
    this.addInclinedBeam(1.13, 2.72, -0.39, 1.42, 1.09, 0.08, 0.11, m.darkTimber);
    this.addInclinedBeam(2.61, 2.72, -0.39, 1.42, 1.09, 0.08, 0.11, m.darkTimber);

    // Pontaletes baixos na base da escada (Z = 2.95) + corrimãos inclinados acompanhando toda a subida!
    this.addBlock(1.09, 1.18, 0.0, 0.96, 2.89, 3.01, m.darkTimber, false, false, 1.0);
    this.addBlock(2.56, 2.65, 0.0, 0.96, 2.89, 3.01, m.darkTimber, false, false, 1.0);
    this.addInclinedBeam(1.14, 3.82, -0.43, 0.92, 2.95, 0.07, 0.08, m.darkTimber);
    this.addInclinedBeam(2.60, 3.82, -0.43, 0.92, 2.95, 0.07, 0.08, m.darkTimber);
    // Balaustres verticais ligando os banzos aos corrimãos
    for (const bz of [0.30, 1.11, 2.00]) {
      const frac = (bz - -0.43) / (2.95 - -0.43);
      const yBase = lerp(2.88, 0.08, frac);
      const yRail = lerp(3.82, 0.92, frac);
      this.addBlock(1.11, 1.17, yBase, yRail, bz - 0.03, bz + 0.03, m.darkTimber, false, false, 1.0);
      this.addBlock(2.57, 2.63, yBase, yRail, bz - 0.03, bz + 0.03, m.darkTimber, false, false, 1.0);
    }

    // Guarda-corpo de madeira no piso superior do sótão + colisores laterais deixando 1.40m livres no centro
    this.addBlock(1.08, 1.17, 3.0, 3.88, -0.33, 3.00, m.darkTimber, true, true);
    this.addBlock(2.57, 2.66, 3.0, 3.88, -0.45, 3.00, m.darkTimber, true, true);
    this.addBlock(1.08, 2.66, 3.0, 3.88, 2.93, 3.03, m.darkTimber, true, true);
    this.collision.addBox(1.08, 1.17, 0.0, 2.65, 1.08, 2.85, 'attic-stair-rail-l-low');
    this.collision.addBox(2.57, 2.66, 0.0, 2.65, 1.08, 2.85, 'attic-stair-rail-r-low');
    this.collision.addBox(1.08, 1.17, 2.15, 3.88, -0.35, 1.08, 'attic-stair-rail-l-high');
    this.collision.addBox(2.57, 2.66, 2.15, 3.88, -0.35, 1.08, 'attic-stair-rail-r-high');
  }

  buildFireplace() {
    const m = this.materials;

    this.addBlock(-5.88, -4.58, 0.0, 0.16, 2.74, 4.62, m.stone, false, false, 1.2);
    this.addBlock(-5.64, -4.92, 0.16, 0.20, 3.18, 4.18, m.sootStone, false, false, 1.0);

    this.addBlock(-5.88, -4.90, 0.16, 1.22, 2.82, 3.20, m.stone, false, true, 1.2);
    this.addBlock(-5.88, -4.90, 0.16, 1.22, 4.16, 4.54, m.stone, false, true, 1.2);

    this.addBlock(-5.88, -5.60, 0.16, 1.28, 3.20, 4.16, m.sootStone, false, false, 1.0);
    this.addBlock(-5.62, -4.94, 0.20, 1.22, 3.20, 3.25, m.sootStone, false, false, 1.0);
    this.addBlock(-5.62, -4.94, 0.20, 1.22, 4.11, 4.16, m.sootStone, false, false, 1.0);

    this.addBlock(-5.88, -4.88, 1.22, 1.54, 2.80, 4.56, m.stone, false, true, 1.2);
    this.addBlock(-5.88, -4.72, 1.54, 1.64, 2.72, 4.64, m.darkTimber, false, true, 1.2);

    this.addBlock(-5.88, -5.12, 1.64, 6.65, 3.12, 4.24, m.stone, false, true, 1.4);

    this.collision.addBox(-5.9, -4.68, 0.0, 2.8, 2.74, 4.62, 'fireplace');
    this.collision.addBox(-5.9, -5.08, 3.0, 5.8, 3.08, 4.28, 'chimney-attic');

    this.addBlock(-5.48, -5.06, 0.20, 0.26, 3.34, 3.40, m.ironMetal, false, false);
    this.addBlock(-5.48, -5.06, 0.20, 0.26, 3.96, 4.02, m.ironMetal, false, false);
    this.addBlock(-5.44, -5.10, 0.25, 0.29, 3.30, 4.06, m.ironMetal, false, false);

    const logSpecs = [
      { pos: [-5.28, 0.34, 3.68], rot: [0.08, 0.12, Math.PI * 0.5], r: 0.085, len: 0.66 },
      { pos: [-5.18, 0.33, 3.62], rot: [-0.06, -0.22, Math.PI * 0.5], r: 0.075, len: 0.60 },
      { pos: [-5.24, 0.44, 3.72], rot: [0.32, 0.48, Math.PI * 0.44], r: 0.072, len: 0.56 }
    ];
    for (const ls of logSpecs) {
      const logMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(ls.r * 0.9, ls.r, ls.len, 6),
        m.charredWood
      );
      logMesh.position.set(ls.pos[0], ls.pos[1], ls.pos[2]);
      logMesh.rotation.set(ls.rot[0], ls.rot[1], ls.rot[2]);
      logMesh.rotation.x += Math.PI * 0.5;
      this.group.add(logMesh);
    }

    const emberCoords = [
      [-5.26, 0.24, 3.52],
      [-5.20, 0.25, 3.66],
      [-5.32, 0.24, 3.82],
      [-5.18, 0.23, 3.78],
      [-5.35, 0.25, 3.58]
    ];
    for (const [ex, ey, ez] of emberCoords) {
      const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), m.ember);
      ember.position.set(ex, ey, ez);
      this.group.add(ember);
      this.emberMeshes.push(ember);
    }

    const flameSpecs = [
      { x: -5.25, y: 0.52, z: 3.68, r: 0.14, h: 0.42, speed: 9.5, phase: 0.0 },
      { x: -5.21, y: 0.48, z: 3.52, r: 0.11, h: 0.32, speed: 11.2, phase: 1.4 },
      { x: -5.29, y: 0.49, z: 3.84, r: 0.11, h: 0.34, speed: 10.4, phase: 2.7 },
      { x: -5.18, y: 0.44, z: 3.69, r: 0.09, h: 0.26, speed: 13.1, phase: 4.1 }
    ];
    for (const fs of flameSpecs) {
      const outer = new THREE.Mesh(new THREE.ConeGeometry(fs.r, fs.h, 5), m.flameOuter);
      outer.position.set(fs.x, fs.y, fs.z);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(fs.r * 0.58, fs.h * 0.72, 4), m.flameInner);
      inner.position.set(0.02, -0.03, 0);
      outer.add(inner);
      this.group.add(outer);
      this.flameMeshes.push({ mesh: outer, baseY: fs.y, speed: fs.speed, phase: fs.phase });
    }

    this.fireplaceLight = new THREE.PointLight(0xff8438, 2.4, 11.5, 1.55);
    this.fireplaceLight.position.set(-4.72, 0.68, 3.68);
    this.group.add(this.fireplaceLight);
  }

  buildInteriorProps() {
    const m = this.materials;

    this.addBlock(-4.35, -2.45, 0.0, 0.025, 2.75, 4.55, m.rugFabric, false, false, 1.2, false);

    // Mesa da Sala + Cadeira (colisor de volume completo ate o chao + oclusao balistica)
    this.addBlock(-3.2, -1.6, 0.72, 0.8, 1.15, 2.35, m.furnitureWood, false, true, 1.2);
    this.collision.addBox(-3.2, -1.6, 0.0, 0.8, 1.15, 2.35, 'living-table');
    this.addBlock(-3.12, -3.0, 0.0, 0.72, 1.23, 1.35, m.darkTimber, false, true);
    this.addBlock(-1.8, -1.68, 0.0, 0.72, 1.23, 1.35, m.darkTimber, false, true);
    this.addBlock(-3.12, -3.0, 0.0, 0.72, 2.15, 2.27, m.darkTimber, false, true);
    this.addBlock(-1.8, -1.68, 0.0, 0.72, 2.15, 2.27, m.darkTimber, false, true);

    this.addBlock(-2.65, -2.15, 0.0, 0.46, 0.58, 1.06, m.furnitureWood, true, true);
    this.addBlock(-2.65, -2.15, 0.46, 0.95, 0.58, 0.68, m.darkTimber, true, true);

    // Estante da Sala
    this.addBlock(-5.86, -5.32, 0.0, 2.05, -0.05, 0.95, m.furnitureWood, true, true, 1.2);
    this.addBlock(-5.31, -5.26, 0.65, 0.88, 0.1, 0.45, m.mattressRed, false, false);
    this.addBlock(-5.31, -5.26, 1.22, 1.46, 0.35, 0.82, m.fabric, false, false);

    // Cozinha
    this.addBlock(5.15, 5.88, 0.0, 0.86, -4.1, -0.6, m.darkTimber, true, true, 1.2);
    this.addBlock(5.10, 5.88, 0.86, 0.93, -4.15, -0.55, m.porcelain, true, true, 1.2);
    this.addBlock(5.22, 5.76, 0.93, 0.99, -2.45, -1.75, m.ironMetal, false, false);
    this.addBlock(5.72, 5.80, 0.99, 1.22, -2.14, -2.06, m.ironMetal, false, false);
    this.addBlock(5.56, 5.76, 1.18, 1.23, -2.14, -2.06, m.ironMetal, false, false);
    this.addBlock(5.36, 5.88, 1.68, 2.42, -4.05, -2.6, m.furnitureWood, true, true, 1.2);
    this.addBlock(1.85, 3.05, 0.0, 0.76, -3.95, -2.75, m.furnitureWood, true, true, 1.2);

    // Quarto
    const bedFrame = this.addBlock(-5.82, -3.75, 0.0, 0.44, -4.75, -3.35, m.darkTimber, false, true, 1.2);
    this.collision.addBox(-5.82, -3.75, 0.0, 0.64, -4.75, -3.35, 'bedroom-bed');
    this.addBlock(-5.82, -5.66, 0.44, 1.15, -4.75, -3.35, m.darkTimber, true, true, 1.2);
    const mattress = this.addBlock(-5.64, -3.82, 0.44, 0.64, -4.7, -3.4, m.mattressRed, false, true, 1.2);
    this.addBlock(-5.58, -5.05, 0.64, 0.76, -4.55, -3.55, m.fabric, false, false, 1.0);

    this.interactables.push({
      type: 'bed',
      meshes: [bedFrame, mattress],
      position: new THREE.Vector3(-4.75, 0.6, -4.05)
    });

    this.addBlock(-5.82, -5.2, 0.0, 0.64, -3.1, -2.48, m.furnitureWood, true, true, 1.0);
    this.addBlock(-5.82, -5.1, 0.0, 2.12, -1.85, -0.55, m.furnitureWood, true, true, 1.2);

    // Banheiro
    this.addBlock(-0.98, -0.38, 0.76, 0.88, -4.88, -4.38, m.porcelain, false, true);
    this.collision.addBox(-0.98, -0.38, 0.0, 0.88, -4.88, -4.38, 'bathroom-sink');
    this.addBlock(-0.76, -0.60, 0.0, 0.76, -4.78, -4.56, m.porcelain, false, true);
    this.addBlock(-0.72, -0.64, 0.88, 1.04, -4.84, -4.76, m.ironMetal, false, false);
    this.addBlock(-0.96, -0.40, 1.18, 1.88, -4.90, -4.84, m.darkTimber, true, true);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.60, 0.03), m.mirrorGlass);
    mirror.position.set(-0.68, 1.53, -4.83);
    this.group.add(mirror);

    this.addBlock(0.55, 1.15, 0.0, 0.42, -4.78, -4.15, m.porcelain, true, true);
    this.addBlock(0.57, 1.13, 0.42, 0.46, -4.56, -4.17, m.darkTimber, false, false);
    this.addBlock(0.60, 1.10, 0.42, 0.94, -4.86, -4.56, m.porcelain, true, true);

    // Porão
    this.addBlock(-1.3, 0.1, -2.6, -1.75, -3.35, -2.3, m.crateWood, true, true, 1.0);
    this.addBlock(0.5, 1.65, -2.6, -0.75, -3.4, -2.75, m.darkTimber, true, true, 1.0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.98, 9), m.rustMetal);
    barrel.position.set(2.78, -2.11, -2.52);
    this.group.add(barrel);
    this.occluders.push(barrel);
    this.collision.addCylinder(2.78, -2.52, 0.40, -2.6, -1.55, 'basement-barrel');
    this.addBlock(1.4, 1.66, -2.6, -0.2, 0.2, 0.46, m.darkTimber, true, true, 1.2);

    // Sótão
    this.addBlock(-2.6, -1.5, 3.0, 3.75, -3.8, -2.7, m.crateWood, true, true, 1.0);
    this.addBlock(-2.4, -1.65, 3.0, 3.55, 2.1, 3.0, m.darkTimber, true, true, 1.0);
  }

  // Cria o conjunto de até 5 tábuas físicas de barricada para uma janela ou porta externa
  createBarricadeAttachment({ id, targetType, labelPt, labelEn, centerPos, rotY, spanWidth, yBase, ySpan, zOffset }) {
    const holder = new THREE.Group();
    holder.position.copy(centerPos);
    holder.rotation.y = rotY;
    this.group.add(holder);

    const tilts = [-0.052, 0.038, -0.025, 0.058, -0.034];
    const plankEntries = [];
    const allPlankMeshes = [];

    for (let i = 0; i < CONFIG.MAX_BARRICADE_PLANKS; i++) {
      const pGroup = new THREE.Group();
      const frac = (i + 0.5) / CONFIG.MAX_BARRICADE_PLANKS;
      const localY = yBase + frac * ySpan;
      pGroup.position.set(0, localY, zOffset + (i % 2 === 0 ? 0.0 : 0.018));
      pGroup.rotation.z = tilts[i % tilts.length];
      pGroup.visible = false;

      const boardMat = new THREE.MeshStandardMaterial({
        map: this.textures.woodGrain,
        color: 0xc59d70,
        roughness: 0.86,
        flatShading: true
      });
      const boardGeom = applyBoxWorldUVs(
        new THREE.BoxGeometry(spanWidth, 0.14, 0.044),
        spanWidth,
        0.14,
        0.044,
        0.9
      );
      const board = new THREE.Mesh(boardGeom, boardMat);
      board.castShadow = true;
      board.receiveShadow = true;
      pGroup.add(board);
      allPlankMeshes.push(board);

      // 4 cabeças de pregos de ferro nas extremidades da tábua
      const nailX = spanWidth * 0.5 - 0.11;
      for (const nx of [-nailX, nailX]) {
        for (const ny of [-0.034, 0.034]) {
          const nail = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.024, 0.056),
            this.materials.ironMetal
          );
          nail.position.set(nx, ny, 0);
          pGroup.add(nail);
        }
      }

      holder.add(pGroup);
      plankEntries.push({
        group: pGroup,
        board,
        boardMat,
        baseRotZ: tilts[i % tilts.length]
      });
    }

    // Malha 3D de Arame Farpado esticada na frente da barricada (visivel quando reforçada com barbed_wire)
    const wireGroup = new THREE.Group();
    wireGroup.visible = false;
    for (const wy of [-0.28, 0.06, 0.36]) {
      const strand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, spanWidth * 0.96, 5),
        this.materials.ironMetal
      );
      strand.rotation.z = Math.PI * 0.5;
      strand.position.set(0, wy, 0.045);
      wireGroup.add(strand);
      for (let bx = -2; bx <= 2; bx++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.006, 5, 8),
          this.materials.ironMetal
        );
        coil.position.set(bx * (spanWidth * 0.19), wy, 0.055);
        coil.rotation.y = 0.45;
        const barb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.018, 0),
          this.materials.rustMetal
        );
        barb.position.set(bx * (spanWidth * 0.19), wy + 0.05, 0.065);
        wireGroup.add(coil, barb);
      }
    }
    holder.add(wireGroup);

    const barricade = {
      id,
      targetType,
      labelPt,
      labelEn,
      holder,
      worldPos: centerPos.clone(),
      plankVisuals: plankEntries,
      plankMeshes: allPlankMeshes,
      wireGroup,
      hasBarbedWire: false,
      planks: [], // { hp: 100, maxHp: 100 }
      hitShakeTimer: 0
    };

    this.barricades.push(barricade);
    return barricade;
  }

  syncBarricadeVisuals(barricade) {
    const count = barricade.planks.length;
    if (count === 0) barricade.hasBarbedWire = false;
    if (barricade.wireGroup) {
      barricade.wireGroup.visible = Boolean(barricade.hasBarbedWire && count > 0);
    }
    for (let i = 0; i < CONFIG.MAX_BARRICADE_PLANKS; i++) {
      const vis = barricade.plankVisuals[i];
      if (i < count) {
        vis.group.visible = true;
        const hpRatio = clamp(barricade.planks[i].hp / CONFIG.PLANK_MAX_HP, 0, 1);
        // Escurece/racha visualmente conforme perde integridade
        if (hpRatio > 0.65) {
          vis.boardMat.color.setHex(0xc59d70);
        } else if (hpRatio > 0.32) {
          vis.boardMat.color.setHex(0x99734c);
        } else {
          vis.boardMat.color.setHex(0x5e422c);
        }

        if (!this.occluders.includes(vis.board)) {
          this.occluders.push(vis.board);
        }
      } else {
        vis.group.visible = false;
        const occIdx = this.occluders.indexOf(vis.board);
        if (occIdx !== -1) this.occluders.splice(occIdx, 1);
      }
    }

    if (barricade.windowRef) {
      this.syncWindowCollider(barricade.windowRef);
    }
    if (barricade.doorRef && barricade.doorRef.barricadeBox) {
      barricade.doorRef.barricadeBox.active = count > 0;
    }
  }

  getBarricadeSummary(barricade) {
    if (!barricade) return null;
    const count = barricade.planks.length;
    let totalHp = 0;
    for (const p of barricade.planks) totalHp += p.hp;
    const maxPossibleHp = count * CONFIG.PLANK_MAX_HP;
    const pct = maxPossibleHp > 0 ? Math.round((totalHp / maxPossibleHp) * 100) : 0;
    return {
      count,
      maxPlanks: CONFIG.MAX_BARRICADE_PLANKS,
      totalHp: Math.round(totalHp),
      maxPossibleHp,
      pct,
      hasBarbedWire: Boolean(barricade.hasBarbedWire),
      needsRepair: count > 0 && totalHp < maxPossibleHp - 0.5
    };
  }

  addBarbedWire(barricade) {
    if (!barricade || barricade.planks.length === 0) return { ok: false, reason: 'need_plank' };
    if (barricade.hasBarbedWire) return { ok: false, reason: 'already_wired' };
    barricade.hasBarbedWire = true;
    barricade.hitShakeTimer = 0.16;
    this.syncBarricadeVisuals(barricade);
    return { ok: true, summary: this.getBarricadeSummary(barricade) };
  }

  addBarricadePlank(barricade) {
    if (!barricade || barricade.planks.length >= CONFIG.MAX_BARRICADE_PLANKS) {
      return { ok: false, reason: 'full' };
    }
    // Se a janela ou porta alvo estava aberta, fecha antes de pregar a tabua!
    if (barricade.windowRef && barricade.windowRef.isOpen) {
      this.setWindowOpen(barricade.windowRef, false);
    }
    if (barricade.doorRef && barricade.doorRef.isOpen) {
      barricade.doorRef.isOpen = false;
      barricade.doorRef.targetAngle = barricade.doorRef.closedAngle;
    }

    barricade.planks.push({
      hp: CONFIG.PLANK_MAX_HP,
      maxHp: CONFIG.PLANK_MAX_HP
    });
    barricade.hitShakeTimer = 0.18;
    this.syncBarricadeVisuals(barricade);
    return { ok: true, summary: this.getBarricadeSummary(barricade) };
  }

  repairBarricade(barricade, healTotal = 85) {
    if (!barricade || barricade.planks.length === 0) return { ok: false, reason: 'empty' };
    let remainingHeal = healTotal;
    let healedAny = false;
    for (const p of barricade.planks) {
      if (p.hp < p.maxHp && remainingHeal > 0) {
        const add = Math.min(p.maxHp - p.hp, remainingHeal);
        p.hp += add;
        remainingHeal -= add;
        healedAny = true;
      }
    }
    if (!healedAny) return { ok: false, reason: 'already_full' };
    barricade.hitShakeTimer = 0.16;
    this.syncBarricadeVisuals(barricade);
    return { ok: true, summary: this.getBarricadeSummary(barricade) };
  }

  removeBarricadePlank(barricade) {
    if (!barricade || barricade.planks.length === 0) return { ok: false };
    const removed = barricade.planks.pop();
    barricade.hitShakeTimer = 0.18;
    this.syncBarricadeVisuals(barricade);
    return {
      ok: true,
      recoveredPlank: removed.hp >= 25,
      summary: this.getBarricadeSummary(barricade)
    };
  }

  damageBarricade(barricade, amount = 35) {
    if (!barricade || barricade.planks.length === 0) return { hit: false };
    const hadWire = Boolean(barricade.hasBarbedWire);
    const effectiveDmg = hadWire ? amount * 0.78 : amount;
    const topIdx = barricade.planks.length - 1;
    barricade.planks[topIdx].hp -= effectiveDmg;
    barricade.hitShakeTimer = 0.26;

    let destroyedPlank = false;
    if (barricade.planks[topIdx].hp <= 0) {
      barricade.planks.pop();
      destroyedPlank = true;
    }
    this.syncBarricadeVisuals(barricade);
    return {
      hit: true,
      destroyedPlank,
      thornsDamage: hadWire ? 11 : 0,
      worldPos: barricade.worldPos.clone(),
      summary: this.getBarricadeSummary(barricade)
    };
  }

  buildDoorsAndWindows() {
    const frontDoor = this.createDoor({
      id: 'front_door',
      labelPt: 'PORTA DA FRENTE',
      labelEn: 'FRONT DOOR',
      hingeX: -0.62,
      hingeZ: 5.0,
      width: 1.24,
      height: 2.25,
      axis: 'X',
      closedAngle: 0,
      openAngle: -Math.PI * 0.56,
      exterior: true
    });

    const backDoor = this.createDoor({
      id: 'back_door',
      labelPt: 'PORTA DOS FUNDOS',
      labelEn: 'BACK DOOR',
      hingeX: 2.65,
      hingeZ: -5.0,
      width: 1.20,
      height: 2.25,
      axis: 'X',
      closedAngle: 0,
      openAngle: Math.PI * 0.55,
      exterior: true
    });

    // Barricadas nas 2 portas externas (pregadas pelo lado interno da moldura)
    for (const [dObj, zSide] of [
      [frontDoor, -0.14],
      [backDoor, 0.14]
    ]) {
      const barr = this.createBarricadeAttachment({
        id: `barr_${dObj.id}`,
        targetType: 'door',
        labelPt: dObj.labelPt,
        labelEn: dObj.labelEn,
        centerPos: new THREE.Vector3(dObj.hingeX + dObj.width * 0.5, 0.0, dObj.hingeZ),
        rotY: 0,
        spanWidth: dObj.width + 0.34,
        yBase: 0.45,
        ySpan: 1.45,
        zOffset: zSide
      });
      barr.doorRef = dObj;
      dObj.barricade = barr;
      dObj.interactable.meshes.push(...barr.plankMeshes);
    }

    this.createDoor({
      id: 'bedroom_door',
      labelPt: 'PORTA DO QUARTO',
      labelEn: 'BEDROOM DOOR',
      hingeX: -2.75,
      hingeZ: -0.2,
      width: 1.10,
      height: 2.20,
      axis: 'X',
      closedAngle: 0,
      openAngle: Math.PI * 0.54,
      exterior: false
    });

    this.createDoor({
      id: 'bathroom_door',
      labelPt: 'PORTA DO BANHEIRO',
      labelEn: 'BATHROOM DOOR',
      hingeX: -0.45,
      hingeZ: -1.8,
      width: 1.00,
      height: 2.20,
      axis: 'X',
      closedAngle: 0,
      openAngle: Math.PI * 0.52,
      exterior: false
    });

    // 5 Janelas Térreas Interativas (abrem/fecham guilhotina com [E] + aceitam 1 a 5 tábuas de barricada!)
    const winDefs = [
      {
        id: 'win_front_l',
        labelPt: 'JANELA DA SALA (FRENTE)',
        labelEn: 'LIVING WINDOW (FRONT)',
        x: -3.45,
        y: 1.5,
        z: 5.0,
        w: 1.5,
        h: 1.1,
        rotY: 0,
        inwardZ: -0.14
      },
      {
        id: 'win_front_r',
        labelPt: 'JANELA LESTE (FRENTE)',
        labelEn: 'EAST FRONT WINDOW',
        x: 3.4,
        y: 1.5,
        z: 5.0,
        w: 1.4,
        h: 1.1,
        rotY: 0,
        inwardZ: -0.14
      },
      {
        id: 'win_back_bed',
        labelPt: 'JANELA DO QUARTO',
        labelEn: 'BEDROOM WINDOW',
        x: -3.55,
        y: 1.5,
        z: -5.0,
        w: 1.5,
        h: 1.1,
        rotY: 0,
        inwardZ: 0.14
      },
      {
        id: 'win_west_liv',
        labelPt: 'JANELA DA LAREIRA (OESTE)',
        labelEn: 'WEST LIVING WINDOW',
        x: -6.0,
        y: 1.5,
        z: 1.85,
        w: 1.5,
        h: 1.1,
        rotY: Math.PI * 0.5,
        inwardZ: 0.14
      },
      {
        id: 'win_east_kit',
        labelPt: 'JANELA DA COZINHA',
        labelEn: 'KITCHEN WINDOW',
        x: 6.0,
        y: 1.5,
        z: -2.05,
        w: 1.5,
        h: 1.1,
        rotY: Math.PI * 0.5,
        inwardZ: -0.14
      }
    ];

    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

    for (const win of winDefs) {
      const frame = new THREE.Group();
      frame.position.set(win.x, win.y, win.z);
      frame.rotation.y = win.rotY;

      // Folha superior fixa
      const upperGlass = new THREE.Mesh(
        new THREE.BoxGeometry(win.w - 0.1, win.h * 0.48, 0.035),
        this.materials.glassPane
      );
      upperGlass.position.y = win.h * 0.24;
      this.occluders.push(upperGlass);

      const midBar = new THREE.Mesh(
        new THREE.BoxGeometry(win.w, 0.055, 0.085),
        this.materials.darkTimber
      );
      midBar.position.y = 0.01;

      // Folha inferior móvel tipo guilhotina (desliza para cima ao abrir!)
      const lowerSash = new THREE.Group();
      lowerSash.position.set(0, -win.h * 0.24, 0.02);

      const lowerGlass = new THREE.Mesh(
        new THREE.BoxGeometry(win.w - 0.12, win.h * 0.46, 0.035),
        this.materials.glassPane
      );
      const sashBottomRail = new THREE.Mesh(
        new THREE.BoxGeometry(win.w - 0.04, 0.05, 0.07),
        this.materials.furnitureWood
      );
      sashBottomRail.position.y = -win.h * 0.22;
      const sashHandle = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.025, 0.09),
        this.materials.ironMetal
      );
      sashHandle.position.y = -win.h * 0.19;
      lowerSash.add(lowerGlass, sashBottomRail, sashHandle);
      this.occluders.push(lowerGlass);

      const mullionV = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, win.h, 0.075),
        this.materials.darkTimber
      );
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(win.w + 0.16, 0.08, 0.34),
        this.materials.darkTimber
      );
      sill.position.y = -win.h * 0.5;

      // Hitbox de interação para facilitar mirar na janela inteira
      const winHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(win.w + 0.12, win.h + 0.12, 0.32),
        hitboxMat
      );

      frame.add(upperGlass, midBar, lowerSash, mullionV, sill, winHitbox);
      this.group.add(frame);

      // Barricada de 1 a 5 tábuas acoplada à janela
      const barricade = this.createBarricadeAttachment({
        id: `barr_${win.id}`,
        targetType: 'window',
        labelPt: win.labelPt,
        labelEn: win.labelEn,
        centerPos: new THREE.Vector3(win.x, win.y, win.z),
        rotY: win.rotY,
        spanWidth: win.w + 0.32,
        yBase: -win.h * 0.48,
        ySpan: win.h * 0.96,
        zOffset: win.inwardZ
      });

      // Colisores fisicos da janela: folha superior fixa (sempre solida) + vao inferior (solido quando fechada ou barricada!)
      const isZWall = Math.abs(Math.sin(win.rotY)) < 0.5;
      const halfSpan = win.w * 0.5;
      const wallHalf = 0.13;
      const minX = isZWall ? win.x - halfSpan : win.x - wallHalf;
      const maxX = isZWall ? win.x + halfSpan : win.x + wallHalf;
      const minZ = isZWall ? win.z - wallHalf : win.z - halfSpan;
      const maxZ = isZWall ? win.z + wallHalf : win.z + halfSpan;

      const upperSashCollider = this.collision.addBox(
        minX,
        maxX,
        win.y + 0.02,
        win.y + win.h * 0.5,
        minZ,
        maxZ,
        `window-upper-${win.id}`
      );
      const windowCollider = this.collision.addBox(
        minX,
        maxX,
        win.y - win.h * 0.5,
        win.y + win.h * 0.5,
        minZ,
        maxZ,
        `window-${win.id}`
      );

      const winObj = {
        ...win,
        group: frame,
        lowerSash,
        lowerGlass,
        upperSashCollider,
        colliderBox: windowCollider,
        isOpen: false,
        currentSlide: 0,
        targetSlide: 0,
        maxBreachHp: CONFIG.WINDOW_BREACH_HP,
        breachHp: CONFIG.WINDOW_BREACH_HP,
        worldPos: new THREE.Vector3(win.x, win.y, win.z),
        barricade
      };
      barricade.windowRef = winObj;
      this.syncWindowCollider(winObj);

      this.windows.push(winObj);
      this.interactables.push({
        type: 'window',
        windowObj: winObj,
        barricade,
        meshes: [winHitbox, lowerGlass, sashBottomRail, sashHandle, sill, ...barricade.plankMeshes]
      });
    }
  }

  syncWindowCollider(winObj) {
    if (!winObj || !winObj.colliderBox) return;
    const hasPlanks = Boolean(winObj.barricade && winObj.barricade.planks.length > 0);
    winObj.colliderBox.active = !winObj.isOpen || hasPlanks;
  }

  setWindowOpen(winObj, wantOpen) {
    if (wantOpen && winObj.barricade.planks.length > 0) {
      this.syncWindowCollider(winObj);
      return { action: 'barricaded_blocked' };
    }
    winObj.isOpen = Boolean(wantOpen);
    winObj.targetSlide = winObj.isOpen ? winObj.h * 0.42 : 0;

    // Quando aberta, o vão inferior deixa de bloquear raycasts e passagem; quando fechada ou barricada, bloqueia 100%!
    const occIdx = this.occluders.indexOf(winObj.lowerGlass);
    if (winObj.isOpen && occIdx !== -1) {
      this.occluders.splice(occIdx, 1);
    } else if (!winObj.isOpen && occIdx === -1) {
      this.occluders.push(winObj.lowerGlass);
    }
    this.syncWindowCollider(winObj);
    return { action: winObj.isOpen ? 'opened' : 'closed' };
  }

  toggleWindow(winObj) {
    return this.setWindowOpen(winObj, !winObj.isOpen);
  }

  buildCabinLamps() {
    const lampDefs = [
      {
        id: 'living_lamp',
        labelPt: 'LUZ DA SALA',
        labelEn: 'LIVING ROOM LIGHT',
        bulbPos: [-2.35, 2.48, 2.05],
        cordTopY: 2.84,
        switchPos: [0.92, 1.26, 4.87],
        switchRotY: Math.PI,
        color: 0xffcf87,
        intensity: 3.1,
        distance: 11.5,
        detectionPct: 16,
        initialOn: false,
        shadeType: 'enamel'
      },
      {
        id: 'kitchen_lamp',
        labelPt: 'LUZ DA COZINHA',
        labelEn: 'KITCHEN LIGHT',
        bulbPos: [3.65, 2.48, -2.25],
        cordTopY: 2.84,
        switchPos: [1.59, 1.26, -2.15],
        switchRotY: Math.PI * 0.5,
        color: 0xffd596,
        intensity: 2.9,
        distance: 10.5,
        detectionPct: 15,
        initialOn: false,
        shadeType: 'enamel'
      },
      {
        id: 'bedroom_lamp',
        labelPt: 'ABAJUR DO QUARTO',
        labelEn: 'BEDROOM LAMP',
        bulbPos: [-5.48, 0.98, -2.78],
        cordTopY: null,
        tableBaseY: 0.64,
        switchPos: [-3.02, 1.26, -0.29],
        switchRotY: Math.PI,
        color: 0xffc97d,
        intensity: 2.7,
        distance: 9.5,
        detectionPct: 15,
        initialOn: false,
        shadeType: 'fabric'
      },
      {
        id: 'bathroom_lamp',
        labelPt: 'LUZ DO BANHEIRO',
        labelEn: 'BATHROOM LIGHT',
        bulbPos: [0.15, 2.62, -3.45],
        cordTopY: 2.84,
        switchPos: [0.82, 1.26, -1.71],
        switchRotY: 0,
        color: 0xffe4b5,
        intensity: 2.1,
        distance: 7.0,
        detectionPct: 8,
        initialOn: false,
        shadeType: 'none'
      },
      {
        id: 'basement_lamp',
        labelPt: 'LÂMPADA DO PORÃO',
        labelEn: 'BASEMENT BULB',
        bulbPos: [1.85, -0.46, -1.2],
        cordTopY: -0.2,
        switchPos: [5.87, 1.26, 4.52],
        switchRotY: -Math.PI * 0.5,
        color: 0xffcb7d,
        intensity: 2.6,
        distance: 11.0,
        detectionPct: 6,
        initialOn: true,
        flicker: true,
        shadeType: 'none'
      },
      {
        id: 'attic_lamp',
        labelPt: 'LUZ DO SÓTÃO',
        labelEn: 'ATTIC LIGHT',
        bulbPos: [0.0, 5.25, -0.6],
        cordTopY: 5.85,
        switchPos: [0.89, 4.18, -0.45],
        switchRotY: -Math.PI * 0.5,
        color: 0xffcb80,
        intensity: 2.8,
        distance: 11.5,
        detectionPct: 16,
        initialOn: false,
        shadeType: 'enamel'
      },
      {
        id: 'porch_lamp',
        labelPt: 'LUZ DA VARANDA EXTERNA',
        labelEn: 'PORCH EXTERIOR LIGHT',
        bulbPos: [1.08, 2.22, 5.28],
        cordTopY: null,
        wallBracketZ: 5.12,
        switchPos: [-0.92, 1.26, 4.87],
        switchRotY: Math.PI,
        color: 0xffd28a,
        intensity: 3.3,
        distance: 15.0,
        detectionPct: 24,
        initialOn: false,
        shadeType: 'enamel'
      }
    ];

    for (const def of lampDefs) {
      const clickableMeshes = [];
      const [bx, by, bz] = def.bulbPos;

      if (def.cordTopY !== null && def.cordTopY !== undefined) {
        const cordLen = Math.max(0.08, def.cordTopY - by);
        const cord = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, cordLen, 4),
          this.materials.charredWood
        );
        cord.position.set(bx, by + cordLen * 0.5, bz);
        this.group.add(cord);
      } else if (def.tableBaseY !== undefined) {
        const woodBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.115, 0.16, 8),
          this.materials.furnitureWood
        );
        woodBase.position.set(bx, def.tableBaseY + 0.08, bz);
        const neckLen = Math.max(0.08, by - (def.tableBaseY + 0.16));
        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.022, neckLen, 6),
          this.materials.ironMetal
        );
        neck.position.set(bx, def.tableBaseY + 0.16 + neckLen * 0.5, bz);
        this.group.add(woodBase, neck);
        clickableMeshes.push(woodBase, neck);
      } else if (def.wallBracketZ !== undefined) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.07, 0.22),
          this.materials.ironMetal
        );
        arm.position.set(bx, by + 0.11, def.wallBracketZ + 0.08);
        this.group.add(arm);
      }

      if (def.shadeType === 'fabric') {
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.20, 0.22, 8, 1, true),
          this.materials.fabricShade
        );
        shade.position.set(bx, by + 0.04, bz);
        this.group.add(shade);
        clickableMeshes.push(shade);
      } else if (def.shadeType === 'enamel') {
        const shade = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 0.17, 8, 1, true),
          this.materials.lampShade
        );
        shade.position.set(bx, by + 0.07, bz);
        this.group.add(shade);
        clickableMeshes.push(shade);
      }

      const bulbMat = new THREE.MeshBasicMaterial({
        color: def.initialOn ? 0xfff2c2 : 0x565b58
      });
      const bulbMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), bulbMat);
      bulbMesh.position.set(bx, by, bz);
      this.group.add(bulbMesh);
      clickableMeshes.push(bulbMesh);

      const swGroup = new THREE.Group();
      swGroup.position.set(def.switchPos[0], def.switchPos[1], def.switchPos[2]);
      swGroup.rotation.y = def.switchRotY;

      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.19, 0.024),
        this.materials.switchPlate
      );
      const rocker = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.082, 0.024),
        this.materials.switchRocker
      );
      rocker.position.z = 0.015;
      rocker.rotation.x = def.initialOn ? -0.25 : 0.25;
      swGroup.add(plate, rocker);
      this.group.add(swGroup);
      clickableMeshes.push(plate, rocker);

      // IMPORTANTE (Anti-Freeze GLSL): mantem visible=true SEMPRE e controla apenas intensity (0 = desligada),
      // evitando que o Three.js recompile todos os shaders da cena ao ligar/desligar uma lampada!
      const initialIntensity = def.initialOn ? def.intensity : 0;
      const pointLight = new THREE.PointLight(def.color, initialIntensity, def.distance, 1.5);
      pointLight.position.set(bx, by - 0.06, bz);
      pointLight.visible = true;
      this.group.add(pointLight);

      const lampObj = {
        ...def,
        isOn: Boolean(def.initialOn),
        baseIntensity: def.intensity,
        light: pointLight,
        bulbMat,
        _lastBulbHex: def.initialOn ? 0xfff2c2 : 0x565b58,
        rocker,
        worldPosition: new THREE.Vector3(bx, by, bz)
      };

      this.lamps.push(lampObj);
      this.interactables.push({
        type: 'lamp',
        lamp: lampObj,
        meshes: clickableMeshes
      });
    }
  }

  buildDaylightWindowBounce() {
    // 1 unica sonda central de rebote diurno (visible=true permanente, intensity=0 a noite):
    // economiza 4 PointLights permanentes em cada pixel do fragment shader e elimina o travamento no por/nascer do sol!
    const pl = new THREE.PointLight(0xcfdad4, 0.74, 14.0, 1.42);
    pl.position.set(0.0, 2.05, 0.0);
    pl.visible = true;
    this.group.add(pl);
    this.daylightProbes.push({ light: pl, maxInt: 0.74 });
  }

  toggleLamp(lamp) {
    lamp.isOn = !lamp.isOn;
    const powered = lamp.isOn && (!this.blackoutActive || (this.generator && this.generator.isRunning));
    lamp.light.intensity = powered ? lamp.baseIntensity : 0;
    const nextHex = powered ? 0xfff2c2 : 0x565b58;
    if (lamp._lastBulbHex !== nextHex) {
      lamp.bulbMat.color.setHex(nextHex);
      lamp._lastBulbHex = nextHex;
    }
    lamp.rocker.rotation.x = lamp.isOn ? -0.25 : 0.25;
    return lamp.isOn;
  }

  getLightExposure(flashlightOn = false, isNight = false) {
    let activeCount = 0;
    let indoorLampBonus = 0;
    let outdoorLampBonus = 0;
    const litPositions = [];

    const powerAvailable = !this.blackoutActive || (this.generator && this.generator.isRunning);
    for (const lamp of this.lamps) {
      if (lamp.isOn && powerAvailable) {
        activeCount++;
        if (lamp.id === 'porch_lamp') {
          outdoorLampBonus += lamp.detectionPct;
        } else {
          indoorLampBonus += lamp.detectionPct;
        }
        litPositions.push({
          id: lamp.id,
          position: lamp.worldPosition,
          weight: lamp.detectionPct
        });
      }
    }

    // Tábuas nas janelas vedam parte do vazamento de luz interna para a floresta (até -38% de exposição interna!)
    let totalWinPlanks = 0;
    for (const w of this.windows) {
      totalWinPlanks += w.barricade.planks.length;
    }
    const maxWinPlanks = Math.max(1, this.windows.length * CONFIG.MAX_BARRICADE_PLANKS);
    const coverReduction = (totalWinPlanks / maxWinPlanks) * 0.38;

    let bonusPercent = Math.round(indoorLampBonus * (1 - coverReduction) + outdoorLampBonus);

    if (flashlightOn) {
      bonusPercent += 15;
    }
    if (isNight) {
      bonusPercent += Math.round(8 * (1 - coverReduction * 0.6));
    }

    bonusPercent = clamp(bonusPercent, 0, 125);

    let levelKey = 'stealth';
    if (bonusPercent >= 70) levelKey = 'critical';
    else if (bonusPercent >= 38) levelKey = 'high';
    else if (bonusPercent >= 16) levelKey = 'medium';

    return {
      activeCount,
      totalCount: this.lamps.length,
      bonusPercent,
      multiplier: 1 + bonusPercent / 100,
      levelKey,
      litPositions
    };
  }

  createDoor(cfg) {
    const pivot = new THREE.Group();
    pivot.position.set(cfg.hingeX, 0.0, cfg.hingeZ);
    this.group.add(pivot);

    const panelGeom = applyBoxWorldUVs(
      new THREE.BoxGeometry(cfg.width, cfg.height, 0.09),
      cfg.width,
      cfg.height,
      0.09,
      1.4
    );
    const panel = new THREE.Mesh(panelGeom, this.materials.doorWood);
    panel.position.set(cfg.width * 0.5, cfg.height * 0.5, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);
    this.occluders.push(panel);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 0.22),
      this.materials.ironMetal
    );
    handle.position.set(cfg.width - 0.14, 1.02, 0);
    pivot.add(handle);

    const bolt = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.05, 0.05),
      this.materials.ironMetal
    );
    bolt.position.set(cfg.width - 0.16, 1.24, cfg.hingeZ >= 0 ? -0.07 : 0.07);
    pivot.add(bolt);

    const colliderBox = this.collision.addBox(
      cfg.hingeX,
      cfg.hingeX + cfg.width,
      0.0,
      cfg.height,
      cfg.hingeZ - 0.08,
      cfg.hingeZ + 0.08,
      'door'
    );
    // OBB orientado real da folha da porta (sem caixa fantasma diagonal quando aberta!)
    const obbCollider = this.collision.addOrientedBox(
      cfg.hingeX + cfg.width * 0.5,
      cfg.height * 0.5,
      cfg.hingeZ,
      cfg.width,
      cfg.height,
      0.13,
      0.0002,
      `door-leaf-${cfg.id}`
    );
    obbCollider.active = false;

    const barricadeBox = this.collision.addBox(
      cfg.hingeX - 0.04,
      cfg.hingeX + cfg.width + 0.04,
      0.0,
      cfg.height,
      cfg.hingeZ - 0.16,
      cfg.hingeZ + 0.16,
      `door-barricade-${cfg.id}`
    );
    barricadeBox.active = false;

    const doorObj = {
      ...cfg,
      pivot,
      panel,
      bolt,
      colliderBox,
      obbCollider,
      barricadeBox,
      barricade: null,
      interactable: null,
      isOpen: false,
      isLocked: false,
      maxLockHp: CONFIG.LOCKED_DOOR_MAX_HP,
      lockHp: CONFIG.LOCKED_DOOR_MAX_HP,
      worldPos: new THREE.Vector3(cfg.hingeX + cfg.width * 0.5, 1.05, cfg.hingeZ),
      currentAngle: cfg.closedAngle,
      targetAngle: cfg.closedAngle,
      jiggleTimer: 0
    };

    const interactEntry = {
      type: 'door',
      door: doorObj,
      meshes: [panel, handle, bolt]
    };
    doorObj.interactable = interactEntry;

    this.doors.push(doorObj);
    this.interactables.push(interactEntry);
    this.updateDoorCollider(doorObj);
    return doorObj;
  }

  toggleDoor(door) {
    if (door.barricade && door.barricade.planks.length > 0) {
      door.jiggleTimer = 0.28;
      return { action: 'barricaded_blocked' };
    }
    if (door.isLocked && !door.isOpen) {
      door.jiggleTimer = 0.28;
      return { action: 'locked_blocked' };
    }
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? door.openAngle : door.closedAngle;
    this.updateDoorCollider(door);
    return { action: door.isOpen ? 'opened' : 'closed' };
  }

  toggleDoorLock(door) {
    if (door.isOpen) {
      door.isOpen = false;
      door.targetAngle = door.closedAngle;
    }
    door.isLocked = !door.isLocked;
    if (door.isLocked && (!Number.isFinite(door.lockHp) || door.lockHp <= 0)) {
      const maxHp = door.maxLockHp || CONFIG.LOCKED_DOOR_MAX_HP;
      door.lockHp = Math.round(maxHp * 0.4);
    }
    door.bolt.position.x = door.isLocked ? door.width - 0.05 : door.width - 0.2;
    this.updateDoorCollider(door);
    return door.isLocked;
  }

  updateDoorCollider(door) {
    const angle = door.isOpen ? door.openAngle : door.closedAngle;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const closedEnough = !door.isOpen && Math.abs(sin) < 0.09 && cos > 0.9;

    if (door.barricadeBox) {
      door.barricadeBox.active = Boolean(door.barricade && door.barricade.planks.length > 0);
    }

    if (closedEnough) {
      door.colliderBox.active = true;
      door.colliderBox.minX = door.hingeX - 0.04;
      door.colliderBox.maxX = door.hingeX + door.width + 0.04;
      door.colliderBox.minZ = door.hingeZ - 0.08;
      door.colliderBox.maxZ = door.hingeZ + 0.08;
      if (door.obbCollider) door.obbCollider.active = false;
    } else if (door.obbCollider) {
      door.colliderBox.active = false;
      door.obbCollider.active = true;
      door.obbCollider.cx = door.hingeX + cos * (door.width * 0.5);
      door.obbCollider.cz = door.hingeZ - sin * (door.width * 0.5);
      door.obbCollider.rotY = angle;
      door.obbCollider.cos = cos;
      door.obbCollider.sin = sin;
    }
  }

  getLocationTag(pos) {
    const insideFootprint = pos.x >= -6.0 && pos.x <= 6.0 && pos.z >= -5.0 && pos.z <= 5.0;
    if (!insideFootprint) return 'FOREST';
    if (pos.y < -0.6) return 'BASEMENT';
    if (pos.y > 2.1) return 'ATTIC';
    return 'CABIN';
  }

  getDistanceFromCabin(pos) {
    const dx = Math.max(0, Math.abs(pos.x) - 6.0);
    const dz = Math.max(0, Math.abs(pos.z) - 5.0);
    return Math.hypot(dx, dz);
  }

  getLightExposureRatio(flashlightOn = false, isNight = false) {
    const info = this.getLightExposure(flashlightOn, isNight);
    return clamp((info.bonusPercent || 0) / 100, 0, 1.5);
  }

  // Classifica o comodo topologico exato dentro/fora da cabana para o pathfinding de portais
  getCabinRoomZone(pos, prevInsideHint = null) {
    const x = pos.x;
    const y = pos.y;
    const z = pos.z;

    let inside = false;
    if (prevInsideHint === true) {
      inside = Math.abs(x) <= 6.22 && Math.abs(z) <= 5.22;
    } else if (prevInsideHint === false) {
      inside = Math.abs(x) < 5.62 && Math.abs(z) < 4.62;
    } else {
      inside = Math.abs(x) < 5.92 && Math.abs(z) < 4.92;
    }

    if (!inside) return 'OUTSIDE';
    if (y < -0.55) return 'BASEMENT';
    if (y >= 2.65) return 'ATTIC';
    if (x <= -1.20 && z <= -0.20) return 'BEDROOM';
    if (x > -1.20 && x <= 1.50 && z <= -1.80) return 'BATHROOM';
    return 'MAIN_FLOOR';
  }

  getNavStateSignature() {
    let sig = '';
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const planks = d.barricade ? d.barricade.planks.length : 0;
      sig += `${d.isOpen ? 1 : 0}${d.isLocked ? 1 : 0}${planks};`;
    }
    for (let i = 0; i < this.windows.length; i++) {
      const w = this.windows[i];
      const planks = w.barricade ? w.barricade.planks.length : 0;
      sig += `${w.isOpen ? 1 : 0}${planks};`;
    }
    return sig;
  }

  // Portais internos de portas (Quarto e Banheiro <-> Sala/Corredor Principal)
  getInteriorDoorPortals() {
    const portals = [];
    for (const door of this.doors) {
      if (door.exterior) continue;
      if (door.id === 'bedroom_door') {
        portals.push({
          id: door.id,
          kind: 'door',
          interior: true,
          door,
          barricade: door.barricade || null,
          roomZone: 'BEDROOM',
          hallZone: 'MAIN_FLOOR',
          roomPos: new THREE.Vector3(-2.12, 0, -1.62),
          thresholdPos: new THREE.Vector3(-2.10, 0, -0.20),
          clearancePos: new THREE.Vector3(-1.82, 0, 0.22),
          hallPos: new THREE.Vector3(-1.18, 0, 0.45),
          outsidePos: new THREE.Vector3(-1.18, 0, 0.45),
          insidePos: new THREE.Vector3(-2.12, 0, -1.62),
          isPassable: () =>
            door.isOpen && (!door.barricade || door.barricade.planks.length === 0)
        });
      } else if (door.id === 'bathroom_door') {
        portals.push({
          id: door.id,
          kind: 'door',
          interior: true,
          door,
          barricade: door.barricade || null,
          roomZone: 'BATHROOM',
          hallZone: 'MAIN_FLOOR',
          roomPos: new THREE.Vector3(0.15, 0, -3.05),
          thresholdPos: new THREE.Vector3(0.08, 0, -1.80),
          clearancePos: new THREE.Vector3(0.08, 0, -1.25),
          hallPos: new THREE.Vector3(0.08, 0, -0.85),
          outsidePos: new THREE.Vector3(0.08, 0, -0.85),
          insidePos: new THREE.Vector3(0.15, 0, -3.05),
          isPassable: () =>
            door.isOpen && (!door.barricade || door.barricade.planks.length === 0)
        });
      }
    }
    return portals;
  }

  // Pontos de entrada/ataque externos da cabana para pathfinding A* e invasao/saida dos zumbis
  getCabinEntryPoints() {
    const entries = [];
    for (const door of this.doors) {
      if (!door.exterior) continue;
      const midX = door.hingeX + door.width * 0.5;
      const signZ = door.hingeZ >= 0 ? 1 : -1;
      const clearX = door.id === 'front_door' ? 0.06 : door.id === 'back_door' ? 3.32 : midX;
      const insideX = door.id === 'back_door' ? 3.82 : clearX;
      entries.push({
        id: door.id,
        kind: 'door',
        exterior: true,
        door,
        barricade: door.barricade,
        insideZone: 'MAIN_FLOOR',
        outsidePos: new THREE.Vector3(clearX, 0, door.hingeZ + signZ * 1.05),
        thresholdPos: new THREE.Vector3(clearX, 0, door.hingeZ),
        insidePos: new THREE.Vector3(insideX, 0, door.hingeZ - signZ * 1.05),
        isPassable: () =>
          door.isOpen && (!door.barricade || door.barricade.planks.length === 0)
      });
    }
    for (const win of this.windows) {
      const barr = win.barricade;
      // Apenas janelas terreas (y < 2.2) sao escalaveis pelos zumbis
      if (win.y > 2.2) continue;
      const nx = Math.abs(win.x) > 5.5 ? Math.sign(win.x) : 0;
      const nz = Math.abs(win.z) > 4.5 ? Math.sign(win.z) : 0;

      // Posicoes internas livres de moveis (cama do quarto, balcao da cozinha, mesa da sala)
      let inX = win.x - nx * 1.15;
      let inZ = win.z - nz * 1.15;
      let insideZone = 'MAIN_FLOOR';
      if (win.id === 'win_back_bed') {
        inX = -2.95;
        inZ = -3.75;
        insideZone = 'BEDROOM';
      } else if (win.id === 'win_east_kit') {
        inX = 4.35;
        inZ = -2.05;
      } else if (win.id === 'win_west_liv') {
        inX = -4.65;
        inZ = 1.85;
      }

      entries.push({
        id: win.id,
        kind: 'window',
        exterior: true,
        windowObj: win,
        barricade: barr,
        insideZone,
        outsidePos: new THREE.Vector3(win.x + nx * 1.05, 0, win.z + nz * 1.05),
        thresholdPos: new THREE.Vector3(win.x, 0, win.z),
        insidePos: new THREE.Vector3(inX, 0, inZ),
        isPassable: () =>
          win.isOpen && (!barr || barr.planks.length === 0)
      });
    }
    return entries;
  }

  zombieStrikeEntry(entry, damage = 22) {
    if (!entry) return { breached: false, hitBarricade: false };
    const barr = entry.barricade;
    if (barr && barr.planks.length > 0) {
      const res = this.damageBarricade(barr, damage);
      return {
        breached: barr.planks.length === 0 && entry.isPassable(),
        hitBarricade: true,
        destroyedPlank: Boolean(res.destroyedPlank),
        thornsDamage: res.thornsDamage || 0,
        worldPos: barr.worldPos
      };
    }

    if (entry.kind === 'door' && entry.door) {
      const door = entry.door;
      const doorWorldPos =
        door.worldPos || new THREE.Vector3(door.hingeX + door.width * 0.5, 1.05, door.hingeZ);
      if (door.isOpen) return { breached: true, hitBarricade: false, worldPos: doorWorldPos };
      if (door.isLocked) {
        door.jiggleTimer = 0.36;
        if (!Number.isFinite(door.maxLockHp)) door.maxLockHp = CONFIG.LOCKED_DOOR_MAX_HP;
        if (!Number.isFinite(door.lockHp)) door.lockHp = door.maxLockHp;
        door.lockHp = Math.max(0, door.lockHp - damage);
        if (door.lockHp <= 0) {
          door.isLocked = false;
          door.bolt.position.x = door.width - 0.2;
          door.isOpen = true;
          door.targetAngle = door.openAngle;
          door.currentAngle = door.closedAngle + Math.sign(door.openAngle - door.closedAngle) * 0.28;
          this.updateDoorCollider(door);
          door.lockHp = Math.round(door.maxLockHp * 0.4);
          return {
            breached: true,
            hitBarricade: false,
            hitLockedDoor: true,
            brokeLock: true,
            lockHp: 0,
            maxLockHp: door.maxLockHp,
            worldPos: doorWorldPos
          };
        }
        return {
          breached: false,
          hitBarricade: false,
          hitLockedDoor: true,
          brokeLock: false,
          lockHp: door.lockHp,
          maxLockHp: door.maxLockHp,
          worldPos: doorWorldPos
        };
      } else {
        door.jiggleTimer = 0.24;
        door.isOpen = true;
        door.targetAngle = door.openAngle;
        door.currentAngle = door.closedAngle + Math.sign(door.openAngle - door.closedAngle) * 0.22;
        this.updateDoorCollider(door);
        return {
          breached: true,
          hitBarricade: false,
          openedUnlockedDoor: true,
          worldPos: doorWorldPos
        };
      }
    }

    if (entry.kind === 'window' && entry.windowObj) {
      const win = entry.windowObj;
      const winWorldPos = win.worldPos || new THREE.Vector3(win.x, win.y, win.z);
      if (win.isOpen) return { breached: true, hitBarricade: false, worldPos: winWorldPos };
      if (!Number.isFinite(win.maxBreachHp)) win.maxBreachHp = CONFIG.WINDOW_BREACH_HP;
      if (!Number.isFinite(win.breachHp)) win.breachHp = win.maxBreachHp;
      win.breachHp -= damage;
      if (barr) barr.hitShakeTimer = 0.22;
      if (win.breachHp <= 0) {
        this.setWindowOpen(win, true);
        win.breachHp = win.maxBreachHp;
        return {
          breached: true,
          hitBarricade: false,
          brokeWindow: true,
          worldPos: winWorldPos
        };
      }
      return {
        breached: false,
        hitBarricade: false,
        hitWindow: true,
        worldPos: winWorldPos
      };
    }

    return { breached: false, hitBarricade: false };
  }

  update(dt, isNight, daylightFactor = 1.0, isRemoteGuest = false) {
    this.timeAcc += dt;

    for (const door of this.doors) {
      const diff = door.targetAngle - door.currentAngle;
      let moved = false;
      if (Math.abs(diff) > 0.001) {
        door.currentAngle += diff * clamp(dt * 8.5, 0, 1);
        moved = true;
      } else if (door.currentAngle !== door.targetAngle) {
        door.currentAngle = door.targetAngle;
        moved = true;
      }

      let jiggle = 0;
      if (door.jiggleTimer > 0) {
        door.jiggleTimer = Math.max(0, door.jiggleTimer - dt);
        jiggle = Math.sin(door.jiggleTimer * 55) * 0.035;
      }
      door.pivot.rotation.y = door.currentAngle + jiggle;
      const plankCount = door.barricade ? door.barricade.planks.length : 0;
      if (moved || door._lastPlankCount !== plankCount) {
        door._lastPlankCount = plankCount;
        this.updateDoorCollider(door);
      }
    }

    // Deslizamento suave das folhas guilhotina das 5 janelas
    for (const win of this.windows) {
      win.currentSlide = lerp(win.currentSlide, win.targetSlide, clamp(dt * 10, 0, 1));
      win.lowerSash.position.y = -win.h * 0.24 + win.currentSlide;
    }

    // Vibração física das tábuas de barricada ao serem marteladas/golpeadas
    for (const barr of this.barricades) {
      if (barr.hitShakeTimer > 0) {
        barr.hitShakeTimer = Math.max(0, barr.hitShakeTimer - dt);
        const shake = Math.sin(barr.hitShakeTimer * 65) * 0.018;
        for (const pv of barr.plankVisuals) {
          pv.group.rotation.z = pv.baseRotZ + shake;
        }
      }
    }

    for (const probe of this.daylightProbes) {
      const val = probe.maxInt * daylightFactor;
      probe.light.intensity = val > 0.01 ? val : 0;
    }

    if (this.fireplaceLight) {
      const flicker =
        Math.sin(this.timeAcc * 11.3) * 0.25 +
        Math.sin(this.timeAcc * 23.7) * 0.16 +
        Math.cos(this.timeAcc * 5.1) * 0.14;
      const baseIntensity = isNight ? 3.2 : 2.15;
      this.fireplaceLight.intensity = Math.max(1.1, baseIntensity + flicker);
    }

    for (let i = 0; i < this.emberMeshes.length; i++) {
      const pulse = 0.88 + 0.18 * Math.sin(this.timeAcc * 7.5 + i * 1.7);
      this.emberMeshes[i].scale.setScalar(pulse);
    }

    for (const fl of this.flameMeshes) {
      const wave = Math.sin(this.timeAcc * fl.speed + fl.phase);
      const sway = Math.cos(this.timeAcc * (fl.speed * 0.7) + fl.phase);
      const sy = 0.82 + 0.30 * (wave * 0.5 + 0.5);
      const sxz = 0.88 + 0.16 * Math.sin(this.timeAcc * 14 + fl.phase);
      fl.mesh.scale.set(sxz, sy, sxz);
      fl.mesh.position.y = fl.baseY + (sy - 1.0) * 0.08;
      fl.mesh.rotation.z = sway * 0.12;
      fl.mesh.rotation.y = this.timeAcc * 1.5 + fl.phase;
    }

    for (const lamp of this.lamps) {
      const powered = lamp.isOn && (!this.blackoutActive || (this.generator && this.generator.isRunning));
      const targetHex = powered ? 0xfff2c2 : 0x454946;
      if (lamp._lastBulbHex !== targetHex) {
        lamp.bulbMat.color.setHex(targetHex);
        lamp._lastBulbHex = targetHex;
      }
      if (!powered) {
        lamp.light.intensity = 0;
        continue;
      }
      if (lamp.flicker) {
        const dip = Math.sin(this.timeAcc * 18.5) > 0.95 ? 0.45 : 1.0;
        lamp.light.intensity = lamp.baseIntensity * dip;
      } else {
        lamp.light.intensity = lamp.baseIntensity;
      }
    }

    if (this.generator) {
      const g = this.generator;
      if (g.isRunning) {
        if (!isRemoteGuest) {
          g.fuel = Math.max(0, g.fuel - dt * 0.36);
        }
        g.engineBlock.position.y = 0.28 + Math.sin(this.timeAcc * 48) * 0.008;
        g.engineBlock.position.x = Math.cos(this.timeAcc * 54) * 0.005;
        if (g._lastLedHex !== 0x4eff6b) {
          g.ledMat.color.setHex(0x4eff6b);
          g._lastLedHex = 0x4eff6b;
        }
        const floodInt = isNight ? 3.8 : 0.8;
        for (const fl of g.floodLights) {
          fl.intensity = floodInt;
        }
        if (!isRemoteGuest && g.fuel <= 0) {
          g.isRunning = false;
          if (this.onGeneratorEmpty) this.onGeneratorEmpty();
        }
      } else {
        g.engineBlock.position.set(0, 0.28, 0);
        const idleHex = g.fuel > 1 ? 0xe69d35 : 0xd9382e;
        if (g._lastLedHex !== idleHex) {
          g.ledMat.color.setHex(idleHex);
          g._lastLedHex = idleHex;
        }
        for (const fl of g.floodLights) {
          fl.intensity = 0;
        }
      }
    }

    if (this.radio) {
      if (!isRemoteGuest && this.radio.cooldown > 0) {
        this.radio.cooldown = Math.max(0, this.radio.cooldown - dt);
      }
      const ready = this.radio.cooldown <= 0 && isNight;
      const dialHex = ready ? (Math.sin(this.timeAcc * 6) > 0 ? 0x72ff68 : 0x3ea838) : 0xd99b38;
      if (this.radio._lastDialHex !== dialHex) {
        this.radio.dialMat.color.setHex(dialHex);
        this.radio._lastDialHex = dialHex;
      }
    }

    if (this.survivorNpc) {
      const npc = this.survivorNpc;
      const breath = Math.sin(this.timeAcc * 2.1);
      const kick = npc.muzzleTimer > 0 ? (npc.muzzleTimer / 0.09) : 0;
      npc.torso.position.y = 0.42 + breath * 0.009;
      npc.torso.rotation.x = -0.14 - kick * 0.09;
      npc.head.rotation.y = Math.sin(this.timeAcc * 0.68) * 0.24;
      npc.head.rotation.x = Math.sin(this.timeAcc * 1.15) * 0.045 - kick * 0.05;
      if (npc.rifleGroup) {
        npc.rifleGroup.position.z = 0.28 - kick * 0.055;
        npc.rifleGroup.rotation.x = Math.sin(this.timeAcc * 1.35) * 0.015 - kick * 0.08;
      }
      if (npc.muzzleTimer > 0) {
        npc.muzzleTimer = Math.max(0, npc.muzzleTimer - dt);
        const on = npc.muzzleTimer > 0;
        npc.muzzleLight.intensity = on ? 3.4 : 0;
        if (npc.muzzleFlashMesh) npc.muzzleFlashMesh.visible = on;
      } else if (npc.muzzleFlashMesh) {
        npc.muzzleFlashMesh.visible = false;
      }
    }

    if (this.storyFragments.length > 0) {
      const pulse = 0.34 + 0.22 * (0.5 + 0.5 * Math.sin(this.timeAcc * 3.4));
      for (const sf of this.storyFragments) {
        if (sf.sheetMat) sf.sheetMat.emissiveIntensity = pulse;
        if (sf.haloMat) sf.haloMat.opacity = 0.14 + pulse * 0.26;
      }
    }
  }

  buildGeneratorRadioAndNotes() {
    // 1. GERADOR DIESEL DE EMERGENCIA NA LATERAL DA VARANDA (X=6.55, Z=2.35)
    const genRoot = new THREE.Group();
    genRoot.position.set(6.55, -0.16, 2.35);
    this.group.add(genRoot);

    const redTankMat = new THREE.MeshStandardMaterial({
      map: this.textures.paintedEnamel,
      color: 0xb8322a,
      roughness: 0.55,
      flatShading: true
    });
    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.72), this.materials.stone);
    baseSlab.position.y = 0.04;
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.50), this.materials.ironMetal);
    engineBlock.position.set(0, 0.28, 0);
    const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.20, 0.54), redTankMat);
    fuelTank.position.set(0, 0.60, 0);
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), this.materials.rustMetal);
    fuelCap.position.set(0.24, 0.72, 0);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 7), this.materials.sootStone);
    exhaust.position.set(-0.36, 0.64, -0.18);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xe69d38 });
    const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), ledMat);
    statusLed.position.set(0.32, 0.42, 0.26);

    for (const [fx, fz] of [[-0.44, -0.28], [0.44, -0.28], [-0.44, 0.28], [0.44, 0.28]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 6), this.materials.darkTimber);
      post.position.set(fx, 0.38, fz);
      genRoot.add(post);
    }
    genRoot.add(baseSlab, engineBlock, fuelTank, fuelCap, exhaust, statusLed);
    this.occluders.push(baseSlab, engineBlock, fuelTank);
    this.collision.addCenteredBox(6.55, 0.22, 2.35, 1.05, 0.85, 0.74, 'cabin-generator');

    // Holofotes externos ligados ao gerador (visible=true permanente, intensity=0 desligado -> zero recompilacao de shaders!)
    const floodFront = new THREE.SpotLight(0xfff0cc, 0, 26, Math.PI * 0.34, 0.5, 1.4);
    floodFront.position.set(0, 3.05, 5.35);
    floodFront.visible = true;
    const floodFrontTarget = new THREE.Object3D();
    floodFrontTarget.position.set(0, 0, 13.5);
    this.group.add(floodFront, floodFrontTarget);
    floodFront.target = floodFrontTarget;

    const floodRear = new THREE.SpotLight(0xfff0cc, 0, 22, Math.PI * 0.34, 0.5, 1.4);
    floodRear.position.set(2.8, 2.95, -5.25);
    floodRear.visible = true;
    const floodRearTarget = new THREE.Object3D();
    floodRearTarget.position.set(3.2, 0, -12.5);
    this.group.add(floodRear, floodRearTarget);
    floodRear.target = floodRearTarget;

    this.generator = {
      isRunning: false,
      fuel: 38,
      maxFuel: 100,
      worldPos: new THREE.Vector3(6.55, 0.4, 2.35),
      engineBlock,
      ledMat,
      floodLights: [floodFront, floodRear]
    };
    this.interactables.push({
      type: 'generator',
      generator: this.generator,
      meshes: [baseSlab, engineBlock, fuelTank, fuelCap]
    });

    // 2. RADIO TRANSCEPTOR MILITAR SOBRE A MESA DA SALA (X=-3.00, Y=0.80, Z=2.12)
    const radioRoot = new THREE.Group();
    radioRoot.position.set(-3.00, 0.80, 2.12);
    radioRoot.rotation.y = 0.38;
    this.group.add(radioRoot);

    const radioCase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.20), this.materials.lampShade);
    radioCase.position.y = 0.095;
    const radioFace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.015), this.materials.sootStone);
    radioFace.position.set(0, 0.095, 0.102);
    const dialMat = new THREE.MeshBasicMaterial({ color: 0xd99b38 });
    const radioDial = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.018), dialMat);
    radioDial.position.set(-0.06, 0.12, 0.106);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.52, 5), this.materials.ironMetal);
    antenna.position.set(0.12, 0.42, -0.05);
    antenna.rotation.z = -0.14;
    radioRoot.add(radioCase, radioFace, radioDial, antenna);

    this.radio = {
      cooldown: 0,
      dropsCalled: 0,
      worldPos: new THREE.Vector3(-3.00, 0.92, 2.12),
      dialMat
    };
    this.interactables.push({
      type: 'radio',
      radio: this.radio,
      meshes: [radioCase, radioFace, radioDial]
    });

    // 3. DIARIOS INTERNOS DA CABANA E PORAO
    this.createLoreNoteMesh('note_cabin', -1.66, 0.806, 1.54, -0.28);
    this.createLoreNoteMesh('note_basement', -0.82, -1.744, -2.52, 0.42);

    // 4. NPC SOBREVIVENTE INTERATIVO — SARGENTO ELIAS (VIGIA FERIDO NO SOTAO JUNTO A JANELA FRONTAL)
    this.buildSurvivorNPC();
  }

  buildSurvivorNPC() {
    const npcRoot = new THREE.Group();
    npcRoot.position.set(-1.08, 3.0, 3.45);
    npcRoot.rotation.y = 0.25;
    this.group.add(npcRoot);

    const jacketMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty || null,
      color: 0x485c3b,
      roughness: 0.86,
      flatShading: true
    });
    const vestMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty || null,
      color: 0x2a3325,
      roughness: 0.88,
      flatShading: true
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty || null,
      color: 0x323b43,
      roughness: 0.9,
      flatShading: true
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.78,
      flatShading: true
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3d281a,
      roughness: 0.75,
      flatShading: true
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc59a7a,
      roughness: 0.8,
      flatShading: true
    });
    const beardMat = new THREE.MeshStandardMaterial({
      color: 0x342a24,
      roughness: 0.92,
      flatShading: true
    });
    const bandageMat = new THREE.MeshStandardMaterial({
      color: 0xe6e1d3,
      roughness: 0.9,
      flatShading: true
    });
    const bloodGauzeMat = new THREE.MeshStandardMaterial({
      color: 0x7c1c18,
      roughness: 0.85,
      flatShading: true
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a347,
      metalness: 0.65,
      roughness: 0.35,
      flatShading: true
    });

    // Caixote militar de apoio + lona enrolada + caixote lateral (onde surgira o Caderno Rasgado!)
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 0.44), this.materials.furnitureWood);
    crate.position.set(0, 0.27, -0.27);
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.56, 8), vestMat);
    bedroll.rotation.z = Math.PI * 0.5;
    bedroll.position.set(0, 0.58, -0.30);

    const sideCrate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.34), this.materials.darkTimber);
    sideCrate.position.set(0.48, 0.13, 0.10);
    sideCrate.rotation.y = -0.18;

    // Capsulas .308 deflagradas espalhadas no assoalho junto ao vigia
    for (const [cx, cz, cr] of [[-0.28, 0.46, 0.4], [-0.34, 0.54, 1.2], [0.28, 0.58, -0.6]]) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.042, 6), brassMat);
      shell.rotation.set(Math.PI * 0.5, cr, 0);
      shell.position.set(cx, 0.012, cz);
      npcRoot.add(shell);
    }

    // Pelve e cinto tatico com coldre e cantil
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.23), pantsMat);
    pelvis.position.set(0, 0.15, 0.05);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.055, 0.25), leatherMat);
    belt.position.set(0, 0.21, 0.05);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.02), brassMat);
    buckle.position.set(0, 0.21, 0.18);
    const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 7), vestMat);
    canteen.position.set(-0.20, 0.18, 0.06);
    npcRoot.add(pelvis, belt, buckle, canteen);

    // Tronco articulado com jaqueta florestal, colete porta-carregadores, gola e radio de ombro
    const torso = new THREE.Group();
    torso.position.set(0, 0.42, 0.01);
    torso.rotation.x = -0.14;

    const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.23), jacketMat);
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.16), vestMat);
    collarL.position.set(-0.10, 0.21, 0.04);
    collarL.rotation.z = 0.25;
    const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.16), vestMat);
    collarR.position.set(0.10, 0.21, 0.04);
    collarR.rotation.z = -0.25;

    const plateVest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.255), vestMat);
    plateVest.position.set(0, -0.02, 0.005);
    for (const px of [-0.10, 0, 0.10]) {
      const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.045), leatherMat);
      magPouch.position.set(px, -0.06, 0.145);
      torso.add(magPouch);
    }
    const shoulderRadio = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.038), this.materials.ironMetal);
    shoulderRadio.position.set(-0.14, 0.14, 0.13);
    const radioWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.18, 5), this.materials.ironMetal);
    radioWhip.position.set(-0.155, 0.25, 0.13);
    const rangerBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), brassMat);
    rangerBadge.position.set(0.11, 0.11, 0.135);
    torso.add(chestCore, collarL, collarR, plateVest, shoulderRadio, radioWhip, rangerBadge);

    // Cabeca esculpida low-poly PS2: cranio, maxilar/barba, nariz, olhos, bandagem na tempora e boina militar
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.04);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.09, 7), skinMat);
    neck.position.set(0, -0.06, -0.01);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.21, 0.21), skinMat);
    skull.position.set(0, 0.05, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.095, 0.195), beardMat);
    jaw.position.set(0, -0.02, 0.015);
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.04), beardMat);
    mustache.position.set(0, 0.015, 0.105);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.052, 0.045), skinMat);
    nose.position.set(0, 0.052, 0.115);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.026, 0.035), beardMat);
    brow.position.set(0, 0.092, 0.102);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1f22 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.020, 0.015), eyeMat);
    eyeL.position.set(-0.048, 0.068, 0.106);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.020, 0.015), eyeMat);
    eyeR.position.set(0.048, 0.068, 0.106);

    const headBandage = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.042, 8), bandageMat);
    headBandage.position.set(0, 0.105, 0.002);
    headBandage.rotation.z = -0.10;

    // Boina militar inclinada com insignia dourada
    const beretRim = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.114, 0.03, 9), vestMat);
    beretRim.position.set(0, 0.145, 0);
    const beretCrown = new THREE.Mesh(new THREE.SphereGeometry(0.128, 8, 6), jacketMat);
    beretCrown.scale.set(1.08, 0.46, 1.04);
    beretCrown.position.set(0.018, 0.168, -0.005);
    beretCrown.rotation.z = -0.22;
    const beretBadge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.015), brassMat);
    beretBadge.position.set(-0.045, 0.162, 0.112);

    head.add(
      neck,
      skull,
      jaw,
      mustache,
      nose,
      brow,
      eyeL,
      eyeR,
      headBandage,
      beretRim,
      beretCrown,
      beretBadge
    );

    // Perna esquerda flexionada apoiando a bota no assoalho
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.11, 0.13, 0.12);
    const lThigh = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.125, 0.34), pantsMat);
    lThigh.position.set(-0.02, 0.03, 0.14);
    lThigh.rotation.x = -0.24;
    const lShin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.30, 0.115), pantsMat);
    lShin.position.set(-0.03, -0.02, 0.31);
    lShin.rotation.x = 0.35;
    const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.10, 0.21), bootMat);
    lBoot.position.set(-0.03, -0.08, 0.40);
    leftLeg.add(lThigh, lShin, lBoot);

    // Perna direita ferida esticada com tala de madeira, torniquete e atadura ensanguentada
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.12, 0.11, 0.12);
    rightLeg.rotation.y = -0.14;
    const rThigh = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.125, 0.34), pantsMat);
    rThigh.position.set(0, 0, 0.14);
    const rShin = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.32), pantsMat);
    rShin.position.set(0, -0.02, 0.44);
    const legBandage = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.136, 0.20), bandageMat);
    legBandage.position.set(0, -0.015, 0.39);
    const bloodSpot = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.08, 0.09), bloodGauzeMat);
    bloodSpot.position.set(0.004, 0.01, 0.40);
    const splintOut = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.36), this.materials.furnitureWood);
    splintOut.position.set(0.075, -0.015, 0.38);
    const splintIn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.36), this.materials.furnitureWood);
    splintIn.position.set(-0.075, -0.015, 0.38);
    const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.11), bootMat);
    rBoot.position.set(0, 0.01, 0.63);
    rightLeg.add(rThigh, rShin, legBandage, bloodSpot, splintOut, splintIn, rBoot);

    // Bracos articulados (ombro -> antebraco -> luva tatica segurando o rifle)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.22, 0.52, 0.04);
    const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.25, 0.105), jacketMat);
    lUpper.position.set(0.02, -0.09, 0.08);
    lUpper.rotation.set(0.82, 0, -0.22);
    const lFore = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.24, 0.092), jacketMat);
    lFore.position.set(0.12, -0.17, 0.26);
    lFore.rotation.set(1.28, 0.35, -0.35);
    const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.095), leatherMat);
    lGlove.position.set(0.18, -0.19, 0.38);
    leftArm.add(lUpper, lFore, lGlove);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.22, 0.52, 0.04);
    const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.25, 0.105), jacketMat);
    rUpper.position.set(-0.02, -0.10, 0.06);
    rUpper.rotation.set(0.62, 0, 0.18);
    const rFore = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.23, 0.092), jacketMat);
    rFore.position.set(-0.08, -0.19, 0.19);
    rFore.rotation.set(1.15, -0.22, 0.28);
    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.095), leatherMat);
    rGlove.position.set(-0.11, -0.21, 0.28);
    rightArm.add(rUpper, rFore, rGlove);

    // Rifle de precisao .308 com coronha de madeira, ferrolho, luneta tatica, bipe e trava-chamas
    const rifleGroup = new THREE.Group();
    rifleGroup.position.set(0.05, 0.31, 0.28);
    rifleGroup.rotation.y = -0.32;

    const rifleStock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.095, 0.58), this.materials.furnitureWood);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.26), this.materials.ironMetal);
    receiver.position.set(0, 0.032, 0.14);
    const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.10, 0.085), vestMat);
    magBox.position.set(0, -0.055, 0.14);
    const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.56, 7), this.materials.ironMetal);
    rifleBarrel.rotation.x = Math.PI * 0.5;
    rifleBarrel.position.set(0, 0.042, 0.52);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.26, 8), this.materials.darkTimber);
    scopeTube.rotation.x = Math.PI * 0.5;
    scopeTube.position.set(0, 0.088, 0.15);
    const scopeLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.019, 8),
      new THREE.MeshBasicMaterial({ color: 0x56d896 })
    );
    scopeLens.position.set(0, 0.088, 0.282);
    const muzzleFlashMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.22, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd269, transparent: true, opacity: 0.9 })
    );
    muzzleFlashMesh.rotation.x = Math.PI * 0.5;
    muzzleFlashMesh.position.set(0, 0.042, 0.88);
    muzzleFlashMesh.visible = false;
    rifleGroup.add(rifleStock, receiver, magBox, rifleBarrel, scopeTube, scopeLens, muzzleFlashMesh);

    // Lampiao fisico no assoalho ao lado esquerdo
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.078, 0.05, 7), this.materials.rustMetal);
    lanternBase.position.set(-0.38, 0.025, 0.16);
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.12, 7),
      new THREE.MeshBasicMaterial({ color: 0xffcf78 })
    );
    lanternGlass.position.set(-0.38, 0.10, 0.16);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.05, 7), this.materials.rustMetal);
    lanternCap.position.set(-0.38, 0.18, 0.16);

    const lantern = new THREE.PointLight(0xffbe6b, 0.85, 4.8, 1.8);
    lantern.position.set(-0.38, 0.32, 0.16);
    const muzzleLight = new THREE.PointLight(0xffb84a, 0, 12, 1.6);
    muzzleLight.position.set(0, 1.25, 1.45);

    npcRoot.add(
      crate,
      bedroll,
      sideCrate,
      torso,
      head,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      rifleGroup,
      lanternBase,
      lanternGlass,
      lanternCap,
      lantern,
      muzzleLight
    );
    this.collision.addCenteredBox(-1.08, 3.35, 3.35, 0.72, 0.9, 0.78, 'attic-npc-elias');

    this.survivorNpc = {
      namePt: 'SARGENTO ELIAS (VIGIA)',
      nameEn: 'SGT. ELIAS (LOOKOUT)',
      root: npcRoot,
      torso,
      head,
      rifleGroup,
      muzzleFlashMesh,
      sideCrate,
      muzzleLight,
      muzzleTimer: 0,
      overwatchCooldown: 7.0,
      lastGiftDay: 0,
      tradesDone: 0,
      bookSpawned: false,
      worldPos: new THREE.Vector3(-1.08, 3.55, 3.45),
      snipeOrigin: new THREE.Vector3(0, 4.25, 5.15)
    };

    this.interactables.push({
      type: 'npc',
      npc: this.survivorNpc,
      meshes: [crate, chestCore, plateVest, skull, jaw, lThigh, rThigh, legBandage, rifleStock]
    });
  }

  // Spawna fisicamente o Caderno de Campo com paginas rasgadas ao lado do Sargento Elias apos alguns minutos de jogo!
  spawnEliasTornBook() {
    if (this.eliasBookObj) return this.eliasBookObj;

    const bookGroup = new THREE.Group();
    // Posicionado exatamente sobre o caixote lateral ao lado direito de Elias no sotao
    bookGroup.position.set(-0.62, 3.268, 3.66);
    bookGroup.rotation.y = 0.08;
    this.group.add(bookGroup);

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x4a2c1d,
      roughness: 0.85,
      flatShading: true
    });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xe3d5b2,
      emissive: 0x5c4318,
      emissiveIntensity: 0.45,
      roughness: 0.9,
      flatShading: true
    });
    const bloodCornerMat = new THREE.MeshStandardMaterial({
      color: 0x6e1915,
      roughness: 0.88,
      flatShading: true
    });
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x2f231a });

    const coverLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.22), leatherMat);
    coverLeft.position.set(-0.075, 0.008, 0);
    coverLeft.rotation.z = 0.06;

    const coverRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.22), leatherMat);
    coverRight.position.set(0.075, 0.008, 0);
    coverRight.rotation.z = -0.06;

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.225), leatherMat);
    spine.position.set(0, 0.008, 0);

    // Pagina esquerda preservada + pagina direita rasgada ao meio em diagonal + lasca solta
    const pageLeft = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.012, 0.195), paperMat);
    pageLeft.position.set(-0.072, 0.017, 0);
    pageLeft.rotation.z = 0.06;

    const pageRightTorn = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.011, 0.105), paperMat);
    pageRightTorn.position.set(0.062, 0.017, -0.038);
    pageRightTorn.rotation.set(0, 0.18, -0.06);

    const bloodStain = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.013, 0.052), bloodCornerMat);
    bloodStain.position.set(-0.10, 0.019, 0.062);

    const looseScrap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.006, 0.085), paperMat);
    looseScrap.position.set(0.15, 0.005, 0.09);
    looseScrap.rotation.y = -0.42;

    for (const [lx, lz, lw] of [[-0.072, -0.05, 0.10], [-0.072, -0.01, 0.11], [-0.072, 0.03, 0.08], [0.058, -0.05, 0.08]]) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.014, 0.01), inkMat);
      ln.position.set(lx, 0.019, lz);
      bookGroup.add(ln);
    }

    // Halo aditivo leve em vez de PointLight dinamica (elimina travamento de recompilacao GLSL aos 120s e ao coletar!)
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffcb6b,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const glintHalo = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), haloMat);
    glintHalo.rotation.x = -Math.PI * 0.5;
    glintHalo.position.set(0, 0.004, 0);

    const hitPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.40),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitPad.position.y = 0.06;

    bookGroup.add(
      coverLeft,
      coverRight,
      spine,
      pageLeft,
      pageRightTorn,
      bloodStain,
      looseScrap,
      glintHalo,
      hitPad
    );

    const fragObj = {
      id: 'frag_elias_book',
      isBook: true,
      group: bookGroup,
      sheetMat: paperMat,
      haloMat
    };
    this.eliasBookObj = fragObj;
    this.storyFragments.push(fragObj);
    if (this.survivorNpc) this.survivorNpc.bookSpawned = true;

    this.interactables.push({
      type: 'story_fragment',
      fragmentId: 'frag_elias_book',
      isBook: true,
      fragObj,
      meshes: [coverLeft, coverRight, pageLeft, pageRightTorn, looseScrap, hitPad]
    });
    return fragObj;
  }

  createStoryFragmentMesh(fragmentId, x, y, z, rotY = 0, charred = false) {
    const existing = this.storyFragments.find((f) => f.id === fragmentId);
    if (existing) return existing;

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;
    this.group.add(group);

    const paperMat = new THREE.MeshStandardMaterial({
      color: charred ? 0xc4b08e : 0xe4d5b4,
      emissive: charred ? 0x5c2c12 : 0x4f3b16,
      emissiveIntensity: 0.42,
      roughness: 0.92,
      flatShading: true
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: charred ? 0x261812 : 0x7a231c,
      roughness: 0.94,
      flatShading: true
    });
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x332419 });

    // Folha visivelmente rasgada em formato irregular (duas metades assimetricas + borda queimada/manchada)
    const upperHalf = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.008, 0.14), paperMat);
    upperHalf.position.set(0, 0.005, -0.03);
    const jagCorner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.09), paperMat);
    jagCorner.position.set(-0.025, 0.005, 0.055);
    jagCorner.rotation.y = 0.24;
    const stainStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.009, 0.024), edgeMat);
    stainStrip.position.set(0, 0.006, 0.035);
    stainStrip.rotation.y = -0.14;

    const ln1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.01, 0.012), inkMat);
    ln1.position.set(0, 0.006, -0.065);
    const ln2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.01, 0.012), inkMat);
    ln2.position.set(0, 0.006, -0.025);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffc966,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const glintHalo = new THREE.Mesh(new THREE.CircleGeometry(0.24, 10), haloMat);
    glintHalo.rotation.x = -Math.PI * 0.5;
    glintHalo.position.set(0, 0.003, 0);

    const hitPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.20, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    group.add(upperHalf, jagCorner, stainStrip, ln1, ln2, glintHalo, hitPad);

    const fragObj = { id: fragmentId, isBook: false, group, sheetMat: paperMat, haloMat };
    this.storyFragments.push(fragObj);
    this.interactables.push({
      type: 'story_fragment',
      fragmentId,
      isBook: false,
      fragObj,
      meshes: [upperHalf, jagCorner, hitPad]
    });
    return fragObj;
  }

  spawnBasementStoryFragment() {
    if (this.basementFragmentObj) return this.basementFragmentObj;
    this.basementFragmentObj = this.createStoryFragmentMesh(
      'frag_basement_ledger',
      -1.48,
      -1.742,
      -2.06,
      -0.35,
      false
    );
    return this.basementFragmentObj;
  }

  createLoreNoteMesh(noteId, x, y, z, rotY = 0) {
    const pageGroup = new THREE.Group();
    pageGroup.position.set(x, y, z);
    pageGroup.rotation.y = rotY;
    this.group.add(pageGroup);

    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xded4b8,
      emissive: 0x2b2416,
      emissiveIntensity: 0.35,
      roughness: 0.92,
      flatShading: true
    });
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x3b2b20 });
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.008, 0.26), paperMat);
    const line1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.009, 0.014), inkMat);
    line1.position.set(0, 0.002, -0.06);
    const line2 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.009, 0.012), inkMat);
    line2.position.set(0, 0.002, -0.01);
    const line3 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.009, 0.012), inkMat);
    line3.position.set(-0.02, 0.002, 0.04);
    const hitPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pageGroup.add(sheet, line1, line2, line3, hitPad);

    const noteObj = { id: noteId, group: pageGroup, sheetMat: paperMat };
    this.loreNotes.push(noteObj);
    this.interactables.push({
      type: 'note',
      noteId,
      noteObj,
      meshes: [sheet, hitPad]
    });
    return noteObj;
  }

  placeOutdoorLoreNotes(environment) {
    if (!environment) return;
    const spots = [
      ['note_car', 22.8, 21.2, 0.6],
      ['note_camp', -25.6, -20.2, -0.4],
      ['note_shack', 24.4, -24.8, 0.25]
    ];
    for (const [id, x, z, rot] of spots) {
      const y = environment.getTerrainHeight(x, z) + 0.04;
      this.createLoreNoteMesh(id, x, y, z, rot);
    }

    // Fragmentos fisicos rasgados do Quebra-Cabeca da Historia nos POIs da floresta
    const puzzleSpots = [
      ['frag_car_clipboard', 21.7, 20.3, -0.35, false],
      ['frag_camp_burned', -24.6, -19.5, 0.52, true],
      ['frag_airdrop_manifest', 23.5, -24.1, -0.28, false]
    ];
    for (const [fragId, x, z, rot, charred] of puzzleSpots) {
      const y = environment.getTerrainHeight(x, z) + 0.045;
      this.createStoryFragmentMesh(fragId, x, y, z, rot, charred);
    }
  }
}
