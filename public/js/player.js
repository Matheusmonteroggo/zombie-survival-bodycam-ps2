import * as THREE from 'three';
import { CONFIG } from './config.js?v=1.6.1';
import { clamp, lerp } from './utils.js?v=1.6.1';
import {
  ITEMS,
  createItemMesh3D,
  createFirstPersonHandMesh,
  createLeftHandMesh,
  applyOperativeSkinToHands
} from './items.js?v=1.6.1';

const ANIM_DURATIONS = {
  equip: 0.24,
  drink: 1.15,
  eat: 1.10,
  pills: 0.86,
  bandage_wrap: 1.24,
  inject: 0.94,
  battery_swap: 0.78,
  hammer_blow: 0.48,
  plank_nail: 0.60,
  axe_cleave: 0.72,
  crowbar_swing: 0.56,
  crowbar_pry: 0.66,
  knife_slash: 0.30,
  punch: 0.32,
  pistol_fire: 0.20,
  pistol_reload: 1.45,
  smg_fire: 0.12,
  smg_reload: 1.75,
  shotgun_fire: 0.78,
  shotgun_reload: 2.10,
  rifle_fire: 0.98,
  rifle_reload: 2.20,
  trap_place: 0.62,
  shove: 0.36
};

export class PlayerController {
  constructor(camera, scene, domElement, collision, settings, textures) {
    this.camera = camera;
    this.scene = scene;
    this.domElement = domElement;
    this.collision = collision;
    this.settings = settings;
    this.textures = textures;

    this.position = new THREE.Vector3(0, 0, 2.5);
    this.velocityY = 0;
    this.fallPeakY = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;

    this.health = CONFIG.PLAYER_HEALTH;
    this.maxHealth = CONFIG.PLAYER_HEALTH;
    this.stamina = CONFIG.PLAYER_STAMINA;
    this.maxStamina = CONFIG.PLAYER_STAMINA;
    this.hunger = CONFIG.PLAYER_HUNGER;
    this.thirst = CONFIG.PLAYER_THIRST;
    this.flashlightBattery = CONFIG.PLAYER_BATTERY;
    this.adrenalineTimer = 0;
    this.isOverweight = false;
    this.perkModifiers = null;

    // Etapa 6: Visao Noturna IR da Bodycam [N], Empurrao Tatico [V] e Inercia Corporal
    this.nightVisionOn = false;
    this.irLight = null;
    this.shoveCooldown = 0;
    this.secondWindCooldown = 0;
    this.tornadoPullX = 0;
    this.tornadoPullZ = 0;
    this.tornadoCameraRoll = 0;
    this.nearFireplace = false;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.breathPhase = 0;

    // Etapa 3: sangramento, dano, invulnerabilidade curta, shake e morte
    this.isBleeding = false;
    this.isDead = false;
    this.isDowned = false;
    this.bleedoutTimer = 0;
    this.coopAlivePeers = 0;
    this.meleeCharging = false;
    this.meleeChargeTime = 0;
    this.deathAnimProgress = 0;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.knockVelX = 0;
    this.knockVelZ = 0;

    this.isCrouching = false;
    this.wantsCrouch = false;
    this.currentHeight = CONFIG.PLAYER_STAND_HEIGHT;
    this.isSprinting = false;
    this.sprintExhausted = false;

    this.keys = new Set();
    this.isPointerLocked = false;
    this.isMouseDragging = false;
    this.isPrimaryMouseDown = false;
    this.isPrimaryTouchDown = false;
    this.mobileTouchActive = false;
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
    this.mobileSprintActive = false;
    this.mobileHoldBreathActive = false;
    this.isScopeHeld = false;
    this.isScopeToggled = false;
    this.scopeZoomLevel = 3.5;
    this.scopeProgress = 0;
    this.isHoldingBreath = false;
    this.scopeSwayPhase = 0;
    this.scopeSwayYaw = 0;
    this.scopeSwayPitch = 0;
    this.lastAppliedCameraFov = 0;
    this.enabled = false;
    this.inventoryOpen = false;

    this.bobTimer = 0;
    this.footstepNoiseTimer = 0;
    this.distanceWalked = 0;
    this.doorsLockedCount = 0;
    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;

    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = CONFIG.INTERACT_DISTANCE;
    this.focusedInteractable = null;

    // Estados de interacao segurada ([Segure E] ou [Segure X])
    this.isHoldingInteract = false;
    this.interactHoldTime = 0;
    this.interactHoldDuration = CONFIG.LOCK_HOLD_DURATION;
    this.interactHoldTriggered = false;

    this.isHoldingRemove = false;
    this.removeHoldTime = 0;
    this.removeHoldDuration = CONFIG.REMOVE_PLANK_HOLD_DURATION;
    this.removeHoldTriggered = false;

    this.flashlightOn = false;
    this.flashlight = null;
    this.flashlightTarget = null;
    this.flashDir = new THREE.Vector3(0, 0, -1);
    this._camForward = new THREE.Vector3(0, 0, -1);
    this.setupFlashlight();

    // Motor de animacao procedural em 1a pessoa (Etapa 3 + Overhaul)
    this.viewmodelAnchor = null;
    this.holderGroup = null;
    this.itemMesh = null;
    this.rightHandMesh = null;
    this.leftHandGroup = null;
    this.equippedItemId = null;
    this.displayedItemId = null;
    this.pendingEquipItemId = undefined;

    this.animState = {
      type: null,
      elapsed: 0,
      duration: 0.25,
      slashAlt: 0,
      retainItemId: null
    };
    this.animCameraPitch = 0;
    this.animCameraRoll = 0;

    // Mantem compatibilidade com leituras externas de swingTimer/useAnimTimer
    this.swingTimer = 0;
    this.useAnimTimer = 0;

    this.setupViewmodel();

    // Callbacks conectados pelo main.js
    this.onDoorToggle = null;
    this.onDoorLockToggle = null;
    this.onWindowToggle = null;
    this.onLampToggle = null;
    this.onBedInteract = null;
    this.onPickupLoot = null;
    this.onContainerSearch = null;
    this.onBarricadeBuild = null;
    this.onBarricadeRepair = null;
    this.onBarricadeRemove = null;
    this.onBarricadeStrike = null;
    this.onPrimaryCombatAction = null;
    this.onReloadWeapon = null;
    this.onPlaceTrap = null;
    this.onUseActiveConsumable = null;
    this.onDropActiveItem = null;
    this.onQuickRechargeBattery = null;
    this.onSelectHotbar = null;
    this.onCycleHotbar = null;
    this.getHoldContextInfo = null;
    this.onBoundaryWarning = null;
    this.onEmitNoise = null;
    this.onPlayerDeath = null;
    this.onPlayerDowned = null;
    this.onPlayerHurt = null;
    this.onPlayerSfx = null;
    this.onNpcInteract = null;
    this.onQuickBarricadeKey = null;
    this.isMoving = false;
    this.wasAirborne = false;
    this.boundaryWarnCooldown = 0;

    this.bindEvents();
  }

  setupFlashlight() {
    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 34, Math.PI * 0.23, 0.45, 1.35);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Emissor IR invisivel a olho nu (ilumina a cena 3D quando a Visao Noturna IR [N] esta ativa!)
    this.irLight = new THREE.PointLight(0xaaffbe, 0, 22, 1.35);
    this.scene.add(this.irLight);
  }

  setNightVision(state) {
    if (state && this.flashlightBattery <= 0.4) {
      this.nightVisionOn = false;
      if (this.irLight) this.irLight.intensity = 0;
      return false;
    }
    this.nightVisionOn = Boolean(state);
    if (this.irLight) {
      this.irLight.intensity = this.nightVisionOn ? 2.45 : 0;
    }
    if (this.onNightVisionToggled) {
      this.onNightVisionToggled(this.nightVisionOn);
    }
    return this.nightVisionOn;
  }

  toggleNightVision() {
    return this.setNightVision(!this.nightVisionOn);
  }

  triggerShove() {
    if (this.isDead || this.shoveCooldown > 0) return false;
    const isCriticalHp = this.health > 0 && this.health <= this.maxHealth * 0.28;
    const secondWindReady = isCriticalHp && this.secondWindCooldown <= 0;
    const cost = Math.round(12 * (this.perkModifiers?.staminaCostMult || 1.0));
    if (this.stamina < 6 && this.adrenalineTimer <= 0 && !secondWindReady) return false;

    let forceMult = this.perkModifiers?.shoveForceMult || 1.0;
    if (secondWindReady) {
      this.secondWindCooldown = 16.0;
      this.stamina = Math.min(this.maxStamina, this.stamina + 18);
      forceMult *= 1.35;
      if (this.onSecondWind) this.onSecondWind();
    } else if (this.adrenalineTimer <= 0) {
      this.stamina = Math.max(0, this.stamina - cost);
    }

    this.shoveCooldown = 0.85;
    this.playActionAnimation('shove');
    if (this.onShove) {
      const origin = this.position.clone();
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      else forward.normalize();
      this.onShove(origin, forward, forceMult);
    }
    return true;
  }

  applyProgressionStats(mods, healBonus = false) {
    this.perkModifiers = mods || null;
    const prevMaxHp = this.maxHealth || CONFIG.PLAYER_HEALTH;
    const prevMaxSt = this.maxStamina || CONFIG.PLAYER_STAMINA;
    this.maxHealth = mods?.maxHealth || CONFIG.PLAYER_HEALTH;
    this.maxStamina = mods?.maxStamina || CONFIG.PLAYER_STAMINA;
    if (healBonus && this.maxHealth > prevMaxHp) {
      this.health = Math.min(this.maxHealth, this.health + (this.maxHealth - prevMaxHp));
    } else {
      this.health = Math.min(this.maxHealth, this.health);
    }
    if (this.maxStamina > prevMaxSt) {
      this.stamina = Math.min(this.maxStamina, this.stamina + (this.maxStamina - prevMaxSt));
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina);
    }
  }

  refreshOperativeSkin(skinDef) {
    applyOperativeSkinToHands(this.textures, skinDef);
    if (this.viewmodelAnchor && this.leftHandGroup) {
      const wasVis = this.leftHandGroup.visible;
      this.viewmodelAnchor.remove(this.leftHandGroup);
      this.leftHandGroup = createLeftHandMesh(this.textures);
      this.leftHandGroup.visible = wasVis;
      this.viewmodelAnchor.add(this.leftHandGroup);
    }
    const curItem = this.equippedItemId;
    this.displayedItemId = null;
    if (curItem) this.buildDisplayedViewmodel(curItem, false);
  }

  setupViewmodel() {
    this.viewmodelAnchor = new THREE.Group();
    this.viewmodelLight = new THREE.PointLight(0xffe9cf, 0.45, 0.96, 1.8);
    this.viewmodelLight.position.set(-0.08, 0.14, 0.14);
    this.viewmodelAnchor.add(this.viewmodelLight);

    this.leftHandGroup = createLeftHandMesh(this.textures);
    this.leftHandGroup.visible = false;
    this.viewmodelAnchor.add(this.leftHandGroup);

    this.camera.add(this.viewmodelAnchor);
    const prevId = this.equippedItemId;
    this.equippedItemId = null;
    this.displayedItemId = null;
    if (prevId) this.syncEquippedViewmodel(prevId);
  }

  setFirstPersonVisible(visible) {
    const vis = Boolean(visible);
    if (this.viewmodelAnchor) {
      this.viewmodelAnchor.visible = vis;
    }
    if (!vis) {
      if (this.flashlight) this.flashlight.intensity = 0;
      if (this.irLight) this.irLight.intensity = 0;
    } else {
      if (this.flashlight) this.flashlight.intensity = this.flashlightOn ? 4.4 : 0;
      if (this.irLight) this.irLight.intensity = this.nightVisionOn ? 2.45 : 0;
    }
  }

  clearViewmodelState() {
    this.exitScope(true);
    this.scopeProgress = 0;
    this.animState.type = null;
    this.animState.time = 0;
    this.animState.retainItemId = null;
    this.pendingEquipItemId = null;
    this.useAnimTimer = 0;
    this.equippedItemId = null;
    this.displayedItemId = null;
    if (this.holderGroup && this.viewmodelAnchor) {
      this.viewmodelAnchor.remove(this.holderGroup);
    }
    this.holderGroup = null;
    this.itemMesh = null;
    this.rightHandMesh = null;
    if (this.leftHandGroup) {
      this.leftHandGroup.visible = false;
    }
    this.resetMobileInputs();
    this.keys.clear();
    this.setFlashlight(false);
    this.setNightVision(false);
    this.setFirstPersonVisible(false);
  }

  setFlashlight(state) {
    if (state && this.flashlightBattery <= 0.2) {
      this.flashlightOn = false;
      this.flashlight.intensity = 0;
      return false;
    }
    this.flashlightOn = Boolean(state);
    this.flashlight.intensity = this.flashlightOn ? 4.4 : 0;
    return this.flashlightOn;
  }

  toggleFlashlight() {
    const next = this.setFlashlight(!this.flashlightOn);
    if (this.onPlayerSfx) this.onPlayerSfx('flashlight', next);
    return next;
  }

  tryJump() {
    if (this.isDead || this.isDowned || this.isCrouching || this.inventoryOpen) return false;
    const supportY = this.collision.getSupportHeight(this.position.x, this.position.z, this.position.y);
    if (Math.abs(this.position.y - supportY) > 0.09 || this.velocityY > 0.2) return false;
    if (this.stamina < 8 && this.adrenalineTimer <= 0) return false;
    if (
      !this.collision.canStandUp(
        this.position.x,
        this.position.y + 0.45,
        this.position.z,
        CONFIG.PLAYER_RADIUS,
        this.currentHeight
      )
    ) {
      return false;
    }
    if (this.adrenalineTimer <= 0) {
      this.stamina = Math.max(0, this.stamina - 8);
    }
    this.velocityY = 5.15;
    this.wasAirborne = true;
    this.fallPeakY = this.position.y;
    if (this.onPlayerSfx) this.onPlayerSfx('jump');
    if (this.onEmitNoise) this.onEmitNoise(this.position, 6.5, 'jump');
    return true;
  }

  isConsumableHoldAnimation(type) {
    return (
      type === 'drink' ||
      type === 'eat' ||
      type === 'pills' ||
      type === 'bandage_wrap' ||
      type === 'inject' ||
      type === 'battery_swap' ||
      type === 'trap_place'
    );
  }

  canUseRifleScope() {
    return (
      this.enabled &&
      !this.inventoryOpen &&
      !this.isDead &&
      !this.isDowned &&
      this.equippedItemId === 'hunting_rifle' &&
      this.animState.type !== 'rifle_reload' &&
      this.animState.type !== 'shove' &&
      this.useAnimTimer <= 0
    );
  }

  isAimingScope() {
    return this.canUseRifleScope() && (this.isScopeHeld || this.isScopeToggled);
  }

  exitScope(clearHold = false) {
    this.isScopeToggled = false;
    if (clearHold) this.isScopeHeld = false;
    this.isHoldingBreath = false;
  }

  syncEquippedViewmodel(itemId) {
    const prevEquipped = this.equippedItemId;
    if (prevEquipped !== itemId && itemId !== 'hunting_rifle') {
      this.exitScope(true);
    }
    this.equippedItemId = itemId;

    // Se estiver no meio da animacao de consumir/armar o ultimo item da pilha, mantem o modelo 3D visivel ate terminar!
    if (
      this.animState.type &&
      this.isConsumableHoldAnimation(this.animState.type) &&
      this.animState.retainItemId &&
      this.displayedItemId === this.animState.retainItemId
    ) {
      this.pendingEquipItemId = itemId;
      return;
    }

    this.buildDisplayedViewmodel(itemId, prevEquipped !== itemId && Boolean(itemId));
  }

  buildDisplayedViewmodel(itemId, playEquip = false) {
    if (this.displayedItemId === itemId && this.holderGroup) return;
    this.displayedItemId = itemId;

    if (this.holderGroup) {
      this.viewmodelAnchor.remove(this.holderGroup);
      this.holderGroup = null;
      this.itemMesh = null;
      this.rightHandMesh = null;
    }

    this.leftHandGroup.visible = false;

    if (!itemId) return;

    const holder = new THREE.Group();
    const mesh = createItemMesh3D(itemId, this.textures);
    const hand = createFirstPersonHandMesh(this.textures);

    // Pose base em 1a pessoa estilo PS2 Bodycam valorizando silhueta 3D de cada arma/ferramenta/consumivel
    if (itemId === 'pistol_9mm') {
      mesh.position.set(-0.02, 0.035, -0.02);
      mesh.rotation.set(0.03, 0.10, -0.02);
      mesh.scale.setScalar(1.08);
      hand.position.set(-0.015, -0.038, 0.055);
      hand.rotation.set(0.18, 0.10, 0);
    } else if (itemId === 'smg_9mm') {
      mesh.position.set(-0.025, 0.026, 0.02);
      mesh.rotation.set(0.03, 0.10, -0.02);
      mesh.scale.setScalar(1.02);
      hand.position.set(-0.016, -0.035, 0.085);
      hand.rotation.set(0.16, 0.10, 0);
    } else if (itemId === 'shotgun_12g') {
      mesh.position.set(-0.03, 0.015, 0.04);
      mesh.rotation.set(0.03, 0.11, -0.02);
      mesh.scale.setScalar(0.96);
      hand.position.set(-0.02, -0.028, 0.16);
      hand.rotation.set(0.12, 0.11, 0);
    } else if (itemId === 'hunting_rifle') {
      mesh.position.set(-0.032, 0.012, 0.055);
      mesh.rotation.set(0.02, 0.10, -0.02);
      mesh.scale.setScalar(0.94);
      hand.position.set(-0.02, -0.026, 0.175);
      hand.rotation.set(0.12, 0.10, 0);
    } else if (itemId === 'combat_knife') {
      mesh.position.set(-0.015, 0.005, -0.015);
      mesh.rotation.set(-0.42, 0.34, 0.18);
      mesh.scale.setScalar(1.02);
      hand.position.set(0.0, -0.068, 0.035);
    } else if (itemId === 'hammer') {
      mesh.position.set(-0.01, -0.01, 0.0);
      mesh.rotation.set(-0.22, 0.56, 0.14);
      mesh.scale.setScalar(0.95);
      hand.position.set(0.005, -0.08, 0.03);
    } else if (itemId === 'crowbar') {
      mesh.position.set(-0.01, -0.03, -0.01);
      mesh.rotation.set(-0.20, 0.52, 0.16);
      mesh.scale.setScalar(0.90);
      hand.position.set(0.005, -0.08, 0.03);
    } else if (itemId === 'fire_axe') {
      mesh.position.set(-0.015, -0.05, -0.02);
      mesh.rotation.set(-0.24, 0.58, 0.16);
      mesh.scale.setScalar(0.88);
      hand.position.set(0.005, -0.09, 0.03);
    } else if (itemId === 'nail_bat') {
      mesh.position.set(-0.015, -0.04, -0.015);
      mesh.rotation.set(-0.22, 0.50, 0.15);
      mesh.scale.setScalar(0.92);
      hand.position.set(0.005, -0.085, 0.03);
    } else if (itemId === 'machete') {
      mesh.position.set(-0.015, -0.015, -0.015);
      mesh.rotation.set(-0.28, 0.44, 0.16);
      mesh.scale.setScalar(0.96);
      hand.position.set(0.005, -0.075, 0.03);
    } else if (itemId === 'molotov' || itemId === 'frag_grenade') {
      mesh.position.set(-0.012, 0.015, -0.01);
      mesh.rotation.set(0.14, 0.35, -0.10);
      mesh.scale.setScalar(1.02);
      hand.position.set(0.01, -0.045, 0.045);
    } else if (itemId === 'fuel_can') {
      mesh.position.set(-0.03, -0.06, -0.02);
      mesh.rotation.set(0.16, 0.42, -0.08);
      mesh.scale.setScalar(0.76);
      hand.position.set(0.01, -0.02, 0.05);
    } else if (itemId === 'plank') {
      mesh.position.set(-0.02, 0.01, -0.04);
      mesh.rotation.set(0.55, 0.42, -0.28);
      mesh.scale.setScalar(0.76);
      hand.position.set(0.01, -0.04, 0.06);
    } else if (itemId === 'bear_trap' || itemId === 'spike_trap') {
      mesh.position.set(-0.04, -0.03, -0.05);
      mesh.rotation.set(0.32, 0.25, -0.10);
      mesh.scale.setScalar(0.72);
      hand.position.set(0.02, -0.04, 0.06);
    } else if (itemId === 'adrenaline') {
      mesh.position.set(-0.01, 0.02, 0.0);
      mesh.rotation.set(0.28, 0.35, -0.22);
      mesh.scale.setScalar(1.05);
      hand.position.set(0.01, -0.04, 0.04);
    } else {
      mesh.position.set(-0.015, 0.01, -0.01);
      mesh.rotation.set(0.18, 0.46, -0.08);
      mesh.scale.setScalar(0.92);
      hand.position.set(0.01, -0.05, 0.05);
    }

    // Salva posicoes base das sub-pecas animaveis (ferrolho, carregador, pump, tampa, embolo)
    const parts = mesh.userData.animParts || {};
    for (const key of Object.keys(parts)) {
      const obj = parts[key];
      if (obj && !obj.userData.baseTransform) {
        obj.userData.baseTransform = {
          px: obj.position.x,
          py: obj.position.y,
          pz: obj.position.z,
          rx: obj.rotation.x,
          ry: obj.rotation.y,
          rz: obj.rotation.z
        };
      }
    }

    holder.add(mesh, hand);
    this.holderGroup = holder;
    this.itemMesh = mesh;
    this.rightHandMesh = hand;
    this.viewmodelAnchor.add(holder);

    if (playEquip && (!this.animState.type || this.animState.type === 'equip')) {
      this.playActionAnimation('equip');
      if (this.onPlayerSfx) this.onPlayerSfx('equip', itemId);
    }
  }

  resetSubPartTransforms() {
    if (!this.itemMesh || !this.itemMesh.userData.animParts) return;
    const parts = this.itemMesh.userData.animParts;
    for (const key of Object.keys(parts)) {
      const obj = parts[key];
      const b = obj && obj.userData.baseTransform;
      if (b) {
        obj.position.set(b.px, b.py, b.pz);
        obj.rotation.set(b.rx, b.ry, b.rz);
        obj.visible = true;
      }
    }
  }

  playActionAnimation(type, opts = {}) {
    const duration = opts.duration || ANIM_DURATIONS[type] || 0.35;
    const itemId = opts.itemId || this.equippedItemId;

    // Se o item exibido mudou ou ainda nao estava montado (ex: recarga rapida de pilha), monta-o para exibir a animacao!
    if (itemId && this.displayedItemId !== itemId) {
      this.buildDisplayedViewmodel(itemId, false);
    }
    this.resetSubPartTransforms();

    this.animState.type = type;
    this.animState.elapsed = 0;
    this.animState.duration = duration;
    if (type === 'knife_slash') {
      this.animState.slashAlt = (this.animState.slashAlt + 1) % 2;
    }
    this.animState.retainItemId = this.isConsumableHoldAnimation(type) ? itemId : null;

    if (this.isConsumableHoldAnimation(type)) {
      this.useAnimTimer = duration;
    } else {
      this.swingTimer = duration;
    }
  }

  getConsumableAnimType(itemId) {
    switch (itemId) {
      case 'water':
      case 'energy_drink':
        return 'drink';
      case 'canned_food':
      case 'mre':
        return 'eat';
      case 'painkillers':
        return 'pills';
      case 'bandage':
      case 'medkit':
      case 'trauma_kit':
        return 'bandage_wrap';
      case 'adrenaline':
        return 'inject';
      case 'battery':
        return 'battery_swap';
      default:
        return 'eat';
    }
  }

  getMeleeAnimType(itemId) {
    switch (itemId) {
      case 'hammer':
        return 'hammer_blow';
      case 'fire_axe':
        return 'axe_cleave';
      case 'crowbar':
      case 'nail_bat':
        return 'crowbar_swing';
      case 'combat_knife':
      case 'machete':
        return 'knife_slash';
      default:
        return 'punch';
    }
  }

  triggerSwing(overrideType = null) {
    const animType = overrideType || this.getMeleeAnimType(this.equippedItemId);
    this.playActionAnimation(animType);
  }

  triggerUseAnim(itemId = null) {
    const targetId = itemId || this.equippedItemId;
    this.playActionAnimation(this.getConsumableAnimType(targetId), { itemId: targetId });
  }

  applyConsumableEffects(effects, itemId = null) {
    if (!effects) return;
    if (effects.health) {
      this.health = clamp(this.health + effects.health, 0, this.maxHealth);
    }
    if (effects.stamina) {
      this.stamina = clamp(this.stamina + effects.stamina, 0, this.maxStamina);
    }
    if (effects.hunger) {
      this.hunger = clamp(this.hunger + effects.hunger, 0, CONFIG.PLAYER_HUNGER);
    }
    if (effects.thirst) {
      this.thirst = clamp(this.thirst + effects.thirst, 0, CONFIG.PLAYER_THIRST);
    }
    if (effects.battery) {
      this.flashlightBattery = clamp(this.flashlightBattery + effects.battery, 0, CONFIG.PLAYER_BATTERY);
      if (this.flashlightOn) this.flashlight.intensity = 4.4;
    }
    if (effects.adrenalineSec) {
      this.adrenalineTimer = Math.max(this.adrenalineTimer, effects.adrenalineSec);
    }
    if (effects.curesBleed) {
      this.isBleeding = false;
    }
    const def = itemId ? ITEMS[itemId] : ITEMS[this.equippedItemId];
    if (def && def.curesBleed) {
      this.isBleeding = false;
    }
    this.triggerUseAnim(itemId || this.equippedItemId);
  }

  takeDamage(amount, opts = {}) {
    if (this.isDead || amount <= 0) return false;
    if (!opts.bypassInvuln && this.invulnTimer > 0) return false;

    const dmgMult = this.adrenalineTimer > 0 ? 0.72 : 1.0;
    const finalDmg = amount * dmgMult;
    this.health = Math.max(0, this.health - finalDmg);

    if (!opts.silentDot) {
      if (this.onPlayerHurt) this.onPlayerHurt(finalDmg);
      this.invulnTimer = opts.invulnSec !== undefined ? opts.invulnSec : 0.38;
      this.damageFlash = clamp(this.damageFlash + clamp(finalDmg / 28, 0.32, 1.0), 0, 1.0);
      this.screenShake = Math.max(this.screenShake, clamp(finalDmg / 35, 0.25, 0.9));
    }

    if (opts.bleedChance && Math.random() < opts.bleedChance) {
      this.isBleeding = true;
    }

    if (opts.knockDir) {
      const kForce = opts.knockForce || 3.4;
      this.knockVelX += opts.knockDir.x * kForce;
      this.knockVelZ += opts.knockDir.z * kForce;
    }

    if (this.health <= 0 && !this.isDead) {
      if (this.coopAlivePeers > 0 && !this.isDowned && !opts.instantKill) {
        this.isDowned = true;
        this.bleedoutTimer = 35.0;
        this.health = 1;
        this.isPrimaryMouseDown = false;
        this.meleeCharging = false;
        this.meleeChargeTime = 0;
        if (this.onPlayerDowned) this.onPlayerDowned(true);
        return true;
      }
      this.isDowned = false;
      this.isDead = true;
      this.deathAnimProgress = 0;
      this.isPrimaryMouseDown = false;
      this.meleeCharging = false;
      this.meleeChargeTime = 0;
      this.unlockPointer();
      if (this.onPlayerDeath) {
        this.onPlayerDeath(opts.source || 'zombie');
      }
    }
    return true;
  }

  reviveFromDowned(healthFraction = 0.45) {
    if (!this.isDowned && !this.isDead) return false;
    this.isDowned = false;
    this.isDead = false;
    this.bleedoutTimer = 0;
    this.deathAnimProgress = 0;
    this.isBleeding = false;
    this.health = Math.max(25, Math.round(this.maxHealth * healthFraction));
    this.invulnTimer = 2.5;
    if (this.onPlayerDowned) this.onPlayerDowned(false);
    return true;
  }

  cureBleeding() {
    this.isBleeding = false;
  }

  resetForNewRun() {
    this.position.set(0, 0, 2.6);
    this.velocityY = 0;
    this.fallPeakY = 0;
    this.yaw = Math.PI;
    this.pitch = -0.04;
    this.roll = 0;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.health = this.maxHealth || CONFIG.PLAYER_HEALTH;
    this.stamina = this.maxStamina || CONFIG.PLAYER_STAMINA;
    this.hunger = CONFIG.PLAYER_HUNGER;
    this.thirst = CONFIG.PLAYER_THIRST;
    this.flashlightBattery = CONFIG.PLAYER_BATTERY;
    this.adrenalineTimer = 0;
    this.shoveCooldown = 0;
    this.isBleeding = false;
    this.isDead = false;
    this.isDowned = false;
    this.bleedoutTimer = 0;
    this.meleeCharging = false;
    this.meleeChargeTime = 0;
    this.exitScope(true);
    this.scopeProgress = 0;
    this.scopeZoomLevel = 3.5;
    this.deathAnimProgress = 0;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.knockVelX = 0;
    this.knockVelZ = 0;
    this.isCrouching = false;
    this.wantsCrouch = false;
    this.currentHeight = CONFIG.PLAYER_STAND_HEIGHT;
    this.distanceWalked = 0;
    this.doorsLockedCount = 0;
    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.animState.type = null;
    this.animState.retainItemId = null;
    this.setFlashlight(false);
    this.setNightVision(false);
    this.setFirstPersonVisible(true);
    this.syncCamera(0);
  }

  requestLock() {
    if (this.isDead || this.mobileTouchActive) return;
    if (this.domElement && this.domElement.requestPointerLock) {
      try {
        const res = this.domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (_err) {
        // Fallback drag ativo
      }
    }
  }

  unlockPointer() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch (_err) {
        // Ignorado
      }
    }
  }

  resetMobileInputs() {
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
    this.mobileSprintActive = false;
    this.mobileHoldBreathActive = false;
    this.isPrimaryTouchDown = false;
    this.isPrimaryMouseDown = false;
    this.meleeCharging = false;
    this.meleeChargeTime = 0;
    this.isHoldingInteract = false;
    this.interactHoldTime = 0;
    this.isHoldingRemove = false;
    this.removeHoldTime = 0;
  }

  setMobileAnalog(moveX, moveY, autoSprint = false) {
    this.mobileMoveX = clamp(Number(moveX) || 0, -1, 1);
    this.mobileMoveY = clamp(Number(moveY) || 0, -1, 1);
    this.mobileSprintActive = Boolean(autoSprint);
  }

  applyTouchLook(dx, dy, touchSens = 1.0, invertY = false) {
    if (!this.enabled || this.inventoryOpen || this.isDead) return;
    const zoomSlowdown =
      this.scopeProgress > 0.01
        ? lerp(1.0, 1.0 / Math.max(1.2, this.scopeZoomLevel * 0.92), this.scopeProgress)
        : 1.0;
    const sens = 0.0052 * (Number(touchSens) || 1.0) * zoomSlowdown;
    const dyaw = -(Number(dx) || 0) * sens;
    const dpitch = (invertY ? 1 : -1) * (Number(dy) || 0) * sens;
    this.yaw += dyaw;
    this.pitch = clamp(this.pitch + dpitch, -1.44, 1.44);
    this.yawVel = clamp(this.yawVel + dyaw * 5.2, -0.28, 0.28);
    this.pitchVel = clamp(this.pitchVel + dpitch * 4.0, -0.22, 0.22);
  }

  startPrimaryTouch() {
    if (!this.enabled || this.inventoryOpen || this.isDead || this.isDowned) return;
    this.isPrimaryTouchDown = true;
    this.isPrimaryMouseDown = true;
    this.handlePrimaryAction(false);
  }

  endPrimaryTouch() {
    if (!this.isPrimaryTouchDown && !this.isPrimaryMouseDown && !this.meleeCharging) return;
    this.isPrimaryTouchDown = false;
    this.isPrimaryMouseDown = false;
    if (this.meleeCharging) {
      const isHeavy = this.meleeChargeTime >= 0.36;
      this.meleeCharging = false;
      this.meleeChargeTime = 0;
      if (!this.isDead && !this.isDowned && !this.inventoryOpen) {
        if (this.onPrimaryCombatAction) {
          this.onPrimaryCombatAction('melee', false, isHeavy);
        } else {
          this.triggerSwing();
        }
      }
    }
  }

  toggleScopeTouch() {
    if (!this.enabled || this.inventoryOpen || this.isDead || this.isDowned) return false;
    if (this.equippedItemId === 'hunting_rifle' && this.canUseRifleScope()) {
      this.isScopeToggled = !this.isScopeToggled;
      if (!this.isScopeToggled) {
        this.isScopeHeld = false;
        this.mobileHoldBreathActive = false;
      }
      if (this.onPlayerSfx) this.onPlayerSfx('scope_toggle', this.isScopeToggled);
      return this.isScopeToggled;
    }
    if (this.equippedItemId === 'bear_trap' || this.equippedItemId === 'spike_trap') {
      if (this.onPlaceTrap) return Boolean(this.onPlaceTrap());
    }
    if (this.onUseActiveConsumable) {
      return Boolean(this.onUseActiveConsumable());
    }
    return false;
  }

  stepScopeZoom(deltaStep = 0.5) {
    if (this.equippedItemId !== 'hunting_rifle') return this.scopeZoomLevel;
    const prevZoom = this.scopeZoomLevel;
    this.scopeZoomLevel = clamp(
      Math.round((this.scopeZoomLevel + deltaStep) * 2) / 2,
      2.5,
      6.0
    );
    if (this.scopeZoomLevel !== prevZoom && this.onPlayerSfx) {
      this.onPlayerSfx('scope_zoom', this.scopeZoomLevel);
    }
    return this.scopeZoomLevel;
  }

  setHoldBreathTouch(active) {
    this.mobileHoldBreathActive = Boolean(active);
  }

  startInteractTouch() {
    if (!this.enabled || this.inventoryOpen || this.isDead) return;
    this.isHoldingInteract = true;
    this.interactHoldTime = 0;
    this.interactHoldTriggered = false;
  }

  endInteractTouch() {
    if (
      this.enabled &&
      !this.inventoryOpen &&
      !this.isDead &&
      this.isHoldingInteract &&
      !this.interactHoldTriggered &&
      (this.interactHoldTime < 0.34 || this.focusedInteractable?.type === 'well')
    ) {
      this.triggerShortInteract();
    }
    this.isHoldingInteract = false;
    this.interactHoldTime = 0;
  }

  startRemovePlankTouch() {
    if (!this.enabled || this.inventoryOpen || this.isDead) return;
    this.isHoldingRemove = true;
    this.removeHoldTime = 0;
    this.removeHoldTriggered = false;
  }

  endRemovePlankTouch() {
    this.isHoldingRemove = false;
    this.removeHoldTime = 0;
  }

  bindEvents() {
    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
      if (!this.isPointerLocked && !this.isPrimaryTouchDown) {
        this.isPrimaryMouseDown = false;
      }
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (this.mobileTouchActive) return;
      if (!this.enabled || this.inventoryOpen || this.isDead) return;

      if (!this.isPointerLocked) {
        if (e.button === 0) {
          this.isMouseDragging = true;
          this.requestLock();
        } else if (e.button === 2 && this.equippedItemId === 'hunting_rifle') {
          this.isScopeHeld = true;
          this.requestLock();
          if (this.onPlayerSfx) this.onPlayerSfx('scope_toggle', true);
        }
        return;
      }

      if (e.button === 0) {
        this.isPrimaryMouseDown = true;
        this.handlePrimaryAction();
      } else if (e.button === 2) {
        if (this.equippedItemId === 'hunting_rifle') {
          const wasAiming = this.isAimingScope();
          this.isScopeHeld = true;
          this.isScopeToggled = false;
          if (!wasAiming && this.onPlayerSfx) this.onPlayerSfx('scope_toggle', true);
        } else if (this.equippedItemId === 'bear_trap' || this.equippedItemId === 'spike_trap') {
          if (this.onPlaceTrap) this.onPlaceTrap();
        } else if (this.onUseActiveConsumable) {
          this.onUseActiveConsumable();
        }
      }
    });

    this.domElement.addEventListener('contextmenu', (e) => {
      if (this.enabled) e.preventDefault();
    });

    window.addEventListener('mouseup', (e) => {
      if (this.mobileTouchActive && this.isPrimaryTouchDown) return;
      if (e.button === 0) {
        this.isPrimaryMouseDown = false;
        if (this.meleeCharging) {
          const isHeavy = this.meleeChargeTime >= 0.36;
          this.meleeCharging = false;
          this.meleeChargeTime = 0;
          if (!this.isDead && !this.isDowned && !this.inventoryOpen) {
            if (this.onPrimaryCombatAction) {
              this.onPrimaryCombatAction('melee', false, isHeavy);
            } else {
              this.triggerSwing();
            }
          }
        }
      } else if (e.button === 2) {
        if (this.isScopeHeld) {
          this.isScopeHeld = false;
          this.isHoldingBreath = false;
          if (!this.isScopeToggled && this.onPlayerSfx) this.onPlayerSfx('scope_toggle', false);
        }
      }
      this.isMouseDragging = false;
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.enabled || this.inventoryOpen || this.isDead) return;
        if (this.scopeProgress > 0.35 && this.equippedItemId === 'hunting_rifle') {
          if (Math.abs(e.deltaY) > 1) {
            const prevZoom = this.scopeZoomLevel;
            this.scopeZoomLevel = clamp(
              Math.round((this.scopeZoomLevel + (e.deltaY < 0 ? 0.5 : -0.5)) * 2) / 2,
              2.5,
              6.0
            );
            if (this.scopeZoomLevel !== prevZoom && this.onPlayerSfx) {
              this.onPlayerSfx('scope_zoom', this.scopeZoomLevel);
            }
          }
          return;
        }
        if (Math.abs(e.deltaY) > 1 && this.onCycleHotbar) {
          this.onCycleHotbar(e.deltaY > 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.inventoryOpen || this.isDead) return;
      if (!this.isPointerLocked && !this.isMouseDragging) return;

      const zoomSlowdown =
        this.scopeProgress > 0.01
          ? lerp(1.0, 1.0 / Math.max(1.2, this.scopeZoomLevel * 0.92), this.scopeProgress)
          : 1.0;
      const sens = 0.0021 * (this.settings.mouseSensitivity || 1.0) * zoomSlowdown;
      const dyaw = -e.movementX * sens;
      const dpitch = -e.movementY * sens;
      this.yaw += dyaw;
      this.pitch = clamp(this.pitch + dpitch, -1.44, 1.44);
      this.yawVel = clamp(this.yawVel + dyaw * 6.5, -0.28, 0.28);
      this.pitchVel = clamp(this.pitchVel + dpitch * 5.0, -0.22, 0.22);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.enabled || this.isDead || (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))) return;
      if (e.code === 'KeyK' && !e.repeat) {
        if (this.onToggleSkillsModal) this.onToggleSkillsModal();
        return;
      }
      if (this.inventoryOpen) return;
      this.keys.add(e.code);

      if (e.code >= 'Digit1' && e.code <= 'Digit6' && !e.repeat) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        if (this.onSelectHotbar) this.onSelectHotbar(idx);
      } else if (e.code === 'KeyF' && !e.repeat) {
        this.toggleFlashlight();
      } else if (e.code === 'KeyN' && !e.repeat) {
        this.toggleNightVision();
      } else if (e.code === 'KeyV' && !e.repeat) {
        this.triggerShove();
      } else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.tryJump();
      } else if (e.code === 'KeyB' && !e.repeat) {
        if (this.onQuickBarricadeKey) this.onQuickBarricadeKey();
      } else if ((e.code === 'KeyC' || e.code === 'ControlLeft') && !e.repeat) {
        this.wantsCrouch = e.code === 'KeyC' ? !this.wantsCrouch : true;
      } else if (e.code === 'KeyQ' && !e.repeat) {
        if (this.onUseActiveConsumable) this.onUseActiveConsumable();
      } else if (e.code === 'KeyG' && !e.repeat) {
        if (this.onDropActiveItem) this.onDropActiveItem();
      } else if (e.code === 'KeyZ' && !e.repeat) {
        if (this.equippedItemId === 'hunting_rifle' && this.canUseRifleScope()) {
          this.isScopeToggled = !this.isScopeToggled;
          if (!this.isScopeToggled) this.isScopeHeld = false;
          if (this.onPlayerSfx) this.onPlayerSfx('scope_toggle', this.isScopeToggled);
        }
      } else if (e.code === 'KeyR' && !e.repeat) {
        this.handleReloadOrRepairKey();
      } else if (e.code === 'KeyE' && !e.repeat) {
        this.isHoldingInteract = true;
        this.interactHoldTime = 0;
        this.interactHoldTriggered = false;
      } else if (e.code === 'KeyX' && !e.repeat) {
        this.isHoldingRemove = true;
        this.removeHoldTime = 0;
        this.removeHoldTriggered = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'ControlLeft') {
        this.wantsCrouch = false;
      }
      if (e.code === 'KeyE') {
        if (
          this.enabled &&
          !this.inventoryOpen &&
          !this.isDead &&
          !this.interactHoldTriggered &&
          (this.interactHoldTime < 0.30 || this.focusedInteractable?.type === 'well')
        ) {
          this.triggerShortInteract();
        }
        this.isHoldingInteract = false;
        this.interactHoldTime = 0;
      }
      if (e.code === 'KeyX') {
        this.isHoldingRemove = false;
        this.removeHoldTime = 0;
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isMouseDragging = false;
      this.isPrimaryMouseDown = false;
      this.isScopeHeld = false;
      this.isHoldingBreath = false;
      this.isHoldingInteract = false;
      this.isHoldingRemove = false;
    });
  }

  handlePrimaryAction(fromAutoHold = false) {
    if (this.isDead || this.isDowned) return;
    const def = this.equippedItemId ? ITEMS[this.equippedItemId] : null;

    // 1. Armadilha selecionada: posiciona no chao
    if (!fromAutoHold && def && def.type === 'trap' && this.onPlaceTrap) {
      if (this.onPlaceTrap()) return;
    }

    // 2. Arma de fogo selecionada: dispara via CombatSystem
    if (def && def.type === 'ranged' && this.onPrimaryCombatAction) {
      this.onPrimaryCombatAction('ranged', fromAutoHold, false);
      return;
    }

    // 2b. Arremessavel selecionado (Molotov / Granada): arremessa!
    if (!fromAutoHold && def && def.type === 'throwable' && this.onPrimaryCombatAction) {
      this.onPrimaryCombatAction('throwable', false, false);
      return;
    }

    if (fromAutoHold) return;

    // 3. Mirando em barricada com martelo ou arame farpado para reparar/fortificar
    const target = this.focusedInteractable;
    if (target && (this.equippedItemId === 'hammer' || this.equippedItemId === 'barbed_wire')) {
      const barr = target.barricade || (target.door && target.door.barricade) || null;
      if (barr && barr.planks.length > 0 && this.onBarricadeStrike) {
        const handled = this.onBarricadeStrike(barr);
        if (handled) {
          this.playActionAnimation('hammer_blow');
          return;
        }
      }
    }

    // 4. Consumivel equipado no slot ativo: consome com clique esquerdo
    if (def && def.type === 'consumable' && this.onUseActiveConsumable) {
      if (this.onUseActiveConsumable(true)) return;
    }

    // 5. Inicia janela de ataque corpo-a-corpo Leve (<0.36s) vs Pesado Carregado (>=0.36s, §7.4)
    this.meleeCharging = true;
    this.meleeChargeTime = 0;
  }

  handleReloadOrRepairKey() {
    const def = this.equippedItemId ? ITEMS[this.equippedItemId] : null;
    if (def && def.type === 'ranged' && this.onReloadWeapon) {
      if (this.onReloadWeapon()) return;
    }

    const target = this.focusedInteractable;
    const barr = target ? target.barricade || (target.door && target.door.barricade) : null;
    if (barr && barr.planks.length > 0 && this.onBarricadeRepair) {
      const repaired = this.onBarricadeRepair(barr);
      if (repaired) return;
    }
    if (this.onQuickRechargeBattery) {
      this.onQuickRechargeBattery();
    }
  }

  updateInteractionRaycast(interactables, dt, occluders = []) {
    this.raycaster.far = CONFIG.INTERACT_DISTANCE;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    let closestHit = null;
    let closestDist = Infinity;

    // Pre-filtragem espacial rapida (5.6m): descarta ~90% dos itens/POIs/caixotes distantes sem raycast por triangulo!
    const maxCheckDistSq = (CONFIG.INTERACT_DISTANCE + 2.95) * (CONFIG.INTERACT_DISTANCE + 2.95);
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;

    for (let i = 0; i < interactables.length; i++) {
      const item = interactables[i];
      if (!item || !item.meshes || item.meshes.length === 0) continue;

      let approxPos = null;
      if (item.type === 'loot' && item.pickup?.position) {
        approxPos = item.pickup.position;
      } else if (item.type === 'peer_downed' && item.peer?.position) {
        approxPos = item.peer.position;
      } else if (item.type === 'trap' && item.trap?.pos) {
        approxPos = item.trap.pos;
      } else if (item.worldPos) {
        approxPos = item.worldPos;
      } else if (item._approxPos) {
        approxPos = item._approxPos;
      } else if (item.meshes[0]?.matrixWorld) {
        const p = new THREE.Vector3();
        item.meshes[0].getWorldPosition(p);
        if (p.x !== 0 || p.y !== 0 || p.z !== 0) {
          item._approxPos = p;
          approxPos = p;
        }
      }

      if (approxPos) {
        const dx = approxPos.x - camX;
        const dy = approxPos.y - camY;
        const dz = approxPos.z - camZ;
        if (dx * dx + dy * dy + dz * dz > maxCheckDistSq) continue;
      }

      const hits = this.raycaster.intersectObjects(item.meshes, false);
      if (hits.length > 0 && hits[0].distance < closestDist) {
        closestDist = hits[0].distance;
        closestHit = item;
      }
    }

    // Bloqueia interacao atraves de paredes, pisos, tetos, vidros fechados ou portas fechadas
    if (closestHit && occluders.length > 0) {
      this.raycaster.far = Math.max(0.01, closestDist - 0.015);
      const wallHits = this.raycaster.intersectObjects(occluders, false);
      for (const wh of wallHits) {
        if (!closestHit.meshes.includes(wh.object) && wh.distance < closestDist - 0.015) {
          closestHit = null;
          break;
        }
      }
      this.raycaster.far = CONFIG.INTERACT_DISTANCE;
    }

    this.focusedInteractable = closestHit;

    // Logica de segurar [E] (Trancar porta / Pregar tabua / Vasculhar caixote / Recolher armadilha)
    if (this.isHoldingInteract && this.focusedInteractable) {
      const ctx = this.getHoldContextInfo ? this.getHoldContextInfo(this.focusedInteractable) : null;
      if (ctx && ctx.canHoldE) {
        this.interactHoldDuration = ctx.duration || CONFIG.LOCK_HOLD_DURATION;
        this.interactHoldTime += dt;
        if (!this.interactHoldTriggered && this.interactHoldTime >= this.interactHoldDuration) {
          this.interactHoldTriggered = true;
          ctx.execute();
        }
      } else {
        this.interactHoldTime = 0;
      }
    } else {
      this.interactHoldTime = 0;
    }

    // Logica de segurar [X] (Arrancar tabua de barricada — com animacao de alavanca do pe-de-cabra!)
    if (this.isHoldingRemove && this.focusedInteractable) {
      const barr =
        this.focusedInteractable.barricade ||
        (this.focusedInteractable.door && this.focusedInteractable.door.barricade) ||
        null;
      if (barr && barr.planks.length > 0 && this.onBarricadeRemove) {
        this.removeHoldTime += dt;
        if (!this.removeHoldTriggered && this.removeHoldTime >= this.removeHoldDuration) {
          this.removeHoldTriggered = true;
          this.playActionAnimation(this.equippedItemId === 'crowbar' ? 'crowbar_pry' : 'hammer_blow');
          this.onBarricadeRemove(barr);
        }
      } else {
        this.removeHoldTime = 0;
      }
    } else {
      this.removeHoldTime = 0;
    }
  }

  triggerShortInteract() {
    const f = this.focusedInteractable;
    if (!f) return;

    if (f.type === 'loot' && this.onPickupLoot) {
      this.onPickupLoot(f.pickup);
    } else if (f.type === 'trap' && f.onInteract) {
      f.onInteract();
    } else if (f.type === 'window' && this.onWindowToggle) {
      this.onWindowToggle(f.windowObj);
    } else if (f.type === 'door' && this.onDoorToggle) {
      this.onDoorToggle(f.door);
    } else if (f.type === 'lamp' && this.onLampToggle) {
      this.onLampToggle(f.lamp);
    } else if (f.type === 'bed' && this.onBedInteract) {
      this.onBedInteract();
    } else if (f.type === 'generator' && this.onGeneratorInteract) {
      this.onGeneratorInteract(f.generator);
    } else if (f.type === 'radio' && this.onRadioInteract) {
      this.onRadioInteract(f.radio);
    } else if (f.type === 'note' && this.onNoteInteract) {
      this.onNoteInteract(f.noteId, f.noteObj);
    } else if (f.type === 'story_fragment' && this.onStoryFragmentInteract) {
      this.onStoryFragmentInteract(f.fragmentId, f.fragObj);
    } else if (f.type === 'npc' && this.onNpcInteract) {
      this.onNpcInteract(f.npc);
    } else if (f.type === 'well' && this.onWellInteract) {
      this.onWellInteract(f.wellObj || f.well);
    } else if (f.type === 'container' && f.container.searched && this.onContainerSearch) {
      this.onContainerSearch(f.container);
    }
  }

  getHoldProgress() {
    if (this.isHoldingRemove && this.removeHoldTime > 0.02) {
      return clamp(this.removeHoldTime / Math.max(0.1, this.removeHoldDuration), 0, 1);
    }
    if (this.isHoldingInteract && this.interactHoldTime > 0.02) {
      return clamp(this.interactHoldTime / Math.max(0.1, this.interactHoldDuration), 0, 1);
    }
    return 0;
  }

  update(dt, interactables, occluders = []) {
    if (!this.enabled) return;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.85);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 3.2);
    if (this.shoveCooldown > 0) this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
    if (this.secondWindCooldown > 0) this.secondWindCooldown = Math.max(0, this.secondWindCooldown - dt);
    this.yawVel = lerp(this.yawVel, 0, clamp(dt * 9.5, 0, 1));
    this.pitchVel = lerp(this.pitchVel, 0, clamp(dt * 9.5, 0, 1));
    this.breathPhase += dt * (this.health < this.maxHealth * 0.35 ? 3.8 : 1.55);

    // Colapso da camera ao morrer
    if (this.isDead) {
      this.deathAnimProgress = clamp(this.deathAnimProgress + dt * 1.35, 0, 1);
      this.syncCamera(0, dt);
      return;
    }

    // Estado Abatido em Co-op (§7.13): rasteja lento enquanto aguarda socorro de aliado
    if (this.isDowned) {
      this.bleedoutTimer -= dt;
      if (this.bleedoutTimer <= 0) {
        this.isDowned = false;
        this.health = 0;
        this.takeDamage(5, { bypassInvuln: true, instantKill: true, source: 'bleedout' });
        return;
      }
    }

    // Carregamento de golpe corpo-a-corpo pesado (>=0.36s, auto-dispara em 0.90s)
    if (this.meleeCharging && this.isPrimaryMouseDown && !this.inventoryOpen && !this.isDowned) {
      this.meleeChargeTime += dt;
      if (this.meleeChargeTime >= 0.90) {
        this.meleeCharging = false;
        this.meleeChargeTime = 0;
        if (this.onPrimaryCombatAction) {
          this.onPrimaryCombatAction('melee', false, true);
        }
      }
    }

    // Disparo automatico continuo (ex: Submetralhadora 9mm segurando botao esquerdo ou gatilho mobile)
    if (
      this.isPrimaryMouseDown &&
      !this.inventoryOpen &&
      (this.isPointerLocked || this.mobileTouchActive || this.isPrimaryTouchDown) &&
      !this.isDowned
    ) {
      const def = this.equippedItemId ? ITEMS[this.equippedItemId] : null;
      if (def && def.type === 'ranged' && def.autoFire) {
        this.handlePrimaryAction(true);
      }
    }

    // Metabolismo: fome, sede e sangramento ativo
    this.hunger = Math.max(0, this.hunger - CONFIG.HUNGER_DRAIN_RATE * dt);
    this.thirst = Math.max(0, this.thirst - CONFIG.THIRST_DRAIN_RATE * dt);

    if (this.isBleeding) {
      this.takeDamage(CONFIG.BLEED_DRAIN_RATE * dt, {
        bypassInvuln: true,
        silentDot: true,
        source: 'bleed'
      });
    }
    if (this.hunger <= 0.01) {
      this.takeDamage(0.55 * dt, { bypassInvuln: true, silentDot: true, source: 'starvation' });
    }
    if (this.thirst <= 0.01) {
      this.takeDamage(0.85 * dt, { bypassInvuln: true, silentDot: true, source: 'dehydration' });
    }
    if (this.isDead) return;

    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
    }

    const battDrainMult = this.perkModifiers?.batteryDrainMult || 1.0;
    if (this.flashlightOn) {
      this.flashlightBattery = Math.max(
        0,
        this.flashlightBattery - CONFIG.BATTERY_DRAIN_RATE * battDrainMult * dt
      );
      if (this.flashlightBattery <= 0) {
        this.setFlashlight(false);
      } else if (this.flashlightBattery < 14) {
        const lowDip = Math.sin(performance.now() * 0.025) > 0.72 ? 1.4 : 3.4;
        this.flashlight.intensity = lowDip;
      } else {
        this.flashlight.intensity = 4.4;
      }
    }
    if (this.nightVisionOn) {
      this.flashlightBattery = Math.max(
        0,
        this.flashlightBattery - CONFIG.BATTERY_DRAIN_RATE * 0.82 * battDrainMult * dt
      );
      if (this.flashlightBattery <= 0) {
        this.setNightVision(false);
      }
    }

    if (this.inventoryOpen) {
      this.syncCamera(0.06, dt);
      return;
    }

    if (this.wantsCrouch) {
      this.isCrouching = true;
    } else if (this.isCrouching) {
      if (
        this.collision.canStandUp(
          this.position.x,
          this.position.y,
          this.position.z,
          CONFIG.PLAYER_RADIUS,
          CONFIG.PLAYER_STAND_HEIGHT
        )
      ) {
        this.isCrouching = false;
      }
    }

    const targetHeight = this.isCrouching ? CONFIG.PLAYER_CROUCH_HEIGHT : CONFIG.PLAYER_STAND_HEIGHT;
    this.currentHeight = lerp(this.currentHeight, targetHeight, clamp(dt * 11, 0, 1));

    let forwardInput = 0;
    let rightInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightInput += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightInput -= 1;
    if (Math.abs(this.mobileMoveY) > 0.001 || Math.abs(this.mobileMoveX) > 0.001) {
      forwardInput = clamp(forwardInput + this.mobileMoveY, -1, 1);
      rightInput = clamp(rightInput + this.mobileMoveX, -1, 1);
    }

    const moving = Math.abs(forwardInput) > 0.001 || Math.abs(rightInput) > 0.001;
    const shiftHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.mobileSprintActive ||
      this.mobileHoldBreathActive;

    const aimingScope = this.isAimingScope();
    this.scopeProgress = aimingScope
      ? Math.min(1, this.scopeProgress + dt * 9.2)
      : Math.max(0, this.scopeProgress - dt * 10.5);

    if (this.stamina <= 0.5 && this.adrenalineTimer <= 0) this.sprintExhausted = true;
    if (this.stamina >= 16 || this.adrenalineTimer > 0) this.sprintExhausted = false;

    // Quando mirando com o Scope do Rifle, Shift (ou botao AR mobile) prende a respiração!
    this.isHoldingBreath =
      this.scopeProgress >= 0.65 &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileHoldBreathActive) &&
      (this.stamina > 4.0 || this.adrenalineTimer > 0);

    this.isSprinting =
      !aimingScope &&
      this.scopeProgress < 0.2 &&
      moving &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileSprintActive) &&
      !this.isCrouching &&
      !this.sprintExhausted &&
      forwardInput >= 0.15;

    const wellFedMult = (this.hunger > 35 ? 1.0 : 0.65) * (this.thirst > 35 ? 1.0 : 0.60);
    const weightDrainMult = this.isOverweight ? 1.35 : 1.0;

    // Calor reconfortante da Lareira da Cabana (-4.72, 0.68, 3.68): +25% regeneracao de folego!
    const distFireplace = Math.hypot(this.position.x - -4.72, this.position.z - 3.68);
    this.nearFireplace =
      distFireplace < 3.2 &&
      Math.abs(this.position.x) < 5.85 &&
      Math.abs(this.position.z) < 4.85 &&
      this.position.y >= -0.2 &&
      this.position.y < 2.6;
    const fireplaceMult = this.nearFireplace ? 1.25 : 1.0;

    if (this.isSprinting && this.adrenalineTimer <= 0) {
      const drainMult = (this.perkModifiers?.staminaCostMult || 1.0) * weightDrainMult;
      this.stamina = Math.max(0, this.stamina - CONFIG.STAMINA_DRAIN_RATE * drainMult * dt);
    } else if (this.isHoldingBreath && this.adrenalineTimer <= 0) {
      this.stamina = Math.max(0, this.stamina - 6.2 * dt);
    } else {
      const regenBoost = (this.adrenalineTimer > 0 ? 2.2 : wellFedMult) * fireplaceMult;
      this.stamina = Math.min(this.maxStamina, this.stamina + CONFIG.STAMINA_REGEN_RATE * regenBoost * dt);
    }

    let speed = CONFIG.PLAYER_SPEED;
    if (this.isDowned) speed = 0.72;
    else if (this.isCrouching) speed = CONFIG.PLAYER_CROUCH_SPEED;
    else if (this.isSprinting) speed = CONFIG.PLAYER_SPRINT_SPEED;
    if (this.scopeProgress > 0.05) {
      speed *= lerp(1.0, 0.58, this.scopeProgress);
    }

    if (this.isOverweight) speed *= 0.82;
    if (this.adrenalineTimer > 0) speed *= 1.14;
    if (this.perkModifiers?.moveSpeedMult) speed *= this.perkModifiers.moveSpeedMult;

    const prevX = this.position.x;
    const prevZ = this.position.z;

    let totalMoveX = (this.knockVelX + this.tornadoPullX) * dt;
    let totalMoveZ = (this.knockVelZ + this.tornadoPullZ) * dt;
    this.knockVelX = lerp(this.knockVelX, 0, clamp(dt * 9, 0, 1));
    this.knockVelZ = lerp(this.knockVelZ, 0, clamp(dt * 9, 0, 1));
    this.tornadoPullX = lerp(this.tornadoPullX, 0, clamp(dt * 7, 0, 1));
    this.tornadoPullZ = lerp(this.tornadoPullZ, 0, clamp(dt * 7, 0, 1));

    if (moving) {
      const len = Math.hypot(forwardInput, rightInput);
      const nf = forwardInput / len;
      const nr = rightInput / len;
      const analogScale = len < 0.999 ? lerp(0.32, 1.0, clamp(len, 0, 1)) : 1.0;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      totalMoveX += (-sinY * nf + cosY * nr) * speed * analogScale * dt;
      totalMoveZ += (-cosY * nf - sinY * nr) * speed * analogScale * dt;
    }

    if (Math.abs(totalMoveX) > 0.00001 || Math.abs(totalMoveZ) > 0.00001) {
      const steps = 2;
      for (let s = 0; s < steps; s++) {
        this.position.x += totalMoveX / steps;
        this.position.z += totalMoveZ / steps;
        this.collision.resolveHorizontal(
          this.position,
          CONFIG.PLAYER_RADIUS,
          this.position.y,
          this.currentHeight
        );
      }
    }

    const radialDist = Math.hypot(this.position.x, this.position.z);
    if (radialDist > CONFIG.WORLD_RADIUS - 1.5) {
      const clampR = CONFIG.WORLD_RADIUS - 1.5;
      this.position.x = (this.position.x / radialDist) * clampR;
      this.position.z = (this.position.z / radialDist) * clampR;
    }

    if (this.boundaryWarnCooldown > 0) this.boundaryWarnCooldown -= dt;
    if (radialDist > CONFIG.FOG_BOUNDARY_START + 7 && this.boundaryWarnCooldown <= 0) {
      this.boundaryWarnCooldown = 6.5;
      if (this.onBoundaryWarning) this.onBoundaryWarning();
    }

    const supportY = this.collision.getSupportHeight(this.position.x, this.position.z, this.position.y);
    if (this.position.y <= supportY + 0.04 && this.velocityY <= 0.05) {
      const dropHeight = this.fallPeakY - supportY;
      if (dropHeight > 3.15 && this.velocityY < -6.5) {
        const dmg = Math.round((dropHeight - 3.0) * 12);
        this.takeDamage(dmg, { bypassInvuln: true, source: 'fall' });
      }
      if (this.wasAirborne && dropHeight > 0.32) {
        if (this.onPlayerSfx) this.onPlayerSfx('land', dropHeight);
        if (this.onEmitNoise) this.onEmitNoise(this.position, Math.min(14, 5 + dropHeight * 2.5), 'land');
      }
      this.wasAirborne = false;
      this.position.y = lerp(this.position.y, supportY, clamp(dt * 18, 0, 1));
      this.velocityY = 0;
      this.fallPeakY = this.position.y;
    } else {
      this.wasAirborne = true;
      this.fallPeakY = Math.max(this.fallPeakY, this.position.y);
      this.velocityY -= 19.6 * dt;
      const nextY = this.position.y + this.velocityY * dt;
      if (
        this.velocityY > 0 &&
        !this.collision.canStandUp(
          this.position.x,
          nextY,
          this.position.z,
          CONFIG.PLAYER_RADIUS,
          this.currentHeight
        )
      ) {
        this.velocityY = 0;
      } else {
        this.position.y = nextY;
      }
      if (this.position.y < supportY) {
        const dropHeight = this.fallPeakY - supportY;
        if (dropHeight > 3.15) {
          const dmg = Math.round((dropHeight - 3.0) * 12);
          this.takeDamage(dmg, { bypassInvuln: true, source: 'fall' });
        }
        if (dropHeight > 0.32 && this.onPlayerSfx) {
          this.onPlayerSfx('land', dropHeight);
        }
        this.wasAirborne = false;
        this.position.y = supportY;
        this.velocityY = 0;
        this.fallPeakY = supportY;
      }
    }

    const stepDist = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    this.isMoving = stepDist > 0.002;
    this.distanceWalked += stepDist;

    // Emite ruido auditivo de passos para a IA sensorial dos zumbis
    if (stepDist > 0.002 && this.onEmitNoise) {
      this.footstepNoiseTimer -= dt;
      if (this.footstepNoiseTimer <= 0) {
        this.footstepNoiseTimer = this.isSprinting ? 0.28 : 0.45;
        const baseRad = this.isSprinting ? 14.5 : this.isCrouching ? 2.0 : 6.8;
        const radius = baseRad * (this.perkModifiers?.noiseMult || 1.0);
        this.onEmitNoise(this.position, radius, 'footstep');
      }
    }

    const bodyTilt = moving ? -rightInput * 0.026 : 0;
    const turnRoll = clamp(this.yawVel * 0.22, -0.042, 0.042);
    this.roll = lerp(this.roll, bodyTilt + turnRoll, clamp(dt * 8.5, 0, 1));

    if (stepDist > 0.001) {
      const bobFreq = this.isSprinting ? 13.5 : this.isCrouching ? 6.2 : 9.2;
      this.bobTimer += dt * bobFreq;
    } else {
      this.bobTimer += dt * 1.6;
    }

    this.syncCamera(stepDist > 0.001 ? (this.isSprinting ? 1.0 : 0.55) : 0.12, dt);
    this.updateInteractionRaycast(interactables, dt, occluders);
  }

  evaluateFirstPersonPose(dt) {
    // Retorna { px, py, pz, rx, ry, rz, camPitch, camRoll } em relacao a pose base (0.24, -0.22, -0.42)
    const pose = {
      px: 0,
      py: 0,
      pz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      camPitch: 0,
      camRoll: 0
    };

    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
    if (this.useAnimTimer > 0) this.useAnimTimer = Math.max(0, this.useAnimTimer - dt);

    const st = this.animState;
    if (!st.type) {
      this.leftHandGroup.visible = false;
      return pose;
    }

    st.elapsed += dt;
    const p = clamp(st.elapsed / Math.max(0.05, st.duration), 0, 1);
    const smooth = (a, b, v) => {
      const t = clamp((v - a) / Math.max(0.0001, b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };

    const parts = (this.itemMesh && this.itemMesh.userData.animParts) || {};
    this.leftHandGroup.visible = false;

    switch (st.type) {
      case 'equip': {
        const rise = 1 - smooth(0, 1, p);
        const settle = Math.sin(p * Math.PI) * 0.025;
        pose.py = -0.18 * rise + settle;
        pose.pz = 0.06 * rise;
        pose.rx = -0.45 * rise;
        pose.rz = 0.16 * rise;
        break;
      }

      case 'drink': {
        // BEBER AGUA / ENERGETICO: mao esquerda desenrosca a tampa (0..0.24),
        // depois a garrafa/lata sobe em diagonal 3/4 ate a boca (visivel de perfil com rotulo, gargalo e goles!)
        if (p < 0.24) {
          const t = smooth(0, 0.24, p);
          pose.px = lerp(0, -0.12, t);
          pose.py = lerp(0, 0.05, t);
          pose.pz = lerp(0, 0.02, t);
          pose.rx = lerp(0, 0.22, t);
          pose.rz = lerp(0, 0.18, t);

          this.leftHandGroup.visible = true;
          this.leftHandGroup.position.set(
            lerp(-0.34, -0.14, t),
            lerp(-0.14, 0.08, t),
            lerp(0.06, -0.02, t)
          );
          this.leftHandGroup.rotation.set(0.35, -0.35, -0.20 + Math.sin(t * Math.PI * 2) * 0.28);
          if (parts.capMesh && parts.capMesh.userData.baseTransform) {
            parts.capMesh.position.y = parts.capMesh.userData.baseTransform.py + t * 0.028;
          }
        } else if (p < 0.80) {
          const t = smooth(0.24, 0.40, p);
          const gulpPhase = clamp((p - 0.36) / 0.42, 0, 1);
          const gulpOsc = Math.sin(gulpPhase * Math.PI * 6) * (gulpPhase > 0 ? 1 : 0);

          // Inclinacao diagonal 3/4 para a boca: mostra nitidamente o corpo da garrafa, rotulo e bocal inclinado!
          pose.px = lerp(-0.12, -0.155, t);
          pose.py = lerp(0.05, 0.115, t) + gulpOsc * 0.016;
          pose.pz = lerp(0.02, 0.075, t) + gulpOsc * 0.010;
          pose.rx = lerp(0.22, 0.86, t) + gulpOsc * 0.10;
          pose.ry = lerp(0, 0.42, t);
          pose.rz = lerp(0.18, 0.56, t) + gulpOsc * 0.06;
          pose.camPitch = lerp(0, 0.058, t) + gulpOsc * 0.015;

          if (parts.capMesh) parts.capMesh.visible = false;
        } else {
          const t = smooth(0.80, 1.0, p);
          pose.px = lerp(-0.155, 0, t);
          pose.py = lerp(0.115, 0, t);
          pose.pz = lerp(0.075, 0, t);
          pose.rx = lerp(0.86, 0, t);
          pose.ry = lerp(0.42, 0, t);
          pose.rz = lerp(0.56, 0, t);
          pose.camPitch = lerp(0.058, 0, t);
          if (parts.capMesh) parts.capMesh.visible = t > 0.7;
        }
        break;
      }

      case 'eat': {
        // COMER RACAO MRE / ENLATADO: mao esquerda apoia a embalagem, 3 garfadas/mordidas ritmadas ate a boca!
        const lift = p < 0.22 ? smooth(0, 0.22, p) : p > 0.82 ? 1 - smooth(0.82, 1.0, p) : 1;
        const bitePhase = clamp((p - 0.20) / 0.62, 0, 1);
        const bite = Math.max(0, Math.sin(bitePhase * Math.PI * 5));

        pose.px = -0.19 * lift;
        pose.py = 0.08 * lift + bite * 0.075;
        pose.pz = 0.11 * lift + bite * 0.065;
        pose.rx = 0.55 * lift + bite * 0.36;
        pose.ry = -0.24 * lift;
        pose.rz = 0.18 * lift;
        pose.camPitch = -bite * 0.022;

        this.leftHandGroup.visible = lift > 0.05;
        this.leftHandGroup.position.set(-0.25, -0.12 + 0.06 * lift, 0.05);
        this.leftHandGroup.rotation.set(0.28, -0.32, -0.15);
        break;
      }

      case 'pills': {
        // ANALGESICOS: vira frasco na palma esquerda (0..0.48), depois mao esquerda leva os comprimidos rapido ate a boca!
        if (p < 0.48) {
          const t = smooth(0, 0.32, p);
          const shake = Math.sin(p * Math.PI * 10) * 0.018;
          pose.px = -0.14 * t;
          pose.py = 0.05 * t + shake;
          pose.pz = 0.06 * t;
          pose.rz = 1.25 * t;
          pose.rx = 0.25 * t;

          this.leftHandGroup.visible = true;
          this.leftHandGroup.position.set(-0.26, -0.08, -0.02);
          this.leftHandGroup.rotation.set(0.55, -0.20, 0.25);
        } else {
          const t = smooth(0.48, 0.76, p);
          const back = smooth(0.76, 1.0, p);
          const toss = t * (1 - back);
          pose.px = lerp(-0.14, 0, smooth(0.48, 1.0, p));
          pose.rz = lerp(1.25, 0, smooth(0.48, 1.0, p));

          this.leftHandGroup.visible = back < 0.95;
          this.leftHandGroup.position.set(-0.22, -0.08 + toss * 0.22, -0.02 + toss * 0.20);
          this.leftHandGroup.rotation.set(0.55 + toss * 0.85, -0.20, 0.15);
          pose.camPitch = toss * 0.075;
        }
        break;
      }

      case 'bandage_wrap': {
        // ATADURA / KIT MEDICO: antebraco esquerdo estendido horizontalmente no centro; mao direita gira 2.5 voltas!
        const enter = p < 0.16 ? smooth(0, 0.16, p) : p > 0.86 ? 1 - smooth(0.86, 1.0, p) : 1;
        const wrapPhase = clamp((p - 0.14) / 0.72, 0, 1);
        const angle = wrapPhase * Math.PI * 5.0; // 2.5 voltas completas!

        this.leftHandGroup.visible = enter > 0.04;
        this.leftHandGroup.position.set(-0.24, 0.04 * enter, -0.08 * enter);
        this.leftHandGroup.rotation.set(0.18, -0.88 * enter, -0.32);

        pose.px = -0.17 * enter + Math.cos(angle) * 0.062 * enter;
        pose.py = 0.06 * enter + Math.sin(angle) * 0.068 * enter;
        pose.pz = -0.04 * enter + Math.cos(angle) * 0.042 * enter;
        pose.rx = 0.42 * enter + Math.sin(angle) * 0.35;
        pose.rz = 0.38 * enter + Math.cos(angle) * 0.42;
        pose.camPitch = -0.032 * enter;
        break;
      }

      case 'inject': {
        // SERINGA DE ADRENALINA: ergue, inverte agulha para baixo, crava na coxa/peito e empurra o embolo!
        if (p < 0.30) {
          const t = smooth(0, 0.30, p);
          pose.px = -0.15 * t;
          pose.py = 0.10 * t;
          pose.pz = 0.06 * t;
          pose.rx = -0.35 * t;
          pose.rz = 0.95 * t;
        } else if (p < 0.56) {
          const t = smooth(0.30, 0.50, p);
          pose.px = lerp(-0.15, -0.20, t);
          pose.py = lerp(0.10, -0.15, t);
          pose.pz = lerp(0.06, 0.16, t);
          pose.rx = lerp(-0.35, -1.25, t);
          pose.rz = lerp(0.95, 2.55, t);
          pose.camPitch = -0.048 * t;
          pose.camRoll = 0.025 * t;
          if (parts.plungerGroup && parts.plungerGroup.userData.baseTransform) {
            parts.plungerGroup.position.y = parts.plungerGroup.userData.baseTransform.py - t * 0.020;
          }
        } else if (p < 0.78) {
          const t = smooth(0.56, 0.76, p);
          pose.px = -0.20;
          pose.py = -0.15;
          pose.pz = 0.16;
          pose.rx = -1.25;
          pose.rz = 2.55;
          pose.camPitch = -0.048 + t * 0.065;
          if (parts.plungerGroup && parts.plungerGroup.userData.baseTransform) {
            parts.plungerGroup.position.y = parts.plungerGroup.userData.baseTransform.py - (0.020 + t * 0.032);
          }
        } else {
          const t = smooth(0.78, 1.0, p);
          pose.px = lerp(-0.20, 0, t);
          pose.py = lerp(-0.15, 0, t);
          pose.pz = lerp(0.16, 0, t);
          pose.rx = lerp(-1.25, 0, t);
          pose.rz = lerp(2.55, 0, t);
          pose.camPitch = lerp(0.017, 0, t);
        }
        break;
      }

      case 'battery_swap': {
        // TROCA DE PILHA DA LANTERNA/BODYCAM: leva a bateria ate o canto superior esquerdo do peito e encaixa com clique!
        const snap = p > 0.45 && p < 0.62 ? Math.sin(((p - 0.45) / 0.17) * Math.PI) : 0;
        const env = p < 0.42 ? smooth(0, 0.42, p) : p > 0.68 ? 1 - smooth(0.68, 1.0, p) : 1;
        pose.px = -0.29 * env;
        pose.py = 0.16 * env;
        pose.pz = 0.18 * env - snap * 0.045;
        pose.rx = 0.68 * env;
        pose.ry = -0.45 * env;
        pose.camRoll = -0.022 * snap;
        break;
      }

      case 'hammer_blow': {
        // MARTELADA COM FORCA FISICA REAL:
        // Fase 1 (0..0.32): ergue o martelo bem alto e inclinado para tras sobre o ombro direito
        // Fase 2 (0.32..0.48): chicoteada explosiva cravando a cabeca de aco bem na zona central de impacto!
        // Fase 3 (0.48..0.68): impacto seco + ricochete muscular + punch na camera
        // Fase 4 (0.68..1.0): retorno pesado
        if (p < 0.32) {
          const t = smooth(0, 0.32, p);
          pose.px = 0.085 * t;
          pose.py = 0.195 * t;
          pose.pz = 0.11 * t;
          pose.rx = 0.78 * t;
          pose.ry = -0.28 * t;
          pose.rz = -0.52 * t;
          pose.camPitch = 0.032 * t;
          pose.camRoll = 0.022 * t;
        } else if (p < 0.48) {
          const t = smooth(0.32, 0.48, p);
          pose.px = lerp(0.085, -0.165, t);
          pose.py = lerp(0.195, 0.015, t);
          pose.pz = lerp(0.11, -0.24, t);
          pose.rx = lerp(0.78, -0.82, t);
          pose.ry = lerp(-0.28, 0.38, t);
          pose.rz = lerp(-0.52, 0.62, t);
          pose.camPitch = lerp(0.032, -0.048, t);
          pose.camRoll = lerp(0.022, -0.028, t);
        } else if (p < 0.68) {
          const t = smooth(0.48, 0.68, p);
          const vib = Math.sin(t * Math.PI * 3) * 0.018 * (1 - t);
          pose.px = lerp(-0.165, -0.105, t);
          pose.py = lerp(0.015, -0.035, t) + vib;
          pose.pz = lerp(-0.24, -0.15, t) + t * 0.03;
          pose.rx = lerp(-0.82, -0.52, t);
          pose.ry = lerp(0.38, 0.20, t);
          pose.rz = lerp(0.62, 0.32, t);
          pose.camPitch = lerp(-0.048, -0.012, t);
          pose.camRoll = lerp(-0.028, -0.008, t);
        } else {
          const t = smooth(0.68, 1.0, p);
          pose.px = lerp(-0.105, 0, t);
          pose.py = lerp(-0.035, 0, t);
          pose.pz = lerp(-0.12, 0, t);
          pose.rx = lerp(-0.52, 0, t);
          pose.ry = lerp(0.20, 0, t);
          pose.rz = lerp(0.32, 0, t);
          pose.camPitch = lerp(-0.012, 0, t);
        }
        break;
      }

      case 'plank_nail': {
        // PREGAR TABUA NA BARRICADA: posiciona tabua horizontalmente com as duas maos e da 2 impactos firmes!
        const env = p < 0.22 ? smooth(0, 0.22, p) : p > 0.80 ? 1 - smooth(0.80, 1.0, p) : 1;
        const tap = p > 0.24 && p < 0.78 ? Math.abs(Math.sin(((p - 0.24) / 0.54) * Math.PI * 2)) : 0;
        pose.px = -0.16 * env;
        pose.py = 0.06 * env;
        pose.pz = -0.12 * env - tap * 0.065;
        pose.rx = 0.35 * env;
        pose.rz = -0.52 * env;
        pose.camPitch = -tap * 0.024;

        this.leftHandGroup.visible = env > 0.05;
        this.leftHandGroup.position.set(-0.28, -0.04 * env, -0.10 * env - tap * 0.05);
        this.leftHandGroup.rotation.set(0.22, -0.35, -0.10);
        break;
      }

      case 'axe_cleave': {
        // MACHADO DE INCENDIO BIMANUAL: golpe diagonal pesado da direita-alta para esquerda-baixa!
        this.leftHandGroup.visible = true;
        if (p < 0.34) {
          const t = smooth(0, 0.34, p);
          pose.px = 0.13 * t;
          pose.py = 0.18 * t;
          pose.pz = 0.12 * t;
          pose.rx = 0.64 * t;
          pose.ry = -0.35 * t;
          pose.rz = -0.65 * t;
          pose.camPitch = 0.032 * t;
          pose.camRoll = 0.030 * t;
        } else if (p < 0.52) {
          const t = smooth(0.34, 0.52, p);
          pose.px = lerp(0.13, -0.26, t);
          pose.py = lerp(0.18, -0.14, t);
          pose.pz = lerp(0.12, -0.22, t);
          pose.rx = lerp(0.64, -1.18, t);
          pose.ry = lerp(-0.35, 0.76, t);
          pose.rz = lerp(-0.65, 0.58, t);
          pose.camPitch = lerp(0.032, -0.052, t);
          pose.camRoll = lerp(0.030, -0.038, t);
        } else {
          const t = smooth(0.52, 1.0, p);
          pose.px = lerp(-0.26, 0, t);
          pose.py = lerp(-0.14, 0, t);
          pose.pz = lerp(-0.22, 0, t);
          pose.rx = lerp(-1.18, 0, t);
          pose.ry = lerp(0.76, 0, t);
          pose.rz = lerp(0.58, 0, t);
          pose.camPitch = lerp(-0.052, 0, t);
          pose.camRoll = lerp(-0.038, 0, t);
        }
        this.leftHandGroup.position.set(pose.px - 0.06, pose.py - 0.14, pose.pz + 0.08);
        this.leftHandGroup.rotation.set(pose.rx * 0.7, pose.ry * 0.7, pose.rz * 0.7);
        break;
      }

      case 'crowbar_swing': {
        // PE-DE-CABRA (COMBATE): varredura horizontal de ferro da esquerda para a direita!
        if (p < 0.28) {
          const t = smooth(0, 0.28, p);
          pose.px = -0.22 * t;
          pose.py = 0.07 * t;
          pose.pz = 0.08 * t;
          pose.rx = 0.35 * t;
          pose.ry = 0.72 * t;
          pose.rz = 0.52 * t;
        } else if (p < 0.48) {
          const t = smooth(0.28, 0.48, p);
          pose.px = lerp(-0.22, 0.14, t);
          pose.py = lerp(0.07, -0.07, t);
          pose.pz = lerp(0.08, -0.22, t);
          pose.rx = lerp(0.35, -0.86, t);
          pose.ry = lerp(0.72, -0.84, t);
          pose.rz = lerp(0.52, -0.44, t);
          pose.camRoll = lerp(0.018, -0.030, t);
        } else {
          const t = smooth(0.48, 1.0, p);
          pose.px = lerp(0.14, 0, t);
          pose.py = lerp(-0.07, 0, t);
          pose.pz = lerp(-0.22, 0, t);
          pose.rx = lerp(-0.86, 0, t);
          pose.ry = lerp(-0.84, 0, t);
          pose.rz = lerp(-0.44, 0, t);
          pose.camRoll = lerp(-0.030, 0, t);
        }
        break;
      }

      case 'crowbar_pry': {
        // PE-DE-CABRA (ALAVANCA ARRANCANDO TABUA): encaixa unha curva na fresta e puxa com torque!
        this.leftHandGroup.visible = p < 0.85;
        if (p < 0.28) {
          const t = smooth(0, 0.28, p);
          pose.px = -0.08 * t;
          pose.pz = -0.20 * t;
          pose.rx = -0.52 * t;
        } else if (p < 0.74) {
          const t = smooth(0.28, 0.74, p);
          const strain = Math.sin(t * Math.PI * 8) * 0.008;
          pose.px = -0.08 + strain;
          pose.py = 0.09 * t;
          pose.pz = lerp(-0.20, 0.12, t);
          pose.rx = lerp(-0.52, 0.88, t);
          pose.camPitch = 0.038 * t;
        } else {
          const t = smooth(0.74, 1.0, p);
          pose.px = lerp(-0.08, 0, t);
          pose.py = lerp(0.09, 0, t);
          pose.pz = lerp(0.12, 0, t);
          pose.rx = lerp(0.88, 0, t);
          pose.camPitch = lerp(0.038, 0, t);
        }
        this.leftHandGroup.position.set(-0.14, -0.06 + pose.py * 0.7, pose.pz + 0.04);
        break;
      }

      case 'knife_slash': {
        // FACA DE COMBATE: alterna corte diagonal relampago e estocada frontal letal!
        if (st.slashAlt === 0) {
          const slash = Math.sin(p * Math.PI);
          const sweep = smooth(0.12, 0.58, p);
          pose.px = lerp(0.08, -0.24, sweep) * (1 - smooth(0.65, 1.0, p));
          pose.py = (0.06 - sweep * 0.14) * slash;
          pose.pz = -0.20 * slash;
          pose.rx = -0.68 * slash;
          pose.ry = lerp(-0.45, 0.85, sweep) * slash;
          pose.rz = 0.58 * slash;
        } else {
          // Estocada reta (thrust)
          const thrust = p < 0.35 ? smooth(0, 0.35, p) : 1 - smooth(0.35, 1.0, p);
          pose.px = -0.06 * thrust;
          pose.py = -0.02 * thrust;
          pose.pz = -0.28 * thrust;
          pose.rx = -0.95 * thrust;
          pose.camPitch = -0.018 * thrust;
        }
        break;
      }

      case 'punch': {
        this.leftHandGroup.visible = true;
        const jab = p < 0.36 ? smooth(0, 0.36, p) : 1 - smooth(0.36, 1.0, p);
        this.leftHandGroup.position.set(-0.18 + jab * 0.08, -0.05 + jab * 0.06, 0.04 - jab * 0.30);
        this.leftHandGroup.rotation.set(-0.45 * jab, -0.25, 0);
        pose.camPitch = -0.020 * jab;
        break;
      }

      case 'pistol_fire': {
        // DISPARO PISTOLA 9MM: coice seco para tras/cima + ferrolho slideGroup recua abrindo a camara!
        const kick = p < 0.24 ? smooth(0, 0.24, p) : 1 - smooth(0.24, 1.0, p);
        pose.py = 0.026 * kick;
        pose.pz = 0.068 * kick;
        pose.rx = 0.34 * kick;
        pose.rz = -0.04 * kick;
        pose.camPitch = 0.024 * kick;

        if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
          const blowback = p < 0.38 ? smooth(0, 0.18, p) : 1 - smooth(0.38, 0.82, p);
          parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + blowback * 0.048;
        }
        break;
      }

      case 'pistol_reload': {
        // RECARGA PISTOLA 9MM: inclina arma, ejeta carregador, mao esquerda insere novo e puxa ferrolho!
        const tilt = p < 0.15 ? smooth(0, 0.15, p) : p > 0.86 ? 1 - smooth(0.86, 1.0, p) : 1;
        pose.px = -0.08 * tilt;
        pose.py = 0.04 * tilt;
        pose.rx = 0.22 * tilt;
        pose.rz = 0.48 * tilt;

        if (parts.magGroup && parts.magGroup.userData.baseTransform) {
          const baseY = parts.magGroup.userData.baseTransform.py;
          const baseZ = parts.magGroup.userData.baseTransform.pz;
          if (p > 0.14 && p < 0.38) {
            const drop = smooth(0.14, 0.36, p);
            parts.magGroup.position.y = baseY - drop * 0.19;
            parts.magGroup.position.z = baseZ + drop * 0.04;
          } else if (p >= 0.38 && p < 0.64) {
            const ins = 1 - smooth(0.40, 0.62, p);
            parts.magGroup.position.y = baseY - ins * 0.19;
            parts.magGroup.position.z = baseZ + ins * 0.04;
          }
        }

        if (p >= 0.36 && p < 0.88) {
          this.leftHandGroup.visible = true;
          if (p < 0.66) {
            const ins = smooth(0.38, 0.62, p);
            this.leftHandGroup.position.set(-0.11, lerp(-0.18, 0.02, ins), -0.02);
            this.leftHandGroup.rotation.set(0.35, -0.25, 0.20);
            if (p > 0.60 && p < 0.66) pose.py += 0.022;
          } else {
            // Puxa o ferrolho superior no final!
            const rack = p < 0.77 ? smooth(0.66, 0.77, p) : 1 - smooth(0.77, 0.88, p);
            this.leftHandGroup.position.set(-0.09, 0.11, -0.06 + rack * 0.055);
            this.leftHandGroup.rotation.set(0.15, -0.45, -0.35);
            if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
              parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + rack * 0.050;
            }
          }
        }
        break;
      }

      case 'smg_fire': {
        const kick = Math.sin(p * Math.PI);
        pose.py = 0.014 * kick;
        pose.pz = 0.048 * kick;
        pose.rx = 0.16 * kick;
        pose.ry = (Math.random() - 0.5) * 0.025 * kick;
        pose.camPitch = 0.012 * kick;
        if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
          parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + kick * 0.042;
        }
        break;
      }

      case 'smg_reload': {
        const tilt = p < 0.15 ? smooth(0, 0.15, p) : p > 0.86 ? 1 - smooth(0.86, 1.0, p) : 1;
        pose.px = -0.07 * tilt;
        pose.py = 0.03 * tilt;
        pose.rx = 0.18 * tilt;
        pose.rz = 0.42 * tilt;

        this.leftHandGroup.visible = p > 0.14 && p < 0.88;
        if (parts.magGroup && parts.magGroup.userData.baseTransform) {
          const baseY = parts.magGroup.userData.baseTransform.py;
          if (p > 0.16 && p < 0.40) {
            const drop = smooth(0.16, 0.38, p);
            parts.magGroup.position.y = baseY - drop * 0.20;
            this.leftHandGroup.position.set(-0.12, -0.08 - drop * 0.16, -0.08);
          } else if (p >= 0.40 && p < 0.66) {
            const ins = smooth(0.42, 0.64, p);
            parts.magGroup.position.y = baseY - (1 - ins) * 0.20;
            this.leftHandGroup.position.set(-0.12, lerp(-0.24, -0.08, ins), -0.08);
          } else if (p >= 0.66 && p < 0.88) {
            const slap = p < 0.77 ? smooth(0.66, 0.77, p) : 1 - smooth(0.77, 0.88, p);
            this.leftHandGroup.position.set(-0.12, 0.04, -0.14 + slap * 0.06);
            if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
              parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + slap * 0.048;
            }
          }
        }
        break;
      }

      case 'shotgun_fire': {
        // CALIBRE 12: Coice pesado no ombro (0..0.34) + mao esquerda bombeando o guarda-mao pumpGroup (0.36..0.88)!
        if (p < 0.36) {
          const kick = p < 0.16 ? smooth(0, 0.16, p) : 1 - smooth(0.16, 0.36, p);
          pose.py = 0.042 * kick;
          pose.pz = 0.115 * kick;
          pose.rx = 0.42 * kick;
          pose.camPitch = 0.048 * kick;
          pose.camRoll = -0.018 * kick;
        } else {
          const pump = p < 0.62 ? smooth(0.38, 0.60, p) : 1 - smooth(0.62, 0.86, p);
          pose.py = 0.025 * pump;
          pose.rx = 0.12 * pump;
          pose.rz = 0.18 * pump;

          this.leftHandGroup.visible = p < 0.92;
          this.leftHandGroup.position.set(-0.08, -0.02, -0.22 + pump * 0.095);
          this.leftHandGroup.rotation.set(0.18, -0.22, 0.15);

          if (parts.pumpGroup && parts.pumpGroup.userData.baseTransform) {
            parts.pumpGroup.position.z = parts.pumpGroup.userData.baseTransform.pz + pump * 0.095;
          }
          if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
            parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + pump * 0.052;
          }
        }
        break;
      }

      case 'shotgun_reload': {
        // RECARGA CALIBRE 12: vira espingarda, mao esquerda insere cartuchos por baixo e bombeia no final!
        const tilt = p < 0.14 ? smooth(0, 0.14, p) : p > 0.88 ? 1 - smooth(0.88, 1.0, p) : 1;
        pose.px = -0.08 * tilt;
        pose.py = 0.05 * tilt;
        pose.rx = 0.24 * tilt;
        pose.rz = 0.56 * tilt;

        this.leftHandGroup.visible = p > 0.12 && p < 0.92;
        if (p < 0.72) {
          const shellPush = Math.abs(Math.sin(((p - 0.14) / 0.56) * Math.PI * 3));
          this.leftHandGroup.position.set(-0.12, -0.14 + shellPush * 0.11, 0.02);
          this.leftHandGroup.rotation.set(0.42, -0.25, 0.25);
          pose.py += shellPush * 0.015;
        } else {
          const pump = p < 0.82 ? smooth(0.72, 0.81, p) : 1 - smooth(0.82, 0.91, p);
          this.leftHandGroup.position.set(-0.08, -0.01, -0.22 + pump * 0.095);
          if (parts.pumpGroup && parts.pumpGroup.userData.baseTransform) {
            parts.pumpGroup.position.z = parts.pumpGroup.userData.baseTransform.pz + pump * 0.095;
          }
        }
        break;
      }

      case 'rifle_fire': {
        // RIFLE .308: Coice forte + ciclo manual do ferrolho giratorio (bolt-action)!
        if (p < 0.34) {
          const kick = p < 0.14 ? smooth(0, 0.14, p) : 1 - smooth(0.14, 0.34, p);
          pose.py = 0.045 * kick;
          pose.pz = 0.125 * kick;
          pose.rx = 0.46 * kick;
          pose.camPitch = 0.052 * kick;
        } else {
          const cycle = clamp((p - 0.36) / 0.54, 0, 1);
          const lift = cycle < 0.25 ? smooth(0, 0.25, cycle) : cycle > 0.75 ? 1 - smooth(0.75, 1.0, cycle) : 1;
          const pull = cycle > 0.22 && cycle < 0.78 ? Math.sin(((cycle - 0.22) / 0.56) * Math.PI) : 0;

          pose.rz = 0.24 * lift;
          pose.py = 0.02 * lift;
          if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
            parts.slideGroup.rotation.z = parts.slideGroup.userData.baseTransform.rz + lift * 0.95;
            parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + pull * 0.082;
          }
        }
        break;
      }

      case 'rifle_reload': {
        const tilt = p < 0.14 ? smooth(0, 0.14, p) : p > 0.88 ? 1 - smooth(0.88, 1.0, p) : 1;
        pose.px = -0.07 * tilt;
        pose.py = 0.05 * tilt;
        pose.rz = 0.38 * tilt;
        pose.rx = 0.18 * tilt;

        if (parts.slideGroup && parts.slideGroup.userData.baseTransform) {
          parts.slideGroup.rotation.z = parts.slideGroup.userData.baseTransform.rz + tilt * 0.95;
          parts.slideGroup.position.z = parts.slideGroup.userData.baseTransform.pz + tilt * 0.082;
        }

        this.leftHandGroup.visible = p > 0.20 && p < 0.82;
        const roundPush = Math.abs(Math.sin(((p - 0.22) / 0.56) * Math.PI * 3));
        this.leftHandGroup.position.set(-0.08, 0.06 - (1 - roundPush) * 0.10, 0.05);
        this.leftHandGroup.rotation.set(-0.25, -0.35, -0.15);
        break;
      }

      case 'trap_place': {
        // ARMAR ARMADILHA NO CHAO: ambas as maos abaixam a armadilha para a frente/baixo!
        const down = p < 0.55 ? smooth(0, 0.52, p) : 1 - smooth(0.55, 1.0, p);
        pose.px = -0.16 * down;
        pose.py = -0.20 * down;
        pose.pz = -0.16 * down;
        pose.rx = -0.52 * down;
        pose.camPitch = -0.065 * down;

        this.leftHandGroup.visible = down > 0.05;
        this.leftHandGroup.position.set(-0.26, -0.20 * down, -0.12 * down);
        this.leftHandGroup.rotation.set(-0.35 * down, -0.25, 0);
        break;
      }

      case 'shove': {
        // EMPURRAO TATICO [V]: braco esquerdo projeta-se forte para frente afastando zumbis!
        const thrust = p < 0.34 ? smooth(0, 0.34, p) : 1 - smooth(0.34, 1.0, p);
        pose.px = 0.08 * thrust;
        pose.py = -0.06 * thrust;
        pose.rz = -0.22 * thrust;
        pose.camPitch = -0.032 * thrust;
        pose.camRoll = -0.042 * thrust;

        this.leftHandGroup.visible = thrust > 0.02;
        this.leftHandGroup.position.set(
          lerp(-0.34, -0.10, thrust),
          lerp(-0.18, -0.02, thrust),
          lerp(0.08, -0.34, thrust)
        );
        this.leftHandGroup.rotation.set(0.35 * thrust, 0.12, -0.18);
        break;
      }

      default:
        break;
    }

    if (p >= 1) {
      this.resetSubPartTransforms();
      this.leftHandGroup.visible = false;
      st.type = null;
      st.retainItemId = null;
      if (this.pendingEquipItemId !== undefined) {
        const nextId = this.pendingEquipItemId;
        this.pendingEquipItemId = undefined;
        this.buildDisplayedViewmodel(nextId, Boolean(nextId));
      } else if (this.displayedItemId !== this.equippedItemId) {
        this.buildDisplayedViewmodel(this.equippedItemId, Boolean(this.equippedItemId));
      }
    }

    return pose;
  }

  syncCamera(bobIntensity, dt = 0.016) {
    const useBob = this.settings.headBob !== false;
    // Fisica de camera peitoral (Bodycam harness): passada assimetrica + balanco lateral + respiracao pesada em HP baixo
    const lowHpRatio = clamp(1 - this.health / Math.max(1, this.maxHealth * 0.4), 0, 1);
    const breathY = useBob ? Math.sin(this.breathPhase) * (0.004 + lowHpRatio * 0.014) : 0;
    const breathRoll = useBob ? Math.cos(this.breathPhase * 0.5) * (0.002 + lowHpRatio * 0.012) : 0;
    const bobY = useBob ? (Math.sin(this.bobTimer) * 0.048 - Math.abs(Math.cos(this.bobTimer)) * 0.012) * bobIntensity + breathY : 0;
    const bobX = useBob ? Math.cos(this.bobTimer * 0.5) * 0.028 * bobIntensity : 0;
    const stepRoll = useBob ? Math.sin(this.bobTimer * 0.5) * 0.016 * bobIntensity : 0;

    const pose = this.evaluateFirstPersonPose(dt);
    this.animCameraPitch = lerp(this.animCameraPitch, pose.camPitch, clamp(dt * 18, 0, 1));
    this.animCameraRoll = lerp(this.animCameraRoll, pose.camRoll, clamp(dt * 18, 0, 1));

    const shakeX = this.screenShake > 0.001 ? (Math.random() - 0.5) * 0.036 * this.screenShake : 0;
    const shakeY = this.screenShake > 0.001 ? (Math.random() - 0.5) * 0.036 * this.screenShake : 0;

    let eyeY = this.position.y + (this.currentHeight - CONFIG.PLAYER_EYE_OFFSET) + bobY + shakeY;
    let deathRoll = 0;
    let deathPitch = 0;
    // Oscilacao respiratoria realista da Luneta (reduzida ao agachar e quase nula segurando Shift!)
    if (this.scopeProgress > 0.01) {
      const swayRate = this.isHoldingBreath ? 0.55 : this.isMoving ? 2.4 : 1.35;
      this.scopeSwayPhase += dt * swayRate;
      const baseAmp = this.isHoldingBreath
        ? 0.00035
        : (this.isCrouching ? 0.0017 : 0.0031) * (this.isMoving ? 1.85 : 1.0);
      this.scopeSwayYaw = Math.sin(this.scopeSwayPhase) * baseAmp * this.scopeProgress;
      this.scopeSwayPitch = Math.sin(this.scopeSwayPhase * 2.0) * baseAmp * 0.72 * this.scopeProgress;
    } else {
      this.scopeSwayYaw = 0;
      this.scopeSwayPitch = 0;
    }

    const bobDamp = 1 - this.scopeProgress * 0.88;
    const effBob = bobIntensity * bobDamp;
    const breathYScoped = breathY * bobDamp;
    const breathRollScoped = breathRoll * bobDamp;
    const bobYScoped = useBob
      ? (Math.sin(this.bobTimer) * 0.048 - Math.abs(Math.cos(this.bobTimer)) * 0.012) * effBob + breathYScoped
      : 0;
    const bobXScoped = useBob ? Math.cos(this.bobTimer * 0.5) * 0.028 * effBob : 0;
    const stepRollScoped = useBob ? Math.sin(this.bobTimer * 0.5) * 0.016 * effBob : 0;

    // Interpola suavemente o FOV optico da camera quando mirando com a luneta do Rifle .308
    const baseFov = this.settings.fov || 76;
    const scopedFov = clamp(baseFov / Math.max(1.5, this.scopeZoomLevel), 11, 36);
    const targetFov = this.scopeProgress > 0.001 ? lerp(baseFov, scopedFov, this.scopeProgress) : baseFov;
    if (Math.abs((this.camera.fov || 76) - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      if (typeof this.camera.updateProjectionMatrix === 'function') {
        this.camera.updateProjectionMatrix();
      }
      this.lastAppliedCameraFov = targetFov;
    }

    eyeY = this.position.y + (this.currentHeight - CONFIG.PLAYER_EYE_OFFSET) + bobYScoped + shakeY;
    if (this.isDead) {
      const d = this.deathAnimProgress * this.deathAnimProgress;
      eyeY = lerp(eyeY, this.position.y + 0.24, d);
      deathRoll = 1.18 * d;
      deathPitch = -0.32 * d;
    } else if (this.isDowned) {
      eyeY = lerp(eyeY, this.position.y + 0.42, 0.85);
      deathRoll = 0.28;
      deathPitch = -0.10;
    }

    this.camera.position.set(this.position.x + bobXScoped + shakeX, eyeY, this.position.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + this.scopeSwayYaw;
    this.camera.rotation.x = clamp(
      this.pitch + this.animCameraPitch + deathPitch + this.scopeSwayPitch,
      -1.52,
      1.52
    );
    this.camera.rotation.z =
      (this.roll + stepRollScoped + breathRollScoped + this.animCameraRoll) * bobDamp +
      deathRoll +
      this.tornadoCameraRoll;
    this.tornadoCameraRoll = lerp(this.tornadoCameraRoll, 0, clamp(dt * 6, 0, 1));

    if (this.holderGroup) {
      const hideForScope = this.scopeProgress >= 0.74 && this.equippedItemId === 'hunting_rifle';
      this.holderGroup.visible = !this.isDead && !this.isDowned && !hideForScope;
      const swayX = clamp(-this.yawVel * 0.09, -0.035, 0.035) * bobDamp;
      const swayY = clamp(this.pitchVel * 0.08, -0.03, 0.03) * bobDamp;
      const chargeAmt = this.meleeCharging ? clamp(this.meleeChargeTime / 0.42, 0, 1) : 0;
      const chargeTremor = chargeAmt >= 0.85 ? (Math.random() - 0.5) * 0.006 : 0;
      this.holderGroup.position.set(
        pose.px + swayX + chargeAmt * 0.045 + chargeTremor + Math.cos(this.bobTimer * 0.5) * 0.012 * effBob,
        pose.py + swayY + chargeAmt * 0.068 + Math.sin(this.bobTimer) * 0.014 * effBob,
        pose.pz + chargeAmt * 0.055
      );
      this.holderGroup.rotation.set(
        pose.rx + swayY * 1.4 + chargeAmt * 0.36,
        pose.ry + swayX * 1.8 - chargeAmt * 0.22,
        pose.rz - swayX * 1.2 - chargeAmt * 0.18
      );
    }

    if (this.scopeProgress > 0.001 && this.equippedItemId === 'hunting_rifle') {
      const sp = clamp(this.scopeProgress / 0.74, 0, 1);
      this.viewmodelAnchor.position.set(
        lerp(0.24, 0.032, sp),
        lerp(-0.22, -0.072, sp),
        lerp(-0.42, -0.21, sp)
      );
      this.viewmodelAnchor.rotation.set(lerp(0, -0.02, sp), lerp(0, -0.10, sp), lerp(0, 0.02, sp));
    } else {
      this.viewmodelAnchor.position.set(0.24, -0.22, -0.42);
      this.viewmodelAnchor.rotation.set(0, 0, 0);
    }

    const camForward = this._camForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.flashDir.lerp(camForward, clamp(dt * (this.scopeProgress > 0.4 ? 24 : 13), 0, 1)).normalize();

    this.flashlight.position.set(
      this.camera.position.x,
      this.camera.position.y - 0.14,
      this.camera.position.z
    );
    this.flashlight.distance = this.scopeProgress > 0.5 ? 58 : 34;
    this.flashlightTarget.position.copy(this.flashlight.position).addScaledVector(this.flashDir, 8);
    if (this.irLight) {
      this.irLight.distance = this.scopeProgress > 0.5 ? 54 : 30;
      this.irLight.position.copy(this.camera.position).addScaledVector(this.flashDir, 0.35);
    }
  }
}
