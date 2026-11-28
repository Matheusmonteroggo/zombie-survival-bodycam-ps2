import * as THREE from 'three';
import { CONFIG, loadSettings } from './config.js';
import { SeededRNG, createPS2TextureLibrary, CollisionSystem } from './utils.js';
import { ITEMS } from './items.js';
import { InventorySystem } from './inventory.js';
import { LootManager } from './loot.js';
import { CabinWorld } from './world.js';
import { ForestEnvironment } from './environment.js';
import { PlayerController } from './player.js';
import { ZombieManager } from './zombies.js';
import { CombatSystem } from './combat.js';
import { UIManager } from './ui.js';
import { GameAudio } from './audio.js';
import { BodycamPostFX } from './postfx.js';
import { NetworkManager } from './network.js';
import { DIFFICULTIES, ACHIEVEMENTS, ProgressionSystem } from './progression.js';

class ZombieSurvivalGame {
  constructor() {
    this.settings = loadSettings();
    this.progression = new ProgressionSystem();
    this.audio = new GameAudio(this.settings);
    this.postfx = null;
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
    this.menuOrbitAngle = 0.58;
    this.lastFrameTime = performance.now();
    this.fpsSmooth = 60;
    this.wasLockedDuringPlay = false;
    this.modalOverlayOpen = false;

    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.deathModalScheduled = false;
    this.bloodCameraTime = 0;

    this.ui = new UIManager(
      this.settings,
      {
        onStartSolo: () => this.startSoloGame(),
        onOpenMultiplayer: () => this.network.open(),
        onDifficultyChanged: () => this.applyDifficultyToSession(),
        onPerkUpgraded: () => {
          this.audio.sound('levelup');
          this.syncProgressionModifiers(true);
        },
        onCloseSkillsToGame: () => this.closeSubModalToGame(),
        onCloseLoreReader: () => this.closeSubModalToGame(),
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
      },
      this.progression
    );

    this.progression.onLevelUp = (lvl) => {
      this.audio.sound('levelup');
      const isEn = this.settings.language === 'en';
      this.ui.showAchievementToast(
        isEn ? `Level ${lvl} Reached! (+1 Skill Point [K])` : `Nível ${lvl} Alcançado! (+1 Ponto [K])`,
        isEn ? 'SURVIVOR PROMOTION' : 'SUBIU DE NÍVEL'
      );
    };

    this.progression.onAchievement = (ach) => {
      this.audio.sound('levelup');
      const isEn = this.settings.language === 'en';
      this.ui.showAchievementToast(
        isEn ? ach.nameEn : ach.namePt,
        isEn ? 'ACHIEVEMENT UNLOCKED' : 'CONQUISTA DESBLOQUEADA'
      );
    };

    this.network = new NetworkManager(this);
    this.buildWorldSession();
    this.applyRuntimeSettings();
    this.bindGlobalKeys();

    window.addEventListener('resize', () => this.handleResize());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked && this.state === 'PLAYING' && !this.player.inventoryOpen && !this.modalOverlayOpen && !this.player.isDead) {
        this.wasLockedDuringPlay = true;
      } else if (
        !locked &&
        this.wasLockedDuringPlay &&
        this.state === 'PLAYING' &&
        !this.player.inventoryOpen &&
        !this.modalOverlayOpen &&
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
    if (this.network?.active) return CONFIG.GRAPHICS_PRESETS.MEDIUM;
    return CONFIG.GRAPHICS_PRESETS[this.settings.preset] || CONFIG.GRAPHICS_PRESETS.MEDIUM;
  }

  getDifficultyDef() {
    return DIFFICULTIES[this.settings.difficulty] || DIFFICULTIES.SURVIVOR;
  }

  applyDifficultyToSession() {
    const diff = this.getDifficultyDef();
    if (this.zombies) {
      this.zombies.setDifficultyMultipliers(diff);
    }
  }

  syncProgressionModifiers(healBonus = false) {
    const mods = this.progression.getModifiers();
    if (this.player) this.player.applyProgressionStats(mods, healBonus);
    if (this.inventory) this.inventory.maxWeight = mods.maxWeight;
    if (this.combat) this.combat.perkModifiers = mods;
  }

  disposeCurrentSession() {
    if (!this.scene) return;
    if (this.combat) this.combat.clearAll();
    if (this.zombies) this.zombies.disposeMaterials();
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
    this.syncProgressionModifiers(true);
    this.inventory.addItem('hammer', 1);
    this.inventory.addItem('plank', 2);
    this.inventory.addItem('bandage', 2);
    this.inventory.addItem('water', 1);
    this.inventory.backpack[0] = { itemId: 'nails', count: 12, durability: null };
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
    if (this.postfx) {
      this.postfx.dispose();
      this.postfx = null;
    }
    this.disposeCurrentSession();

    const preset = this.getPreset();
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov || 76,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.08,
      preset.drawDistance
    );
    this.scene.add(this.camera);

    const seedValue = this.network?.active ? this.network.room.seed : (this.settings.seed || `SOLO-${Date.now()}`);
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
    this.cabin.placeOutdoorLoreNotes(this.environment);

    const lootRng = new SeededRNG(`${seedValue}-LOOT`);
    this.loot = new LootManager(
      this.scene,
      this.textures,
      lootRng,
      this.environment,
      this.collision
    );

    // Eventos Dinamicos (Tempestade, Lua de Sangue, Apagao, Queda de Suprimentos)
    this.environment.onLightning = () => {
      this.audio.sound('thunder');
    };

    this.environment.onDynamicEvent = (kind, active) => {
      if (kind === 'BLACKOUT') {
        this.cabin.blackoutActive = active;
        if (active) {
          this.ui.showWaveBanner(
            this.cabin.generator?.isRunning
              ? 'APAGÃO — GERADOR ASSUMIU A REDE!'
              : '⚠ APAGÃO NA CABANA — LIGUE O GERADOR!',
            4800
          );
        } else {
          this.ui.showToast('Energia elétrica da rede restabelecida.', 3000);
        }
      } else if (kind === 'STORM') {
        if (active) this.ui.showWaveBanner('⚡ TEMPESTADE ELÉTRICA NA MATA', 4600);
      } else if (kind === 'BLOOD_MOON') {
        if (active) this.ui.showWaveBanner('🩸 LUA DE SANGUE — INFECTADOS FURIOSOS', 5200);
      } else if (kind === 'SUPPLY_DROP' && active) {
        const drop = this.loot.spawnSupplyDrop();
        if (drop) {
          this.audio.sound('radio');
          const dir = this.getCardinalFromOrigin(drop.x, drop.z);
          this.ui.showWaveBanner(`📦 SUPRIMENTO AÉREO LANÇADO AO ${dir}!`, 5400);
          this.ui.showToast(`Sinalizador vermelho avistado ao ${dir} (${Math.round(Math.hypot(drop.x, drop.z))}m)!`, 4800);
        }
      }
    };

    this.cabin.onGeneratorEmpty = () => {
      this.ui.showToast('⚠ Combustível do Gerador esgotado!', 3600);
    };

    this.environment.onDawnCallback = (cycleStats) => {
      if (this.state !== 'PLAYING' || this.player.isDead) return;
      this.state = 'DAWN';
      this.audio.setPlaying(false);
      this.player.enabled = false;
      this.player.inventoryOpen = false;
      this.wasLockedDuringPlay = false;
      this.player.unlockPointer();
      if (this.cabin?.radio) this.cabin.radio.cooldown = 0;

      const diff = this.getDifficultyDef();
      this.progression.recordDawnSurvived();
      this.progression.addXP(Math.round(140 * diff.xpMult));
      if (this.settings.difficulty === 'NIGHTMARE' || this.settings.difficulty === 'HARDCORE') {
        this.progression.unlockAchievement('nightmare_dawn');
      }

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

    this.zombies = new ZombieManager(
      this.scene,
      this.collision,
      this.cabin,
      this.environment,
      this.textures,
      this.settings
    );
    this.applyDifficultyToSession();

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

    this.syncProgressionModifiers(true);
    this.wireStage3Callbacks();
    this.postfx = new BodycamPostFX(this.renderer, this.scene, this.camera);

    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.deathModalScheduled = false;
    this.giveStarterLoadout();
    this.handleResize();
  }

  getCardinalFromOrigin(x, z) {
    const ang = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
    const dirs = ['NORTE', 'NORDESTE', 'LESTE', 'SUDESTE', 'SUL', 'SUDOESTE', 'OESTE', 'NOROESTE'];
    return dirs[Math.round(ang / 45) % 8];
  }

  wireStage3Callbacks() {
    this.zombies.onWaveStart = (waveNum) => {
      this.ui.showWaveBanner(`${this.ui.t('notifyWaveIncoming')} — ONDA ${waveNum}`, 4800);
    };

    this.zombies.onHordeWarning = () => {
      this.ui.showToast('⚠ Afastando-se da cabana à noite! Volte ou a horda sentirá seu cheiro!', 3200);
    };

    this.zombies.onHordeTriggered = (_count) => {
      this.ui.showWaveBanner(this.ui.t('notifyHordeTriggered'), 6200);
      this.ui.showToast(this.ui.t('notifyHordeTriggered'), 4200);
    };

    this.zombies.onScreamerAlert = (position) => {
      this.audio.sound('scream', position);
      this.ui.showToast(this.ui.t('notifyScreamerAlert'), 3800);
    };

    this.zombies.onZombieKilled = (zombie, deathInfo) => {
      if (this.network.active && this.network.isHost) {
        this.network.socket.emit('game:death', {
          id: zombie.id,
          zone: deathInfo.hitZone || 'body',
          axe: !!deathInfo.canSever
        });
      }
      if (this.combat) this.combat.handleZombieKilled(zombie, deathInfo);

      // Progressao XP & Conquistas
      const xpMap = {
        WALKER: 18,
        CRAWLER: 20,
        RUNNER: 24,
        SPITTER: 30,
        SCREAMER: 32,
        STALKER: 35,
        BRUTE: 75
      };
      const baseXp = (xpMap[zombie.classKey] || 18) + (deathInfo?.isHeadshot ? 8 : 0);
      this.progression.recordKill(zombie.classKey);
      this.progression.addXP(Math.round(baseXp * this.getDifficultyDef().xpMult));
    };

    this.zombies.onZombieLimbSevered = (zombie, info) => {
      if (this.combat) this.combat.handleZombieLimbSevered(zombie, info);
    };

    this.zombies.onBarricadeAttacked = (res) => {
      if (res && res.worldPos && this.loot) {
        this.loot.spawnWoodSplinters(res.worldPos, res.destroyedPlank ? 12 : 4);
      }
      if (res && res.destroyedPlank) {
        this.ui.showToast(this.ui.t('notifyPlankBroken'), 2400);
      }
    };

    this.combat.onBloodSplash = () => {
      this.bloodCameraTime = Math.min(4, this.bloodCameraTime + 1.7);
    };
    this.combat.onSound = (kind, pos) => this.audio.sound(kind, pos);
    this.combat.onNotify = (msg) => this.ui.showToast(msg, 2200);
    this.combat.onHitmarker = (info) => this.ui.flashHitmarker(info);
    this.combat.onInventoryChanged = () => this.onInventoryChanged();
    this.combat.onWeaponFired = (kick) => {
      if (this.postfx) this.postfx.triggerRecoil(kick);
    };
    this.combat.onExplosion = (blastPos) => {
      const dist = this.player ? this.player.position.distanceTo(blastPos) : 20;
      const shake = Math.max(0.25, 1.15 - dist * 0.05);
      if (this.player) this.player.screenShake = Math.max(this.player.screenShake, shake);
      if (this.postfx) this.postfx.triggerRecoil(0.95);
    };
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

    if (onlyHeals && !canCureActiveBleed && this.player.health >= this.player.maxHealth - 0.5) {
      if (!silentIfNonConsumable) {
        this.ui.showToast('Vida já está no máximo.', 2000);
      }
      return false;
    }
    if (eff.battery && this.player.flashlightBattery >= CONFIG.PLAYER_BATTERY - 0.5) {
      if (!silentIfNonConsumable) {
        this.ui.showToast('Bateria já está em 100%.', 2000);
      }
      return false;
    }

    const wasBleeding = this.player.isBleeding;
    const usedItemId = slot.itemId;
    this.player.applyConsumableEffects(eff, usedItemId);
    this.inventory.removeSlotAmount(zone, idx, 1);
    this.audio.sound('consume');

    const name = this.ui.itemName(def);
    if (wasBleeding && !this.player.isBleeding) {
      this.ui.showToast(`${name} — ${this.ui.t('notifyBleedingCured')}`, 2600);
    } else {
      this.ui.showToast(`${this.ui.t('notifyItemUsed')}: ${name}`, 2200);
    }
    return true;
  }

  dropInventorySlot(zone, idx, singleUnitOnly = false) {
    if (this.network.active) {
      this.ui.showToast('Descarte de itens não é sincronizado no cooperativo.', 2500);
      return false;
    }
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

    const active = this.inventory.getActiveItem();
    this.player.playActionAnimation(
      active && active.itemId === 'plank' ? 'plank_nail' : 'hammer_blow',
      { itemId: active ? active.itemId : 'hammer' }
    );

    this.inventory.consumeItemById('plank', 1);
    this.inventory.consumeItemById('nails', nailsNeeded);
    this.inventory.damageToolById('hammer', 2);
    this.planksBuiltCount += 1;
    this.progression.recordPlankBuilt();
    this.progression.addXP(8);
    this.audio.sound('hammer', barricade.worldPos);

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

    const healAmt = Math.round(85 * (this.progression.getModifiers().barricadeHpMult || 1.0));
    const res = this.cabin.repairBarricade(barricade, healAmt);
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
    if (this.network.active) {
      const trial = new InventorySystem();
      trial.hotbar = this.inventory.hotbar.map((s) => (s ? { ...s } : null));
      trial.backpack = this.inventory.backpack.map((s) => (s ? { ...s } : null));
      if (trial.addItem('plank', 1).remaining) {
        this.ui.showToast('Libere espaço para recuperar a tábua.', 2400);
        return false;
      }
    }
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

    this.player.onShove = (origin, forward, forceMult) => {
      this.audio.sound('shove');
      if (this.postfx) this.postfx.triggerRecoil(0.24);
      if (this.zombies) {
        const pushed = this.zombies.shoveZombies(origin, forward, 2.35, forceMult);
        if (pushed > 0) {
          this.ui.flashHitmarker({ killed: false, headshot: false });
        }
      }
    };

    this.player.onNightVisionToggled = (isOn) => {
      this.audio.sound('nightvision', null, isOn);
      this.ui.showToast(
        isOn ? 'Visão Noturna IR ATIVADA [N]' : 'Visão Noturna IR DESATIVADA',
        1800
      );
    };

    this.player.onToggleSkillsModal = () => {
      if (this.state !== 'PLAYING' || this.player.isDead) return;
      if (this.modalOverlayOpen) {
        this.closeSubModalToGame();
      } else {
        this.openSubModalFromGame('skills');
      }
    };

    this.player.onGeneratorInteract = (gen) => {
      if (gen.fuel < 90 && this.inventory.hasItem('fuel_can', 1)) {
        this.inventory.consumeItemById('fuel_can', 1);
        gen.fuel = Math.min(100, gen.fuel + 65);
        gen.isRunning = true;
        this.audio.sound('generator', gen.worldPos);
        this.progression.unlockAchievement('power_restored');
        this.progression.addXP(25);
        this.ui.showToast(`⚙ Gerador abastecido e ligado (${Math.round(gen.fuel)}%)!`, 3200);
        return;
      }
      if (gen.fuel <= 0.5) {
        this.audio.sound('dry');
        this.ui.showToast('Gerador sem gasolina! Procure um Galão de Combustível.', 3000);
        return;
      }
      gen.isRunning = !gen.isRunning;
      if (gen.isRunning) {
        this.audio.sound('generator', gen.worldPos);
        this.progression.unlockAchievement('power_restored');
        if (this.zombies) this.zombies.notifyNoise(gen.worldPos, 24.0, 'generator');
        this.ui.showToast(`⚙ Gerador LIGADO (${Math.round(gen.fuel)}%) — Holofotes e recarga ativos!`, 3000);
      } else {
        this.audio.sound('latch');
        this.ui.showToast('Gerador desligado para economizar combustível.', 2400);
      }
    };

    this.player.onRadioInteract = (radio) => {
      this.audio.sound('radio', radio.worldPos);
      const cs = this.environment.getCycleState();
      if (cs.isNight && radio.cooldown <= 0) {
        radio.cooldown = 180;
        radio.dropsCalled += 1;
        this.progression.unlockAchievement('air_drop');
        this.progression.addXP(30);
        const drop = this.loot.spawnSupplyDrop();
        if (drop) {
          const dir = this.getCardinalFromOrigin(drop.x, drop.z);
          this.ui.showWaveBanner(`📦 SUPRIMENTO MILITAR LANÇADO AO ${dir}!`, 5200);
          this.ui.showToast(`Rádio 142.8 MHz: Carga aérea caindo ao ${dir} (${Math.round(Math.hypot(drop.x, drop.z))}m)!`, 4500);
        }
        return;
      }
      const forecast = this.environment.getRadioForecastKey();
      const forecastMsg = {
        NIGHTFALL_SOON: 'Rádio 142.8 MHz: Escuridão se aproxima. Fortifique janelas e abasteça o gerador.',
        STORM: 'Rádio 142.8 MHz: Frente de Tempestade Elétrica detectada na região.',
        BLACKOUT: 'Rádio 142.8 MHz: Instabilidade na rede elétrica — risco de Apagão iminente.',
        BLOOD_MOON: 'Rádio 142.8 MHz: Anomalia atmosférica Lua de Sangue em curso.'
      };
      this.ui.showToast(forecastMsg[forecast] || forecastMsg.NIGHTFALL_SOON, 4000);
    };

    this.player.onNoteInteract = (noteId) => {
      const res = this.progression.collectNote(noteId);
      if (!res) return;
      this.audio.sound('ui');
      this.openSubModalFromGame('lore', res.note);
      if (res.isNew) {
        this.ui.showToast('📄 Novo Registro adicionado aos Diários (+45 XP)!', 2800);
      }
    };

    this.player.onPlayerHurt = () => {
      this.audio.sound('hurt');
      if (this.postfx) this.postfx.triggerRecoil(0.55);
    };

    this.player.onEmitNoise = (pos, radius, kind) => {
      if (kind === 'footstep') this.audio.sound('footstep');
      if (this.zombies) this.zombies.notifyNoise(pos, radius, kind);
    };

    this.player.onPlayerDeath = () => {
      if (this.deathModalScheduled) return;
      this.deathModalScheduled = true;
      this.wasLockedDuringPlay = false;

      const diff = this.getDifficultyDef();
      let hardcoreReset = false;
      if (diff.permadeathReset) {
        this.progression.resetForHardcoreDeath();
        hardcoreReset = true;
      }

      setTimeout(() => {
        if (!this.player.isDead) return;
        this.state = 'DEAD';
        this.audio.setPlaying(false);
        this.player.enabled = false;
        const cs = this.environment.getCycleState();
        this.ui.showDeathScreen({
          dayNumber: cs.dayNumber,
          nightsCompleted: this.environment.nightsCompleted || 0,
          zombiesKilled: this.zombies ? this.zombies.totalKills : 0,
          distanceWalked: this.player.distanceWalked,
          totalSurvivedSeconds: this.environment.totalSurvivedSeconds || 0,
          hardcoreReset
        });
      }, 950);
    };

    this.player.getHoldContextInfo = (focus) => {
      if (!focus) return null;
      const active = this.inventory.getActiveItem();
      const perkSpeed = this.progression.getModifiers().actionSpeedMult || 1.0;
      const itemSpeed =
        active && active.def && active.def.barricadeSpeedMult
          ? active.def.barricadeSpeedMult
          : 1.0;
      const speedMult = itemSpeed * perkSpeed;

      if (focus.type === 'trap' && focus.trap) {
        return {
          canHoldE: true,
          duration: 0.65 / perkSpeed,
          execute: () => {
            if (this.combat) this.combat.pickupPlacedTrap(focus.trap);
          }
        };
      }
      if (focus.type === 'container' && !focus.container.searched) {
        return {
          canHoldE: true,
          duration: CONFIG.CONTAINER_SEARCH_DURATION / perkSpeed,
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
          duration: CONFIG.LOCK_HOLD_DURATION / perkSpeed,
          execute: () => this.player.onDoorLockToggle(focus.door)
        };
      }
      return null;
    };

    this.player.onPickupLoot = (pickup, claimed = false) => {
      if (this.network.active && !claimed) {
        const trial = new InventorySystem();
        trial.hotbar = this.inventory.hotbar.map((s) => (s ? { ...s } : null));
        trial.backpack = this.inventory.backpack.map((s) => (s ? { ...s } : null));
        if (trial.addItem(pickup.itemId, pickup.count, pickup.durability, pickup.loadedAmmo ?? null).remaining > 0) {
          this.ui.showToast('Espaço insuficiente para coletar a pilha inteira.', 2500);
          return;
        }
        this.network.claim(pickup.uid, (ok) => {
          if (ok) this.player.onPickupLoot(pickup, true);
          else this.ui.showToast('Item indisponível ou conexão perdida.', 2500);
        });
        return;
      }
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
          `Pegou parcial (${this.ui.itemName(def)} x${res.added}) — Limite de peso atingido!`,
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

    this.player.onContainerSearch = (container, claimed = false) => {
      if (this.network.active && !claimed) {
        const trial = new InventorySystem();
        trial.hotbar = this.inventory.hotbar.map((s) => (s ? { ...s } : null));
        trial.backpack = this.inventory.backpack.map((s) => (s ? { ...s } : null));
        if (container.itemsInside.some((item) => trial.addItem(item.itemId, item.count).remaining > 0)) {
          this.ui.showToast('Libere espaço para todo o conteúdo antes de abrir.', 2600);
          return;
        }
        this.network.claim(`container_${container.id}`, (ok) => {
          if (ok) this.player.onContainerSearch(container, true);
          else this.ui.showToast('Caixote já aberto ou conexão perdida.', 2500);
        });
        return;
      }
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
      this.progression.addXP(12);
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
        this.ui.showToast('Bateria já está em 100%.', 1800);
        return;
      }
      if (this.inventory.hasItem('battery', 1)) {
        this.player.playActionAnimation('battery_swap', { itemId: 'battery' });
        this.inventory.consumeItemById('battery', 1);
        this.player.flashlightBattery = Math.min(100, this.player.flashlightBattery + 65);
        this.ui.showToast('Pilha trocada (+65% Bateria)!', 2200);
      } else if (this.inventory.hasItem('heavy_battery', 1)) {
        this.player.playActionAnimation('battery_swap', { itemId: 'heavy_battery' });
        this.inventory.consumeItemById('heavy_battery', 1);
        this.player.flashlightBattery = 100;
        this.ui.showToast('Bateria industrial instalada (100%)!', 2200);
      } else {
        this.ui.showToast('Sem pilhas na mochila para recarregar.', 2200);
      }
    };

    this.player.onDoorToggle = (door) => {
      const res = this.cabin.toggleDoor(door);
      this.audio.sound(res.action === 'locked_blocked' || res.action === 'barricaded_blocked' ? 'latch' : 'door');
      if (res.action === 'locked_blocked') {
        this.ui.showToast(this.ui.t('promptLockedDoor'), 2200);
      } else if (res.action === 'barricaded_blocked') {
        this.ui.showToast(this.ui.t('promptBarricadedDoor'), 2400);
      }
    };

    this.player.onDoorLockToggle = (door) => {
      const lockedNow = this.cabin.toggleDoorLock(door);
      this.audio.sound('latch');
      this.player.doorsLockedCount += 1;
      this.ui.showToast(
        lockedNow ? this.ui.t('notifyDoorLocked') : this.ui.t('notifyDoorUnlocked'),
        2000
      );
      return lockedNow;
    };

    this.player.onLampToggle = (lamp) => {
      const isOn = this.cabin.toggleLamp(lamp);
      this.audio.sound('latch');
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

  openSubModalFromGame(kind, payload = null) {
    if (this.state !== 'PLAYING' || this.player.isDead) return;
    this.modalOverlayOpen = true;
    this.player.inventoryOpen = true;
    this.wasLockedDuringPlay = false;
    this.player.keys.clear();
    this.player.unlockPointer();
    if (kind === 'skills') {
      this.ui.openSkillsModal(true);
    } else if (kind === 'lore') {
      this.ui.openLoreReader(payload);
    }
  }

  closeSubModalToGame() {
    this.modalOverlayOpen = false;
    if (this.player) this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    if (this.state === 'PLAYING' && this.player && !this.player.isDead) {
      this.player.requestLock();
    }
  }

  applyRuntimeSettings() {
    const preset = this.getPreset();
    if (this.camera) {
      this.camera.fov = this.settings.fov || 76;
      this.camera.far = preset.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
    if (this.combat) this.combat.syncGoreSetting();
    this.audio.setVolume();
    if (this.settings.gore === false) this.bloodCameraTime = 0;
    document.body.classList.toggle('bodycam-off', this.settings.bodycam === false);
    this.handleResize();
  }

  handleResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const scale = this.getPreset().renderScale;
    const renderW = Math.max(240, Math.floor(w * scale));
    const renderH = Math.max(135, Math.floor(h * scale));

    this.renderer.setSize(renderW, renderH, false);
    if (this.postfx) this.postfx.setSize(renderW, renderH);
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
    this.modalOverlayOpen = false;
    this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    if (this.state === 'PLAYING' && !this.player.isDead) {
      this.player.requestLock();
    }
  }

  bindGlobalKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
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
        if (this.state === 'PLAYING' && (this.player.inventoryOpen || this.modalOverlayOpen)) {
          this.closeSubModalToGame();
        } else if (this.state === 'PLAYING' && !this.player.isDead) {
          this.pauseGame();
        } else if (this.state === 'PAUSED') {
          this.resumeGame();
        }
      }
    });
  }

  startSoloGame() {
    if (this.network.room) this.network.leave();
    this.audio.unlock();
    this.buildWorldSession();
    this.state = 'PLAYING';
    this.modalOverlayOpen = false;
    this.audio.setPlaying(true);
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

  startNetworkGame() {
    if (!this.network.room || this.network.room.phase !== 'playing') return;
    this.audio.unlock();
    this.network.active = true;
    this.buildWorldSession();
    if (!this.network.isHost) {
      this.zombies.remoteDamageHandler = (id, amount, opts) => this.network.sendHit(id, amount, opts);
    }
    this.state = 'PLAYING';
    this.modalOverlayOpen = false;
    this.audio.setPlaying(true);
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.player.resetForNewRun();
    this.giveStarterLoadout();
    this.ui.showGameplayHUD();
    this.network.attachScene();
    this.player.requestLock();
  }

  pauseGame() {
    if (this.state !== 'PLAYING' || this.player.isDead) return;
    this.player.inventoryOpen = false;
    this.modalOverlayOpen = false;
    this.state = 'PAUSED';
    this.audio.setPlaying(false);
    this.player.enabled = false;
    this.wasLockedDuringPlay = false;
    this.player.unlockPointer();
    this.ui.showPauseMenu();
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.audio.unlock();
    this.audio.setPlaying(true);
    this.state = 'PLAYING';
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.modalOverlayOpen = false;
    this.ui.showGameplayHUD();
    this.player.requestLock();
  }

  quitToMenu() {
    if (this.network.room) this.network.leave();
    this.audio.setPlaying(false);
    this.state = 'MENU';
    this.modalOverlayOpen = false;
    this.player.enabled = false;
    this.player.inventoryOpen = false;
    this.wasLockedDuringPlay = false;
    if (this.ui.el.damageOverlay) this.ui.el.damageOverlay.style.opacity = '0';
    this.player.unlockPointer();
    this.ui.showMainMenu();
  }

  continueEndless() {
    this.audio.unlock();
    this.audio.setPlaying(true);
    this.environment.continueAfterDawn();
    this.state = 'PLAYING';
    this.player.enabled = true;
    this.player.inventoryOpen = false;
    this.modalOverlayOpen = false;
    this.ui.showGameplayHUD();
    this.player.requestLock();
  }

  trySkipDay() {
    if (this.network.active) {
      this.network.socket.emit('room:skip');
      this.ui.showToast('Voto enviado para pular o dia.', 2200);
      return;
    }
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

      const locTag = this.cabin.getLocationTag(this.player.position);
      // Gerador ligado recarrega bateria do jogador quando dentro da cabana!
      if (this.cabin.generator?.isRunning && locTag !== 'FOREST') {
        this.player.flashlightBattery = Math.min(100, this.player.flashlightBattery + dt * 2.8);
      }

      if (this.loot) this.loot.update(dt);
      if (this.zombies && (!this.network.active || this.network.isHost)) {
        this.zombies.update(
          dt,
          this.player,
          this.network.active ? [...this.network.peers.values()] : []
        );
      }
      if (this.combat) this.combat.update(dt);
      this.network.update(dt);

      const hpRatio = this.player.health / Math.max(1, this.player.maxHealth || 100);
      this.audio.update(
        dt,
        this.camera,
        this.zombies.zombies,
        cycleState.isNight,
        hpRatio,
        cycleState.activeEvent === 'STORM'
      );

      if (!prevBleeding && this.player.isBleeding && !this.player.isDead) {
        this.ui.showToast(this.ui.t('notifyBleedingStart'), 3500);
      }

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
      // Camera de vigilancia crepuscular orbitando a cabana 3D iluminada no menu inicial
      this.menuOrbitAngle += dt * 0.09;
      const r = 13.8;
      const cx = Math.sin(this.menuOrbitAngle) * r + 2.2;
      const cz = Math.cos(this.menuOrbitAngle) * r + 2.0;
      this.camera.position.set(cx, 3.3, cz);
      this.camera.lookAt(-1.2, 1.5, 0);
      if (this.environment) {
        this.environment.phase = 'DAY';
        this.environment.phaseElapsed = CONFIG.DAY_DURATION * 0.86;
        this.environment.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.environment.updateCycleVisuals(0);
      }
      this.cabin.update(dt, true, 0.25);
      if (this.loot) this.loot.update(dt);
    }

    this.bloodCameraTime = Math.max(0, this.bloodCameraTime - dt);
    const bloodOverlay = document.getElementById('blood-camera-overlay');
    if (bloodOverlay) {
      bloodOverlay.style.opacity = String(
        this.settings.gore !== false ? Math.min(0.8, this.bloodCameraTime / 2) : 0
      );
    }

    const maxHp = this.player?.maxHealth || 100;
    const lowHealthFactor =
      this.state === 'PLAYING' && this.player && this.player.health < maxHp * 0.35
        ? 1 - this.player.health / (maxHp * 0.35)
        : 0;
    const isBloodMoon = this.environment?.activeEvent === 'BLOOD_MOON';

    if (this.settings.bodycam !== false && this.postfx) {
      this.postfx.render(dt, this.player?.damageFlash || 0, {
        nightVision: Boolean(this.state === 'PLAYING' && this.player?.nightVisionOn),
        lowHealth: lowHealthFactor,
        bloodMoon: isBloodMoon ? 1 : 0
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ZombieSurvivalGame();
});
