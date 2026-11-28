import * as THREE from 'three';
import { CONFIG, t } from './config.js?v=0.3.0';
import { clamp } from './utils.js?v=0.3.0';
import { ITEMS, createItemMesh3D } from './items.js?v=0.3.0';
import { RagdollSystem } from './ragdoll.js?v=0.6.0';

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
    this.ragdoll = new RagdollSystem(collision);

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
    this.bleedingWounds = [];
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
    this.onSound = null;
    this.onBloodSplash = null;

    // Materiais compartilhados de sangue, faiscas, cinzas e capsulas
    this.sharedMats = {
      blood: new THREE.MeshBasicMaterial({ color: 0x8f1111 }),
      wound: new THREE.MeshStandardMaterial({ color: 0x480604, roughness: 0.48, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }),
      freshBlood: new THREE.MeshStandardMaterial({ color: 0x8c130d, roughness: 0.38, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }),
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

    if (this.onSound) this.onSound('reload');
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
      if (!fromAutoHold && this.onSound) this.onSound('dry');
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
    if (this.onSound) this.onSound(slot.itemId === 'shotgun_12g' ? 'shotgun' : slot.itemId.includes('rifle') ? 'rifle' : 'gunshot');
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
        this.addImpactWound(zh, slot.itemId === 'shotgun_12g' ? 'heavy' : 'bullet');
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
          this.spawnHitImpactFX(zh.point, true, res.isHeadshot, rayDir);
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
    if (this.onSound) this.onSound('melee');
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
      this.addImpactWound(zh, slot && (slot.itemId === 'fire_axe' || slot.itemId === 'combat_knife') ? 'cut' : 'blunt');
      const res = this.zombieManager.damageZombie(zId, damage, {
        hitZone: zone,
        canSever: !!(slot && slot.itemId === 'fire_axe'),
        hitPoint: zh.point,
        knockDir: new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize(),
        knockForce: slot && slot.itemId === 'fire_axe' ? 0.85 : 0.55,
        staggerSec: slot && slot.itemId === 'hammer' ? 0.55 : 0.35
      });
      if (res.hit) {
        hitAny = true;
        if (res.killed) killedAny = true;
        if (res.isHeadshot) headshotAny = true;
        this.spawnHitImpactFX(zh.point, true, res.isHeadshot, lookDir);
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
            const hit = this.woundNearestPart(z, camOrigin, ['body'], 'cut');
            const hitPt = hit.hitPoint;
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

  // Poligonos irregulares mantem a estetica low-poly, sem depender de texturas externas.
  makeBloodShape(radius, points = 9) {
    const shape = new THREE.Shape();
    for (let i = 0; i < points; i++) {
      const angle = i / points * Math.PI * 2;
      const r = radius * (0.65 + Math.random() * 0.5);
      const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  disposeWound(wound) {
    if (wound.parent) wound.parent.remove(wound);
    wound.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
    this.bleedingWounds = this.bleedingWounds.filter(entry => entry.wound !== wound);
  }

  // A ferida e filha da malha atingida: acompanha membros animados e cadaver.
  addImpactWound(hit, kind = 'bullet') {
    if (this.settings.gore === false || !hit.face) return null;
    const surface = hit.object;
    surface.updateWorldMatrix(true, false);
    const localPoint = surface.worldToLocal(hit.point.clone());
    const normal = hit.face.normal.clone().normalize();
    const wound = new THREE.Group();
    wound.position.copy(localPoint).addScaledVector(normal, 0.004);
    wound.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    wound.userData.impactWound = true;
    wound.userData.hitZone = surface.userData.hitZone || 'body';
    const size = kind === 'heavy' ? 0.068 : kind === 'cut' ? 0.055 : 0.045;
    const stain = new THREE.Mesh(this.makeBloodShape(size), this.sharedMats.freshBlood);
    const core = new THREE.Mesh(this.makeBloodShape(size * 0.55, 7), this.sharedMats.wound);
    core.position.z = 0.001;
    if (kind === 'cut') { stain.scale.set(1.5, 0.62, 1); core.scale.set(1.65, 0.4, 1); stain.rotation.z = core.rotation.z = 0.55; }
    wound.add(stain, core);
    // Filetes seguem a superficie, sem desmembrar partes nao atingidas.
    const streak = new THREE.Mesh(this.makeBloodShape(size * 0.3, 6), this.sharedMats.freshBlood);
    streak.position.set(size * 0.12, -size * 0.65, 0.0015);
    streak.scale.set(0.55, 2.1, 1);
    wound.add(streak);
    surface.add(wound);
    const wounds = surface.children.filter(child => child.userData.impactWound);
    if (wounds.length > 6) this.disposeWound(wounds[0]);
    if (this.bleedingWounds.length >= CONFIG.MAX_BLEEDING_WOUNDS) this.bleedingWounds.shift();
    this.bleedingWounds.push({ wound, remaining: kind === 'heavy' ? 4 : 2.8, timer: 0.25 + Math.random() * 0.3 });
    return wound;
  }

  // Encontra a superficie atingida em armadilhas e golpes em arco, nao no centro invisivel do corpo.
  woundNearestPart(zombie, source, zones, kind = 'blunt') {
    const candidates = zombie.rig.hitboxes.filter(mesh => zones.includes(mesh.userData.hitZone));
    if (!candidates.length) return { hitZone: 'body', hitPoint: source.clone() };
    let nearest = null, distance = Infinity;
    for (const mesh of candidates) {
      const center = mesh.getWorldPosition(new THREE.Vector3());
      const d = center.distanceToSquared(source);
      if (d < distance) { distance = d; nearest = { mesh, center }; }
    }
    const origin = nearest.center.clone().add(new THREE.Vector3(0, 0, 1));
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 0, -1), 0, 2);
    const hit = ray.intersectObject(nearest.mesh, false)[0];
    if (hit) this.addImpactWound(hit, kind);
    return { hitZone: nearest.mesh.userData.hitZone, hitPoint: hit ? hit.point : nearest.center };
  }

  spawnBloodDrop(point) {
    if (this.settings.gore === false || this.particles.length >= CONFIG.MAX_GORE_PARTICLES) return;
    const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.018), this.sharedMats.blood);
    mesh.position.copy(point);
    this.fxGroup.add(mesh);
    this.particles.push({ mesh, vel: new THREE.Vector3((Math.random() - 0.5) * 0.15, -0.25, (Math.random() - 0.5) * 0.15),
      life: 1.2, leavesBlood: true });
  }

  updateBleedingWounds(dt) {
    for (let i = this.bleedingWounds.length - 1; i >= 0; i--) {
      const entry = this.bleedingWounds[i];
      entry.remaining -= dt;
      entry.timer -= dt;
      if (!entry.wound.parent || entry.remaining <= 0) { this.bleedingWounds.splice(i, 1); continue; }
      if (entry.timer <= 0 && this.settings.gore !== false) {
        entry.timer = 0.45 + Math.random() * 0.35;
        const worldPoint = new THREE.Vector3();
        entry.wound.getWorldPosition(worldPoint);
        this.spawnBloodDrop(worldPoint);
      }
    }
  }

  spawnHitImpactFX(point, isFlesh, isCritical = false, direction = null) {
    const goreEnabled = this.settings.gore !== false;
    if (this.onSound) this.onSound(isFlesh ? 'flesh' : 'impact', point);
    if (isFlesh && goreEnabled && this.onBloodSplash && this.camera.getWorldPosition(new THREE.Vector3()).distanceTo(point) < 2.2) this.onBloodSplash();
    const count = isFlesh ? (isCritical ? 14 : 9) : 5;
    const mat = isFlesh ? (goreEnabled ? this.sharedMats.blood : this.sharedMats.dust) : this.sharedMats.spark;
    for (let i = 0; i < count && this.particles.length < CONFIG.MAX_GORE_PARTICLES; i++) {
      const sz = isFlesh && goreEnabled ? 0.012 + Math.random() * 0.025 : 0.025;
      const pMesh = new THREE.Mesh(new THREE.TetrahedronGeometry(sz), mat);
      pMesh.position.copy(point);
      this.fxGroup.add(pMesh);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 1.7, Math.random() * 1.5, (Math.random() - 0.5) * 1.7);
      if (direction) vel.addScaledVector(direction, 0.7 + Math.random() * 1.2);
      this.particles.push({ mesh: pMesh, vel, life: 0.7 + Math.random() * 0.4,
        leavesBlood: isFlesh && goreEnabled && i < 3 });
    }
  }

  spawnBloodDecal(x, z, refY, radius = 0.42, grows = false) {
    if (this.settings.gore === false) return null;
    const groundY = this.collision.getSupportHeight(x, z, refY);
    const decal = new THREE.Mesh(this.makeBloodShape(radius * (0.8 + Math.random() * 0.45), 12), this.sharedMats.bloodDecal);
    decal.rotation.x = -Math.PI * 0.5;
    decal.rotation.z = Math.random() * Math.PI * 2;
    decal.position.set(x, groundY + 0.012, z);
    decal.userData.grow = grows ? 2 : 0;
    if (grows) decal.scale.setScalar(0.25);
    this.fxGroup.add(decal);
    this.bloodDecals.push(decal);
    while (this.bloodDecals.length > CONFIG.MAX_BLOOD_DECALS) {
      const oldest = this.bloodDecals.shift();
      this.fxGroup.remove(oldest);
      oldest.geometry.dispose();
    }
    return decal;
  }

  handleZombieKilled(zombie, deathInfo) {
    // Reaproveita o mesmo rig e as mesmas feridas; nenhum membro desaparece ao morrer.
    const rig = zombie.rig;
    const root = rig.root;
    this.fxGroup.add(root);
    const forward = new THREE.Vector3(Math.sin(zombie.yaw), 0, Math.cos(zombie.yaw));
    const impulse = deathInfo.knockDir || forward;
    const fallSign = impulse.dot(forward) >= 0 ? 1 : -1;
    const pivots = [rig.leftArmPivot, rig.rightArmPivot, rig.leftLegPivot, rig.rightLegPivot, rig.headPivot, ...rig.elbows, ...rig.knees];
    const initial = pivots.map(p => p.rotation.clone());
    const corpse = {
      root, rig, pivots, initial, elapsed: 0, fallSign,
      startX: rig.bodyRig.rotation.x, startZ: rig.bodyRig.rotation.z,
      startY: rig.bodyRig.position.y,
      velocity: impulse.clone().multiplyScalar(Math.min(1.6, (deathInfo.knockForce || 0.45) * 1.5)),
      crawler: zombie.classKey === 'CRAWLER', radius: zombie.cfg.radius,
      bleedOnDeath: this.settings.gore !== false, poolCreated: false, detached: null,
      height: zombie.cfg.height
    };
    this.corpses.push(corpse);
    if (this.ragdoll.active.length >= CONFIG.MAX_PHYSICS_CORPSES) {
      const oldest = this.ragdoll.active[0];
      this.ragdoll.remove(oldest);
      oldest.corpse.physics = null; // Mantem a ultima pose para limitar o custo.
    }
    corpse.physics = this.ragdoll.create(corpse, zombie, corpse.velocity);
    if (this.settings.gore !== false && deathInfo.canSever) this.severOnImpact(corpse, deathInfo);
    while (this.corpses.length > CONFIG.MAX_CORPSES) this.removeCorpse(this.corpses.shift());
  }

  // Somente machadada letal na regiao atingida; nunca separa membros aleatorios.
  severOnImpact(corpse, deathInfo) {
    const part = { head: corpse.rig.headPivot, leftArm: corpse.rig.leftArmPivot,
      rightArm: corpse.rig.rightArmPivot, leftLeg: corpse.rig.leftLegPivot, rightLeg: corpse.rig.rightLegPivot }[deathInfo.hitZone];
    if (!part || !part.parent || (corpse.crawler && deathInfo.hitZone.endsWith('Leg'))) return;
    const parent = part.parent;
    const saved = { position: part.position.clone(), scale: part.scale.clone(), rotation: part.rotation.clone() };
    const stump = new THREE.Mesh(new THREE.SphereGeometry(deathInfo.hitZone === 'head' ? 0.075 : 0.06, 7, 5).scale(1, 0.35, 1), this.sharedMats.wound);
    stump.position.copy(saved.position); parent.add(stump);
    const dir = deathInfo.knockDir || new THREE.Vector3(0, 0, 1);
    this.ragdoll.breakJoint(corpse.physics, part, dir);
    corpse.detached = { part, parent, saved, stump, bleedTime: 3, dripTimer: 0 };
    if (this.onSound) this.onSound('bone', part.getWorldPosition(new THREE.Vector3()));
  }

  restoreDetached(corpse) {
    const d = corpse.detached; if (!d) return;
    if (corpse.physics) this.ragdoll.restoreJoint(corpse.physics, d.part);
    else { d.part.position.copy(d.saved.position); d.part.scale.copy(d.saved.scale); d.part.rotation.copy(d.saved.rotation); }
    d.parent.remove(d.stump); d.stump.geometry.dispose(); corpse.detached = null;
  }

  removeCorpse(corpse) {
    if (corpse.detached) this.restoreDetached(corpse);
    this.ragdoll.remove(corpse.physics);
    corpse.physics = null;
    this.fxGroup.remove(corpse.root);
    const wounds = [];
    corpse.root.traverse(obj => { if (obj.userData.impactWound) wounds.push(obj); });
    for (const wound of wounds) this.disposeWound(wound);
    corpse.root.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
    if (corpse.rig.stalkerMaterials) corpse.rig.stalkerMaterials.forEach(mat => mat.dispose());
  }

  updateCorpses(dt) {
    this.ragdoll.step(dt);
    for (const corpse of this.corpses) {
      corpse.elapsed += dt;
      const d = corpse.detached;
      if (d && d.bleedTime > 0 && this.settings.gore !== false) {
        d.bleedTime -= dt; d.dripTimer -= dt;
        if (d.dripTimer <= 0) {
          d.dripTimer = 0.3 + Math.random() * 0.25;
          this.spawnBloodDrop(d.stump.getWorldPosition(new THREE.Vector3()));
        }
      }
      if (!corpse.poolCreated && corpse.elapsed >= 0.8) {
        corpse.poolCreated = true;
        if (corpse.bleedOnDeath && this.settings.gore !== false) {
          const pos = corpse.rig.torsoPivot.getWorldPosition(new THREE.Vector3());
          this.spawnBloodDecal(pos.x, pos.z, pos.y, 0.34, true);
        }
      }
    }
  }

  syncGoreSetting() {
    if (this.settings.gore === false) for (const corpse of this.corpses) this.restoreDetached(corpse);
    const roots = [...this.zombieManager.zombies.map(z => z.rig.root), ...this.corpses.map(c => c.root)];
    for (const root of roots) root.traverse(obj => { if (obj.userData.goreDecoration) obj.visible = this.settings.gore !== false; });
    if (this.settings.gore !== false) return;
    for (const d of this.bloodDecals) { this.fxGroup.remove(d); d.geometry.dispose(); }
    this.bloodDecals = [];
    for (const root of roots) {
      const wounds = [];
      root.traverse(obj => { if (obj.userData.impactWound) wounds.push(obj); });
      for (const wound of wounds) this.disposeWound(wound);
    }
    this.bleedingWounds = [];
    for (const corpse of this.corpses) corpse.bleedOnDeath = false;
    for (const particle of this.particles) {
      if (particle.mesh.material === this.sharedMats.blood) {
        particle.mesh.material = this.sharedMats.dust;
        particle.leavesBlood = false;
      }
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
            const injury = this.woundNearestPart(z, trap.position, ['leftLeg', 'rightLeg'], 'heavy');
            this.zombieManager.trapZombie(z, 4.5, 115, injury);
            this.zombieManager.notifyNoise(trap.position, 14.0, 'trap_snap');
            break;
          } else if (trap.type === 'spike_trap' && trap.hitCooldown <= 0) {
            trap.hitCooldown = 0.75;
            trap.durability--;
            this.spawnHitImpactFX(trap.position.clone().add(new THREE.Vector3(0, 0.3, 0)), true, false);
            const injury = this.woundNearestPart(z, trap.position, ['leftLeg', 'rightLeg'], 'heavy');
            this.zombieManager.damageZombie(z.id, 52, {
              hitZone: injury.hitZone,
              hitPoint: injury.hitPoint,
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
        tr.mat.dispose();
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
        s.mesh.geometry.dispose();
        this.shells.splice(i, 1);
      }
    }

    this.updateBleedingWounds(dt);
    for (const decal of this.bloodDecals) {
      if (decal.userData.grow > 0) {
        decal.userData.grow = Math.max(0, decal.userData.grow - dt);
        decal.scale.setScalar(1 - 0.75 * decal.userData.grow / 2);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const ground = this.collision.getSupportHeight(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y);
      if (p.mesh.position.y <= ground + 0.015) {
        if (p.leavesBlood && this.settings.gore !== false) this.spawnBloodDecal(p.mesh.position.x, p.mesh.position.z, ground, 0.07);
        p.life = 0;
      }
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.particles.splice(i, 1);
      }
    }

    this.updateCorpses(dt);
    this.updateTraps(dt);
  }

  clearAll() {
    for (const z of this.zombieManager.zombies) {
      const wounds = [];
      z.rig.root.traverse(obj => { if (obj.userData.impactWound) wounds.push(obj); });
      for (const wound of wounds) this.disposeWound(wound);
    }
    for (const tr of this.tracers) { this.fxGroup.remove(tr.line); tr.line.geometry.dispose(); tr.mat.dispose(); }
    for (const s of this.shells) { this.fxGroup.remove(s.mesh); s.mesh.geometry.dispose(); }
    for (const p of this.particles) { this.fxGroup.remove(p.mesh); p.mesh.geometry.dispose(); }
    for (const d of this.bloodDecals) { this.fxGroup.remove(d); d.geometry.dispose(); }
    for (const c of this.corpses) this.removeCorpse(c);
    for (const trap of this.placedTraps) this.fxGroup.remove(trap.mesh);

    this.tracers = [];
    this.shells = [];
    this.particles = [];
    this.bloodDecals = [];
    this.bleedingWounds = [];
    this.corpses = [];
    this.placedTraps = [];
    this.trapInteractables = [];
    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.reloadTimer = 0;
    this.reloadingSlotRef = null;
  }
}
