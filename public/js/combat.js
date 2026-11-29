import * as THREE from 'three';
import { CONFIG, t } from './config.js?v=1.6.1';
import { clamp } from './utils.js?v=1.6.1';
import { ITEMS, createItemMesh3D } from './items.js?v=1.6.1';
import { RagdollSystem } from './ragdoll.js?v=1.6.1';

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
    this.severedLimbs = [];
    this.corpses = [];
    this.placedTraps = [];
    this.trapInteractables = [];
    this.thrownProjectiles = [];
    this.fireZones = [];
    this.perkModifiers = null;

    // Conecta callback automatico caso ZombieManager ainda nao esteja conectado externamente
    if (this.zombieManager && !this.zombieManager.onZombieLimbSevered) {
      this.zombieManager.onZombieLimbSevered = (z, info) => this.handleZombieLimbSevered(z, info);
    }

    // Luz e malha de clarao de disparo (Muzzle Flash) acopladas na camera (visible=true permanente!)
    this.muzzleLight = new THREE.PointLight(0xffb84a, 0, 11, 1.8);
    this.muzzleLight.visible = true;
    this.muzzleLight.position.set(0.20, -0.14, -0.82);
    this.camera.add(this.muzzleLight);

    // Pool fixo de 2 PointLights permanentes para zonas de fogo de Molotov (evita recompilacao de shaders GLSL no impacto!)
    this.fireLightPool = [];
    for (let i = 0; i < 2; i++) {
      const fl = new THREE.PointLight(0xff7d24, 0, 13.5, 1.6);
      fl.visible = true;
      fl.position.set(0, -999, 0);
      this.fxGroup.add(fl);
      this.fireLightPool.push(fl);
    }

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

    // Callbacks para HUD/UI/Audio
    this.onNotify = null;
    this.onHitmarker = null;
    this.onInventoryChanged = null;
    this.onSound = null;
    this.onBloodSplash = null;
    this.onWeaponFired = null;
    this.onExplosion = null;
    this.onTrapAction = null;
    this.isRemoteClient = false;
    this.nextTrapId = 1;

    // Materiais compartilhados de sangue arterial, tecido muscular, osso, faiscas e capsulas
    this.sharedMats = {
      blood: new THREE.MeshBasicMaterial({ color: 0x8f0d0d }),
      arterialMist: new THREE.MeshBasicMaterial({
        color: 0xa81414,
        transparent: true,
        opacity: 0.86
      }),
      bone: new THREE.MeshStandardMaterial({
        color: 0xd8d0b8,
        roughness: 0.72,
        flatShading: true
      }),
      wound: new THREE.MeshStandardMaterial({
        color: 0x3d0504,
        roughness: 0.44,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3
      }),
      freshBlood: new THREE.MeshStandardMaterial({
        color: 0x860e0a,
        roughness: 0.32,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3
      }),
      bloodDecal: new THREE.MeshStandardMaterial({
        color: 0x520707,
        roughness: 0.38,
        metalness: 0.06,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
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
    if (this.player.isScopeToggled) this.player.isScopeToggled = false;
    const reloadSpeed = this.perkModifiers?.actionSpeedMult || 1.0;
    this.reloadTimer = (def.reloadTime || 1.6) / reloadSpeed;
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

  handlePrimaryAction(mode, fromAutoHold = false, isHeavy = false) {
    if (this.player.isDead || this.player.isDowned) return;
    if (mode === 'ranged') {
      this.fireActiveWeapon(fromAutoHold);
    } else if (mode === 'throwable') {
      if (!fromAutoHold) this.throwActiveItem();
    } else {
      this.performMeleeStrike(isHeavy);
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
    const isShotgun = slot.itemId === 'shotgun_12g';
    const isRifle = slot.itemId === 'hunting_rifle';
    const isSmg = slot.itemId === 'smg_9mm';

    if (this.onSound) {
      this.onSound(isShotgun ? 'shotgun' : isRifle ? 'rifle' : isSmg ? 'smg' : 'gunshot');
    }
    this.fireCooldown = def.fireRate || 0.25;

    const animCfg = FIREARM_ANIM_MAP[slot.itemId];
    if (animCfg) {
      this.player.playActionAnimation(animCfg.fire);
    }
    this.triggerMuzzleFlash(isShotgun || isRifle);
    this.spawnEjectedCasing(isShotgun);
    if (slot.loaded <= 2 && this.onSound) {
      this.onSound('low_ammo_ping');
    }
    const isScopedRifle = isRifle && (this.player.scopeProgress || 0) >= 0.65;
    if (this.onWeaponFired) {
      this.onWeaponFired(isScopedRifle ? 0.42 : isShotgun || isRifle ? 0.68 : 0.34);
    }
    if (isScopedRifle) {
      this.player.pitch = clamp(this.player.pitch + 0.018, -1.44, 1.44);
    }

    if (def.noiseRadius && this.zombieManager) {
      this.zombieManager.notifyNoise(this.player.position, def.noiseRadius, 'gunshot');
    }

    const pellets = def.pellets || 1;
    const spread = isScopedRifle
      ? 0
      : (def.spread || 0.01) * (this.perkModifiers?.spreadMult || 1.0);
    const bulletDamage = Math.round(def.damage * (this.perkModifiers?.rangedDamageMult || 1.0));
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

      let wallDist = range;
      let wallHit = null;
      if (this.cabin.occluders.length > 0) {
        const wallHits = this.raycaster.intersectObjects(this.cabin.occluders, false);
        if (wallHits.length > 0) {
          wallDist = wallHits[0].distance;
          wallHit = wallHits[0];
        }
      }

      if (p === 0 && this.onCheckFriendlyFire) {
        this.onCheckFriendlyFire(this.raycaster, wallDist, bulletDamage);
      }

      const zHits = this.raycaster.intersectObjects(this.zombieManager.hitboxMeshes, false);
      const hitZombieIds = new Set();
      let pierced = 0;
      let tracerEnd = wallHit ? wallHit.point : camOrigin.clone().addScaledVector(rayDir, Math.min(range, 24));

      for (const zh of zHits) {
        if (zh.distance > wallDist) break;
        const zId = zh.object.userData.zombieId;
        if (!zId || hitZombieIds.has(zId)) continue;
        hitZombieIds.add(zId);

        const zone = zh.object.userData.hitZone || 'body';
        const subZone = zh.object.userData.subZone || zone;
        const isLimbZone =
          zone === 'leftArm' || zone === 'rightArm' || zone === 'leftLeg' || zone === 'rightLeg';
        const heavyBallistic = isRifle || (isShotgun && zh.distance < 12.5);

        this.addImpactWound(zh, isShotgun || isRifle ? 'heavy' : 'bullet');
        const res = this.zombieManager.damageZombie(zId, bulletDamage, {
          hitZone: zone,
          subZone,
          allowLiveSever: true,
          canSever: heavyBallistic && isLimbZone,
          heavyHeadshot: heavyBallistic && zone === 'head',
          hitPoint: zh.point,
          knockDir: new THREE.Vector3(rayDir.x, 0, rayDir.z).normalize(),
          knockForce: isShotgun ? 0.78 : isRifle ? 0.62 : 0.32,
          staggerSec: isShotgun ? 0.36 : isRifle ? 0.28 : 0.18
        });

        if (res.hit) {
          hitAnyZombie = true;
          if (res.killed) killedAny = true;
          if (res.isHeadshot) headshotAny = true;
          this.spawnHitImpactFX(zh.point, true, res.isHeadshot || heavyBallistic, rayDir);

          // Respingo de sangue na parede logo atras do zumbi atingido (<2.6m)!
          if (
            this.settings.gore !== false &&
            wallHit &&
            wallHit.face &&
            wallHit.distance - zh.distance > 0.05 &&
            wallHit.distance - zh.distance < 2.6
          ) {
            this.spawnWallBloodSplatter(wallHit, res.isHeadshot ? 0.34 : 0.22);
          }

          tracerEnd = zh.point;
          pierced++;
          if (pierced >= pierceMax) break;
        }
      }

      if (hitZombieIds.size === 0 && wallHit) {
        this.spawnHitImpactFX(wallHit.point, false, false);
      }

      if (p < 4) {
        const startPt = camOrigin
          .clone()
          .addScaledVector(rightVec, 0.16)
          .addScaledVector(upVec, -0.12)
          .addScaledVector(baseDir, 0.55);
        this.spawnBulletTracer(startPt, tracerEnd);
        if (p === 0 && this.onCombatFx) {
          this.onCombatFx('gunshot', startPt, tracerEnd, slot.itemId);
        }
      }
    }

    if (hitAnyZombie && this.onHitmarker) {
      this.onHitmarker({ killed: killedAny, headshot: headshotAny });
    }
    if (this.onInventoryChanged) this.onInventoryChanged();
  }

  performMeleeStrike(isHeavy = false) {
    if (this.meleeCooldown > 0 || this.reloadTimer > 0) return;

    const slot = this.inventory.getActiveSlot();
    const def = slot ? ITEMS[slot.itemId] : null;
    const isMeleeWeapon = def && (def.type === 'melee' || def.type === 'tool');
    const isAxe = Boolean(slot && slot.itemId === 'fire_axe');
    const isMachete = Boolean(slot && slot.itemId === 'machete');
    const isBlade = Boolean(slot && (isAxe || isMachete || slot.itemId === 'combat_knife'));

    const heavyMult = isHeavy ? 1.68 : 1.0;
    const rawDamage = isMeleeWeapon ? def.zombieDamage || 25 : 16;
    const damage = Math.round(rawDamage * heavyMult * (this.perkModifiers?.meleeDamageMult || 1.0));
    const reach = (isMeleeWeapon ? def.reach || 1.95 : 1.75) + (isHeavy ? 0.22 : 0);
    const cooldown = (isMeleeWeapon ? def.swingCooldown || 0.52 : 0.42) * (isHeavy ? 1.28 : 1.0);
    const stamCost = Math.round(
      (isMeleeWeapon ? def.staminaCost || 8 : 6) *
        (isHeavy ? 1.75 : 1.0) *
        (this.perkModifiers?.staminaCostMult || 1.0)
    );

    if (this.player.stamina < stamCost * 0.5 && this.player.adrenalineTimer <= 0) {
      this.meleeCooldown = cooldown * 1.35;
    } else {
      this.meleeCooldown = cooldown;
    }
    if (this.player.adrenalineTimer <= 0) {
      this.player.stamina = Math.max(0, this.player.stamina - stamCost);
    }

    this.player.triggerSwing();
    if (isHeavy) {
      this.player.screenShake = Math.max(this.player.screenShake, 0.28);
    }
    if (this.onSound) {
      this.onSound('melee', null, isBlade ? 'blade' : isHeavy || isAxe ? 'heavy' : 'blunt');
    }
    if (this.onCombatFx) {
      this.onCombatFx('melee', this.player.position, null, slot?.itemId || 'fists');
    }
    this.zombieManager.notifyNoise(this.player.position, isHeavy ? 10.5 : 7.5, 'melee');

    const camOrigin = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    this.raycaster.set(camOrigin, lookDir);
    this.raycaster.far = reach;

    let wallDist = reach;
    if (this.cabin.occluders.length > 0) {
      const wHits = this.raycaster.intersectObjects(this.cabin.occluders, false);
      if (wHits.length > 0) wallDist = wHits[0].distance;
    }

    if (this.onCheckFriendlyFire) {
      this.onCheckFriendlyFire(this.raycaster, wallDist, damage);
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
      const subZone = zh.object.userData.subZone || zone;
      const isLimb =
        zone === 'leftArm' || zone === 'rightArm' || zone === 'leftLeg' || zone === 'rightLeg';
      this.addImpactWound(zh, isBlade ? 'cut' : 'blunt');
      const baseKnock = isAxe ? 0.92 : slot?.itemId === 'nail_bat' ? 0.78 : 0.58;
      const res = this.zombieManager.damageZombie(zId, damage, {
        hitZone: zone,
        subZone,
        allowLiveSever: isBlade,
        canSever: isAxe || (isMachete && isLimb) || (isHeavy && isBlade && isLimb),
        heavyHeadshot: (isAxe || isHeavy) && zone === 'head',
        hitPoint: zh.point,
        knockDir: new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize(),
        knockForce: baseKnock * (isHeavy ? 1.85 : 1.0),
        staggerSec:
          (slot && (slot.itemId === 'hammer' || slot.itemId === 'nail_bat') ? 0.62 : 0.36) *
          (isHeavy ? 1.45 : 1.0)
      });
      if (res.hit) {
        hitAny = true;
        if (res.killed) killedAny = true;
        if (res.isHeadshot) headshotAny = true;
        this.spawnHitImpactFX(zh.point, true, res.isHeadshot || isAxe, lookDir);
      }
      break;
    }

    // Varredura em arco para machado / pe-de-cabra atingir zumbi adjacente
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
            const hit = this.woundNearestPart(z, camOrigin, ['body', 'leftArm', 'rightArm'], isBlade ? 'cut' : 'blunt');
            const hitPt = hit.hitPoint;
            const res = this.zombieManager.damageZombie(z.id, damage * 0.9, {
              hitZone: hit.hitZone,
              allowLiveSever: isAxe,
              canSever: isAxe && hit.hitZone !== 'body',
              hitPoint: hitPt,
              knockDir: new THREE.Vector3(dx, 0, dz).normalize(),
              knockForce: 0.65,
              staggerSec: 0.35
            });
            if (res.hit) {
              hitAny = true;
              if (res.killed) killedAny = true;
              this.spawnHitImpactFX(hitPt, true, false, lookDir);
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
    const trapPos = new THREE.Vector3(placeX, groundY, placeZ);
    if (this.onSound) this.onSound('trap_arm', trapPos);
    const placed = this.spawnTrapEntity(trapId, trapPos);
    if (this.onTrapAction) {
      this.onTrapAction('place', {
        localTrap: placed,
        trapType: trapId,
        x: trapPos.x,
        y: trapPos.y,
        z: trapPos.z,
        armed: true,
        durability: placed.durability
      });
    } else if (this.onCombatFx) {
      this.onCombatFx('trap', trapPos, null, trapId);
    }

    if (this.onNotify) this.onNotify(t('trapPlaced', this.settings.language));
    if (this.onInventoryChanged) this.onInventoryChanged();
    return true;
  }

  spawnTrapEntity(trapType, worldPos, customOpts = null) {
    if (customOpts?.id) {
      const existing = this.placedTraps.find((tr) => tr.uid === customOpts.id);
      if (existing) {
        if (typeof customOpts.armed === 'boolean') this.setBearTrapArmed(existing, customOpts.armed);
        if (Number.isFinite(customOpts.durability)) existing.durability = customOpts.durability;
        return existing;
      }
    }
    const mesh = createItemMesh3D(trapType, this.textures);
    mesh.position.copy(worldPos);
    mesh.scale.setScalar(trapType === 'bear_trap' ? 1.15 : 1.08);
    this.fxGroup.add(mesh);

    const hitProxies = [];
    mesh.traverse((child) => {
      if (child.isMesh) hitProxies.push(child);
    });

    const trap = {
      uid: customOpts?.id || `trap_local_${this.nextTrapId++}`,
      type: trapType,
      mesh,
      position: worldPos.clone(),
      armed: customOpts?.armed !== undefined ? Boolean(customOpts.armed) : true,
      durability: Number.isFinite(customOpts?.durability)
        ? customOpts.durability
        : trapType === 'spike_trap'
          ? 5
          : 99,
      hitCooldown: 0,
      interactEntry: null
    };
    this.setBearTrapArmed(trap, trap.armed);

    const interactEntry = {
      type: 'trap',
      trap,
      meshes: hitProxies,
      onInteract: () => {
        if (trap.type === 'bear_trap' && !trap.armed) {
          this.setBearTrapArmed(trap, true);
          if (this.onSound) this.onSound('trap_arm', trap.position);
          if (this.onTrapAction) {
            this.onTrapAction('state', {
              id: trap.uid,
              armed: true,
              durability: trap.durability
            });
          }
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
    if (this.onTrapAction && String(trap.uid).startsWith('trap_')) {
      // Verifica espaco antes de pedir claim atomico no servidor
      const activeCnt = this.inventory.hotbar.filter(Boolean).length;
      const bagCnt = this.inventory.backpack.filter(Boolean).length;
      const canStack =
        this.inventory.hotbar.some((s) => s && s.itemId === trap.type && s.count < 4) ||
        this.inventory.backpack.some((s) => s && s.itemId === trap.type && s.count < 4);
      if (!canStack && activeCnt >= 6 && bagCnt >= 16) {
        if (this.onNotify) this.onNotify(t('inventoryFull', this.settings.language));
        return false;
      }
      this.onTrapAction('pickup', { id: trap.uid }, (ok) => {
        if (!ok) return;
        this.inventory.addItem(trap.type, 1);
        if (this.onSound) this.onSound('pickup', trap.position);
        this.removeTrapEntity(trap);
        if (this.onInventoryChanged) this.onInventoryChanged();
      });
      return true;
    }
    const res = this.inventory.addItem(trap.type, 1);
    if (res.added <= 0) {
      if (this.onNotify) this.onNotify(t('inventoryFull', this.settings.language));
      return false;
    }
    if (this.onSound) this.onSound('pickup', trap.position);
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
      new THREE.CylinderGeometry(
        isShotgunShell ? 0.011 : 0.006,
        isShotgunShell ? 0.011 : 0.006,
        isShotgunShell ? 0.048 : 0.024,
        6
      ),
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

  // Poligonos organicos irregulares para manchas, crateras musculares e pocas de sangue
  makeBloodShape(radius, points = 11) {
    const shape = new THREE.Shape();
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const lobe = i % 2 === 0 ? 1.12 : 0.76;
      const r = radius * lobe * (0.72 + Math.random() * 0.45);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  disposeWound(wound) {
    if (wound.parent) wound.parent.remove(wound);
    wound.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.bleedingWounds = this.bleedingWounds.filter((entry) => entry.wound !== wound);
  }

  // Ferida 3D presa exatamente na malha atingida (pe, canela, coxa, braco, tronco ou cabeca)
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

    const size = kind === 'heavy' ? 0.072 : kind === 'cut' ? 0.058 : 0.046;
    const stain = new THREE.Mesh(this.makeBloodShape(size, 11), this.sharedMats.freshBlood);
    const core = new THREE.Mesh(
      this.makeBloodShape(size * 0.56, 8),
      kind === 'heavy' ? this.sharedMats.bone : this.sharedMats.wound
    );
    core.position.z = 0.0012;
    if (kind === 'cut') {
      stain.scale.set(1.65, 0.55, 1);
      core.scale.set(1.80, 0.34, 1);
      stain.rotation.z = core.rotation.z = 0.55;
    }

    const streak = new THREE.Mesh(this.makeBloodShape(size * 0.32, 7), this.sharedMats.freshBlood);
    streak.position.set((Math.random() - 0.5) * size * 0.25, -size * 0.72, 0.0016);
    streak.scale.set(0.48, 2.35, 1);

    wound.add(stain, core, streak);
    surface.add(wound);

    const wounds = surface.children.filter((child) => child.userData.impactWound);
    if (wounds.length > 6) this.disposeWound(wounds[0]);
    if (this.bleedingWounds.length >= CONFIG.MAX_BLEEDING_WOUNDS) this.bleedingWounds.shift();
    this.bleedingWounds.push({
      wound,
      remaining: kind === 'heavy' ? 4.8 : 3.2,
      timer: 0.22 + Math.random() * 0.28
    });
    return wound;
  }

  woundNearestPart(zombie, source, zones, kind = 'blunt') {
    const candidates = zombie.rig.hitboxes.filter(
      (mesh) => mesh.visible && zones.includes(mesh.userData.hitZone)
    );
    if (!candidates.length) return { hitZone: 'body', hitPoint: source.clone() };
    let nearest = null;
    let distance = Infinity;
    for (const mesh of candidates) {
      const center = mesh.getWorldPosition(new THREE.Vector3());
      const d = center.distanceToSquared(source);
      if (d < distance) {
        distance = d;
        nearest = { mesh, center };
      }
    }
    const origin = nearest.center.clone().add(new THREE.Vector3(0, 0, 1));
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 0, -1), 0, 2);
    const hit = ray.intersectObject(nearest.mesh, false)[0];
    if (hit) this.addImpactWound(hit, kind);
    return { hitZone: nearest.mesh.userData.hitZone, hitPoint: hit ? hit.point : nearest.center };
  }

  spawnBloodDrop(point, velocityBoost = null) {
    if (this.settings.gore === false || this.particles.length >= CONFIG.MAX_GORE_PARTICLES) return;
    const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.019), this.sharedMats.blood);
    mesh.position.copy(point);
    this.fxGroup.add(mesh);
    const vel = velocityBoost
      ? velocityBoost.clone()
      : new THREE.Vector3((Math.random() - 0.5) * 0.18, -0.30, (Math.random() - 0.5) * 0.18);
    this.particles.push({ mesh, vel, life: 1.25, leavesBlood: true });
  }

  updateBleedingWounds(dt) {
    for (let i = this.bleedingWounds.length - 1; i >= 0; i--) {
      const entry = this.bleedingWounds[i];
      entry.remaining -= dt;
      entry.timer -= dt;
      if (!entry.wound.parent || entry.remaining <= 0) {
        this.bleedingWounds.splice(i, 1);
        continue;
      }
      if (entry.timer <= 0 && this.settings.gore !== false) {
        entry.timer = 0.42 + Math.random() * 0.32;
        const worldPoint = new THREE.Vector3();
        entry.wound.getWorldPosition(worldPoint);
        this.spawnBloodDrop(worldPoint);
      }
    }
  }

  // Jato arterial direcional + nevoa de impacto balistico + fragmentos quando critico
  spawnHitImpactFX(point, isFlesh, isCritical = false, direction = null) {
    const goreEnabled = this.settings.gore !== false;
    if (this.onSound) {
      this.onSound(isFlesh ? (isCritical ? 'headshot' : 'flesh') : 'impact', point);
    }

    if (
      isFlesh &&
      goreEnabled &&
      this.onBloodSplash &&
      this.camera.getWorldPosition(new THREE.Vector3()).distanceTo(point) < 2.5
    ) {
      this.onBloodSplash();
    }

    const count = isFlesh ? (isCritical ? 18 : 11) : 5;
    const mat = isFlesh
      ? goreEnabled
        ? this.sharedMats.blood
        : this.sharedMats.dust
      : this.sharedMats.spark;

    for (let i = 0; i < count && this.particles.length < CONFIG.MAX_GORE_PARTICLES; i++) {
      const isArterialStream = isFlesh && goreEnabled && i < (isCritical ? 6 : 4);
      const sz = isFlesh && goreEnabled
        ? isArterialStream
          ? 0.022 + Math.random() * 0.020
          : 0.012 + Math.random() * 0.018
        : 0.024;
      const pMat =
        isFlesh && goreEnabled && !isArterialStream && i % 3 === 0
          ? this.sharedMats.arterialMist
          : mat;

      const pMesh = new THREE.Mesh(new THREE.TetrahedronGeometry(sz), pMat);
      pMesh.position.copy(point);
      this.fxGroup.add(pMesh);

      let vel;
      if (isArterialStream && direction) {
        // Jato de saida balistica / jorro arterial acompanhando o vetor real do tiro
        vel = direction
          .clone()
          .multiplyScalar(2.2 + Math.random() * 2.8)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 1.1,
              0.45 + Math.random() * 1.35,
              (Math.random() - 0.5) * 1.1
            )
          );
      } else {
        vel = new THREE.Vector3(
          (Math.random() - 0.5) * 1.9,
          0.35 + Math.random() * 1.65,
          (Math.random() - 0.5) * 1.9
        );
        if (direction) vel.addScaledVector(direction, 0.55 + Math.random() * 0.95);
      }

      this.particles.push({
        mesh: pMesh,
        vel,
        life: 0.65 + Math.random() * 0.45,
        leavesBlood: isFlesh && goreEnabled && i < (isCritical ? 5 : 3)
      });
    }
  }

  spawnWallBloodSplatter(wallHit, radius = 0.24) {
    if (this.settings.gore === false || !wallHit || !wallHit.face) return null;
    const normal = wallHit.face.normal
      .clone()
      .transformDirection(wallHit.object.matrixWorld)
      .normalize();
    const decal = new THREE.Mesh(
      this.makeBloodShape(radius * (0.85 + Math.random() * 0.4), 10),
      this.sharedMats.bloodDecal
    );
    decal.position.copy(wallHit.point).addScaledVector(normal, 0.014);
    decal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    decal.rotateZ(Math.random() * Math.PI * 2);
    decal.userData.grow = 0;
    this.fxGroup.add(decal);
    this.bloodDecals.push(decal);
    while (this.bloodDecals.length > CONFIG.MAX_BLOOD_DECALS) {
      const oldest = this.bloodDecals.shift();
      this.fxGroup.remove(oldest);
      oldest.geometry.dispose();
    }
    return decal;
  }

  spawnBloodDecal(x, z, refY, radius = 0.42, grows = false) {
    if (this.settings.gore === false) return null;
    const groundY = this.collision.getSupportHeight(x, z, refY);
    const decal = new THREE.Mesh(
      this.makeBloodShape(radius * (0.8 + Math.random() * 0.45), 12),
      this.sharedMats.bloodDecal
    );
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

  // Quando o jogador arranca a perna/pe ou antebraco de um zumbi VIVO no tiro/machado!
  handleZombieLimbSevered(zombie, info) {
    if (this.settings.gore === false) return;
    if (this.onSound) this.onSound('bone', info.worldPos);
    this.spawnHitImpactFX(info.worldPos, true, true, info.knockDir);

    // Registra o coto do zumbi vivo para pingar sangue enquanto ele rasteja/anda!
    if (info.stumpGroup) {
      if (this.bleedingWounds.length >= CONFIG.MAX_BLEEDING_WOUNDS) this.bleedingWounds.shift();
      this.bleedingWounds.push({
        wound: info.stumpGroup,
        remaining: 7.5,
        timer: 0.16
      });
    }

    // Cria pedaco fisico do membro amputado quicando e rolando no chao
    const chunk = new THREE.Group();
    const clonedPart = info.subPart.clone(true);
    clonedPart.visible = true;
    clonedPart.position.set(0, 0, 0);
    clonedPart.rotation.set(0, 0, 0);
    // Clona geometrias para que o descarte independente nao afete o zumbi original
    clonedPart.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry = o.geometry.clone();
    });

    const bloodCap = new THREE.Mesh(
      new THREE.SphereGeometry(info.isLeg ? 0.058 : 0.044, 6, 5).scale(1, 0.45, 1),
      this.sharedMats.freshBlood
    );
    const boneStub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.055, 6),
      this.sharedMats.bone
    );
    boneStub.position.y = 0.024;
    chunk.add(clonedPart, bloodCap, boneStub);
    chunk.scale.setScalar(zombie.cfg.scale || 1.0);
    chunk.position.copy(info.worldPos);
    chunk.quaternion.copy(info.worldQuat);
    this.fxGroup.add(chunk);

    const dir = info.knockDir || new THREE.Vector3(0, 0, 1);
    this.severedLimbs.push({
      mesh: chunk,
      vel: new THREE.Vector3(
        dir.x * 2.4 + (Math.random() - 0.5) * 1.4,
        1.45 + Math.random() * 0.9,
        dir.z * 2.4 + (Math.random() - 0.5) * 1.4
      ),
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 8
      ),
      settled: false
    });

    while (this.severedLimbs.length > 14) {
      const old = this.severedLimbs.shift();
      this.disposeSeveredLimb(old);
    }
  }

  disposeSeveredLimb(entry) {
    if (!entry || !entry.mesh) return;
    this.fxGroup.remove(entry.mesh);
    entry.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }

  handleZombieKilled(zombie, deathInfo) {
    // Reaproveita o MESMO rig e as MESMAS feridas: NENHUM membro ou cabeca solta sozinho!
    const rig = zombie.rig;
    const root = rig.root;
    this.fxGroup.add(root);
    root.updateMatrixWorld(true);

    const forward = new THREE.Vector3(Math.sin(zombie.yaw), 0, Math.cos(zombie.yaw));
    const rawImpulse = deathInfo.knockDir && deathInfo.knockDir.lengthSq() > 0.001 ? deathInfo.knockDir.clone().setY(0).normalize() : forward;
    const impulse = rawImpulse;
    const fallSign = impulse.dot(forward) >= 0 ? 1 : -1;
    const pivots = [
      rig.leftArmPivot,
      rig.rightArmPivot,
      rig.leftLegPivot,
      rig.rightLegPivot,
      rig.headPivot,
      ...rig.elbows,
      ...rig.knees
    ];
    const initial = pivots.map((p) => p.rotation.clone());

    const corpse = {
      root,
      rig,
      pivots,
      initial,
      elapsed: 0,
      fallSign,
      startX: rig.bodyRig.rotation.x,
      startZ: rig.bodyRig.rotation.z,
      startY: rig.bodyRig.position.y,
      velocity: impulse.clone().multiplyScalar(Math.min(1.25, (deathInfo.knockForce || 0.38) * 1.05)),
      crawler: zombie.classKey === 'CRAWLER',
      radius: zombie.cfg.radius,
      bleedOnDeath: this.settings.gore !== false,
      poolCreated: false,
      detached: null,
      headShattered: null,
      height: zombie.cfg.height
    };
    this.corpses.push(corpse);

    if (this.ragdoll.active.length >= CONFIG.MAX_PHYSICS_CORPSES) {
      const oldest = this.ragdoll.active[0];
      this.ragdoll.remove(oldest);
      oldest.corpse.physics = null;
    }

    corpse.physics = this.ragdoll.create(corpse, zombie, corpse.velocity, deathInfo);

    if (this.settings.gore !== false) {
      if (deathInfo.heavyHeadshot) {
        this.applyHeavyHeadshotGore(corpse, deathInfo);
      } else if (deathInfo.canSever) {
        this.severOnImpact(corpse, deathInfo);
      }
    }

    while (this.corpses.length > CONFIG.MAX_CORPSES) {
      this.removeCorpse(this.corpses.shift());
    }
  }

  // Estouro craniano APENAS em headshot letal de grosso calibre (Escopeta / Rifle .308 / Machado)
  applyHeavyHeadshotGore(corpse, deathInfo) {
    const rig = corpse.rig;
    if (!rig.craniumGroup) return;
    rig.craniumGroup.visible = false;
    // Garante que nenhum globo ocular ou adorno facial jamais fique flutuando no ar!
    if (Array.isArray(rig.eyeballs)) {
      for (const eye of rig.eyeballs) eye.visible = false;
    }
    if (rig.jawMesh) {
      corpse.prevJawRotX = rig.jawMesh.rotation.x;
      rig.jawMesh.rotation.x = 0.34;
    }

    const goreCap = new THREE.Group();
    goreCap.position.set(0, 0.08, 0.01);
    const brainCavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 7, 5).scale(1, 0.48, 1),
      this.sharedMats.freshBlood
    );
    const skullRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.070, 0.045, 7, 1, true),
      this.sharedMats.bone
    );
    goreCap.add(brainCavity, skullRim);
    rig.headPivot.add(goreCap);
    corpse.headShattered = goreCap;

    const headWorld = rig.headPivot.getWorldPosition(new THREE.Vector3());
    if (this.onSound) this.onSound('bone', headWorld);
    const dir = deathInfo.knockDir || new THREE.Vector3(0, 0, 1);

    // Fragmentos cranianos e oculares low-poly ejetados fisicamente na direcao balistica
    for (let i = 0; i < 8 && this.particles.length < CONFIG.MAX_GORE_PARTICLES; i++) {
      const isEyeChunk = i >= 6;
      const frag = new THREE.Mesh(
        isEyeChunk
          ? new THREE.SphereGeometry(0.015, 6, 5)
          : new THREE.TetrahedronGeometry(0.024 + Math.random() * 0.016),
        isEyeChunk
          ? this.sharedMats.bone
          : i % 2 === 0
            ? this.sharedMats.bone
            : this.sharedMats.blood
      );
      frag.position.copy(headWorld);
      this.fxGroup.add(frag);
      this.particles.push({
        mesh: frag,
        vel: new THREE.Vector3(
          dir.x * (isEyeChunk ? 3.2 : 2.6) + (Math.random() - 0.5) * 2.4,
          1.2 + Math.random() * 2.2,
          dir.z * (isEyeChunk ? 3.2 : 2.6) + (Math.random() - 0.5) * 2.4
        ),
        life: 0.85 + Math.random() * 0.35,
        leavesBlood: !isEyeChunk && i % 2 !== 0
      });
    }
  }

  restoreHeadshotGore(corpse) {
    if (!corpse.headShattered) return;
    if (corpse.rig.craniumGroup) corpse.rig.craniumGroup.visible = true;
    if (Array.isArray(corpse.rig.eyeballs)) {
      for (const eye of corpse.rig.eyeballs) eye.visible = true;
    }
    if (corpse.rig.jawMesh && corpse.prevJawRotX !== undefined) {
      corpse.rig.jawMesh.rotation.x = corpse.prevJawRotX;
    }
    if (corpse.headShattered.parent) corpse.headShattered.parent.remove(corpse.headShattered);
    corpse.headShattered.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    corpse.headShattered = null;
  }

  // Somente golpe/disparo desmembrador letal na regiao EXATA atingida; jamais separa membros nao atingidos!
  severOnImpact(corpse, deathInfo) {
    const part = {
      head: corpse.rig.headPivot,
      leftArm: corpse.rig.leftArmPivot,
      rightArm: corpse.rig.rightArmPivot,
      leftLeg: corpse.rig.leftLegPivot,
      rightLeg: corpse.rig.rightLegPivot
    }[deathInfo.hitZone];

    if (!part || !part.parent || (corpse.crawler && deathInfo.hitZone.endsWith('Leg'))) return;
    const parent = part.parent;
    const saved = {
      position: part.position.clone(),
      scale: part.scale.clone(),
      rotation: part.rotation.clone()
    };

    const stump = new THREE.Group();
    stump.position.copy(saved.position);
    const flesh = new THREE.Mesh(
      new THREE.SphereGeometry(deathInfo.hitZone === 'head' ? 0.075 : 0.062, 7, 5).scale(1, 0.42, 1),
      this.sharedMats.wound
    );
    const bone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.055, 6),
      this.sharedMats.bone
    );
    stump.add(flesh, bone);
    parent.add(stump);

    const dir = deathInfo.knockDir || new THREE.Vector3(0, 0, 1);
    this.ragdoll.breakJoint(corpse.physics, part, dir);
    corpse.detached = { part, parent, saved, stump, bleedTime: 3.4, dripTimer: 0 };
    if (this.onSound) this.onSound('bone', part.getWorldPosition(new THREE.Vector3()));
  }

  restoreDetached(corpse) {
    const d = corpse.detached;
    if (!d) return;
    if (corpse.physics) {
      this.ragdoll.restoreJoint(corpse.physics, d.part);
    } else {
      d.part.position.copy(d.saved.position);
      d.part.scale.copy(d.saved.scale);
      d.part.rotation.copy(d.saved.rotation);
    }
    d.parent.remove(d.stump);
    d.stump.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    corpse.detached = null;
  }

  removeCorpse(corpse) {
    if (corpse.detached) this.restoreDetached(corpse);
    if (corpse.headShattered) this.restoreHeadshotGore(corpse);
    this.ragdoll.remove(corpse.physics);
    corpse.physics = null;
    this.fxGroup.remove(corpse.root);
    const wounds = [];
    corpse.root.traverse((obj) => {
      if (obj.userData.impactWound) wounds.push(obj);
    });
    for (const wound of wounds) this.disposeWound(wound);
    corpse.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    if (corpse.rig.stalkerMaterials) {
      corpse.rig.stalkerMaterials.forEach((mat) => mat.dispose());
    }
  }

  updateCorpses(dt) {
    this.ragdoll.step(dt);
    for (const corpse of this.corpses) {
      corpse.elapsed += dt;
      const d = corpse.detached;
      if (d && d.bleedTime > 0 && this.settings.gore !== false) {
        d.bleedTime -= dt;
        d.dripTimer -= dt;
        if (d.dripTimer <= 0) {
          d.dripTimer = 0.28 + Math.random() * 0.24;
          this.spawnBloodDrop(d.stump.getWorldPosition(new THREE.Vector3()));
        }
      }
      if (!corpse.poolCreated && corpse.elapsed >= 0.8) {
        corpse.poolCreated = true;
        if (corpse.bleedOnDeath && this.settings.gore !== false) {
          const pos = corpse.rig.torsoPivot.getWorldPosition(new THREE.Vector3());
          this.spawnBloodDecal(pos.x, pos.z, pos.y, 0.44, true);
        }
      }
    }
  }

  syncGoreSetting() {
    if (this.settings.gore === false) {
      for (const corpse of this.corpses) {
        this.restoreDetached(corpse);
        this.restoreHeadshotGore(corpse);
      }
      for (const z of this.zombieManager.zombies) {
        this.zombieManager.restoreLiveSeveredLimbs(z);
      }
      for (const limb of this.severedLimbs) {
        this.disposeSeveredLimb(limb);
      }
      this.severedLimbs = [];
    }

    const roots = [
      ...this.zombieManager.zombies.map((z) => z.rig.root),
      ...this.corpses.map((c) => c.root)
    ];
    for (const root of roots) {
      root.traverse((obj) => {
        if (obj.userData.goreDecoration) obj.visible = this.settings.gore !== false;
      });
    }

    if (this.settings.gore !== false) return;

    for (const d of this.bloodDecals) {
      this.fxGroup.remove(d);
      d.geometry.dispose();
    }
    this.bloodDecals = [];

    for (const root of roots) {
      const wounds = [];
      root.traverse((obj) => {
        if (obj.userData.impactWound) wounds.push(obj);
      });
      for (const wound of wounds) this.disposeWound(wound);
    }
    this.bleedingWounds = [];
    for (const corpse of this.corpses) corpse.bleedOnDeath = false;

    for (const particle of this.particles) {
      if (
        particle.mesh.material === this.sharedMats.blood ||
        particle.mesh.material === this.sharedMats.arterialMist ||
        particle.mesh.material === this.sharedMats.bone
      ) {
        particle.mesh.material = this.sharedMats.dust;
        particle.leavesBlood = false;
      }
    }
  }

  updateTraps(dt) {
    if (this.isRemoteClient) return;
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
            if (this.onSound) this.onSound('trap_snap', trap.position);
            this.spawnHitImpactFX(trap.position.clone().add(new THREE.Vector3(0, 0.35, 0)), true, true);
            const injury = this.woundNearestPart(z, trap.position, ['leftLeg', 'rightLeg'], 'heavy');
            this.zombieManager.trapZombie(z, 4.5, 115, { ...injury, allowLiveSever: true });
            this.zombieManager.notifyNoise(trap.position, 14.0, 'trap_snap');
            if (this.onTrapAction) {
              this.onTrapAction('state', {
                id: trap.uid,
                armed: false,
                snapped: true,
                durability: trap.durability
              });
            }
            break;
          } else if (trap.type === 'spike_trap' && trap.hitCooldown <= 0) {
            trap.hitCooldown = 0.75;
            trap.durability--;
            if (this.onSound) this.onSound('wood_hit', trap.position);
            this.spawnHitImpactFX(trap.position.clone().add(new THREE.Vector3(0, 0.3, 0)), true, false);
            const injury = this.woundNearestPart(z, trap.position, ['leftLeg', 'rightLeg'], 'heavy');
            this.zombieManager.damageZombie(z.id, 52, {
              hitZone: injury.hitZone,
              hitPoint: injury.hitPoint,
              allowLiveSever: true,
              staggerSec: 0.45
            });
            if (trap.durability <= 0) {
              if (this.onSound) this.onSound('wood_break', trap.position);
              if (this.onTrapAction) {
                this.onTrapAction('remove', { id: trap.uid, broken: true });
              }
              this.removeTrapEntity(trap);
            } else if (this.onTrapAction) {
              this.onTrapAction('state', {
                id: trap.uid,
                armed: true,
                durability: trap.durability
              });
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

    // Fisica leve dos pedacos de membros amputados rolando ate repousar no chao
    for (const limb of this.severedLimbs) {
      if (limb.settled) continue;
      limb.vel.y -= 12.8 * dt;
      limb.mesh.position.addScaledVector(limb.vel, dt);
      limb.mesh.rotation.x += limb.spin.x * dt;
      limb.mesh.rotation.y += limb.spin.y * dt;
      limb.mesh.rotation.z += limb.spin.z * dt;
      const gY = this.collision.getSupportHeight(
        limb.mesh.position.x,
        limb.mesh.position.z,
        limb.mesh.position.y
      );
      if (limb.mesh.position.y <= gY + 0.055) {
        limb.mesh.position.y = gY + 0.055;
        if (Math.abs(limb.vel.y) > 0.85) {
          limb.vel.y = Math.abs(limb.vel.y) * 0.25;
          limb.vel.x *= 0.48;
          limb.vel.z *= 0.48;
          limb.spin.multiplyScalar(0.45);
          this.spawnBloodDecal(limb.mesh.position.x, limb.mesh.position.z, gY, 0.22, false);
        } else {
          limb.settled = true;
          this.spawnBloodDecal(limb.mesh.position.x, limb.mesh.position.z, gY, 0.30, true);
        }
      }
    }

    this.updateBleedingWounds(dt);
    for (const decal of this.bloodDecals) {
      if (decal.userData.grow > 0) {
        decal.userData.grow = Math.max(0, decal.userData.grow - dt);
        decal.scale.setScalar(1 - (0.75 * decal.userData.grow) / 2);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const ground = this.collision.getSupportHeight(
        p.mesh.position.x,
        p.mesh.position.z,
        p.mesh.position.y
      );
      if (p.mesh.position.y <= ground + 0.015) {
        if (p.leavesBlood && this.settings.gore !== false) {
          this.spawnBloodDecal(p.mesh.position.x, p.mesh.position.z, ground, 0.085);
        }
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
    this.updateThrowablesAndFire(dt);
  }

  throwActiveItem() {
    if (this.fireCooldown > 0 || this.meleeCooldown > 0) return false;
    const idx = this.inventory.activeHotbarIndex;
    const slot = this.inventory.getSlot('hotbar', idx);
    if (!slot || !ITEMS[slot.itemId] || ITEMS[slot.itemId].type !== 'throwable') return false;

    const itemId = slot.itemId;
    const def = ITEMS[itemId];
    this.meleeCooldown = 0.62;
    this.fireCooldown = 0.45;
    this.player.playActionAnimation('punch', { itemId });
    this.inventory.removeSlotAmount('hotbar', idx, 1);
    if (this.onSound) this.onSound('shove');
    if (this.onInventoryChanged) this.onInventoryChanged();

    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    const mesh = createItemMesh3D(itemId, this.textures);
    const startPos = origin.clone().addScaledVector(forward, 0.55);
    const throwVel = new THREE.Vector3(forward.x * 13.5, forward.y * 12.5 + 3.1, forward.z * 13.5);
    mesh.position.copy(startPos);
    this.fxGroup.add(mesh);

    const throwKind = def.throwKind || (itemId === 'molotov' ? 'molotov' : 'grenade');
    this.thrownProjectiles.push({
      kind: throwKind,
      mesh,
      vel: throwVel,
      fuse: itemId === 'molotov' ? 6.0 : 2.1,
      bounced: false
    });
    if (this.onCombatFx) this.onCombatFx(throwKind, startPos, throwVel, itemId);
    return true;
  }

  spawnRemoteThrowable(itemId, startPos, velVec) {
    const def = ITEMS[itemId];
    if (!def) return;
    const mesh = createItemMesh3D(itemId, this.textures);
    mesh.position.copy(startPos);
    this.fxGroup.add(mesh);
    this.thrownProjectiles.push({
      kind: def.throwKind || (itemId === 'molotov' ? 'molotov' : 'grenade'),
      mesh,
      vel: velVec.clone(),
      fuse: itemId === 'molotov' ? 6.0 : 2.1,
      bounced: false
    });
  }

  igniteFireZone(worldPos) {
    const gY = this.collision.getSupportHeight(worldPos.x, worldPos.z, worldPos.y);
    if (this.onSound) this.onSound('molotov', worldPos);
    this.zombieManager.notifyNoise(worldPos, 24.0, 'molotov');

    const root = new THREE.Group();
    root.position.set(worldPos.x, gY + 0.02, worldPos.z);

    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 14),
      new THREE.MeshBasicMaterial({
        color: 0x261208,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    scorch.rotation.x = -Math.PI * 0.5;
    root.add(scorch);

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff7b1f,
      transparent: true,
      opacity: 0.88
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffdc5e,
      transparent: true,
      opacity: 0.92
    });
    const flames = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.65 + (i % 3) * 0.48;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.28 + (i % 2) * 0.12, 0.85 + (i % 3) * 0.25, 5),
        i % 2 === 0 ? flameMat : coreMat
      );
      cone.position.set(Math.cos(ang) * r, 0.38, Math.sin(ang) * r);
      root.add(cone);
      flames.push({ mesh: cone, phase: i * 1.3 });
    }

    this.fxGroup.add(root);
    this.fireZones.push({
      pos: new THREE.Vector3(worldPos.x, gY, worldPos.z),
      radius: 2.55,
      life: 7.5,
      tickTimer: 0.05,
      root,
      flames,
      time: 0
    });
  }

  detonateFragGrenade(worldPos) {
    if (this.onSound) this.onSound('explosion', worldPos);
    if (this.onExplosion) this.onExplosion(worldPos);
    this.zombieManager.notifyNoise(worldPos, 56.0, 'explosion');

    // Estilhacos luminosos e poeira
    for (let i = 0; i < 26; i++) {
      const isSpark = i % 2 === 0;
      const pMesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(isSpark ? 0.055 : 0.09, 0),
        isSpark ? this.sharedMats.spark : this.sharedMats.dust
      );
      pMesh.position.copy(worldPos).add(new THREE.Vector3(0, 0.25, 0));
      this.fxGroup.add(pMesh);
      this.particles.push({
        mesh: pMesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 15,
          2.5 + Math.random() * 7.5,
          (Math.random() - 0.5) * 15
        ),
        life: 0.55 + Math.random() * 0.45,
        leavesBlood: false
      });
    }

    const radius = 5.2;
    const targets = [...this.zombieManager.zombies];
    let hitAny = false;
    let killedAny = false;
    for (const z of targets) {
      const dx = z.position.x - worldPos.x;
      const dz = z.position.z - worldPos.z;
      const dy = z.position.y + 0.8 - worldPos.y;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > radius) continue;

      const falloff = 1 - (dist / radius) * 0.65;
      const dmg = Math.round(195 * falloff);
      const dir = new THREE.Vector3(dx, 0, dz);
      if (dir.lengthSq() < 0.001) dir.set(0, 0, 1);
      else dir.normalize();

      const limbZones = ['leftLeg', 'rightLeg', 'leftArm', 'rightArm'];
      const blastZone = dist < 2.6 ? limbZones[z.id % limbZones.length] : 'body';
      const res = this.zombieManager.damageZombie(z.id, dmg, {
        hitZone: blastZone,
        allowLiveSever: true,
        canSever: dist < 3.2,
        hitPoint: z.position.clone().add(new THREE.Vector3(0, 0.65, 0)),
        knockDir: dir,
        knockForce: 1.45 * falloff,
        staggerSec: 0.85
      });
      if (res.hit) {
        hitAny = true;
        if (res.killed) killedAny = true;
        this.spawnHitImpactFX(
          z.position.clone().add(new THREE.Vector3(0, 0.8, 0)),
          true,
          true,
          dir
        );
      }
    }
    if (hitAny && this.onHitmarker) {
      this.onHitmarker({ killed: killedAny, headshot: false });
    }
  }

  updateThrowablesAndFire(dt) {
    for (let i = this.thrownProjectiles.length - 1; i >= 0; i--) {
      const pr = this.thrownProjectiles[i];
      pr.fuse -= dt;
      pr.vel.y -= 13.5 * dt;
      pr.mesh.position.addScaledVector(pr.vel, dt);
      pr.mesh.rotation.x += 9.5 * dt;
      pr.mesh.rotation.z += 6.5 * dt;

      const pos = pr.mesh.position;
      const gY = this.collision.getSupportHeight(pos.x, pos.z, pos.y);
      let hitZombie = false;
      for (const z of this.zombieManager.zombies) {
        if (
          Math.hypot(pos.x - z.position.x, pos.z - z.position.z) < z.cfg.radius + 0.25 &&
          pos.y >= z.position.y &&
          pos.y <= z.position.y + z.cfg.height
        ) {
          hitZombie = true;
          break;
        }
      }

      if (pr.kind === 'molotov' && (pos.y <= gY + 0.08 || hitZombie || pr.fuse <= 0)) {
        const impactPos = pos.clone();
        impactPos.y = Math.max(gY, pos.y);
        this.fxGroup.remove(pr.mesh);
        this.thrownProjectiles.splice(i, 1);
        this.igniteFireZone(impactPos);
        continue;
      }

      if (pos.y <= gY + 0.06) {
        pos.y = gY + 0.06;
        pr.vel.y = Math.abs(pr.vel.y) * 0.36;
        pr.vel.x *= 0.62;
        pr.vel.z *= 0.62;
        if (!pr.bounced) {
          pr.bounced = true;
          if (this.onSound) this.onSound('latch', pos);
        }
      }

      if (pr.fuse <= 0) {
        const blastPos = pos.clone();
        this.fxGroup.remove(pr.mesh);
        this.thrownProjectiles.splice(i, 1);
        this.detonateFragGrenade(blastPos);
      }
    }

    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const fz = this.fireZones[i];
      fz.life -= dt;
      fz.time += dt;
      fz.tickTimer -= dt;

      const fade = clamp(fz.life / 1.5, 0, 1);
      for (const fl of fz.flames) {
        const sy = (0.75 + 0.42 * Math.abs(Math.sin(fz.time * 14 + fl.phase))) * fade;
        fl.mesh.scale.set(fade, Math.max(0.05, sy), fade);
      }

      if (fz.tickTimer <= 0) {
        fz.tickTimer = 0.45;
        const snapshot = [...this.zombieManager.zombies];
        for (const z of snapshot) {
          if (
            Math.hypot(z.position.x - fz.pos.x, z.position.z - fz.pos.z) <= fz.radius &&
            Math.abs(z.position.y - fz.pos.y) < 1.8
          ) {
            this.zombieManager.damageZombie(z.id, 22, {
              hitZone: 'leftLeg',
              hitPoint: z.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
              staggerSec: 0.14
            });
          }
        }
      }

      if (fz.life <= 0) {
        this.fxGroup.remove(fz.root);
        this.fireZones.splice(i, 1);
      }
    }

    // Associa as zonas de fogo ativas ao pool fixo de PointLights (sem alterar NUM_POINT_LIGHTS!)
    for (let li = 0; li < this.fireLightPool.length; li++) {
      const pl = this.fireLightPool[li];
      const fz = this.fireZones[this.fireZones.length - 1 - li];
      if (fz) {
        const fade = clamp(fz.life / 1.5, 0, 1);
        pl.position.set(fz.pos.x, fz.pos.y + 0.87, fz.pos.z);
        pl.intensity = (3.4 + Math.sin(fz.time * 24) * 0.75) * fade;
      } else {
        pl.intensity = 0;
      }
    }
  }

  clearAll() {
    for (const z of this.zombieManager.zombies) {
      const wounds = [];
      z.rig.root.traverse((obj) => {
        if (obj.userData.impactWound) wounds.push(obj);
      });
      for (const wound of wounds) this.disposeWound(wound);
    }
    for (const tr of this.tracers) {
      this.fxGroup.remove(tr.line);
      tr.line.geometry.dispose();
      tr.mat.dispose();
    }
    for (const s of this.shells) {
      this.fxGroup.remove(s.mesh);
      s.mesh.geometry.dispose();
    }
    for (const p of this.particles) {
      this.fxGroup.remove(p.mesh);
      p.mesh.geometry.dispose();
    }
    for (const d of this.bloodDecals) {
      this.fxGroup.remove(d);
      d.geometry.dispose();
    }
    for (const limb of this.severedLimbs) {
      this.disposeSeveredLimb(limb);
    }
    for (const c of this.corpses) {
      this.removeCorpse(c);
    }
    for (const trap of this.placedTraps) {
      this.fxGroup.remove(trap.mesh);
    }
    for (const pr of this.thrownProjectiles) {
      this.fxGroup.remove(pr.mesh);
    }
    for (const fz of this.fireZones) {
      this.fxGroup.remove(fz.root);
    }

    this.tracers = [];
    this.shells = [];
    this.particles = [];
    this.bloodDecals = [];
    this.bleedingWounds = [];
    this.severedLimbs = [];
    this.corpses = [];
    this.placedTraps = [];
    this.trapInteractables = [];
    this.thrownProjectiles = [];
    this.fireZones = [];
    for (const pl of this.fireLightPool) {
      pl.intensity = 0;
    }
    this.fireCooldown = 0;
    this.meleeCooldown = 0;
    this.reloadTimer = 0;
    this.reloadingSlotRef = null;
  }
}
