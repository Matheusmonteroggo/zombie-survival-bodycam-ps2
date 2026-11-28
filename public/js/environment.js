import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, lerp, jitterGeometry, applyBoxWorldUVs } from './utils.js';

function createCrossedGrassGeometry() {
  const p1 = new THREE.PlaneGeometry(0.50, 0.44);
  p1.translate(0, 0.22, 0);
  const p2 = new THREE.PlaneGeometry(0.50, 0.44);
  p2.rotateY(Math.PI * 0.5);
  p2.translate(0, 0.22, 0);

  const pos1 = p1.attributes.position.array;
  const pos2 = p2.attributes.position.array;
  const norm1 = p1.attributes.normal.array;
  const norm2 = p2.attributes.normal.array;
  const uv1 = p1.attributes.uv.array;
  const uv2 = p2.attributes.uv.array;
  const idx1 = p1.index.array;
  const idx2 = p2.index.array;

  const positions = new Float32Array(pos1.length + pos2.length);
  positions.set(pos1, 0);
  positions.set(pos2, pos1.length);

  const normals = new Float32Array(norm1.length + norm2.length);
  normals.set(norm1, 0);
  normals.set(norm2, norm1.length);

  const uvs = new Float32Array(uv1.length + uv2.length);
  uvs.set(uv1, 0);
  uvs.set(uv2, uv1.length);

  const vertOffset = pos1.length / 3;
  const indices = new Uint16Array(idx1.length + idx2.length);
  indices.set(idx1, 0);
  for (let i = 0; i < idx2.length; i++) {
    indices[idx1.length + i] = idx2[i] + vertOffset;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

export class ForestEnvironment {
  constructor(scene, collision, textures, rng, presetConfig) {
    this.scene = scene;
    this.collision = collision;
    this.textures = textures;
    this.rng = rng;
    this.preset = presetConfig;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.poiLocations = [
      { id: 'abandoned_car', namePt: 'Carro Abandonado', x: 24, z: 22, clearR: 5.2 },
      { id: 'old_well', namePt: 'Poço Antigo', x: -21, z: 17, clearR: 4.2 },
      { id: 'camp_site', namePt: 'Acampamento Rasgado', x: -27, z: -21, clearR: 5.5 },
      { id: 'supply_shack', namePt: 'Barraco Deteriorado', x: 25, z: -24, clearR: 5.8 }
    ];

    this.dayNumber = 1;
    this.phase = 'DAY';
    this.phaseElapsed = 0;
    this.totalSurvivedSeconds = 0;
    this.nightsCompleted = 0;
    this.daylightFactor = 1.0;
    this.onDawnCallback = null;

    // Eventos Dinamicos do GDD 7.14 (Tempestade, Lua de Sangue, Apagao, Queda de Suprimentos)
    this.activeEvent = null; // 'STORM' | 'BLOOD_MOON' | 'BLACKOUT' | null
    this.eventTimer = 0;
    this.nextEventCooldown = 78;
    this.lightningFlash = 0;
    this.lightningTimer = 9;
    this.onDynamicEvent = null;
    this.onLightning = null;

    this.collision.terrainHeightFn = (x, z) => this.getTerrainHeight(x, z);

    this.setupAtmosphereAndLights();
    this.setupRainSystem();
    this.buildTerrain();
    this.buildTrails();
    this.buildPOIs();
    this.buildInstancedForest();
    this.updateCycleVisuals(0);
  }

  getTerrainHeight(x, z) {
    const distOrigin = Math.hypot(x, z);
    if (distOrigin <= CONFIG.CABIN_SAFE_CLEAR_RADIUS) return -0.16;

    for (const poi of this.poiLocations) {
      const d = Math.hypot(x - poi.x, z - poi.z);
      if (d < poi.clearR) {
        return this.rawNoiseHeight(poi.x, poi.z);
      }
    }

    const blend = clamp((distOrigin - CONFIG.CABIN_SAFE_CLEAR_RADIUS) / 8.0, 0, 1);
    return lerp(-0.16, this.rawNoiseHeight(x, z), blend);
  }

  rawNoiseHeight(x, z) {
    return (
      Math.sin(x * 0.055) * Math.cos(z * 0.052) * 0.85 +
      Math.sin((x + z) * 0.11) * 0.28 -
      0.16
    );
  }

  isNearTrailOrClearing(x, z) {
    if (Math.hypot(x, z) < CONFIG.CABIN_SAFE_CLEAR_RADIUS + 1.8) return true;
    for (const poi of this.poiLocations) {
      if (Math.hypot(x - poi.x, z - poi.z) < poi.clearR + 1.4) return true;
      const startZ = poi.z >= 0 ? 7.2 : -5.5;
      const startX = poi.z >= 0 ? 0 : 3.2;
      const segLenSq = (poi.x - startX) ** 2 + (poi.z - startZ) ** 2;
      const t = clamp(((x - startX) * (poi.x - startX) + (z - startZ) * (poi.z - startZ)) / segLenSq, 0, 1);
      const projX = startX + t * (poi.x - startX);
      const projZ = startZ + t * (poi.z - startZ);
      if (Math.hypot(x - projX, z - projZ) < 2.2) return true;
    }
    return false;
  }

  setupAtmosphereAndLights() {
    this.skyColor = new THREE.Color(0x9fb0aa);
    this.fogColor = new THREE.Color(0x889992);
    this.scene.background = this.skyColor;
    this.fog = new THREE.FogExp2(this.fogColor.getHex(), 0.017);
    this.scene.fog = this.fog;

    this.ambientLight = new THREE.AmbientLight(0x9baba4, 0.22);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xc2d4cd, 0x3a342a, 0.68);
    this.scene.add(this.hemiLight);

    this.sunMoonLight = new THREE.DirectionalLight(0xffe8c4, 1.48);
    this.sunMoonLight.position.set(36, 48, 38);
    this.sunMoonLight.castShadow = Boolean(this.preset.shadows);
    this.sunMoonLight.shadow.mapSize.set(1024, 1024);
    this.sunMoonLight.shadow.camera.near = 2;
    this.sunMoonLight.shadow.camera.far = 130;
    const sc = 38;
    this.sunMoonLight.shadow.camera.left = -sc;
    this.sunMoonLight.shadow.camera.right = sc;
    this.sunMoonLight.shadow.camera.top = sc;
    this.sunMoonLight.shadow.camera.bottom = -sc;
    this.sunMoonLight.shadow.bias = -0.0008;
    this.scene.add(this.sunMoonLight);

    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeab8, fog: false });
    this.sunDisc = new THREE.Mesh(new THREE.OctahedronGeometry(4.5, 1), sunMat);
    this.skyGroup.add(this.sunDisc);

    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe3eef8,
      fog: false,
      transparent: true,
      opacity: 0
    });
    this.moonDisc = new THREE.Mesh(new THREE.OctahedronGeometry(3.8, 1), moonMat);
    this.skyGroup.add(this.moonDisc);

    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = this.rng.range(0, Math.PI * 2);
      const phi = this.rng.range(0.08, Math.PI * 0.46);
      const r = 145;
      starPositions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r;
      starPositions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xe4effc,
      size: 1.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false
    });
    this.stars = new THREE.Points(starGeom, this.starMat);
    this.skyGroup.add(this.stars);
  }

  setupRainSystem() {
    const dropCount = 340;
    const positions = new Float32Array(dropCount * 6);
    this.rainSeeds = new Float32Array(dropCount * 3);
    for (let i = 0; i < dropCount; i++) {
      const rx = (this.rng.next() - 0.5) * 32;
      const ry = this.rng.next() * 14;
      const rz = (this.rng.next() - 0.5) * 32;
      this.rainSeeds[i * 3] = rx;
      this.rainSeeds[i * 3 + 1] = ry;
      this.rainSeeds[i * 3 + 2] = rz;
      positions[i * 6] = rx;
      positions[i * 6 + 1] = ry;
      positions[i * 6 + 2] = rz;
      positions[i * 6 + 3] = rx - 0.08;
      positions[i * 6 + 4] = ry - 0.62;
      positions[i * 6 + 5] = rz - 0.05;
    }
    const rainGeom = new THREE.BufferGeometry();
    rainGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x9bbbd4,
      transparent: true,
      opacity: 0.42
    });
    this.rainLines = new THREE.LineSegments(rainGeom, this.rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  triggerDynamicEvent(kind, durationSec = 55) {
    this.activeEvent = kind;
    this.eventTimer = durationSec;
    if (kind === 'STORM') {
      this.lightningTimer = 3.5;
    }
    if (this.onDynamicEvent) {
      this.onDynamicEvent(kind, true);
    }
  }

  clearDynamicEvent() {
    if (!this.activeEvent) return;
    const prev = this.activeEvent;
    this.activeEvent = null;
    this.eventTimer = 0;
    if (this.rainLines) this.rainLines.visible = false;
    if (this.onDynamicEvent) {
      this.onDynamicEvent(prev, false);
    }
  }

  getRadioForecastKey() {
    if (this.activeEvent) return this.activeEvent;
    if (this.phase === 'DAY') return 'NIGHTFALL_SOON';
    const roll = (this.dayNumber + Math.floor(this.phaseElapsed / 90)) % 3;
    return ['STORM', 'BLACKOUT', 'BLOOD_MOON'][roll];
  }

  buildTerrain() {
    // Malha com passo exato de 2.0m alinhada milimetricamente com as paredes da cabana [-6.0, +6.0] x [-5.0, +5.0]
    // Eliminando 100% qualquer invasao do terreno verde na escada ou interior do porao!
    const segs = 110;
    const step = 2.0;

    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    for (let iz = 0; iz <= segs; iz++) {
      const z = -109 + iz * step; // iz=52 -> -5.0, iz=57 -> +5.0 exatos!
      for (let ix = 0; ix <= segs; ix++) {
        const x = -110 + ix * step; // ix=52 -> -6.0, ix=58 -> +6.0 exatos!
        const y = this.getTerrainHeight(x, z);
        positions.push(x, y, z);
        uvs.push((ix / segs) * 62, (iz / segs) * 62);

        const shade = clamp(0.84 + y * 0.10 + (this.rng.next() - 0.5) * 0.06, 0.66, 1.02);
        colors.push(shade, shade, shade);
      }
    }

    const row = segs + 1;
    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        // Recorte retangular exato [-6.0, +6.0] x [-5.0, +5.0] da cabana e porao
        if (ix >= 52 && ix < 58 && iz >= 52 && iz < 57) {
          continue;
        }
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.forestGround,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  buildTrails() {
    const trailMat = new THREE.MeshStandardMaterial({
      map: this.textures.dirtTrail,
      roughness: 0.96,
      flatShading: true
    });

    for (const poi of this.poiLocations) {
      const sx = poi.z >= 0 ? 0 : 3.2;
      const sz = poi.z >= 0 ? 7.2 : -5.5;
      const len = Math.hypot(poi.x - sx, poi.z - sz);
      const steps = Math.floor(len / 2.2);

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = lerp(sx, poi.x, t);
        const pz = lerp(sz, poi.z, t);
        const py = this.getTerrainHeight(px, pz) + 0.025;
        const patch = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 2.35), trailMat);
        patch.position.set(px, py, pz);
        patch.rotation.y = Math.atan2(poi.x - sx, poi.z - sz);
        patch.receiveShadow = true;
        this.group.add(patch);
      }
    }
  }

  buildPOIs() {
    const rustMat = new THREE.MeshStandardMaterial({
      map: this.textures.rustMetal,
      roughness: 0.76,
      metalness: 0.35,
      flatShading: true
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneWall,
      roughness: 0.92,
      flatShading: true
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodGrain,
      color: 0x9c7b5a,
      roughness: 0.90,
      flatShading: true
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x262828,
      roughness: 0.92,
      flatShading: true
    });
    const carGlassMat = new THREE.MeshStandardMaterial({
      color: 0x455860,
      roughness: 0.25,
      metalness: 0.4,
      flatShading: true
    });
    const fabricMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty,
      color: 0x8f997c,
      roughness: 0.92,
      side: THREE.DoubleSide,
      flatShading: true
    });
    const sleepPadMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty,
      color: 0x5c6950,
      roughness: 0.94,
      flatShading: true
    });

    // 1. Carro Abandonado detalhado
    const car = this.poiLocations[0];
    const carY = this.getTerrainHeight(car.x, car.z);
    const carGroup = new THREE.Group();
    carGroup.position.set(car.x, carY, car.z);
    carGroup.rotation.y = 0.42;

    const chassis = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(2.0, 0.68, 4.2), 2.0, 0.68, 4.2, 1.5),
      rustMat
    );
    chassis.position.y = 0.60;
    const cabinTop = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(1.78, 0.60, 2.05), 1.78, 0.60, 2.05, 1.5),
      rustMat
    );
    cabinTop.position.set(0, 1.22, -0.15);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.46, 2.12), carGlassMat);
    windshield.position.set(0, 1.20, -0.15);
    const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 1.68), carGlassMat);
    sideWindows.position.set(0, 1.21, -0.15);
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.20, 0.22), tireMat);
    bumperF.position.set(0, 0.36, 2.12);
    const bumperB = bumperF.clone();
    bumperB.position.z = -2.12;

    carGroup.add(chassis, cabinTop, windshield, sideWindows, bumperF, bumperB);
    for (const [wx, wz] of [[-0.96, 1.32], [0.96, 1.32], [-0.96, -1.32], [0.96, -1.32]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 8), tireMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.35, wz);
      carGroup.add(wheel);
    }
    this.group.add(carGroup);
    this.collision.addCenteredBox(car.x, carY + 0.9, car.z, 2.4, 1.8, 4.3, 'poi-car');

    // 2. Poço Antigo com sarilho, corda e balde
    const well = this.poiLocations[1];
    const wellY = this.getTerrainHeight(well.x, well.z);
    const wellGeom = new THREE.CylinderGeometry(1.15, 1.25, 0.95, 10, 1, false);
    const wUv = wellGeom.attributes.uv;
    for (let i = 0; i < wUv.count; i++) {
      wUv.setXY(i, wUv.getX(i) * 4.5, wUv.getY(i) * 0.8);
    }
    const wellRing = new THREE.Mesh(wellGeom, stoneMat);
    wellRing.position.set(well.x, wellY + 0.47, well.z);
    const wellInner = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.98, 10), tireMat);
    wellInner.position.set(well.x, wellY + 0.48, well.z);
    const wellCap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.88, 4), woodMat);
    wellCap.position.set(well.x, wellY + 2.38, well.z);
    wellCap.rotation.y = Math.PI * 0.25;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.14), woodMat);
    postL.position.set(well.x - 0.95, wellY + 1.15, well.z);
    const postR = postL.clone();
    postR.position.x = well.x + 0.95;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), woodMat);
    beam.rotation.z = Math.PI * 0.5;
    beam.position.set(well.x, wellY + 1.72, well.z);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 7), rustMat);
    bucket.position.set(well.x, wellY + 1.22, well.z);

    this.group.add(wellRing, wellInner, wellCap, postL, postR, beam, bucket);
    this.collision.addCylinder(well.x, well.z, 1.28, wellY - 0.5, wellY + 2.5);

    // 3. Acampamento com barraca A-frame aberta
    const camp = this.poiLocations[2];
    const campY = this.getTerrainHeight(camp.x, camp.z);
    const tentGroup = new THREE.Group();
    tentGroup.position.set(camp.x - 1.4, campY, camp.z);
    tentGroup.rotation.y = 0.45;

    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 2.5), fabricMat);
    flapL.position.set(-0.62, 0.80, 0);
    flapL.rotation.z = -0.58;
    const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 2.5), fabricMat);
    flapR.position.set(0.62, 0.80, 0);
    flapR.rotation.z = 0.58;
    const sleepMat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 2.0), sleepPadMat);
    sleepMat.position.set(0, 0.05, 0);
    tentGroup.add(flapL, flapR, sleepMat);

    const logSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.1, 6), woodMat);
    logSeat.rotation.z = Math.PI * 0.5;
    logSeat.position.set(camp.x + 1.5, campY + 0.22, camp.z + 1.1);
    const fireRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 5, 8), stoneMat);
    fireRing.rotation.x = Math.PI * 0.5;
    fireRing.position.set(camp.x + 1.2, campY + 0.1, camp.z - 0.3);
    this.group.add(tentGroup, logSeat, fireRing);
    this.collision.addCylinder(camp.x - 1.4, camp.z, 1.35, campY, campY + 1.8);

    // 4. Barraco de Suprimentos
    const shack = this.poiLocations[3];
    const shY = this.getTerrainHeight(shack.x, shack.z);
    const shBack = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(3.4, 2.3, 0.18), 3.4, 2.3, 0.18, 1.6),
      woodMat
    );
    shBack.position.set(shack.x, shY + 1.15, shack.z - 1.6);
    const shLeft = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(0.18, 2.3, 3.2), 0.18, 2.3, 3.2, 1.6),
      woodMat
    );
    shLeft.position.set(shack.x - 1.62, shY + 1.15, shack.z);
    const shRight = shLeft.clone();
    shRight.position.x = shack.x + 1.62;
    const shRoof = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(3.8, 0.16, 3.7), 3.8, 0.16, 3.7, 1.6),
      rustMat
    );
    shRoof.position.set(shack.x, shY + 2.38, shack.z);
    shRoof.rotation.x = -0.1;
    const crate = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(0.85, 0.85, 0.85), 0.85, 0.85, 0.85, 1.0),
      woodMat
    );
    crate.position.set(shack.x - 0.85, shY + 0.42, shack.z - 0.9);
    this.group.add(shBack, shLeft, shRight, shRoof, crate);

    this.collision.addCenteredBox(shack.x, shY + 1.15, shack.z - 1.6, 3.4, 2.3, 0.24);
    this.collision.addCenteredBox(shack.x - 1.62, shY + 1.15, shack.z, 0.24, 2.3, 3.2);
    this.collision.addCenteredBox(shack.x + 1.62, shY + 1.15, shack.z, 0.24, 2.3, 3.2);
    this.collision.addCenteredBox(shack.x - 0.85, shY + 0.42, shack.z - 0.9, 0.9, 0.9, 0.9);
  }

  buildInstancedForest() {
    const trunkGeom = new THREE.CylinderGeometry(0.22, 0.36, 4.4, 6);
    const coneLowGeom = jitterGeometry(new THREE.ConeGeometry(2.05, 4.2, 6), 0.14, this.rng);
    const coneHighGeom = jitterGeometry(new THREE.ConeGeometry(1.45, 3.5, 6), 0.12, this.rng);
    const bushGeom = jitterGeometry(new THREE.DodecahedronGeometry(0.75, 0), 0.12, this.rng);
    const rockGeom = jitterGeometry(new THREE.DodecahedronGeometry(0.85, 0), 0.18, this.rng);
    const fallenGeom = new THREE.CylinderGeometry(0.22, 0.26, 3.8, 6);
    fallenGeom.rotateZ(Math.PI * 0.5);
    const grassGeom = createCrossedGrassGeometry();

    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark,
      roughness: 0.92,
      flatShading: true
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: this.textures.foliage,
      roughness: 0.90,
      flatShading: true
    });
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassBlades,
      alphaTest: 0.5,
      roughness: 0.92,
      side: THREE.DoubleSide,
      flatShading: true
    });
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneWall,
      roughness: 0.94,
      flatShading: true
    });

    const treeCount = this.preset.treeCount;
    const trunks = new THREE.InstancedMesh(trunkGeom, barkMat, treeCount);
    const conesLow = new THREE.InstancedMesh(coneLowGeom, leafMat, treeCount);
    const conesHigh = new THREE.InstancedMesh(coneHighGeom, leafMat, treeCount);
    trunks.castShadow = Boolean(this.preset.shadows);
    conesLow.castShadow = Boolean(this.preset.shadows);
    trunks.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placedTrees = 0;
    let attempts = 0;

    while (placedTrees < treeCount && attempts < treeCount * 8) {
      attempts++;
      const angle = this.rng.range(0, Math.PI * 2);
      const dist = Math.sqrt(this.rng.next()) * (CONFIG.WORLD_RADIUS - 3);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (this.isNearTrailOrClearing(x, z)) continue;

      const y = this.getTerrainHeight(x, z);
      const scale = this.rng.range(0.82, 1.55);
      const rotY = this.rng.range(0, Math.PI * 2);

      dummy.position.set(x, y + 2.1 * scale, z);
      dummy.rotation.set(this.rng.range(-0.03, 0.03), rotY, this.rng.range(-0.03, 0.03));
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(x, y + 4.3 * scale, z);
      dummy.updateMatrix();
      conesLow.setMatrixAt(placedTrees, dummy.matrix);

      dummy.position.set(x, y + 6.3 * scale, z);
      dummy.updateMatrix();
      conesHigh.setMatrixAt(placedTrees, dummy.matrix);

      const shade = this.rng.range(0.82, 1.16);
      tint.setRGB(shade * 0.92, shade, shade * 0.90);
      conesLow.setColorAt(placedTrees, tint);
      conesHigh.setColorAt(placedTrees, tint);

      this.collision.addCylinder(x, z, 0.33 * scale, y - 0.5, y + 6.0 * scale);
      placedTrees++;
    }
    trunks.count = placedTrees;
    conesLow.count = placedTrees;
    conesHigh.count = placedTrees;
    this.group.add(trunks, conesLow, conesHigh);

    const bushes = new THREE.InstancedMesh(bushGeom, leafMat, this.preset.bushCount);
    let bPlaced = 0;
    for (let i = 0; i < this.preset.bushCount * 3 && bPlaced < this.preset.bushCount; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const d = this.rng.range(10.5, CONFIG.WORLD_RADIUS - 4);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (Math.abs(x) < 7 && Math.abs(z) < 6) continue;
      const y = this.getTerrainHeight(x, z);
      const s = this.rng.range(0.65, 1.35);
      dummy.position.set(x, y + 0.35 * s, z);
      dummy.rotation.set(0, this.rng.range(0, Math.PI * 2), 0);
      dummy.scale.set(s * 1.2, s * 0.85, s * 1.2);
      dummy.updateMatrix();
      bushes.setMatrixAt(bPlaced++, dummy.matrix);
    }
    bushes.count = bPlaced;
    this.group.add(bushes);

    const rocks = new THREE.InstancedMesh(rockGeom, rockMat, this.preset.rockCount);
    let rPlaced = 0;
    for (let i = 0; i < this.preset.rockCount * 4 && rPlaced < this.preset.rockCount; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const d = this.rng.range(12.5, CONFIG.WORLD_RADIUS - 5);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (this.isNearTrailOrClearing(x, z)) continue;
      const y = this.getTerrainHeight(x, z);
      const s = this.rng.range(0.6, 1.65);
      dummy.position.set(x, y + 0.32 * s, z);
      dummy.rotation.set(this.rng.range(0, 1), this.rng.range(0, 3), this.rng.range(0, 1));
      dummy.scale.set(s * 1.2, s * 0.8, s);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced++, dummy.matrix);
      this.collision.addCylinder(x, z, 0.72 * s, y - 0.3, y + 1.3 * s);
    }
    rocks.count = rPlaced;
    this.group.add(rocks);

    const fallenCount = 42;
    const fallenLogs = new THREE.InstancedMesh(fallenGeom, barkMat, fallenCount);
    let fPlaced = 0;
    for (let i = 0; i < 160 && fPlaced < fallenCount; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const d = this.rng.range(15, CONFIG.WORLD_RADIUS - 8);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (this.isNearTrailOrClearing(x, z)) continue;
      const y = this.getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.2, z);
      dummy.rotation.set(0, this.rng.range(0, Math.PI), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fallenLogs.setMatrixAt(fPlaced++, dummy.matrix);
    }
    fallenLogs.count = fPlaced;
    this.group.add(fallenLogs);

    const grass = new THREE.InstancedMesh(grassGeom, grassMat, this.preset.grassCount);
    let gPlaced = 0;
    for (let i = 0; i < this.preset.grassCount * 3 && gPlaced < this.preset.grassCount; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const d = this.rng.range(8.4, 68);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (Math.abs(x) < 7.5 && z > -6.2 && z < 8.0) continue;
      // Nao planta capim em cima das trilhas de terra batida
      let onTrail = false;
      for (const poi of this.poiLocations) {
        const sx = poi.z >= 0 ? 0 : 3.2;
        const sz = poi.z >= 0 ? 7.2 : -5.5;
        const segLenSq = (poi.x - sx) ** 2 + (poi.z - sz) ** 2;
        const t = clamp(((x - sx) * (poi.x - sx) + (z - sz) * (poi.z - sz)) / segLenSq, 0, 1);
        if (Math.hypot(x - (sx + t * (poi.x - sx)), z - (sz + t * (poi.z - sz))) < 1.5) {
          onTrail = true;
          break;
        }
      }
      if (onTrail) continue;
      const y = this.getTerrainHeight(x, z);
      const s = this.rng.range(0.65, 1.35);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, this.rng.range(0, Math.PI * 2), 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grass.setMatrixAt(gPlaced++, dummy.matrix);
    }
    grass.count = gPlaced;
    this.group.add(grass);
  }

  skipToNight() {
    if (this.phase === 'NIGHT') return false;
    this.phase = 'NIGHT';
    this.phaseElapsed = 0;
    return true;
  }

  continueAfterDawn() {
    this.dayNumber += 1;
    this.phase = 'DAY';
    this.phaseElapsed = 0;
  }

  getCycleState() {
    const duration = this.phase === 'DAY' ? CONFIG.DAY_DURATION : CONFIG.NIGHT_DURATION;
    const progress = clamp(this.phaseElapsed / duration, 0, 1);
    const remaining = Math.max(0, duration - this.phaseElapsed);

    let periodKey = 'deepNight';
    if (this.phase === 'DAY') {
      if (progress < 0.32) periodKey = 'morning';
      else if (progress < 0.74) periodKey = 'afternoon';
      else periodKey = 'sunset';
    }

    return {
      dayNumber: this.dayNumber,
      phase: this.phase,
      progress,
      remaining,
      periodKey,
      isNight: this.phase === 'NIGHT',
      daylightFactor: this.daylightFactor,
      activeEvent: this.activeEvent,
      eventRemaining: this.eventTimer
    };
  }

  update(dt, playerPosition) {
    this.phaseElapsed += dt;
    this.totalSurvivedSeconds += dt;

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    if (this.phase === 'DAY' && this.phaseElapsed >= CONFIG.DAY_DURATION) {
      this.phase = 'NIGHT';
      this.phaseElapsed = 0;
      this.nextEventCooldown = 72;
    } else if (this.phase === 'NIGHT' && this.phaseElapsed >= CONFIG.NIGHT_DURATION) {
      this.clearDynamicEvent();
      this.nightsCompleted += 1;
      this.phaseElapsed = CONFIG.NIGHT_DURATION;
      if (this.onDawnCallback) {
        this.onDawnCallback({
          dayNumber: this.dayNumber,
          nightsCompleted: this.nightsCompleted,
          totalSurvivedSeconds: this.totalSurvivedSeconds
        });
      }
    }

    // Agenda eventos dinamicos noturnos (Tempestade, Apagao, Lua de Sangue, Queda de Suprimentos)
    if (this.phase === 'NIGHT') {
      if (this.activeEvent) {
        this.eventTimer -= dt;
        if (this.activeEvent === 'STORM') {
          this.lightningTimer -= dt;
          if (this.lightningTimer <= 0) {
            this.lightningTimer = 7.5 + this.rng.next() * 11.0;
            this.lightningFlash = 1.0;
            if (this.onLightning) this.onLightning();
          }
        }
        if (this.eventTimer <= 0) {
          this.clearDynamicEvent();
          this.nextEventCooldown = 75 + this.rng.next() * 45;
        }
      } else {
        this.nextEventCooldown -= dt;
        if (this.nextEventCooldown <= 0 && this.phaseElapsed > 45 && this.phaseElapsed < CONFIG.NIGHT_DURATION - 50) {
          const pool = this.dayNumber >= 2
            ? ['STORM', 'BLACKOUT', 'BLOOD_MOON', 'SUPPLY_DROP']
            : ['STORM', 'BLACKOUT', 'SUPPLY_DROP', 'BLOOD_MOON'];
          const pick = pool[Math.floor(this.rng.next() * pool.length)];
          if (pick === 'SUPPLY_DROP') {
            this.nextEventCooldown = 95;
            if (this.onDynamicEvent) this.onDynamicEvent('SUPPLY_DROP', true);
          } else {
            const dur = pick === 'BLACKOUT' ? 44 : 62;
            this.triggerDynamicEvent(pick, dur);
          }
        }
      }
    } else if (this.activeEvent) {
      this.clearDynamicEvent();
    }

    // Atualiza chuva 3D ao redor do jogador (nao chove dentro da cabana!)
    if (this.rainLines) {
      const insideCabin = Math.abs(playerPosition.x) < 5.8 && Math.abs(playerPosition.z) < 4.8 && playerPosition.y < 3.6;
      const showRain = this.activeEvent === 'STORM' && !insideCabin;
      this.rainLines.visible = showRain;
      if (showRain) {
        this.rainLines.position.set(playerPosition.x, playerPosition.y - 1.5, playerPosition.z);
        const attr = this.rainLines.geometry.attributes.position;
        const arr = attr.array;
        const count = this.rainSeeds.length / 3;
        for (let i = 0; i < count; i++) {
          let ry = this.rainSeeds[i * 3 + 1] - dt * 16.5;
          if (ry < 0) ry += 14.0;
          this.rainSeeds[i * 3 + 1] = ry;
          const rx = this.rainSeeds[i * 3];
          const rz = this.rainSeeds[i * 3 + 2];
          arr[i * 6] = rx;
          arr[i * 6 + 1] = ry;
          arr[i * 6 + 2] = rz;
          arr[i * 6 + 3] = rx - 0.10;
          arr[i * 6 + 4] = ry - 0.68;
          arr[i * 6 + 5] = rz - 0.06;
        }
        attr.needsUpdate = true;
      }
    }

    const boundaryDist = Math.hypot(playerPosition.x, playerPosition.z);
    const boundaryFactor = clamp(
      (boundaryDist - CONFIG.FOG_BOUNDARY_START) / (CONFIG.WORLD_RADIUS - CONFIG.FOG_BOUNDARY_START),
      0,
      1
    );

    this.skyGroup.position.set(playerPosition.x, 0, playerPosition.z);
    this.updateCycleVisuals(boundaryFactor);
  }

  updateCycleVisuals(boundaryFactor) {
    const cMorningSky = new THREE.Color(0x98aba5);
    const cNoonSky = new THREE.Color(0xb2c2bc);
    const cSunsetSky = new THREE.Color(0x8c5a49);
    const cNightSky = new THREE.Color(0x162231);

    const cMorningFog = new THREE.Color(0x82948e);
    const cNoonFog = new THREE.Color(0x95a69f);
    const cSunsetFog = new THREE.Color(0x6d473c);
    const cNightFog = new THREE.Color(0x182534);

    const state = this.getCycleState();
    const p = state.progress;

    let baseFogDensity = 0.016;
    if (this.phase === 'DAY') {
      const sunAngle = lerp(0.22, Math.PI - 0.14, p);
      this.sunDisc.visible = true;
      // Sol posicionado em Z positivo para iluminar a fachada, clareira e janelas com contraste!
      this.sunDisc.position.set(Math.cos(sunAngle) * 115, Math.sin(sunAngle) * 95, 58);
      this.sunMoonLight.position.set(
        Math.cos(sunAngle) * 52,
        Math.max(12, Math.sin(sunAngle) * 58),
        38
      );

      this.moonDisc.material.opacity = clamp((p - 0.82) / 0.18, 0, 0.55);
      this.starMat.opacity = clamp((p - 0.85) / 0.15, 0, 0.40);

      if (p < 0.45) {
        const k = p / 0.45;
        this.skyColor.lerpColors(cMorningSky, cNoonSky, k);
        this.fogColor.lerpColors(cMorningFog, cNoonFog, k);
        this.sunMoonLight.color.setHex(0xffe9c8);
        this.sunMoonLight.intensity = lerp(1.25, 1.58, k);
        this.hemiLight.color.setHex(0xc4d4cd);
        this.hemiLight.groundColor.setHex(0x3a342a);
        this.hemiLight.intensity = lerp(0.58, 0.72, k);
        this.ambientLight.color.setHex(0x9baba4);
        this.ambientLight.intensity = lerp(0.18, 0.24, k);
        baseFogDensity = lerp(0.020, 0.016, k);
        this.daylightFactor = lerp(0.75, 0.95, k);
      } else if (p < 0.76) {
        const k = (p - 0.45) / 0.31;
        this.skyColor.lerpColors(cNoonSky, cSunsetSky, k);
        this.fogColor.lerpColors(cNoonFog, cSunsetFog, k);
        this.sunMoonLight.color.lerpColors(new THREE.Color(0xffe9c8), new THREE.Color(0xe8864e), k);
        this.sunMoonLight.intensity = lerp(1.58, 0.98, k);
        this.hemiLight.intensity = lerp(0.72, 0.50, k);
        this.ambientLight.intensity = lerp(0.24, 0.20, k);
        baseFogDensity = lerp(0.016, 0.022, k);
        this.daylightFactor = lerp(0.95, 0.48, k);
      } else {
        const k = (p - 0.76) / 0.24;
        this.skyColor.lerpColors(cSunsetSky, cNightSky, k);
        this.fogColor.lerpColors(cSunsetFog, cNightFog, k);
        this.sunMoonLight.color.lerpColors(new THREE.Color(0xe8864e), new THREE.Color(0x86aad6), k);
        this.sunMoonLight.intensity = lerp(0.98, 0.78, k);
        this.hemiLight.color.lerpColors(new THREE.Color(0xc4d4cd), new THREE.Color(0x4a6486), k);
        this.hemiLight.groundColor.lerpColors(new THREE.Color(0x3a342a), new THREE.Color(0x222933), k);
        this.hemiLight.intensity = lerp(0.50, 0.52, k);
        this.ambientLight.color.lerpColors(new THREE.Color(0x9baba4), new THREE.Color(0x314257), k);
        this.ambientLight.intensity = lerp(0.20, 0.28, k);
        baseFogDensity = lerp(0.022, 0.026, k);
        this.daylightFactor = lerp(0.48, 0.06, k);
      }
    } else {
      this.sunDisc.visible = false;
      const moonAngle = lerp(0.25, Math.PI - 0.25, p);
      this.moonDisc.position.set(-Math.cos(moonAngle) * 115, Math.sin(moonAngle) * 92, 42);
      this.moonDisc.material.opacity = p > 0.94 ? lerp(0.95, 0.2, (p - 0.94) / 0.06) : 0.95;
      this.starMat.opacity = p > 0.92 ? lerp(0.88, 0.0, (p - 0.92) / 0.08) : 0.88;

      this.sunMoonLight.position.set(
        -Math.cos(moonAngle) * 48,
        Math.max(16, Math.sin(moonAngle) * 54),
        36
      );

      if (p > 0.92) {
        const dawnK = (p - 0.92) / 0.08;
        this.skyColor.lerpColors(cNightSky, cMorningSky, dawnK);
        this.fogColor.lerpColors(cNightFog, cMorningFog, dawnK);
        this.sunMoonLight.intensity = lerp(0.78, 1.25, dawnK);
        this.hemiLight.intensity = lerp(0.52, 0.58, dawnK);
        this.ambientLight.intensity = lerp(0.28, 0.18, dawnK);
        baseFogDensity = lerp(0.026, 0.020, dawnK);
        this.daylightFactor = lerp(0.06, 0.75, dawnK);
      } else {
        this.skyColor.copy(cNightSky);
        this.fogColor.copy(cNightFog);
        this.sunMoonLight.color.setHex(0x86aad6);
        this.sunMoonLight.intensity = 0.78;
        this.hemiLight.color.setHex(0x4a6486);
        this.hemiLight.groundColor.setHex(0x222933);
        this.hemiLight.intensity = 0.52;
        this.ambientLight.color.setHex(0x314257);
        this.ambientLight.intensity = 0.28;
        baseFogDensity = lerp(0.025, 0.029, Math.sin(p * Math.PI));
        this.daylightFactor = 0.04;

        // Modificadores visuais de Lua de Sangue, Tempestade e Relampago
        if (this.activeEvent === 'BLOOD_MOON') {
          this.skyColor.setHex(0x2d0d12);
          this.fogColor.setHex(0x2a0c10);
          this.moonDisc.material.color.setHex(0xff5247);
          this.sunMoonLight.color.setHex(0xd94e45);
          this.sunMoonLight.intensity = 0.92;
          baseFogDensity = 0.030;
        } else {
          this.moonDisc.material.color.setHex(0xe3eef8);
        }

        if (this.activeEvent === 'STORM') {
          this.skyColor.setHex(0x101822);
          this.fogColor.setHex(0x131d28);
          baseFogDensity = 0.036;
          this.sunMoonLight.intensity = 0.52;
        }

        if (this.lightningFlash > 0.01) {
          this.skyColor.lerp(new THREE.Color(0xcbdff5), this.lightningFlash * 0.75);
          this.fogColor.lerp(new THREE.Color(0x9fb8d4), this.lightningFlash * 0.6);
          this.sunMoonLight.intensity += this.lightningFlash * 3.2;
          this.ambientLight.intensity += this.lightningFlash * 0.9;
        }
      }
    }

    this.fog.color.copy(this.fogColor);
    this.fog.density = baseFogDensity + boundaryFactor * 0.075;
  }
}
