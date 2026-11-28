import * as THREE from 'three';
import { ITEMS, RARITY_TIERS, createItemMesh3D } from './items.js?v=1.6.0';
import { applyBoxWorldUVs } from './utils.js?v=1.6.0';

const LOOT_POOLS = {
  cabin_living: [
    { itemId: 'plank', min: 2, max: 3, weight: 24 },
    { itemId: 'nails', min: 4, max: 8, weight: 22 },
    { itemId: 'battery', min: 1, max: 2, weight: 16 },
    { itemId: 'bandage', min: 1, max: 2, weight: 16 },
    { itemId: 'ammo_9mm', min: 8, max: 14, weight: 14 },
    { itemId: 'combat_knife', min: 1, max: 1, weight: 8 }
  ],
  cabin_kitchen: [
    { itemId: 'canned_food', min: 1, max: 2, weight: 30 },
    { itemId: 'water', min: 1, max: 2, weight: 30 },
    { itemId: 'energy_drink', min: 1, max: 1, weight: 16 },
    { itemId: 'combat_knife', min: 1, max: 1, weight: 8 },
    { itemId: 'nails', min: 3, max: 6, weight: 8 },
    { itemId: 'mre', min: 1, max: 1, weight: 8 }
  ],
  cabin_bedroom: [
    { itemId: 'bandage', min: 1, max: 2, weight: 24 },
    { itemId: 'painkillers', min: 1, max: 2, weight: 20 },
    { itemId: 'battery', min: 1, max: 2, weight: 18 },
    { itemId: 'ammo_9mm', min: 8, max: 16, weight: 18 },
    { itemId: 'medkit', min: 1, max: 1, weight: 10 },
    { itemId: 'pistol_9mm', min: 1, max: 1, weight: 6 },
    { itemId: 'smg_9mm', min: 1, max: 1, weight: 4 }
  ],
  cabin_bathroom: [
    { itemId: 'bandage', min: 1, max: 2, weight: 38 },
    { itemId: 'painkillers', min: 1, max: 2, weight: 34 },
    { itemId: 'medkit', min: 1, max: 1, weight: 18 },
    { itemId: 'adrenaline', min: 1, max: 1, weight: 10 }
  ],
  cabin_basement: [
    { itemId: 'plank', min: 2, max: 4, weight: 20 },
    { itemId: 'nails', min: 6, max: 12, weight: 16 },
    { itemId: 'barbed_wire', min: 1, max: 2, weight: 14 },
    { itemId: 'bear_trap', min: 1, max: 2, weight: 12 },
    { itemId: 'spike_trap', min: 1, max: 2, weight: 10 },
    { itemId: 'fuel_can', min: 1, max: 1, weight: 12 },
    { itemId: 'nail_bat', min: 1, max: 1, weight: 6 },
    { itemId: 'crowbar', min: 1, max: 1, weight: 6 },
    { itemId: 'heavy_battery', min: 1, max: 1, weight: 2 },
    { itemId: 'fire_axe', min: 1, max: 1, weight: 2 }
  ],
  cabin_attic: [
    { itemId: 'plank', min: 2, max: 3, weight: 14 },
    { itemId: 'ammo_shells', min: 5, max: 10, weight: 16 },
    { itemId: 'ammo_9mm', min: 12, max: 22, weight: 16 },
    { itemId: 'ammo_rifle', min: 5, max: 10, weight: 12 },
    { itemId: 'molotov', min: 1, max: 2, weight: 10 },
    { itemId: 'frag_grenade', min: 1, max: 2, weight: 8 },
    { itemId: 'medkit', min: 1, max: 1, weight: 10 },
    { itemId: 'smg_9mm', min: 1, max: 1, weight: 6 },
    { itemId: 'shotgun_12g', min: 1, max: 1, weight: 4 },
    { itemId: 'hunting_rifle', min: 1, max: 1, weight: 4 }
  ],
  poi_high_tier: [
    { itemId: 'ammo_9mm', min: 14, max: 26, weight: 14 },
    { itemId: 'ammo_shells', min: 6, max: 12, weight: 11 },
    { itemId: 'ammo_rifle', min: 6, max: 12, weight: 10 },
    { itemId: 'molotov', min: 1, max: 2, weight: 10 },
    { itemId: 'frag_grenade', min: 1, max: 2, weight: 8 },
    { itemId: 'fuel_can', min: 1, max: 1, weight: 9 },
    { itemId: 'machete', min: 1, max: 1, weight: 7 },
    { itemId: 'bear_trap', min: 1, max: 2, weight: 8 },
    { itemId: 'mre', min: 1, max: 2, weight: 7 },
    { itemId: 'medkit', min: 1, max: 1, weight: 7 },
    { itemId: 'adrenaline', min: 1, max: 1, weight: 5 },
    { itemId: 'smg_9mm', min: 1, max: 1, weight: 5 },
    { itemId: 'shotgun_12g', min: 1, max: 1, weight: 3 },
    { itemId: 'trauma_kit', min: 1, max: 1, weight: 3 }
  ]
};

export class LootManager {
  constructor(scene, textures, rng, environment, collision = null) {
    this.scene = scene;
    this.textures = textures;
    this.rng = rng;
    this.environment = environment;
    this.collision = collision;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.pickups = [];
    this.nextPickupId = 1;
    this.containers = [];
    this.interactables = [];
    this.occluders = [];
    this.splinters = [];
    this.supplyDrops = [];
    this.timeAcc = 0;

    // PointLight permanente para sinalizador de Suprimento Aereo (visible=true, intensity=0 -> zero travamento ao chamar radio!)
    this.airdropFlareLight = new THREE.PointLight(0xff3828, 0, 18, 1.6);
    this.airdropFlareLight.visible = true;
    this.airdropFlareLight.position.set(0, -999, 0);
    this.group.add(this.airdropFlareLight);

    this.hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    this.containerWoodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodGrain,
      color: 0x8f7150,
      roughness: 0.88,
      flatShading: true
    });
    this.containerLidMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodGrain,
      color: 0xa68560,
      roughness: 0.85,
      flatShading: true
    });
    this.containerMetalMat = new THREE.MeshStandardMaterial({
      map: this.textures.brushedMetal,
      color: 0x5c6862,
      roughness: 0.58,
      metalness: 0.45,
      flatShading: true
    });

    this.populateWorldLoot();
  }

  rollFromPool(poolName) {
    const pool = LOOT_POOLS[poolName] || LOOT_POOLS.cabin_living;
    let totalW = 0;
    for (const entry of pool) totalW += entry.weight;
    let r = this.rng.range(0, totalW);
    for (const entry of pool) {
      r -= entry.weight;
      if (r <= 0) {
        const count = this.rng.int(entry.min, entry.max);
        return { itemId: entry.itemId, count };
      }
    }
    const last = pool[pool.length - 1];
    return { itemId: last.itemId, count: last.min };
  }

  getItemHalfHeight(itemId) {
    switch (itemId) {
      case 'plank':
      case 'bear_trap':
      case 'spike_trap':
        return 0.022;
      case 'nails':
      case 'ammo_9mm':
      case 'ammo_shells':
      case 'ammo_rifle':
        return 0.042;
      case 'hammer':
      case 'crowbar':
      case 'fire_axe':
      case 'combat_knife':
      case 'nail_bat':
      case 'machete':
      case 'shotgun_12g':
      case 'pistol_9mm':
      case 'smg_9mm':
      case 'hunting_rifle':
      case 'adrenaline':
        return 0.024;
      case 'fuel_can':
        return 0.125;
      case 'barbed_wire':
        return 0.105;
      case 'molotov':
        return 0.10;
      case 'frag_grenade':
        return 0.055;
      case 'water':
        return 0.105;
      case 'energy_drink':
      case 'canned_food':
      case 'painkillers':
        return 0.072;
      case 'medkit':
      case 'trauma_kit':
        return 0.088;
      default:
        return 0.052;
    }
  }

  spawnPickup({
    uid: customUid = null,
    itemId,
    count = 1,
    durability = null,
    loadedAmmo = null,
    x,
    y,
    z,
    rotY = null,
    layFlat = true
  }) {
    if (customUid && this.pickups.some((p) => p.uid === customUid)) {
      return this.pickups.find((p) => p.uid === customUid);
    }
    const def = ITEMS[itemId];
    if (!def) return null;
    const rarity = RARITY_TIERS[def.rarity] || RARITY_TIERS.COMMON;

    const root = new THREE.Group();
    const halfH = this.getItemHalfHeight(itemId);
    root.position.set(x, y + halfH, z);

    const visual = createItemMesh3D(itemId, this.textures);
    if (
      layFlat &&
      [
        'hammer',
        'crowbar',
        'fire_axe',
        'combat_knife',
        'nail_bat',
        'machete',
        'adrenaline',
        'pistol_9mm',
        'smg_9mm',
        'shotgun_12g',
        'hunting_rifle'
      ].includes(itemId)
    ) {
      // Deita armas de fogo, armas brancas e seringa lateralmente sobre mesas/pisos exibindo toda a silhueta 3D
      visual.rotation.z = Math.PI * 0.5;
    }
    root.rotation.y = rotY !== null ? rotY : this.rng.range(0, Math.PI * 2);
    root.add(visual);

    // Marcador circular discreto rente à superfície indicando a cor da raridade
    const ringMat = new THREE.MeshBasicMaterial({
      color: rarity.threeColor,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.145, 10), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = -halfH + 0.006;
    root.add(ring);

    // Hitbox generosa para facilitar pegar itens pequenos (pregos, pilhas, frascos)
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.36), this.hitboxMat);
    root.add(hitbox);

    const meshes = [hitbox];
    visual.traverse((child) => {
      if (child.isMesh) meshes.push(child);
    });

    this.group.add(root);

    const pickupObj = {
      uid: customUid || `loot_${this.nextPickupId++}`,
      itemId,
      count,
      durability: durability !== null ? durability : def.maxDurability || null,
      loadedAmmo:
        loadedAmmo !== null ? loadedAmmo : def.type === 'ranged' ? def.magSize : undefined,
      x,
      y,
      z,
      rotY,
      root,
      ringMat,
      interactable: null
    };

    const interactEntry = {
      type: 'loot',
      pickup: pickupObj,
      meshes
    };
    pickupObj.interactable = interactEntry;

    this.pickups.push(pickupObj);
    this.interactables.push(interactEntry);
    return pickupObj;
  }

  removePickup(pickup) {
    if (!pickup) return;
    this.group.remove(pickup.root);
    this.pickups = this.pickups.filter((p) => p !== pickup);
    this.interactables = this.interactables.filter((i) => i !== pickup.interactable);
  }

  createSearchContainer({ id, labelPt, labelEn, x, y, z, rotY = 0, style = 'wood', pool = 'cabin_living', rolls = 2 }) {
    const cGroup = new THREE.Group();
    cGroup.position.set(x, y, z);
    cGroup.rotation.y = rotY;

    const isMetal = style === 'metal';
    const w = isMetal ? 0.62 : 0.68;
    const h = isMetal ? 0.34 : 0.42;
    const d = isMetal ? 0.40 : 0.48;

    const body = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(w, h, d), w, h, d, 0.9),
      isMetal ? this.containerMetalMat : this.containerWoodMat
    );
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, h, -d * 0.5);
    const lid = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(w + 0.03, 0.055, d + 0.03), w, 0.055, d, 0.9),
      isMetal ? this.containerMetalMat : this.containerLidMat
    );
    lid.position.set(0, 0.025, d * 0.5);
    lidPivot.add(lid);

    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.03), this.containerMetalMat);
    latch.position.set(0, h - 0.02, d * 0.5 + 0.015);

    cGroup.add(body, lidPivot, latch);
    this.group.add(cGroup);
    this.occluders.push(body, lid);
    if (this.collision) {
      this.collision.addOrientedBox(
        x,
        y + (h + 0.08) * 0.5,
        z,
        w + 0.04,
        Math.max(0.44, h + 0.08),
        d + 0.04,
        rotY,
        `container-${id}`
      );
    }

    const itemsInside = [];
    for (let i = 0; i < rolls; i++) {
      itemsInside.push(this.rollFromPool(pool));
    }

    const containerObj = {
      id,
      labelPt,
      labelEn,
      group: cGroup,
      lidPivot,
      searched: false,
      openProgress: 0,
      itemsInside
    };

    this.containers.push(containerObj);
    this.interactables.push({
      type: 'container',
      container: containerObj,
      meshes: [body, lid, latch]
    });
  }

  openContainer(container) {
    if (!container || container.searched) return [];
    container.searched = true;
    const loot = [...container.itemsInside];
    container.itemsInside = [];
    return loot;
  }

  dropItemInWorld(itemId, count, durability, origin, forward, loadedAmmo = null) {
    const dist = 0.85;
    const tx = origin.x + forward.x * dist + this.rng.range(-0.12, 0.12);
    const tz = origin.z + forward.z * dist + this.rng.range(-0.12, 0.12);
    let ty = origin.y - 0.25;
    if (tx >= -6.0 && tx <= 6.0 && tz >= -5.0 && tz <= 5.0) {
      if (origin.y > 2.2) ty = 3.0;
      else if (origin.y < -0.5) ty = -2.6;
      else ty = 0.0;
    } else if (this.environment) {
      ty = this.environment.getTerrainHeight(tx, tz);
    }
    return this.spawnPickup({
      itemId,
      count,
      durability,
      loadedAmmo,
      x: tx,
      y: ty,
      z: tz
    });
  }

  populateWorldLoot() {
    // 1. SPAWNS FORCADOS GARANTIDOS EM TODA PARTIDA:
    // Mesa central da Sala (X in [-3.2, -1.6], Z in [1.15, 2.35], Y = 0.80):
    // Sempre garante 1 Pistola Tatica 9mm + Municao 9mm + Pilhas AA + Analgesicos + Martelo + Pregos!
    this.spawnPickup({ itemId: 'pistol_9mm', count: 1, x: -1.88, y: 0.80, z: 1.98, rotY: 0.55 });
    this.spawnPickup({ itemId: 'ammo_9mm', count: 16, x: -2.28, y: 0.80, z: 2.02, rotY: -0.22 });
    this.spawnPickup({ itemId: 'battery', count: 2, x: -2.68, y: 0.80, z: 2.04, rotY: 0.35 });
    this.spawnPickup({ itemId: 'painkillers', count: 2, x: -1.94, y: 0.80, z: 1.46, rotY: -0.4 });
    this.spawnPickup({ itemId: 'hammer', count: 1, x: -2.94, y: 0.80, z: 1.56, rotY: 0.42 });
    this.spawnPickup({ itemId: 'nails', count: 10, x: -2.44, y: 0.80, z: 1.48, rotY: -0.15 });

    // Tabuas e armadilhas iniciais no piso da Sala
    this.spawnPickup({ itemId: 'plank', count: 3, x: -3.85, y: 0.0, z: 4.15, rotY: 0.18 });
    this.spawnPickup({ itemId: 'plank', count: 2, x: 1.95, y: 0.0, z: 4.45, rotY: -0.12 });
    this.spawnPickup({ itemId: 'bear_trap', count: 2, x: -1.35, y: 0.0, z: 4.35, rotY: 0.25 });
    this.spawnPickup({ itemId: 'spike_trap', count: 2, x: 0.95, y: 0.0, z: 4.35, rotY: -0.20 });

    // Cozinha: balcao (Y = 0.93) e mesa auxiliar (Y = 0.76) com Faca Tatica + itens secundarios garantidos
    this.spawnPickup({ itemId: 'combat_knife', count: 1, x: 5.42, y: 0.93, z: -2.18, rotY: 0.65 });
    this.spawnPickup({ itemId: 'water', count: 1, x: 5.45, y: 0.93, z: -1.15 });
    this.spawnPickup({ itemId: 'canned_food', count: 1, x: 5.48, y: 0.93, z: -3.25 });
    this.spawnPickup({ itemId: 'energy_drink', count: 1, x: 2.75, y: 0.76, z: -3.15 });
    const kExtra = this.rollFromPool('cabin_kitchen');
    this.spawnPickup({ ...kExtra, x: 2.25, y: 0.76, z: -3.55 });

    // Quarto: criado-mudo (Y = 0.64) com pilhas + municao extra + item aleatorio
    const bedRoll = this.rollFromPool('cabin_bedroom');
    this.spawnPickup({ ...bedRoll, x: -4.25, y: 0.0, z: -2.85 });
    this.spawnPickup({ itemId: 'battery', count: 2, x: -5.42, y: 0.64, z: -2.56 });
    this.spawnPickup({ itemId: 'ammo_9mm', count: 12, x: -5.56, y: 0.64, z: -2.92, rotY: 0.3 });

    // Banheiro: borda da pia (Y = 0.88)
    this.spawnPickup({ itemId: 'bandage', count: 2, x: -0.52, y: 0.88, z: -4.52 });
    const bathRoll = this.rollFromPool('cabin_bathroom');
    this.spawnPickup({ ...bathRoll, x: 0.85, y: 0.0, z: -3.25 });

    // Porao: armas brancas detalhadas (Pe de Cabra + Machado de Incendio) + Galao de Gasolina + bateria industrial
    this.spawnPickup({ itemId: 'crowbar', count: 1, x: -0.55, y: -1.75, z: -2.75, rotY: 0.4 });
    this.spawnPickup({ itemId: 'fire_axe', count: 1, x: 1.15, y: -2.60, z: 1.85, rotY: -0.55 });
    this.spawnPickup({ itemId: 'fuel_can', count: 1, x: 0.18, y: -2.60, z: 1.92, rotY: 0.3, layFlat: false });
    this.spawnPickup({ itemId: 'barbed_wire', count: 2, x: -0.72, y: -2.60, z: 1.42, rotY: 0.25, layFlat: false });
    this.spawnPickup({ itemId: 'nail_bat', count: 1, x: 3.15, y: 0.0, z: 4.15, rotY: -0.35 });
    this.spawnPickup({ itemId: 'molotov', count: 2, x: 4.95, y: 0.93, z: -0.55, layFlat: false });
    this.spawnPickup({ itemId: 'frag_grenade', count: 2, x: -2.55, y: 3.75, z: -3.10, layFlat: false });
    this.spawnPickup({ itemId: 'heavy_battery', count: 1, x: -0.95, y: -1.75, z: -2.98 });
    this.spawnPickup({ itemId: 'plank', count: 3, x: 2.15, y: -2.60, z: -1.15, rotY: 0.8 });
    this.spawnPickup({ itemId: 'nails', count: 8, x: -0.62, y: -1.75, z: -3.12 });

    // Sotao: recompensa de exploracao vertical (Espingarda Pump Cal. 12 + Rifle .308 + Municoes)
    this.spawnPickup({ itemId: 'shotgun_12g', count: 1, x: -2.05, y: 3.75, z: -3.22, rotY: 0.35 });
    this.spawnPickup({ itemId: 'ammo_shells', count: 8, x: -1.62, y: 3.75, z: -3.38, rotY: -0.25 });
    this.spawnPickup({ itemId: 'hunting_rifle', count: 1, x: 2.10, y: 3.00, z: -3.65, rotY: -0.45 });
    this.spawnPickup({ itemId: 'ammo_rifle', count: 10, x: 2.48, y: 3.00, z: -3.45, rotY: 0.15 });
    const atticRoll = this.rollFromPool('cabin_attic');
    this.spawnPickup({ ...atticRoll, x: 1.65, y: 3.00, z: -2.45 });

    // 2. CAIXOTES E MALETAS VASCULHAVEIS DENTRO DA CABANA
    this.createSearchContainer({
      id: 'cnt_living',
      labelPt: 'BAÚ DE SUPRIMENTOS',
      labelEn: 'SUPPLY CHEST',
      x: -5.45,
      y: 0.0,
      z: 1.45,
      rotY: Math.PI * 0.5,
      style: 'wood',
      pool: 'cabin_living',
      rolls: 2
    });
    this.createSearchContainer({
      id: 'cnt_kitchen',
      labelPt: 'CAIXA DE MANTIMENTOS',
      labelEn: 'PROVISIONS CRATE',
      x: 4.35,
      y: 0.0,
      z: -4.45,
      rotY: 0,
      style: 'wood',
      pool: 'cabin_kitchen',
      rolls: 2
    });
    this.createSearchContainer({
      id: 'cnt_basement',
      labelPt: 'MALETA METÁLICA DO PORÃO',
      labelEn: 'BASEMENT METAL CASE',
      x: 3.65,
      y: -2.60,
      z: -2.85,
      rotY: -0.4,
      style: 'metal',
      pool: 'cabin_basement',
      rolls: 2
    });
    this.createSearchContainer({
      id: 'cnt_attic',
      labelPt: 'MALETA TÁTICA DO SÓTÃO',
      labelEn: 'ATTIC TACTICAL CASE',
      x: -0.85,
      y: 3.00,
      z: -4.15,
      rotY: 0.15,
      style: 'metal',
      pool: 'cabin_attic',
      rolls: 2
    });

    // 3. LOOT DE ALTO VALOR E MALETAS NOS 4 POIS DA FLORESTA
    if (this.environment && Array.isArray(this.environment.poiLocations)) {
      for (const poi of this.environment.poiLocations) {
        const offsets = [
          [2.1, 1.4],
          [-2.0, -1.5]
        ];
        for (const [ox, oz] of offsets) {
          const lx = poi.x + ox;
          const lz = poi.z + oz;
          const ly = this.environment.getTerrainHeight(lx, lz);
          const rolled = this.rollFromPool('poi_high_tier');
          this.spawnPickup({ ...rolled, x: lx, y: ly, z: lz });
        }

        const cx = poi.x + 1.8;
        const cz = poi.z - 1.9;
        const cy = this.environment.getTerrainHeight(cx, cz);
        this.createSearchContainer({
          id: `cnt_${poi.id}`,
          labelPt: 'CAIXA DE EMERGÊNCIA',
          labelEn: 'EMERGENCY SUPPLY CASE',
          x: cx,
          y: cy,
          z: cz,
          rotY: this.rng.range(0, Math.PI * 2),
          style: 'metal',
          pool: 'poi_high_tier',
          rolls: 3
        });
      }
    }
  }

  spawnWoodSplinters(worldPos, count = 9) {
    const mat = this.containerWoodMat;
    for (let i = 0; i < count; i++) {
      const frag = new THREE.Mesh(
        new THREE.BoxGeometry(
          this.rng.range(0.06, 0.22),
          0.03,
          0.045
        ),
        mat
      );
      frag.position.copy(worldPos).add(
        new THREE.Vector3(
          this.rng.range(-0.35, 0.35),
          this.rng.range(-0.15, 0.25),
          this.rng.range(-0.2, 0.2)
        )
      );
      this.group.add(frag);
      this.splinters.push({
        mesh: frag,
        vel: new THREE.Vector3(
          this.rng.range(-2.2, 2.2),
          this.rng.range(1.4, 3.6),
          this.rng.range(-2.2, 2.2)
        ),
        rotVel: new THREE.Vector3(
          this.rng.range(-8, 8),
          this.rng.range(-8, 8),
          this.rng.range(-8, 8)
        ),
        life: 1.4
      });
    }
  }

  update(dt) {
    this.timeAcc += dt;

    // Pulso discreto no anel de raridade para leitura visual estilo PS2
    const pulse = 0.32 + 0.18 * Math.sin(this.timeAcc * 3.2);
    for (const p of this.pickups) {
      p.ringMat.opacity = pulse;
    }

    // Animacao de abertura das tampas dos caixotes vasculhados
    for (const c of this.containers) {
      if (c.searched && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 3.5);
        c.lidPivot.rotation.x = -c.openProgress * 1.15;
      }
    }

    // Fisica de estilhacos de madeira quando uma tabua de barricada quebra
    for (let i = this.splinters.length - 1; i >= 0; i--) {
      const sp = this.splinters[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.group.remove(sp.mesh);
        this.splinters.splice(i, 1);
        continue;
      }
      sp.vel.y -= 11.5 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += sp.rotVel.x * dt;
      sp.mesh.rotation.y += sp.rotVel.y * dt;
      sp.mesh.rotation.z += sp.rotVel.z * dt;
    }

    // Quedas de suprimentos aereas com paraquedas e sinalizador de fumaca vermelha
    let activeFlareDrop = null;
    for (let i = this.supplyDrops.length - 1; i >= 0; i--) {
      const sd = this.supplyDrops[i];
      if (!sd.landed) {
        sd.currentY = Math.max(sd.groundY, sd.currentY - dt * 4.4);
        sd.dropRoot.position.y = sd.currentY;
        sd.chuteGroup.rotation.y += dt * 0.6;
        if (!activeFlareDrop) activeFlareDrop = sd;
        if (sd.currentY <= sd.groundY + 0.01) {
          sd.landed = true;
          sd.chuteGroup.visible = false;
          if (sd.colliderBox) sd.colliderBox.active = true;
          if (sd.onLanded) sd.onLanded(new THREE.Vector3(sd.x, sd.groundY, sd.z));
        }
      } else {
        sd.flareLife -= dt;
        if (sd.flareLife > 0) {
          if (!activeFlareDrop) activeFlareDrop = sd;
          sd.smokeTimer -= dt;
          if (sd.smokeTimer <= 0) {
            sd.smokeTimer = 0.22;
            const puff = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.18, 0),
              sd.smokeMat
            );
            puff.position.set(sd.x + 0.52, sd.groundY + 0.22, sd.z + 0.35);
            this.group.add(puff);
            sd.puffs.push({ mesh: puff, life: 2.6 });
          }
        }
      }
      for (let pIdx = sd.puffs.length - 1; pIdx >= 0; pIdx--) {
        const pf = sd.puffs[pIdx];
        pf.life -= dt;
        if (pf.life <= 0) {
          this.group.remove(pf.mesh);
          sd.puffs.splice(pIdx, 1);
          continue;
        }
        pf.mesh.position.y += dt * 1.35;
        pf.mesh.position.x += Math.sin(this.timeAcc * 2 + pIdx) * dt * 0.25;
        pf.mesh.scale.addScalar(dt * 0.55);
      }
    }
    if (this.airdropFlareLight) {
      if (activeFlareDrop) {
        this.airdropFlareLight.position.set(
          activeFlareDrop.x + 0.52,
          activeFlareDrop.currentY + 0.35,
          activeFlareDrop.z + 0.35
        );
        this.airdropFlareLight.intensity = 3.2 + Math.sin(this.timeAcc * 22) * 0.85;
      } else {
        this.airdropFlareLight.intensity = 0;
      }
    }
  }

  spawnSupplyDrop(x = null, z = null, onLanded = null, customOpts = null) {
    if (customOpts?.id && this.containers.some((c) => c.id === customOpts.id)) {
      return this.supplyDrops.find((s) => s.id === customOpts.id) || null;
    }
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      const angle = this.rng.range(0, Math.PI * 2);
      const dist = this.rng.range(18.5, 31.0);
      x = Math.round(Math.cos(angle) * dist * 10) / 10;
      z = Math.round(Math.sin(angle) * dist * 10) / 10;
    }
    const groundY = this.environment ? this.environment.getTerrainHeight(x, z) : 0;
    const startLanded = Boolean(customOpts?.landed);
    const startY = startLanded ? groundY : groundY + 22.0;

    const dropRoot = new THREE.Group();
    dropRoot.position.set(x, startY, z);
    this.group.add(dropRoot);

    // Caixote militar verde-oliva com faixas amarelas e sinalizador vermelho
    const oliveMat = new THREE.MeshStandardMaterial({
      map: this.textures.paintedEnamel,
      color: 0x43523b,
      roughness: 0.72,
      flatShading: true
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe6b83c,
      roughness: 0.5,
      flatShading: true
    });
    const crateBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.68), oliveMat);
    crateBody.position.y = 0.29;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.58, -0.34);
    const crateLid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.72), oliveMat);
    crateLid.position.set(0, 0.04, 0.34);
    lidPivot.add(crateLid);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.10, 0.70), stripeMat);
    stripe.position.y = 0.32;
    dropRoot.add(crateBody, lidPivot, stripe);
    this.occluders.push(crateBody, crateLid);

    let colliderBox = null;
    if (this.collision) {
      colliderBox = this.collision.addCenteredBox(
        x,
        groundY + 0.33,
        z,
        0.96,
        0.66,
        0.74,
        'airdrop-crate'
      );
      colliderBox.active = startLanded;
    }

    // Cupula do paraquedas militar
    const chuteGroup = new THREE.Group();
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x6e785c,
      side: THREE.DoubleSide,
      roughness: 0.9,
      flatShading: true
    });
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5),
      canopyMat
    );
    canopy.position.y = 3.2;
    chuteGroup.add(canopy);
    for (const [rx, rz] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3.0, 4), this.containerMetalMat);
      cord.position.set(rx * 1.4, 1.85, rz * 1.4);
      cord.rotation.set(rz * 0.32, 0, -rx * 0.32);
      chuteGroup.add(cord);
    }
    chuteGroup.visible = !startLanded;
    dropRoot.add(chuteGroup);

    // Sinalizador vermelho no chao ao lado do caixote
    const flareStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b2f })
    );
    flareStick.position.set(0.52, 0.08, 0.35);
    flareStick.rotation.z = 0.45;
    dropRoot.add(flareStick);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xd9382e,
      transparent: true,
      opacity: 0.48
    });

    const itemsInside = Array.isArray(customOpts?.items) && customOpts.items.length > 0
      ? customOpts.items.map((it) => ({ itemId: it.itemId, count: it.count }))
      : [
          { itemId: 'ammo_9mm', count: 24 },
          { itemId: 'ammo_shells', count: 10 },
          { itemId: 'medkit', count: 1 },
          { itemId: 'frag_grenade', count: 2 },
          { itemId: 'molotov', count: 2 },
          this.rollFromPool('poi_high_tier')
        ];

    const dropId = customOpts?.id || `airdrop_${this.supplyDrops.length + 1}`;
    const containerObj = {
      id: dropId,
      labelPt: 'SUPRIMENTO AÉREO MILITAR',
      labelEn: 'MILITARY AIRDROP CRATE',
      group: dropRoot,
      lidPivot,
      searched: false,
      openProgress: 0,
      itemsInside
    };
    this.containers.push(containerObj);
    this.interactables.push({
      type: 'container',
      container: containerObj,
      meshes: [crateBody, crateLid, stripe]
    });

    const sd = {
      id: dropId,
      x,
      z,
      groundY,
      currentY: startY,
      landed: startLanded,
      flareLife: 95,
      smokeTimer: 0.1,
      dropRoot,
      chuteGroup,
      smokeMat,
      colliderBox,
      itemsSnapshot: itemsInside.map((it) => ({ itemId: it.itemId, count: it.count })),
      puffs: [],
      onLanded
    };
    this.supplyDrops.push(sd);
    return sd;
  }
}
