import * as THREE from 'three';
import { CONFIG, t } from './config.js?v=0.3.0';
import { clamp } from './utils.js?v=0.3.0';
import { ITEMS, createItemMesh3D } from './items.js?v=0.3.0';

const FIREARM_ANIM_MAP = {
  pistol_9mm: { fire: 'pistol_fire', reload: 'pistol_reload' },
  smg_9mm: { fire: 'smg_fire', reload: 'smg_reload' },
  shotgun_12g: { fire: 'shotgun_fire', reload: 'shotgun_reload' },
  hunting_rifle: { fire: 'rifle_fire', reload: 'rifle_reload' }
};

export class CombatSystem {
  constructor(scene, camera, player, inventory, zombieManager, cabin, collision, textures, settings) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.inventory = inventory;
    this.zombieManager = zombieManager;
    this.cabin = cabin;
    this.collision = collision;
    this.textures = textures;
    this.settings = settings;

    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.reloadTimer = 0;
    this.reloadingSlotRef = null;

    this.particles = [];
    this.tracers = [];
    this.shells = [];
    this.bloodDecals = [];
    this.corpses = [];
    this.placedTraps = [];
    this.trapInteractables = [];

    // Luz e malha de clarão de disparo (Muzzle Flash) acopladas na camera
    this.muzzleLight = new THREE.PointLight(0xffb84a, 0, 11, 1.8);
    this.muzzleLight.position.set(0.20, -0.14, -0.82);
    this.camera.add(this.muzzleLight);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe07d,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    this.muzzleFlashMesh = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), flashMat);
    core.scale.set(1.0, 1.0, 2.4);
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.025), flashMat);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.025), flashMat);
    this.muzzleFlashMesh.add(core, crossA, crossB);
    this.muzzleFlashMesh.position.set(0.20, -0.15, -0.85);
    this.muzzleFlashMesh.visible = false;
    this.camera.add(this.muzzleFlashMesh);
    this.muzzleFlashTimer = 0;

    this.raycaster = new THREE.Raycaster();

    // Callbacks para HUD/UI
    this.onNotify = null;
    this.onHitmarker = null;
    this.onInventoryChanged = null;

    // Materiais compartilhados de sangue, faiscas, cinzas e capsulas
    this.sharedMats = {
      blood: new THREE.MeshBasicMaterial({ color: 0x8f1111 }),
      bloodDecal: new THREE.MeshStandardMaterial({
        color: 0x5c0909,
        roughness: 0.55,
        transparent: true,
        opacity: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -2
      }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffe17d }),
      dust: new THREE.MeshBasicMaterial({ color: 0x767a75 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xdfb144, metalness: 0.5, roughness: 0.35 }),
      shellRed: new THREE.MeshStandardMaterial({ color: 0xc2362d, roughness: 0.5 })
    };
  }

  ensureWeaponSlotInitialized(slot) {
    if (!slot) return null;
    const def = ITEMS[slot.itemId];
    if (!def || def.type !== 'ranged') return null;
    if (typeof slot.loadedAmmo !== 'number') {
      slot.loadedAmmo = def.magSize;
    }
    return def;
  }

  countReserveAmmo(ammoType) {
    let total = 0;
    const allSlots = [...this.inventory.hotbar, ...this.inventory.backpack];
    for (const s of allSlots) {
      if (s && s.itemId === ammoType) total += s.count;
    }
    return total;
  }

  consumeReserveAmmo(ammoType, maxNeeded) {
    let remaining = maxNeeded;
    const pools = [this.inventory.backpack, this.inventory.hotbar];
    for (const list of pools) {
      for (let i = 0; i < list.length && remaining > 0; i++) {
        const s = list[i];
        if (s && s.itemId === ammoType) {
          const take = Math.min(s.count, remaining);
          s.count -= take;
          remaining -= take;
          if (s.count <= 0) list[i] = null;
        }
      }
    }
    return maxNeeded - remaining;
  }

  getActiveWeaponHUDState() {
    const slot = this.inventory.getActiveSlot();
    if (!slot) return null;
    const def = ITEMS[slot.itemId];
    if (!def) return null;
    if (def.type === 'ranged') {
      this.ensureWeaponSlotInitialized(slot);
      return {
        isRanged: true,
        loaded: slot.loadedAmmo,
        magSize: def.magSize,
        reserve: this.countReserveAmmo(def.ammoType),
        reloading: this.reloadTimer > 0 && this.reloadingSlotRef === slot
      };
    }
    return null;
  }

  cancelReloadIfSlotChanged() {
    if (this.reloadTimer > 0 && this.inventory.getActiveSlot() !== this.reloadingSlotRef) {
      this.reloadTimer = 0;
      this.reloadingSlotRef = null;
    }
  }

  tryReloadActiveWeapon() {
    if (this.reloadTimer > 0) return false;
    const slot = this.inventory.getActiveSlot();
    const def = this.ensureWeaponSlotInitialized(slot);
    if (!def) return false;

    if (slot.loadedAmmo >= def.magSize) {
      if (this.onNotify) this.onNotify(t('magFull', this.settings.language));
      return true;
    }

    const reserve = this.countReserveAmmo(def.ammoType);
    if (reserve <= 0) {
      if (this.onNotify) this.onNotify(t('noReserveAmmo', this.settings.language));
      return true;
    }

    this.reloadTimer = def.reloadTime || 1.6;
    this.reloadingSlotRef = slot;
    const animCfg = FIREARM_ANIM_MAP[slot.itemId];
    if (animCfg) {
      this.player.playActionAnimation(animCfg.reload, { duration: this.reloadTimer });
    }
    return true;
  }

  finishReload() {
    const slot = this.reloadingSlotRef;
    this.reloadingSlotRef = null;
    if (!slot) return;
    const def = this.ensureWeaponSlotInitialized(slot);
    if (!def) return;

    const needed = Math.max(0, def.magSize - slot.loadedAmmo);
    const loaded = this.consumeReserveAmmo(def.ammoType, needed);
    slot.loadedAmmo += loaded;
    if (this.onInventoryChanged) this.onInventoryChanged();
  }

  handlePrimaryAction(mode, fromAutoHold = false) {
    if (this.player.isDead) return;
    if (mode === 'ranged') {
      this.fireActiveWeapon(fromAutoHold);
    } else {
      this.performMeleeStrike();
    }
  }

  fireActiveWeapon(fromAutoHold = false) {
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;

    const slot = this.inventory.getActiveSlot();
    const def = this.ensureWeaponSlotInitialized(slot);
    if (!def) return;

    if (slot.loadedAmmo <= 0) {
      this.fireCooldown = 0.28;
      if (!fromAutoHold) {
        if (this.countReserveAmmo(def.ammoType) > 0) {
          this.tryReloadActiveWeapon();
        } else if (this.onNotify) {
          this.onNotify(t('outOfAmmo', this.settings.language));
        }
      }
      return;
    }

    slot.loadedAmmo--;
    this.fireCooldown = def.fireRate || 0.25;

    // Anima disparo + clarao + ejecao de capsula + ruido para IA
    const animCfg = FIREARM_ANIM_MAP[slot.itemId];
    if (animCfg) {
      this.player.playActionAnimation(animCfg.fire);
    }
    this.triggerMuzzleFlash(slot.itemId === 'shotgun_12g');
    this.spawnEjectedCasing(slot.itemId === 'shotgun_12g');

    if (def.noiseRadius && this.zombieManager) {
      this.zombieManager.notifyNoise(this.player.position, def.noiseRadius, 'gunshot');
    }

    const pellets = def.pellets || 1;
    const spread = def.spread || 0.01;
    const range = def.range || 45;
    const pierceMax = def.pierce || 1;

    let hitAnyZombie = false;
    let killedAny = false;
    let headshotAny = false;

    const camOrigin = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();

    for (let p = 0; p < pellets; p++) {
      const rayDir = baseDir.clone();
      const sx = (Math.random() - 0.5) * 2 * spread;
      const sy = (Math.random() - 0.5) * 2 * spread;
      rayDir.addScaledVector(rightVec, sx).addScaledVector(upVec, sy).normalize();

      this.raycaster.set(camOrigin, rayDir);
      this.raycaster.far = range;

      // Distancia ate a parede/obstaculo mais proximo
      let wallDist = range;
      let wallPoint = null;
      if (this.cabin.occluders.length > 0) {
        const wallHits = this.raycaster.intersectObjects(this.cabin.occluders, false);
        if (wallHits.length > 0) {
          wallDist = wallHits[0].distance;
          wallPoint = wallHits[0].point;
        }
      }

      const zHits = this.raycaster.intersectObjects(this.zombieManager.hitboxMeshes, false);
      const hitZombieIds = new Set();
      let pierced = 0;
      let tracerEnd = wallPoint || camOrigin.clone().addScaledVector(rayDir, Math.min(range, 24));

      for (const zh of zHits) {
        if (zh.distance > wallDist) break;
        const zId = zh.object.userData.zombieId;
        if (!zId || hitZombieIds.has(zId)) continue;
        hitZombieIds.add(zId);

        const zone = zh.object.userData.hitZone || 'body';
        const res = this.zombieManager.damageZombie(zId, def.damage, {
          hitZone: zone,
          hitPoint: zh.point,
          knockDir: new THREE.Vector3(rayDir.x, 0, rayDir.z).normalize(),
          knockForce: slot.itemId === 'shotgun_12g' ? 0.65 : 0.30,
          staggerSec: slot.itemId === 'shotgun_12g' ? 0.34 : 0.16
        });

        if (res.hit) {
          hitAnyZombie = true;
          if (res.killed) killedAny = true;
          if (res.isHeadshot) headshotAny = true;
          this.spawnHitImpactFX(zh.point, true, res.isHeadshot);
          tracerEnd = zh.point;
          pierced++;
          if (pierced >= pierceMax) break;
        }
      }

      if (hitZombieIds.size === 0 && wallPoint) {
        this.spawnHitImpactFX(wallPoint, false, false);
      }

      if (p < 4) {
        const startPt = camOrigin
          .clone()
          .addScaledVector(rightVec, 0.16)
          .addScaledVector(upVec, -0.12)
          .addScaledVector(baseDir, 0.55);
        this.spawnBulletTracer(startPt, tracerEnd);
      }
    }

    if (hitAnyZombie && this.onHitmarker) {
      this.onHitmarker({ killed: killedAny, headshot: headshotAny });
    }
    if (this.onInventoryChanged) this.onInventoryChanged();
  }

  performMeleeStrike() {
    if (this.meleeCooldown > 0 || this.reloadTimer > 0) return;

    const slot = this.inventory.getActiveSlot();
    const def = slot ? ITEMS[slot.itemId] : null;
    const isMeleeWeapon = def && (def.type === 'melee' || def.type === 'tool');

    const damage = isMeleeWeapon ? def.zombieDamage || 25 : 14;
    const reach = isMeleeWeapon ? def.reach || 1.95 : 1.65;
    const cooldown = isMeleeWeapon ? def.swingCooldown || 0.52 : 0.42;
    const stamCost = isMeleeWeapon ? def.staminaCost || 8 : 6;

    if (this.player.stamina < stamCost * 0.5 && this.player.adrenalineTimer <= 0) {
      this.meleeCooldown = cooldown * 1.35;
    } else {
      this.meleeCooldown = cooldown;
    }
    if (this.player.adrenalineTimer <= 0) {
      this.player.stamina = Math.max(0, this.player.stamina - stamCost);
    }

    this.player.triggerSwing();
    this.zombieManager.notifyNoise(this.player.position, 7.5, 'melee');

    const camOrigin = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // 1. Checa acerto preciso via raycast central (permite HEADSHOT com armas brancas!)
    this.raycaster.set(camOrigin, lookDir);
    this.raycaster.far = reach;

    let wallDist = reach;
    if (this.cabin.occluders.length > 0) {
      const wHits = this.raycaster.intersectObjects(this.cabin.occluders, false);
      if (wHits.length > 0) wallDist = wHits[0].distance;
    }

    const hitSet = new Set();
    let hitAny = false;
    let killedAny = false;
    let headshotAny = false;

    const zHits = this.raycaster.intersectObjects(this.zombieManager.hitboxMeshes, false);
    for (const zh of zHits) {
      if (zh.distance > wallDist) break;
      const zId = zh.object.userData.zombieId;
      if (!zId || hitSet.has(zId)) continue;
      hitSet.add(zId);

      const zone = zh.object.userData.hitZone || 'body';
      const res = this.zombieManager.damageZombie(zId, damage, {
        hitZone: zone,
        hitPoint: zh.point,
        knockDir: new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize(),
        knockForce: slot && slot.itemId === 'fire_axe' ? 0.85 : 0.55,
        staggerSec: slot && slot.itemId === 'hammer' ? 0.55 : 0.35
      });
      if (res.hit) {
        hitAny = true;
        if (res.killed) killedAny = true;
        if (res.isHeadshot) headshotAny = true;
        this.spawnHitImpactFX(zh.point, true, res.isHeadshot);
      }
      break;
    }

    // 2. Varredura em arco largo para machado/pe-de-cabra/faca pegar zumbis colados!
    const maxCleave = slot && (slot.itemId === 'fire_axe' || slot.itemId === 'crowbar') ? 2 : 1;
    if (hitSet.size < maxCleave) {
      for (const z of [...this.zombieManager.zombies]) {
        if (hitSet.size >= maxCleave) break;
        if (hitSet.has(z.id) || z.hp <= 0) continue;
        const dx = z.position.x - this.player.position.x;
        const dz = z.position.z - this.player.position.z;
        const dy = Math.abs(z.position.y - this.player.position.y);
        const dist = Math.hypot(dx, dz);
        if (dist <= reach && dist <= wallDist + 0.35 && dy < 1.55) {
          const dot = (dx / Math.max(0.01, dist)) * lookDir.x + (dz / Math.max(0.01, dist)) * lookDir.z;
          if (dot > 0.42) {
            hitSet.add(z.id);
            const hitPt = z.position.clone().add(new THREE.Vector3(0, 1.05, 0));
            const res = this.zombieManager.damageZombie(z.id, damage * 0.9, {
              hitZone: 'body',
              hitPoint: hitPt,
              knockDir: new THREE.Vector3(dx, 0, dz).normalize(),
              knockForce: 0.65,
              staggerSec: 0.35
            });
            if (res.hit) {
              hitAny = true;
              if (res.killed) killedAny = true;
              this.spawnHitImpactFX(hitPt, true, false);
            }
          }
        }
      }
    }

    if (hitAny && this.onHitmarker) {
      this.onHitmarker({ killed: killedAny, headshot: headshotAny });
    }
  }

  tryPlaceActiveTrap() {
    const slot = this.inventory.getActiveSlot();
    if (!slot || (slot.itemId !== 'bear_trap' && slot.itemId !== 'spike_trap')) return false;

    const camOrigin = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // Posiciona ~1.45m a frente do jogador sobre o piso/terreno atual
    const placeX = this.player.position.x + lookDir.x * 1.45;
    const placeZ = this.player.position.z + lookDir.z * 1.45;
    const groundY = this.collision.getSupportHeight(placeX, placeZ, this.player.position.y);

    if (Math.abs(groundY - this.player.position.y) > 1.35) {
      if (this.onNotify) this.onNotify(t('trapInvalidSpot', this.settings.language));
      return false;
    }

    const trapId = slot.itemId;
    slot.count--;
    if (slot.count <= 0) {
      this.inventory.hotbar[this.inventory.activeHotbarIndex] = null;
    }

    this.player.playActionAnimation('trap_place', { itemId: trapId });
    this.spawnTrapEntity(trapId, new THREE.Vector3(placeX, groundY, placeZ));

    if (this.onNotify) this.onNotify(t('trapPlaced', this.settings.language));
    if (this.onInventoryChanged) this.onInventoryChanged();
    return true;
  }

  spawnTrapEntity(trapType, worldPos) {
    const mesh = createItemMesh3D(trapType, this.textures);
    mesh.position.copy(worldPos);
    mesh.scale.setScalar(trapType === 'bear_trap' ? 1.15 : 1.08);
    this.fxGroup.add(mesh);

    const hitProxies = [];
    mesh.traverse((child) => {
      if (child.isMesh) hitProxies.push(child);
    });

    const trap = {
      type: trapType,
      mesh,
      position: worldPos.clone(),
      armed: true,
      durability: trapType === 'spike_trap' ? 5 : 99,
      hitCooldown: 0,
      interactEntry: null
    };

    const interactEntry = {
      type: 'trap',
      trap,
      meshes: hitProxies,
      onInteract: () => {
        if (trap.type === 'bear_trap' && !trap.armed) {
          this.setBearTrapArmed(trap, true);
          if (this.onNotify) this.onNotify(t('trapRearmed', this.settings.language));
        }
      }
    };
    trap.interactEntry = interactEntry;

    this.placedTraps.push(trap);
    this.trapInteractables.push(interactEntry);
    return trap;
  }

  setBearTrapArmed(trap, armed) {
    trap.armed = armed;
    const parts = trap.mesh.userData.animParts;
    if (parts && parts.leftJaw && parts.rightJaw) {
      parts.leftJaw.rotation.z = armed ? 0 : -1.18;
      parts.rightJaw.rotation.z = armed ? 0 : 1.18;
    }
  }

  pickupPlacedTrap(trap) {
    if (!trap) return false;
    const res = this.inventory.addItem(trap.type, 1);
    if (res.added <= 0) {
      if (this.onNotify) this.onNotify(t('inventoryFull', this.settings.language));
      return false;
    }
    this.removeTrapEntity(trap);
    if (this.onInventoryChanged) this.onInventoryChanged();
    return true;
  }

  removeTrapEntity(trap) {
    this.fxGroup.remove(trap.mesh);
    const idx = this.placedTraps.indexOf(trap);
    if (idx !== -1) this.placedTraps.splice(idx, 1);
    const iIdx = this.trapInteractables.indexOf(trap.interactEntry);
    if (iIdx !== -1) this.trapInteractables.splice(iIdx, 1);
  }

  triggerMuzzleFlash(isHeavy = false) {
    this.muzzleFlashTimer = isHeavy ? 0.065 : 0.045;
    this.muzzleLight.intensity = isHeavy ? 6.5 : 4.2;
    this.muzzleFlashMesh.visible = true;
    this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    this.muzzleFlashMesh.scale.setScalar(isHeavy ? 1.35 : 0.92);
  }

  spawnEjectedCasing(isShotgunShell = false) {
    const camPos = new THREE.Vector3();
    this.camera.getWorldPosition(camPos);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isShotgunShell ? 0.011 : 0.006, isShotgunShell ? 0.011 : 0.006, isShotgunShell ? 0.048 : 0.024, 6),
      isShotgunShell ? this.sharedMats.shellRed : this.sharedMats.brass
    );
    mesh.position
      .copy(camPos)
      .addScaledVector(right, 0.22)
      .addScaledVector(up, -0.12)
      .addScaledVector(fwd, 0.35);

    this.fxGroup.add(mesh);
    this.shells.push({
      mesh,
      vel: right
        .clone()
        .multiplyScalar(1.8 + Math.random() * 0.9)
        .addScaledVector(up, 1.4 + Math.random() * 0.7),
      life: 1.6
    });
  }

  spawnBulletTracer(startPt, endPt) {
    const geom = new THREE.BufferGeometry().setFromPoints([startPt, endPt]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffe89c,
      transparent: true,
      opacity: 0.75
    });
    const line = new THREE.Line(geom, mat);
    this.fxGroup.add(line);
    this.tracers.push({ line, mat, life: 0.055 });
  }

  spawnHitImpactFX(point, isFlesh, isCritical = false) {
    const goreEnabled = this.settings.gore !== false;
    const count = isFlesh ? (isCritical ? 12 : 7) : 5;
    const mat = isFlesh
      ? goreEnabled
        ? this.sharedMats.blood
        : this.sharedMats.dust
      : this.sharedMats.spark;

    for (let i = 0; i < count; i++) {
      const sz = isFlesh && isCritical && goreEnabled ? 0.055 : 0.034;
      const pMesh = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), mat);
      pMesh.position.copy(point);
      this.fxGroup.add(pMesh);
      this.particles.push({
        mesh: pMesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.2,
          1.2 + Math.random() * 2.8,
          (Math.random() - 0.5) * 4.2
        ),
        life: 0.42 + Math.random() * 0.25
      });
    }

    if (isFlesh && goreEnabled) {
      this.spawnBloodDecal(point.x, point.z, point.y, isCritical ? 0.62 : 0.38);
    }
  }

  spawnBloodDecal(x, z, refY, radius = 0.42) {
    if (this.settings.gore === false) return;
    const groundY = this.collision.getSupportHeight(x, z, refY);
    const decal = new THREE.Mesh(
      new THREE.CircleGeometry(radius * (0.8 + Math.random() * 0.45), 7),
      this.sharedMats.bloodDecal
    );
    decal.rotation.x = -Math.PI * 0.5;
    decal.rotation.z = Math.random() * Math.PI * 2;
    decal.position.set(x, groundY + 0.012, z);
    this.fxGroup.add(decal);
    this.bloodDecals.push(decal);

    while (this.bloodDecals.length > CONFIG.MAX_BLOOD_DECALS) {
      const oldest = this.bloodDecals.shift();
      this.fxGroup.remove(oldest);
    }
  }

  handleZombieKilled(zombie, deathInfo) {
    const goreEnabled = this.settings.gore !== false;
    const pos = zombie.position.clone();
    const groundY = this.collision.getSupportHeight(pos.x, pos.z, pos.y);

    if (goreEnabled) {
      this.spawnBloodDecal(pos.x, pos.z, pos.y, deathInfo.isHeadshot ? 0.78 : 0.52);
    }

    // Cria cadaver low-poly no chao respeitando limite MAX_CORPSES (25)
    const corpseGroup = new THREE.Group();
    const torsoMat = new THREE.MeshStandardMaterial({
      map: this.textures.fabricDirty,
      color: zombie.cfg.shirtColor,
      roughness: 0.92,
      flatShading: true
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: zombie.cfg.skinColor,
      roughness: 0.9,
      flatShading: true
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.62), torsoMat);
    body.position.set(0, 0.10, 0);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.72), torsoMat);
    legs.position.set(0, 0.08, -0.64);
    corpseGroup.add(body, legs);

    // Se NAO foi headshot com gore ligado, mantem a cabeca; se foi headshot com gore ligado, estoura a cabeca!
    if (!(deathInfo.isHeadshot && goreEnabled)) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), skinMat);
      head.position.set(0, 0.11, 0.44);
      corpseGroup.add(head);
    } else {
      const neckStump = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.08, 6), this.sharedMats.blood);
      neckStump.rotation.x = Math.PI * 0.5;
      neckStump.position.set(0, 0.11, 0.34);
      corpseGroup.add(neckStump);
    }

    corpseGroup.scale.setScalar(zombie.cfg.scale || 1.0);
    corpseGroup.position.set(pos.x, groundY, pos.z);
    corpseGroup.rotation.y = zombie.yaw;
    this.fxGroup.add(corpseGroup);
    this.corpses.push(corpseGroup);

    while (this.corpses.length > CONFIG.MAX_CORPSES) {
      const oldest = this.corpses.shift();
      this.fxGroup.remove(oldest);
    }
  }

  syncGoreSetting() {
    if (this.settings.gore === false) {
      for (const d of this.bloodDecals) {
        this.fxGroup.remove(d);
      }
      this.bloodDecals = [];
    }
  }

  updateTraps(dt) {
    for (let i = this.placedTraps.length - 1; i >= 0; i--) {
      const trap = this.placedTraps[i];
      if (trap.hitCooldown > 0) trap.hitCooldown = Math.max(0, trap.hitCooldown - dt);
      if (!trap.armed) continue;

      for (const z of [...this.zombieManager.zombies]) {
        if (z.hp <= 0) continue;
        const d = Math.hypot(z.position.x - trap.position.x, z.position.z - trap.position.z);
        const dy = Math.abs(z.position.y - trap.position.y);
        if (d < 0.72 && dy < 0.85) {
          if (trap.type === 'bear_trap') {
            this.setBearTrapArmed(trap, false);
            this.spawnHitImpactFX(trap.position.clone().add(new THREE.Vector3(0, 0.35, 0)), true, true);
            this.zombieManager.trapZombie(z, 4.5, 115);
            this.zombieManager.notifyNoise(trap.position, 14.0, 'trap_snap');
            break;
          } else if (trap.type === 'spike_trap' && trap.hitCooldown <= 0) {
            trap.hitCooldown = 0.75;
            trap.durability--;
            this.spawnHitImpactFX(trap.position.clone().add(new THREE.Vector3(0, 0.3, 0)), true, false);
            this.zombieManager.damageZombie(z.id, 52, {
              hitZone: 'body',
              staggerSec: 0.45
            });
            if (trap.durability <= 0) {
              this.removeTrapEntity(trap);
            }
            break;
          }
        }
      }
    }
  }

  update(dt) {
    this.cancelReloadIfSlotChanged();

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer <= 0) {
        this.finishReload();
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
        this.muzzleFlashMesh.visible = false;
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.mat.opacity = clamp(tr.life / 0.055, 0, 1) * 0.75;
      if (tr.life <= 0) {
        this.fxGroup.remove(tr.line);
        tr.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.vel.y -= 12.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += 14 * dt;
      s.mesh.rotation.z += 11 * dt;
      const gY = this.collision.getSupportHeight(s.mesh.position.x, s.mesh.position.z, s.mesh.position.y);
      if (s.mesh.position.y <= gY + 0.015) {
        s.mesh.position.y = gY + 0.015;
        s.vel.y = Math.abs(s.vel.y) * 0.32;
        s.vel.x *= 0.55;
        s.vel.z *= 0.55;
      }
      if (s.life <= 0) {
        this.fxGroup.remove(s.mesh);
        this.shells.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    this.updateTraps(dt);
  }

  clearAll() {
    for (const tr of this.tracers) this.fxGroup.remove(tr.line);
    for (const s of this.shells) this.fxGroup.remove(s.mesh);
    for (const p of this.particles) this.fxGroup.remove(p.mesh);
    for (const d of this.bloodDecals) this.fxGroup.remove(d);
    for (const c of this.corpses) this.fxGroup.remove(c);
    for (const trap of this.placedTraps) this.fxGroup.remove(trap.mesh);

    this.tracers = [];
    this.shells = [];
    this.particles = [];
    this.bloodDecals = [];
    this.corpses = [];
    this.placedTraps = [];
    this.trapInteractables = [];
    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.reloadTimer = 0;
    this.reloadingSlotRef = null;
  }
}
