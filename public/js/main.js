import * as THREE from 'three';
import { CONFIG, loadSettings } from './config.js?v=0.3.0';
import { SeededRNG, createPS2TextureLibrary, CollisionSystem } from './utils.js?v=0.3.0';
import { ITEMS } from './items.js?v=0.3.0';
import { InventorySystem } from './inventory.js?v=0.3.0';
import { LootManager } from './loot.js?v=0.3.0';
import { CabinWorld } from './world.js?v=0.3.0';
import { ForestEnvironment } from './environment.js?v=0.3.0';
import { PlayerController } from './player.js?v=0.3.0';
import { ZombieManager } from './zombies.js?v=0.3.0';
import { CombatSystem } from './combat.js?v=0.3.0';
import { UIManager } from './ui.js?v=0.3.0';

class ZombieSurvivalGame {
  constructor() {
    this.settings = loadSettings();
    this.canvas = document.getElementById('game-canvas');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;

    this.textures = createPS2TextureLibrary();
    this.scene = null;
    this.camera = null;
    this.collision = null;
    this.cabin = null;
    this.environment = null;
    this.loot = null;
    this.player = null;
    this.zombies = null;
    this.combat = null;

    this.inventory = new InventorySystem();
    this.inventory.onChange = () => this.onInventoryChanged();

    this.state = 'MENU';
    this.menuOrbitAngle = 0.65;
    this.lastFrameTime = performance.now();
    this.fpsSmooth = 60;
    this.wasLockedDuringPlay = false;

    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.deathModalScheduled = false;

    this.ui = new UIManager(this.settings, {
      onStartSolo: () => this.startSoloGame(),
      onRetryRun: () => this.startSoloGame(),
      onResume: () => this.resumeGame(),
      onSkipDay: () => this.trySkipDay(),
      onQuitToMenu: () => this.quitToMenu(),
      onContinueEndless: () => this.continueEndless(),
      onSettingsChanged: () => this.applyRuntimeSettings(),
      onCloseInventory: () => this.closeInventory(),
      onInvUseSlot: (zone, idx) => this.useInventorySlot(zone, idx),
      onInvTransferSlot: (zone, idx) => {
        this.inventory.quickTransfer(zone, idx);
      },
      onInvSplitSlot: (zone, idx) => {
        this.inventory.splitSlot(zone, idx);
      },
      onInvDropSlot: (zone, idx) => this.dropInventorySlot(zone, idx, false)
    });

    this.buildWorldSession();
    this.applyRuntimeSettings();
    this.bindGlobalKeys();

    window.addEventListener('resize', () => this.handleResize());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked && this.state === 'PLAYING' && !this.player.inventoryOpen && !this.player.isDead) {
        this.wasLockedDuringPlay = true;
      } else if (
        !locked &&
        this.wasLockedDuringPlay &&
        this.state === 'PLAYING' &&
        !this.player.inventoryOpen &&
        !this.player.isDead
      ) {
        this.wasLockedDuringPlay = false;
        this.pauseGame();
      }
    });

    window.__GAME__ = this;
    requestAnimationFrame((t) => this.loop(t));
  }

  getPreset() {
    return CONFIG.GRAPHICS_PRESETS[this.settings.preset] || CONFIG.GRAPHICS_PRESETS.MEDIUM;
  }

  disposeCurrentSession() {
    if (!this.scene) return;
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  giveStarterLoadout() {
    this.inventory.reset();
    this.inventory.addItem('hammer', 1);
    this.inventory.addItem('plank', 2);
    this.inventory.addItem('bandage', 2);
    this.inventory.addItem('water', 1);
    // Coloca pregos iniciais na mochila (2 pregos por tabua)
    this.inventory.backpack[0] = { itemId: 'nails', count: 10, durability: null };
    this.inventory.selectHotbar(0);
    this.onInventoryChanged();
  }

  onInventoryChanged() {
    if (this.player) {
      this.player.isOverweight = this.inventory.isOverweight();
      const active = this.inventory.getActiveItem();
      this.player.syncEquippedViewmodel(active ? active.itemId : null);
    }
    if (this.ui) {
      this.ui.renderHUDHotbar(this.inventory);
      this.ui.renderInventoryModal(this.inventory);
    }
  }

  buildWorldSession() {
    this.disposeCurrentSession();

    const preset = this.getPreset();
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov || 74,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.08,
      preset.drawDistance
    );
    this.scene.add(this.camera);

    const seedValue = this.settings.seed || `SOLO-${Date.now()}`;
    const rng = new SeededRNG(seedValue);

    this.collision = new CollisionSystem();
    this.cabin = new CabinWorld(this.scene, this.collision, this.textures);
    this.environment = new ForestEnvironment(
      this.scene,
      this.collision,
      this.textures,
      rng,
      preset
    );

    const lootRng = new SeededRNG(`${seedValue}-LOOT`);
    this.loot = new LootManager(
      this.scene,
      this.textures,
      lootRng,
      this.environment,
      this.collision
    );

    this.environment.onDawnCallback = (cycleStats) => {
      if (this.state !== 'PLAYING' || this.player.isDead) return;
      this.state = 'DAWN';
      this.player.enabled = false;
      this.player.inventoryOpen = false;
      this.wasLockedDuringPlay = false;
      this.player.unlockPointer();
      this.ui.showDawnScreen({
        ...cycleStats,
        zombiesKilled: this.zombies ? this.zombies.totalKills : 0,
        itemsLootedCount: this.itemsLootedCount,
        planksBuiltCount: this.planksBuiltCount
      });
    };

    if (!this.player) {
      this.player = new PlayerController(
        this.camera,
        this.scene,
        this.canvas,
        this.collision,
        this.settings,
        this.textures
      );
      this.wirePlayerCallbacks();
    } else {
      this.player.camera = this.camera;
      this.player.scene = this.scene;
      this.player.collision = this.collision;
      this.player.textures = this.textures;
      this.player.setupFlashlight();
      this.player.setupViewmodel();
      this.player.resetForNewRun();
    }

    // Etapa 3: Gerenciador das 7 classes de Zumbi + IA A* + Ondas + Horda (>12m)
    this.zombies = new ZombieManager(
      this.scene,
      this.collision,
      this.cabin,
      this.environment,
      this.textures,
      this.settings
    );

    // Etapa 3: Sistema de Combate (Armas de Fogo, Armas Brancas, Armadilhas & Gore Configuravel)
    this.combat = new CombatSystem(
      this.scene,
      this.camera,
      this.player,
      this.inventory,
      this.zombies,
      this.cabin,
      this.collision,
      this.textures,
      this.settings
    );

    this.wireStage3Callbacks();

    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.deathModalScheduled = false;
    this.giveStarterLoadout();
    this.handleResize();
  }

  wireStage3Callbacks() {
    this.zombies.onWaveStart = (waveNum) => {
      this.ui.showWaveBanner(`${this.ui.t('notifyWaveIncoming')} — ONDA ${waveNum}`, 5200);
    };

    this.zombies.onHordeTriggered = (_count) => {
      this.ui.showWaveBanner(this.ui.t('notifyHordeTriggered'), 6500);
      this.ui.showToast(this.ui.t('notifyHordeTriggered'), 4500);
    };

    this.zombies.onScreamerAlert = () => {
      this.ui.showToast(this.ui.t('notifyScreamerAlert'), 3800);
    };

    this.zombies.onZombieKilled = (zombie, deathInfo) => {
      if (this.combat) this.combat.handleZombieKilled(zombie, deathInfo);
    };

    this.zombies.onBarricadeAttacked = (res) => {
      if (res && res.worldPos && this.loot) {
        this.loot.spawnWoodSplinters(res.worldPos, res.destroyedPlank ? 12 : 4);
      }
      if (res && res.destroyedPlank) {
        this.ui.showToast(this.ui.t('notifyPlankBroken'), 2400);
      }
    };

    this.combat.onNotify = (msg) => this.ui.showToast(msg, 2200);
    this.combat.onHitmarker = (info) => this.ui.flashHitmarker(info);
    this.combat.onInventoryChanged = () => this.onInventoryChanged();
  }

  getPlayerDropTransform() {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const origin = new THREE.Vector3(
      this.player.position.x,
      this.player.position.y + 0.25,
      this.player.position.z
    );
    return { origin, forward };
  }

  useInventorySlot(zone, idx, silentIfNonConsumable = false) {
    const slot = this.inventory.getSlot(zone, idx);
    if (!slot || !ITEMS[slot.itemId]) return false;
    const def = ITEMS[slot.itemId];
    if (def.category !== 'consumable' || !def.effects) {
      return false;
    }

    const eff = def.effects;
    const canCureActiveBleed = Boolean(def.curesBleed && this.player.isBleeding);
    const onlyHeals = eff.health && !eff.hunger && !eff.thirst && !eff.stamina && !eff.adrenalineSec;

    if (onlyHeals && !canCureActiveBleed && this.player.health >= CONFIG.PLAYER_HEALTH - 0.5) {
      if (!silentIfNonConsumable) {
        this.ui.showToast('Vida já está cheia (100%).', 2000);
      }
      return false;
    }
    if (eff.battery && this.player.flashlightBattery >= CONFIG.PLAYER_BATTERY - 0.5) {
      if (!silentIfNonConsumable) {
        this.ui.showToast('Bateria da lanterna já está carregada.', 2000);
      }
      return false;
    }

    const wasBleeding = this.player.isBleeding;
    const usedItemId = slot.itemId;
    this.player.applyConsumableEffects(eff, usedItemId);
    this.inventory.removeSlotAmount(zone, idx, 1);

    const name = this.ui.itemName(def);
    if (wasBleeding && !this.player.isBleeding) {
      this.ui.showToast(`${name} — ${this.ui.t('notifyBleedingCured')}`, 2600);
    } else {
      this.ui.showToast(`${this.ui.t('notifyItemUsed')}: ${name}`, 2200);
    }
    return true;
  }

  dropInventorySlot(zone, idx, singleUnitOnly = false) {
    const slot = this.inventory.getSlot(zone, idx);
    if (!slot) return false;
    const def = ITEMS[slot.itemId];
    const dropQty = singleUnitOnly ? 1 : slot.count;
    const removed = this.inventory.removeSlotAmount(zone, idx, dropQty);
    if (!removed) return false;

    const { origin, forward } = this.getPlayerDropTransform();
    this.loot.dropItemInWorld(
      removed.itemId,
      removed.count,
      removed.durability,
      origin,
      forward,
      removed.loadedAmmo
    );
    this.ui.showToast(
      `${this.ui.t('notifyItemDropped')}: ${this.ui.itemName(def)} x${removed.count}`,
      2000
    );
    return true;
  }

  tryBuildBarricade(barricade) {
    if (!barricade) return false;
    if (barricade.planks.length >= CONFIG.MAX_BARRICADE_PLANKS) {
      this.ui.showToast(this.ui.t('notifyBarricadeFull'), 2000);
      return false;
    }

    const nailsNeeded = CONFIG.NAILS_PER_PLANK || 2;
    const hasPlank = this.inventory.hasItem('plank', 1);
    const hasNails = this.inventory.hasItem('nails', nailsNeeded);
    const hasHammer = this.inventory.hasItem('hammer', 1);

    if (!hasPlank || !hasNails || !hasHammer) {
      this.ui.showToast(this.ui.t('notifyNeedPlankNails'), 2800);
      return false;
    }

    const res = this.cabin.addBarricadePlank(barricade);
    if (!res || !res.ok) return false;

    // Anima pregar tabua ou martelada conforme item em maos + emite som para IA!
    const active = this.inventory.getActiveItem();
    this.player.playActionAnimation(
      active && active.itemId === 'plank' ? 'plank_nail' : 'hammer_blow',
      { itemId: active ? active.itemId : 'hammer' }
    );

    this.inventory.consumeItemById('plank', 1);
    this.inventory.consumeItemById('nails', nailsNeeded);
    this.inventory.damageToolById('hammer', 2);
    this.planksBuiltCount += 1;

    if (this.zombies) {
      this.zombies.notifyNoise(barricade.worldPos, 22.0, 'hammering');
    }

    this.loot.spawnWoodSplinters(barricade.worldPos, 4);
    this.ui.showToast(
      `${this.ui.t('notifyPlankAdded')} (${barricade.planks.length}/${CONFIG.MAX_BARRICADE_PLANKS})`,
      2200
    );
    return true;
  }

  tryRepairBarricade(barricade) {
    if (!barricade || barricade.planks.length === 0) return false;
    const sum = this.cabin.getBarricadeSummary(barricade);
    if (!sum.needsRepair) {
      this.ui.showToast('Barricada já está com integridade máxima (100%).', 2000);
      return false;
    }

    if (!this.inventory.hasItem('nails', 1) || !this.inventory.hasItem('hammer', 1)) {
      this.ui.showToast('Precisa de Prego + Martelo para reparar a barricada.', 2600);
      return false;
    }

    const res = this.cabin.repairBarricade(barricade, 85);
    if (!res || !res.ok) return false;

    this.inventory.consumeItemById('nails', 1);
    this.inventory.damageToolById('hammer', 1);
    this.player.playActionAnimation('hammer_blow');
    if (this.zombies) {
      this.zombies.notifyNoise(barricade.worldPos, 20.0, 'hammering');
    }
    this.ui.showToast(`${this.ui.t('notifyBarricadeRepaired')} (${res.summary.pct}%)`, 2200);
    return true;
  }

  tryRemoveBarricadePlank(barricade) {
    if (!barricade || barricade.planks.length === 0) return false;
    const removed = this.cabin.removeBarricadePlank(barricade);
    if (!removed || !removed.ok) return false;

    if (this.inventory.hasItem('crowbar', 1)) {
      this.inventory.damageToolById('crowbar', 1);
    }

    if (removed.recoveredPlank) {
      const res = this.inventory.addItem('plank', 1);
      if (res.remaining > 0) {
        const { origin, forward } = this.getPlayerDropTransform();
        this.loot.dropItemInWorld('plank', 1, null, origin, forward);
      }
    }

    if (this.zombies) {
      this.zombies.notifyNoise(barricade.worldPos, 16.0, 'pry');
    }

    this.loot.spawnWoodSplinters(barricade.worldPos, 6);
    this.ui.showToast(this.ui.t('notifyPlankRemoved'), 2200);
    return true;
  }

  strikeBarricade(barricade, activeOverride = null) {
    if (!barricade) return false;
    const activeItem = activeOverride || this.inventory.getActiveItem();

    if (activeItem && (activeItem.itemId === 'hammer' || activeItem.itemId === 'plank')) {
      const sum = this.cabin.getBarricadeSummary(barricade);
      if (sum.count < CONFIG.MAX_BARRICADE_PLANKS && this.inventory.hasItem('plank', 1)) {
        return this.tryBuildBarricade(barricade);
      }
      if (sum.needsRepair) {
        return this.tryRepairBarricade(barricade);
      }
      this.ui.showToast(this.ui.t('notifyBarricadeFull'), 1800);
      return true;
    }

    if (barricade.planks.length === 0) return false;

    let dmg = 14;
    if (activeItem && activeItem.def && activeItem.def.barricadeDamage) {
      dmg = activeItem.def.barricadeDamage;
      this.inventory.damageActiveTool(1);
    }

    const res = this.cabin.damageBarricade(barricade, dmg);
    if (!res || !res.hit) return false;

    this.loot.spawnWoodSplinters(res.worldPos, res.destroyedPlank ? 14 : 5);
    if (res.destroyedPlank) {
      this.ui.showToast(this.ui.t('notifyPlankBroken'), 2200);
    }
    return true;
  }

  wirePlayerCallbacks() {
    this.player.onSelectHotbar = (idx) => {
      this.inventory.selectHotbar(idx);
    };

    this.player.onCycleHotbar = (delta) => {
      this.inventory.cycleHotbar(delta);
    };

    this.player.onPrimaryCombatAction = (mode, fromAutoHold) => {
      if (this.combat) this.combat.handlePrimaryAction(mode, fromAutoHold);
    };

    this.player.onReloadWeapon = () => {
      return this.combat ? this.combat.tryReloadActiveWeapon() : false;
    };

    this.player.onPlaceTrap = () => {
      return this.combat ? this.combat.tryPlaceActiveTrap() : false;
    };

    this.player.onEmitNoise = (pos, radius, kind) => {
      if (this.zombies) this.zombies.notifyNoise(pos, radius, kind);
    };

    this.player.onPlayerDeath = () => {
      if (this.deathModalScheduled) return;
      this.deathModalScheduled = true;
      this.wasLockedDuringPlay = false;
      setTimeout(() => {
        if (!this.player.isDead) return;
        this.state = 'DEAD';
        this.player.enabled = false;
        const cs = this.environment.getCycleState();
        this.ui.showDeathScreen({
          dayNumber: cs.dayNumber,
          nightsCompleted: this.environment.nightsCompleted || 0,
          zombiesKilled: this.zombies ? this.zombies.totalKills : 0,
          distanceWalked: this.player.distanceWalked,
          totalSurvivedSeconds: this.environment.totalSurvivedSeconds || 0
        });
      }, 950);
    };

    this.player.getHoldContextInfo = (focus) => {
      if (!focus) return null;
      const active = this.inventory.getActiveItem();
      const speedMult =
        active && active.def && active.def.barricadeSpeedMult
          ? active.def.barricadeSpeedMult
          : 1.0;

      if (focus.type === 'trap' && focus.trap) {
        return {
          canHoldE: true,
          duration: 0.65,
          execute: () => {
            if (this.combat) this.combat.pickupPlacedTrap(focus.trap);
          }
        };
      }
      if (focus.type === 'container' && !focus.container.searched) {
        return {
          canHoldE: true,
          duration: CONFIG.CONTAINER_SEARCH_DURATION,
          execute: () => this.player.onContainerSearch(focus.container)
        };
      }
      if (focus.type === 'window') {
        if (focus.windowObj.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) {
          return {
            canHoldE: true,
            duration: CONFIG.BARRICADE_HOLD_DURATION / speedMult,
            execute: () => this.tryBuildBarricade(focus.windowObj.barricade)
          };
        }
        return null;
      }
      if (focus.type === 'door') {
        const holdingBuildGear =
          active && (active.itemId === 'hammer' || active.itemId === 'plank');
        if (
          focus.door.barricade &&
          (focus.door.barricade.planks.length > 0 || holdingBuildGear) &&
          focus.door.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS
        ) {
          return {
            canHoldE: true,
            duration: CONFIG.BARRICADE_HOLD_DURATION / speedMult,
            execute: () => this.tryBuildBarricade(focus.door.barricade)
          };
        }
        return {
          canHoldE: true,
          duration: CONFIG.LOCK_HOLD_DURATION,
          execute: () => this.player.onDoorLockToggle(focus.door)
        };
      }
      return null;
    };

    this.player.onPickupLoot = (pickup) => {
      const def = ITEMS[pickup.itemId];
      const res = this.inventory.addItem(
        pickup.itemId,
        pickup.count,
        pickup.durability,
        pickup.loadedAmmo !== undefined ? pickup.loadedAmmo : null
      );
      if (res.added > 0 && res.remaining === 0) {
        this.loot.removePickup(pickup);
        this.itemsLootedCount += res.added;
        this.ui.showToast(
          `${this.ui.t('notifyPickedUp')}: ${this.ui.itemName(def)} x${res.added}`,
          2200
        );
      } else if (res.added > 0 && res.remaining > 0) {
        pickup.count = res.remaining;
        this.itemsLootedCount += res.added;
        this.ui.showToast(
          `Pegou parcial (${this.ui.itemName(def)} x${res.added}) — Limite de 25kg atingido!`,
          3000
        );
      } else {
        this.ui.showToast(
          res.reason === 'overweight'
            ? this.ui.t('notifyInvFull')
            : this.ui.t('notifySlotsFull'),
          2600
        );
      }
    };

    this.player.onContainerSearch = (container) => {
      const items = this.loot.openContainer(container);
      if (!items.length) {
        this.ui.showToast(this.ui.t('promptContainerEmpty'), 2000);
        return;
      }
      const names = [];
      const { origin, forward } = this.getPlayerDropTransform();

      for (const entry of items) {
        const def = ITEMS[entry.itemId];
        const res = this.inventory.addItem(entry.itemId, entry.count, null);
        if (res.added > 0) {
          this.itemsLootedCount += res.added;
          names.push(`${this.ui.itemName(def)} x${res.added}`);
        }
        if (res.remaining > 0) {
          this.loot.dropItemInWorld(entry.itemId, res.remaining, null, origin, forward);
          names.push(`${this.ui.itemName(def)} x${res.remaining} (no chão)`);
        }
      }
      this.ui.showToast(`${this.ui.t('notifyContainerOpened')}: ${names.join(', ')}`, 3800);
    };

    this.player.onWindowToggle = (windowObj) => {
      const res = this.cabin.toggleWindow(windowObj);
      if (res.action === 'barricaded_blocked') {
        this.ui.showToast('Janela bloqueada por tábuas! Segure [X] para remover.', 2400);
      }
    };

    this.player.onBarricadeBuild = (barricade) => this.tryBuildBarricade(barricade);
    this.player.onBarricadeRepair = (barricade) => this.tryRepairBarricade(barricade);
    this.player.onBarricadeRemove = (barricade) => this.tryRemoveBarricadePlank(barricade);
    this.player.onBarricadeStrike = (barricade) => this.strikeBarricade(barricade);

    this.player.onUseActiveConsumable = (onlyIfConsumable = false) => {
      return this.useInventorySlot('hotbar', this.inventory.activeHotbarIndex, onlyIfConsumable);
    };

    this.player.onDropActiveItem = () => {
      this.dropInventorySlot('hotbar', this.inventory.activeHotbarIndex, true);
    };

    this.player.onQuickRechargeBattery = () => {
      if (this.player.flashlightBattery >= 99) {
        this.ui.showToast('Bateria da lanterna já está em 100%.', 1800);
        return;
      }
      if (this.inventory.hasItem('battery', 1)) {
        this.player.playActionAnimation('battery_swap', { itemId: 'battery' });
        this.inventory.consumeItemById('battery', 1);
        this.player.flashlightBattery = Math.min(100, this.player.flashlightBattery + 65);
        this.ui.showToast('Pilha trocada! Lanterna recarregada (+65%).', 2200);
      } else if (this.inventory.hasItem('heavy_battery', 1)) {
        this.player.playActionAnimation('battery_swap', { itemId: 'heavy_battery' });
        this.inventory.consumeItemById('heavy_battery', 1);
        this.player.flashlightBattery = 100;
        this.ui.showToast('Bateria industrial instalada (100%)!', 2200);
      } else {
        this.ui.showToast('Sem pilhas na mochila para recarregar a lanterna.', 2200);
      }
    };

    this.player.onDoorToggle = (door) => {
      const res = this.cabin.toggleDoor(door);
      if (res.action === 'locked_blocked') {
        this.ui.showToast(this.ui.t('promptLockedDoor'), 2200);
      } else if (res.action === 'barricaded_blocked') {
        this.ui.showToast(this.ui.t('promptBarricadedDoor'), 2400);
      }
    };

    this.player.onDoorLockToggle = (door) => {
      const lockedNow = this.cabin.toggleDoorLock(door);
      this.player.doorsLockedCount += 1;
      this.ui.showToast(
        lockedNow ? this.ui.t('notifyDoorLocked') : this.ui.t('notifyDoorUnlocked'),
        2000
      );
      return lockedNow;
    };

    this.player.onLampToggle = (lamp) => {
      const isOn = this.cabin.toggleLamp(lamp);
      const name = this.settings.language === 'en' ? lamp.labelEn : lamp.labelPt;
      const msg = isOn
        ? `${name}: ${this.ui.t('notifyLampOn')} (+${lamp.detectionPct}%)`
        : `${name}: ${this.ui.t('notifyLampOff')} (-${lamp.detectionPct}%)`;
      this.ui.showToast(msg, 2400);
    };

    this.player.onBedInteract = () => {
      this.trySkipDay();
    };

    this.player.onBoundaryWarning = () => {
      this.ui.showToast(this.ui.t('notifyBoundary'), 3800);
    };
  }

  applyRuntimeSettings() {
    const preset = this.getPreset();
    if (this.camera) {
      this.camera.fov = this.settings.fov || 74;
      this.camera.far = preset.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
    if (this.combat) this.combat.syncGoreSetting();
    this.handleResize();
  }

  handleResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const scale = this.getPreset().renderScale;
    const renderW = Math.max(240, Math.floor(w * scale));
    const renderH = Math.max(135, Math.floor(h * scale));

    this.renderer.setSize(renderW, renderH, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  openInventory() {
    if (this.state !== 'PLAYING' || this.player.inventoryOpen || this.player.isDead) return;
    this.player.inventoryOpen = true;
    this.wasLockedDuringPlay = false;
    this.player.unlockPointer();
    this.ui.showInventoryModal(this.inventory);
  }

  closeInventory() {
    if (!this.player || !this.player.inventoryOpen) return;
    this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    if (this.state === 'PLAYING' && !this.player.isDead) {
      this.player.requestLock();
    }
  }

  bindGlobalKeys() {
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Tab' || e.code === 'KeyI') && !e.repeat) {
        if (this.state === 'PLAYING' && !this.player.isDead) {
          e.preventDefault();
          if (this.player.inventoryOpen) this.closeInventory();
          else this.openInventory();
        }
        return;
      }

      if (e.code === 'KeyT' && !e.repeat && this.state === 'PLAYING' && !this.player.inventoryOpen && !this.player.isDead) {
        this.trySkipDay();
      } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        if (this.state === 'PLAYING' && this.player.inventoryOpen) {
          this.closeInventory();
        } else if (this.state === 'PLAYING' && !this.player.isDead) {
          this.pauseGame();
        } else if (this.state === 'PAUSED') {
          this.resumeGame();
        }
      }
    });
  }

  startSoloGame() {
    this.buildWorldSession();
    this.state = 'PLAYING';
    this.deathModalScheduled = false;
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.player.resetForNewRun();
    this.giveStarterLoadout();
    if (this.ui.el.damageOverlay) this.ui.el.damageOverlay.style.opacity = '0';
    this.ui.showGameplayHUD();
    this.ui.renderHUDHotbar(this.inventory);
    this.player.requestLock();
  }

  pauseGame() {
    if (this.state !== 'PLAYING' || this.player.isDead) return;
    this.player.inventoryOpen = false;
    this.state = 'PAUSED';
    this.player.enabled = false;
    this.wasLockedDuringPlay = false;
    this.player.unlockPointer();
    this.ui.showPauseMenu();
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    this.player.requestLock();
  }

  quitToMenu() {
    this.state = 'MENU';
    this.player.enabled = false;
    this.player.inventoryOpen = false;
    this.wasLockedDuringPlay = false;
    if (this.ui.el.damageOverlay) this.ui.el.damageOverlay.style.opacity = '0';
    this.player.unlockPointer();
    this.ui.showMainMenu();
  }

  continueEndless() {
    this.environment.continueAfterDawn();
    this.state = 'PLAYING';
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    this.player.requestLock();
  }

  trySkipDay() {
    if (this.environment.skipToNight()) {
      this.ui.showToast(this.ui.t('notifyDaySkipped'), 3600);
    } else {
      this.ui.showToast(this.ui.t('notifyAlreadyNight'), 2500);
    }
  }

  loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const instFps = 1 / Math.max(0.0005, rawDt);
    this.fpsSmooth = this.fpsSmooth * 0.92 + instFps * 0.08;

    if (this.state === 'PLAYING') {
      let combinedInteractables = this.cabin.interactables;
      if (this.loot) combinedInteractables = combinedInteractables.concat(this.loot.interactables);
      if (this.combat && this.combat.trapInteractables.length > 0) {
        combinedInteractables = combinedInteractables.concat(this.combat.trapInteractables);
      }

      const prevBleeding = this.player.isBleeding;
      this.player.update(dt, combinedInteractables, this.cabin.occluders);
      this.environment.update(dt, this.player.position);
      const cycleState = this.environment.getCycleState();
      this.cabin.update(dt, cycleState.isNight, cycleState.daylightFactor);
      if (this.loot) this.loot.update(dt);
      if (this.zombies) this.zombies.update(dt, this.player);
      if (this.combat) this.combat.update(dt);

      if (!prevBleeding && this.player.isBleeding && !this.player.isDead) {
        this.ui.showToast(this.ui.t('notifyBleedingStart'), 3500);
      }

      const locTag = this.cabin.getLocationTag(this.player.position);
      const lightExposure = this.cabin.getLightExposure(
        this.player.flashlightOn,
        cycleState.isNight
      );
      this.ui.updateHUD({
        player: this.player,
        cabin: this.cabin,
        inventory: this.inventory,
        combatState: this.combat ? this.combat.getActiveWeaponHUDState() : null,
        zombieStats: this.zombies
          ? { kills: this.zombies.totalKills, active: this.zombies.zombies.length }
          : null,
        cycleState,
        locationTag: locTag,
        fps: this.fpsSmooth,
        lightExposure
      });
    } else if (this.state === 'MENU') {
      this.menuOrbitAngle += dt * 0.12;
      const r = 14.5;
      const cx = Math.sin(this.menuOrbitAngle) * r;
      const cz = Math.cos(this.menuOrbitAngle) * r + 2.0;
      this.camera.position.set(cx, 3.6, cz);
      this.camera.lookAt(0, 1.8, 0);
      this.cabin.update(dt, false, 1.0);
      if (this.loot) this.loot.update(dt);
    }

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ZombieSurvivalGame();
});
