import * as THREE from 'three';
import { CONFIG, loadSettings } from './config.js?v=1.6.2';
import { SeededRNG, createPS2TextureLibrary, CollisionSystem } from './utils.js?v=1.6.2';
import { ITEMS, applyOperativeSkinToHands } from './items.js?v=1.6.2';
import { InventorySystem } from './inventory.js?v=1.6.2';
import { LootManager } from './loot.js?v=1.6.2';
import { CabinWorld } from './world.js?v=1.6.2';
import { ForestEnvironment } from './environment.js?v=1.6.2';
import { PlayerController } from './player.js?v=1.6.2';
import { ZombieManager } from './zombies.js?v=1.6.2';
import { CombatSystem } from './combat.js?v=1.6.2';
import { UIManager } from './ui.js?v=1.6.2';
import { GameAudio } from './audio.js?v=1.6.2';
import { BodycamPostFX } from './postfx.js?v=1.6.2';
import { NetworkManager } from './network.js?v=1.6.2';
import { DIFFICULTIES, ACHIEVEMENTS, STORY_META, ProgressionSystem } from './progression.js?v=1.6.2';
import { MobileTouchController } from './mobile.js?v=1.6.2';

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

    // Diagnostico de falhas em producao (Android/WebView): qualquer erro de frame fica
    // registrado em window.__game.__loopErrors em vez de matar a animacao para sempre.
    this.__loopErrors = [];
    this.__loopToken = 0;
    this.__lastErrorToastAt = 0;
    this.__lastErrorKey = '';
    this.__lastErrorLogAt = 0;
    this.lastFrameTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.bindCrashDiagnostics();

    this.textures = createPS2TextureLibrary();
    applyOperativeSkinToHands(this.textures, this.progression.getSelectedSkin());
    this.scoreboardOpen = false;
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
    this.runPlaySeconds = 0;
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
        onSkinSelected: (skin) => {
          this.audio.sound('ui');
          if (this.player) this.player.refreshOperativeSkin(skin);
          if (this.network?.connected) this.network.socket.emit('room:skin', skin.id);
          this.ui.showToast(`Uniforme equipado: ${skin.namePt}`, 2400);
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
    this.ui.onVoiceTrigger = (voiceKey, opts) => this.audio.playVoice(voiceKey, opts);
    this.ui.onVoiceStop = (channel) => this.audio.stopVoiceChannel(channel);
    this.pendingVoiceTimers = [];

    this.progression.onLevelUp = (lvl) => {
      this.audio.sound('levelup');
      const isEn = this.settings.language === 'en';
      this.ui.showAchievementToast(
        isEn ? `Level ${lvl} Reached! (+1 Skill Point [K])` : `Nível ${lvl} Alcançado! (+1 Ponto [K])`,
        isEn ? 'SURVIVOR PROMOTION' : 'SUBIU DE NÍVEL'
      );
    };

    this.progression.onAchievement = (ach) => {
      const isEn = this.settings.language === 'en';
      if (ach.isPlatinum) {
        this.audio.sound('platinum');
        this.ui.showWaveBanner('🏆 JOGO PLATINADO (100%) — FANTASMA DE PLATINA DESBLOQUEADO!', 6400);
        this.ui.showAchievementToast(
          isEn ? ach.nameEn : ach.namePt,
          isEn ? '🏆 PLATINUM TROPHY UNLOCKED' : '🏆 TROFÉU DE PLATINA CONQUISTADO',
          true
        );
      } else {
        this.audio.sound('levelup');
        this.ui.showAchievementToast(
          isEn ? ach.nameEn : ach.namePt,
          isEn ? 'ACHIEVEMENT UNLOCKED' : 'CONQUISTA DESBLOQUEADA',
          false
        );
      }
      this.ui.syncDifficultySelector();
    };

    this.network = new NetworkManager(this);
    this.ui.setLoadingProgress(75, 'CONSTRUINDO CABANA & FLORESTA PROCEDURAL...');
    this.buildWorldSession();
    this.mobile = new MobileTouchController(this);
    this.applyRuntimeSettings();
    this.bindGlobalKeys();
    this.ui.hideLoadingScreen();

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
    this.armLoop();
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
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        const active = this.inventory.getActiveItem();
        this.player.syncEquippedViewmodel(active ? active.itemId : null);
      } else {
        this.player.clearViewmodelState();
      }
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
      preset,
      String(seedValue)
    );
    this.cabin.placeOutdoorLoreNotes(this.environment);
    this.runPlaySeconds = 0;
    this.tornadoSkyWarned = false;
    this.tornadoDebrisHitTimer = 0.8;
    this.tornadoCabinGustTimer = 2.4;
    this.tornadoWindowWarnTimer = 0;
    this.clearPendingVoices();
    this.audio.stopVoiceChannel('radio');
    this.audio.stopVoiceChannel('elias');
    this.audio.stopVoiceChannel('player');
    if ((this.progression.data.storyFragments || []).length >= 5 && this.environment.tornado) {
      this.environment.tornado.storyClimaxReady = true;
    }
    if (this.progression.hasStoryFragment('frag_elias_book')) {
      this.cabin.spawnBasementStoryFragment();
    }

    const lootRng = new SeededRNG(`${seedValue}-LOOT`);
    this.loot = new LootManager(
      this.scene,
      this.textures,
      lootRng,
      this.environment,
      this.collision
    );

    // Unifica oclusores da Cabana + Floresta (POIs/carros/poco) + Caixotes/Suprimentos
    this.cabin.occluders.push(...this.environment.occluders, ...this.loot.occluders);

    // Eventos Dinamicos (Tempestade, Chuva Torrencial, Lua de Sangue, Apagao, Queda de Suprimentos, Tornado F4)
    this.environment.onLightning = () => {
      this.audio.sound('thunder');
    };

    this.environment.onTornadoTouchdown = () => {
      this.audio.sound('tornado_siren');
      this.audio.sound('thunder');
      this.scheduleVoice(1100, 'radio_tornado_touchdown', {
        channel: 'radio',
        globalBroadcast: true
      });
      this.scheduleVoice(8200, 'elias_tornado_warning', {
        channel: 'elias',
        worldPos: this.cabin?.survivorNpc?.worldPos
      });
      if (this.player) {
        this.player.screenShake = Math.max(this.player.screenShake, 0.85);
      }
      this.ui.showWaveBanner('🌪 TORNADO CATEGORIA F4 NO SOLO!', 6800);
      this.ui.showToast('⚠ Faltam ~2 min para o amanhecer: abrigue-se na Cabana ou Porão e fique longe de janelas abertas!', 5600);
    };

    this.environment.onDynamicEvent = (kind, active) => {
      if (kind === 'BLACKOUT') {
        this.cabin.blackoutActive = active;
        if (active) {
          this.audio.playVoice('radio_blackout', {
            channel: 'radio',
            globalBroadcast: true,
            cooldownMs: 25000
          });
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
        if (active) {
          this.audio.playVoice('radio_storm', {
            channel: 'radio',
            globalBroadcast: true,
            cooldownMs: 25000
          });
          this.ui.showWaveBanner('⚡ TEMPESTADE ELÉTRICA NA MATA', 4600);
        }
      } else if (kind === 'HEAVY_RAIN') {
        if (active) {
          this.audio.playVoice('radio_heavy_rain', {
            channel: 'radio',
            globalBroadcast: true,
            cooldownMs: 25000
          });
          this.ui.showWaveBanner('🌧 CHUVA TORRENCIAL — PASSOS E VISÃO ABAFADOS', 4600);
        }
      } else if (kind === 'BLOOD_MOON') {
        if (active) {
          this.audio.playVoice('radio_blood_moon', {
            channel: 'radio',
            globalBroadcast: true,
            cooldownMs: 25000
          });
          this.scheduleVoice(7200, 'elias_blood_moon', {
            channel: 'elias',
            worldPos: this.cabin?.survivorNpc?.worldPos
          });
          this.ui.showWaveBanner('🩸 LUA DE SANGUE — INFECTADOS FURIOSOS', 5200);
        }
      } else if (kind === 'SUPPLY_DROP' && active) {
        if (this.network.active && !this.network.isHost) return;
        const drop = this.loot.spawnSupplyDrop();
        if (drop) {
          // Adiciona novos oclusores do caixote militar a lista global
          for (const m of this.loot.occluders) {
            if (!this.cabin.occluders.includes(m)) this.cabin.occluders.push(m);
          }
          if (this.network.active) this.network.sendAirdrop(drop);
          this.audio.sound('radio');
          this.audio.playVoice('radio_airdrop_inbound', {
            channel: 'radio',
            globalBroadcast: true,
            cooldownMs: 12000
          });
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
      this.clearPendingVoices();
      this.audio.stopVoiceChannel('radio');
      this.audio.stopVoiceChannel('elias');
      this.audio.stopVoiceChannel('player');
      this.audio.sound('dawn_chime');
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
    if (this.network?.initSceneLightPool) {
      this.network.initSceneLightPool(this.scene);
    }
    this.postfx = new BodycamPostFX(this.renderer, this.scene, this.camera);

    this.itemsLootedCount = 0;
    this.planksBuiltCount = 0;
    this.deathModalScheduled = false;
    this.giveStarterLoadout();
    this.handleResize();
    this.prewarmWorldShadersAndTextures();
  }

  prewarmWorldShadersAndTextures() {
    if (!this.renderer || !this.scene || !this.camera) return;
    try {
      // 1. Pre-sobe todas as texturas procedurais CanvasTexture para a VRAM durante a tela de carregamento
      if (this.textures && typeof this.renderer.initTexture === 'function') {
        for (const tex of Object.values(this.textures)) {
          if (tex && tex.isTexture) this.renderer.initTexture(tex);
        }
      }

      // 2. Pre-compila 100% dos programas GLSL (Cabana + Floresta + Zumbis + Gore + Combate + Todas as Luzes permanentes!)
      const prewarmGroup = new THREE.Group();
      const dummyGeom = new THREE.BoxGeometry(0.01, 0.01, 0.01);
      const matsToWarm = new Set();

      if (this.zombies?.sharedMaterials) {
        for (const clsMats of Object.values(this.zombies.sharedMaterials)) {
          for (const m of Object.values(clsMats)) {
            if (m && m.isMaterial) matsToWarm.add(m);
            if (m?.map && typeof this.renderer.initTexture === 'function') {
              this.renderer.initTexture(m.map);
            }
          }
        }
      }
      if (this.combat?.sharedMats) {
        for (const m of Object.values(this.combat.sharedMats)) {
          if (m && m.isMaterial) matsToWarm.add(m);
        }
      }

      for (const mat of matsToWarm) {
        const dm = new THREE.Mesh(dummyGeom, mat);
        dm.frustumCulled = false;
        prewarmGroup.add(dm);
      }
      prewarmGroup.position.set(0, 1.5, 0);
      this.scene.add(prewarmGroup);
      this.scene.updateMatrixWorld(true);
      this.renderer.compile(this.scene, this.camera);
      this.scene.remove(prewarmGroup);
      dummyGeom.dispose();
    } catch (_err) {
      // Fallback seguro em ambientes headless sem WebGL completo
    }
  }

  getCardinalFromOrigin(x, z) {
    const ang = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
    const dirs = ['NORTE', 'NORDESTE', 'LESTE', 'SUDESTE', 'SUL', 'SUDOESTE', 'OESTE', 'NOROESTE'];
    return dirs[Math.round(ang / 45) % 8];
  }

  scheduleVoice(delayMs, voiceKey, opts = {}) {
    const timer = setTimeout(() => {
      if (this.state === 'PLAYING' && this.player && !this.player.isDead) {
        this.audio.playVoice(voiceKey, opts);
      }
    }, delayMs);
    this.pendingVoiceTimers.push(timer);
  }

  clearPendingVoices() {
    if (!this.pendingVoiceTimers) return;
    for (const t of this.pendingVoiceTimers) clearTimeout(t);
    this.pendingVoiceTimers.length = 0;
  }

  wireStage3Callbacks() {
    this.zombies.onWaveStart = (waveNum) => {
      this.audio.sound('wave_horn');
      if (waveNum === 1) {
        this.scheduleVoice(1700, 'radio_nightfall', {
          channel: 'radio',
          globalBroadcast: true,
          cooldownMs: 45000
        });
      }
      this.ui.showWaveBanner(`${this.ui.t('notifyWaveIncoming')} — ONDA ${waveNum}`, 4800);
    };

    this.zombies.onZombieSound = (kind, pos) => {
      this.audio.sound(kind, pos);
    };

    this.zombies.onAcidSpitFired = (startPos, vel, dmg) => {
      if (this.network.active && this.network.isHost) {
        this.network.sendFx('spit', startPos, vel, '', { dmg });
      }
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
      if (
        res &&
        res.worldPos &&
        this.loot &&
        (res.hitBarricade || res.hitLockedDoor || res.brokeWindow)
      ) {
        this.loot.spawnWoodSplinters(
          res.worldPos,
          res.destroyedPlank || res.brokeLock ? 14 : 4
        );
      }
      if (res && res.worldPos) {
        if (res.brokeWindow) {
          this.audio.sound('glass_break', res.worldPos);
        } else if (res.brokeLock) {
          this.audio.sound('door_locked_breach', res.worldPos);
        } else if (res.hitLockedDoor) {
          this.audio.sound('door_locked_hit', res.worldPos);
        } else if (res.destroyedPlank) {
          this.audio.sound('wood_break', res.worldPos);
        } else if (res.openedUnlockedDoor) {
          this.audio.sound('door', res.worldPos);
        } else {
          this.audio.sound('wood_hit', res.worldPos);
        }
        if (this.network.active && this.network.isHost) {
          this.network.sendFx('barricade_hit', res.worldPos, null, '', {
            destroyed: Boolean(res.destroyedPlank || res.brokeLock),
            lockedDoor: Boolean(res.hitLockedDoor)
          });
          this.network.syncObjectsNow();
        }
      }
      if (res && res.destroyedPlank) {
        this.ui.showToast(this.ui.t('notifyPlankBroken'), 2400);
      } else if (res && res.brokeLock) {
        this.ui.showToast(this.ui.t('notifyDoorBreached'), 2800);
      }
    };

    this.combat.onBloodSplash = () => {
      this.bloodCameraTime = Math.min(4, this.bloodCameraTime + 1.7);
    };
    this.combat.onSound = (kind, pos, extra) => this.audio.sound(kind, pos, extra);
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
    this.combat.onCheckFriendlyFire = (raycaster, maxDist, rawDmg) => {
      if (this.network.active) this.network.checkFriendlyFire(raycaster, maxDist, rawDmg);
    };
    this.combat.onCombatFx = (kind, pos, vel, trapType) => {
      if (this.network.active) this.network.sendFx(kind, pos, vel, trapType);
    };
    this.combat.onTrapAction = (op, payload, cb) => {
      if (this.network.active) this.network.sendTrapAction(op, payload, cb);
      else if (cb) cb(true);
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

  spawnWorldDrop(itemId, count, durability, origin, forward, loadedAmmo = null) {
    this.audio.sound('drop');
    if (this.network.active && this.network.connected) {
      const dropDist = 1.0;
      let tx = origin.x + forward.x * dropDist;
      let tz = origin.z + forward.z * dropDist;
      let groundY = this.collision ? this.collision.getSupportHeight(tx, tz, origin.y + 0.2) : 0;
      if (Math.abs(groundY - origin.y) > 1.2) {
        tx = origin.x + forward.x * 0.35;
        tz = origin.z + forward.z * 0.35;
        groundY = this.collision ? this.collision.getSupportHeight(tx, tz, origin.y + 0.2) : origin.y;
      }
      this.network.sendDrop({
        itemId,
        count,
        durability,
        loadedAmmo,
        x: tx,
        y: groundY,
        z: tz,
        rotY: Math.random() * Math.PI * 2
      });
      return;
    }
    this.loot.dropItemInWorld(itemId, count, durability, origin, forward, loadedAmmo);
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
    this.audio.sound('consume', null, usedItemId);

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
    this.spawnWorldDrop(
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
    this.network.syncObjectsNow();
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
    this.audio.sound('hammer', barricade.worldPos);
    if (this.zombies) {
      this.zombies.notifyNoise(barricade.worldPos, 20.0, 'hammering');
    }
    this.network.syncObjectsNow();
    this.ui.showToast(`${this.ui.t('notifyBarricadeRepaired')} (${res.summary.pct}%)`, 2200);
    return true;
  }

  tryRemoveBarricadePlank(barricade) {
    if (!barricade || barricade.planks.length === 0) return false;
    const removed = this.cabin.removeBarricadePlank(barricade);
    if (!removed || !removed.ok) return false;

    this.audio.sound('pry', barricade.worldPos);
    if (this.inventory.hasItem('crowbar', 1)) {
      this.inventory.damageToolById('crowbar', 1);
    }

    if (removed.recoveredPlank) {
      const res = this.inventory.addItem('plank', 1);
      if (res.remaining > 0) {
        const { origin, forward } = this.getPlayerDropTransform();
        this.spawnWorldDrop('plank', 1, null, origin, forward);
      }
    }

    if (this.zombies) {
      this.zombies.notifyNoise(barricade.worldPos, 16.0, 'pry');
    }

    this.loot.spawnWoodSplinters(barricade.worldPos, 6);
    this.network.syncObjectsNow();
    this.ui.showToast(this.ui.t('notifyPlankRemoved'), 2200);
    return true;
  }

  tryApplyBarbedWire(barricade) {
    if (!barricade || barricade.planks.length === 0) {
      this.ui.showToast('Pregue ao menos 1 tábua antes de instalar Arame Farpado!', 2400);
      return false;
    }
    if (barricade.hasBarbedWire) {
      this.ui.showToast('Esta barricada já está reforçada com Arame Farpado.', 2000);
      return false;
    }
    if (!this.inventory.hasItem('barbed_wire', 1)) {
      this.ui.showToast('Você precisa de Arame Farpado na mochila.', 2200);
      return false;
    }
    const res = this.cabin.addBarbedWire(barricade);
    if (!res?.ok) return false;
    this.inventory.consumeItemById('barbed_wire', 1);
    this.player.playActionAnimation('hammer_blow');
    this.audio.sound('wire', barricade.worldPos);
    this.progression.addXP(15);
    this.network.syncObjectsNow();
    this.ui.showToast('⚡ Arame Farpado instalado! Zumbis sofrem dano ao atacar.', 2600);
    return true;
  }

  handleQuickBarricadeKey() {
    if (this.state !== 'PLAYING' || this.player.isDead || this.player.isDowned) return;
    const f = this.player.focusedInteractable;
    const barr = f ? f.barricade || f.windowObj?.barricade || f.door?.barricade : null;
    if (!barr) {
      this.ui.showToast('Mire em uma janela ou porta para barricar [B].', 1800);
      return;
    }
    const active = this.inventory.getActiveItem();
    if (
      barr.planks.length > 0 &&
      !barr.hasBarbedWire &&
      this.inventory.hasItem('barbed_wire', 1) &&
      (active?.itemId === 'barbed_wire' ||
        barr.planks.length >= CONFIG.MAX_BARRICADE_PLANKS ||
        !this.inventory.hasItem('plank', 1))
    ) {
      this.tryApplyBarbedWire(barr);
      return;
    }
    if (barr.planks.length < CONFIG.MAX_BARRICADE_PLANKS && this.inventory.hasItem('plank', 1)) {
      this.tryBuildBarricade(barr);
      return;
    }
    if (barr.planks.length > 0 && !barr.hasBarbedWire && this.inventory.hasItem('barbed_wire', 1)) {
      this.tryApplyBarbedWire(barr);
      return;
    }
    const sum = this.cabin.getBarricadeSummary(barr);
    if (sum.needsRepair) {
      this.tryRepairBarricade(barr);
      return;
    }
    this.tryBuildBarricade(barr);
  }

  strikeBarricade(barricade, activeOverride = null) {
    if (!barricade) return false;
    const activeItem = activeOverride || this.inventory.getActiveItem();

    if (activeItem && activeItem.itemId === 'barbed_wire') {
      return this.tryApplyBarbedWire(barricade);
    }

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

    this.audio.sound(res.destroyedPlank ? 'wood_break' : 'wood_hit', res.worldPos);
    this.loot.spawnWoodSplinters(res.worldPos, res.destroyedPlank ? 14 : 5);
    if (this.network.active) {
      this.network.sendFx('barricade_hit', res.worldPos, null, '', {
        destroyed: Boolean(res.destroyedPlank)
      });
      this.network.syncObjectsNow();
    }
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

    this.player.onPrimaryCombatAction = (mode, fromAutoHold, isHeavy = false) => {
      if (this.combat) this.combat.handlePrimaryAction(mode, fromAutoHold, isHeavy);
    };

    this.player.onQuickBarricadeKey = () => this.handleQuickBarricadeKey();

    this.player.onReloadWeapon = () => {
      return this.combat ? this.combat.tryReloadActiveWeapon() : false;
    };

    this.player.onPlaceTrap = () => {
      return this.combat ? this.combat.tryPlaceActiveTrap() : false;
    };

    this.player.onShove = (origin, forward, forceMult) => {
      this.audio.sound('shove');
      if (this.network.active) this.network.sendFx('shove', this.player.position);
      if (this.postfx) this.postfx.triggerRecoil(0.24);
      if (this.zombies) {
        const pushed = this.zombies.shoveZombies(origin, forward, 2.35, forceMult);
        if (pushed > 0) {
          this.ui.flashHitmarker({ killed: false, headshot: false });
        }
      }
    };

    this.player.onPlayerSfx = (kind, extra) => {
      this.audio.sound(kind, null, extra);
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
        this.cabin.spawnBasementStoryFragment();
        this.progression.addXP(25);
        this.network.syncObjectsNow();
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
        this.cabin.spawnBasementStoryFragment();
        if (this.zombies) this.zombies.notifyNoise(gen.worldPos, 24.0, 'generator');
        this.ui.showToast(`⚙ Gerador LIGADO (${Math.round(gen.fuel)}%) — Holofotes e recarga ativos!`, 3000);
      } else {
        this.audio.sound('switch', gen.worldPos);
        this.ui.showToast('Gerador desligado para economizar combustível.', 2400);
      }
      this.network.syncObjectsNow();
    };

    this.player.onRadioInteract = (radio) => {
      this.audio.sound('radio', radio.worldPos);

      // Se as 6 paginas rasgadas do quebra-cabeca foram reunidas, transmite o Dossie Eclipse e ZERA A HISTORIA!
      if (this.progression.canCompleteStory()) {
        this.progression.completeStory();
        this.audio.sound('dawn_chime');
        if (this.network.active) {
          this.network.sendFx('story_clear', radio.worldPos);
        }
        this.ui.showWaveBanner('📡 CÓDIGO 49-17-82 TRANSMITIDO — HISTÓRIA ZERADA!', 5800);
        this.openSubModalFromGame('story_finale');
        return;
      }

      const cs = this.environment.getCycleState();
      if (cs.isNight && radio.cooldown <= 0) {
        radio.cooldown = 180;
        radio.dropsCalled += 1;
        this.progression.unlockAchievement('air_drop');
        this.progression.addXP(30);
        const drop = this.loot.spawnSupplyDrop();
        if (drop) {
          for (const m of this.loot.occluders) {
            if (!this.cabin.occluders.includes(m)) this.cabin.occluders.push(m);
          }
          if (this.network.active) this.network.sendAirdrop(drop);
          this.audio.playVoice('radio_airdrop_inbound', {
            channel: 'radio',
            worldPos: radio.worldPos
          });
          const dir = this.getCardinalFromOrigin(drop.x, drop.z);
          this.ui.showWaveBanner(`📦 SUPRIMENTO MILITAR LANÇADO AO ${dir}!`, 5200);
          this.ui.showToast(`Rádio 142.8 MHz: Carga aérea caindo ao ${dir} (${Math.round(Math.hypot(drop.x, drop.z))}m)!`, 4500);
        }
        this.network.syncObjectsNow();
        return;
      }
      const forecast = this.environment.getRadioForecastKey();
      const forecastVoiceMap = {
        NIGHTFALL_SOON:
          cs.isNight && radio.cooldown > 0 ? 'radio_no_signal_cooldown' : 'radio_nightfall',
        STORM: 'radio_storm',
        HEAVY_RAIN: 'radio_heavy_rain',
        BLACKOUT: 'radio_blackout',
        BLOOD_MOON: 'radio_blood_moon',
        TORNADO_FORMING: 'radio_tornado_forming',
        TORNADO: 'radio_tornado_touchdown'
      };
      this.audio.playVoice(forecastVoiceMap[forecast] || 'radio_nightfall', {
        channel: 'radio',
        worldPos: radio.worldPos
      });
      const forecastMsg = {
        NIGHTFALL_SOON: 'Rádio 142.8 MHz: Escuridão se aproxima. Fortifique janelas e abasteça o gerador.',
        STORM: 'Rádio 142.8 MHz: Frente de Tempestade Elétrica detectada na região.',
        HEAVY_RAIN: 'Rádio 142.8 MHz: Chuva Torrencial intensa reduzindo visibilidade na mata.',
        BLACKOUT: 'Rádio 142.8 MHz: Instabilidade na rede elétrica — risco de Apagão iminente.',
        BLOOD_MOON: 'Rádio 142.8 MHz: Anomalia atmosférica Lua de Sangue em curso.',
        TORNADO_FORMING: 'Rádio 142.8 MHz: ⚠ ALERTA — Supercélula em rotação no céu! Risco de Tornado antes do amanhecer!',
        TORNADO: 'Rádio 142.8 MHz: 🌪 EMERGÊNCIA — Tornado F4 no solo! Permaneça no Porão ou Cabana barricada!'
      };
      this.ui.showToast(forecastMsg[forecast] || forecastMsg.NIGHTFALL_SOON, 4400);
    };

    this.player.onWellInteract = (well) => {
      if (!well) return;
      if (well.cooldown > 0) {
        this.ui.showToast(`Poço ainda recarregando água subterrânea (${Math.ceil(well.cooldown)}s).`, 2400);
        return;
      }
      well.cooldown = 45.0;
      well.animTimer = 1.1;
      this.player.thirst = Math.min(CONFIG.PLAYER_THIRST, this.player.thirst + 38);
      this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + 12);
      this.player.triggerUseAnim('water');
      const soundPos = well.worldPos || new THREE.Vector3(well.x, (well.y || 0) + 1.1, well.z);
      this.audio.sound('well_water', soundPos);
      this.audio.sound('consume', soundPos);
      if (this.zombies) this.zombies.notifyNoise(soundPos, 9.5, 'well');
      this.ui.showToast('💧 Água gelada puxada do poço (+38 Sede, +12 Fôlego)!', 3000);
    };

    this.player.onSecondWind = () => {
      this.audio.sound('second_wind');
      this.ui.showToast('⚡ SEGUNDO FÔLEGO! Empurrão de adrenalina (+35% força, +18 fôlego)!', 2800);
    };

    this.player.onStoryFragmentInteract = (fragmentId) => {
      const res = this.progression.collectStoryFragment(fragmentId);
      if (!res) return;
      this.audio.sound('page_turn');
      if (fragmentId === 'frag_elias_book') {
        this.cabin.spawnBasementStoryFragment();
      }
      this.openSubModalFromGame('story_fragment', res.fragment);
      if (res.allCollected && !this.progression.data.storyCompleted) {
        this.ui.showToast(
          '🧩 QUEBRA-CABEÇA COMPLETO (6/6)! Transmita o código 49-17-82 no Rádio Militar [E]!',
          4600
        );
      } else if (res.isNew) {
        this.ui.showToast(
          `✂ Página Rasgada (${this.progression.data.storyFragments.length}/6) adicionada ao Quebra-Cabeça (+65 XP)!`,
          3400
        );
      }
    };

    this.player.onNoteInteract = (noteId) => {
      const res = this.progression.collectNote(noteId);
      if (!res) return;
      this.audio.sound('page_turn');
      this.openSubModalFromGame('lore', res.note);
      if (res.isNew) {
        this.ui.showToast('📄 Novo Registro adicionado aos Diários (+45 XP)!', 2800);
      }
    };

    this.player.onNpcInteract = (npc) => {
      const dayNum = this.environment?.dayNumber || 1;
      this.audio.sound('radio', npc.worldPos);
      const { origin, forward } = this.getPlayerDropTransform();
      const giveOrDrop = (itemId, count) => {
        const res = this.inventory.addItem(itemId, count);
        if (res.remaining > 0 && this.loot) {
          this.spawnWorldDrop(itemId, res.remaining, null, origin, forward);
        }
      };

      // Entrega da 6a e ultima pagina rasgada da historia diretamente pelo Sargento Elias!
      if (
        !this.progression.hasStoryFragment('frag_elias_confession') &&
        this.progression.hasStoryFragment('frag_elias_book') &&
        ((this.progression.data.storyFragments || []).length >= 3 || npc.tradesDone >= 1)
      ) {
        const res = this.progression.collectStoryFragment('frag_elias_confession');
        if (res) {
          this.audio.sound('page_turn');
          this.audio.playVoice('elias_final_page_confession', {
            channel: 'elias',
            worldPos: npc.worldPos
          });
          this.openSubModalFromGame('story_fragment', res.fragment);
          this.ui.showToast(
            '🎖 Sargento Elias entregou a ÚLTIMA PÁGINA RASGADA do Dossiê Eclipse!',
            4400
          );
          return;
        }
      }

      if (npc.lastGiftDay < dayNum) {
        npc.lastGiftDay = dayNum;
        giveOrDrop('ammo_9mm', 14);
        giveOrDrop('bandage', 1);
        giveOrDrop('barbed_wire', 1);
        this.progression.addXP(25);
        this.network.syncObjectsNow();
        this.audio.playVoice('elias_daily_gift', { channel: 'elias', worldPos: npc.worldPos });
        this.ui.showToast(
          '🎖 Sargento Elias: "Pegue 9mm, atadura e arame farpado! Cobrirei o pátio da janela à noite!"',
          4200
        );
        return;
      }

      if (this.inventory.hasItem('scrap', 2) || this.inventory.hasItem('plank', 2)) {
        if (this.inventory.hasItem('scrap', 2)) this.inventory.consumeItemById('scrap', 2);
        else this.inventory.consumeItemById('plank', 2);
        npc.tradesDone += 1;
        this.progression.unlockAchievement('elias_ally');
        giveOrDrop('ammo_shells', 6);
        giveOrDrop('molotov', 1);
        this.progression.addXP(20);
        this.network.syncObjectsNow();
        this.audio.playVoice('elias_trade_done', { channel: 'elias', worldPos: npc.worldPos });
        this.ui.showToast(
          '🎖 Sargento Elias: "Troca feita! 6x Cartuchos Cal.12 e 1x Coquetel Molotov entregues."',
          3800
        );
      } else {
        this.audio.playVoice('elias_trade_need_items', { channel: 'elias', worldPos: npc.worldPos });
        this.ui.showToast(
          '🎖 Sargento Elias: "Traga 2x Sucata ou 2x Tábua para trocar por Cartuchos Cal.12 + Molotov!"',
          3400
        );
      }
    };

    this.player.onPlayerDowned = (downed) => {
      if (downed) {
        this.audio.sound('hurt');
        this.ui.showToast('⚠ Você caiu abatido! Aguarde um aliado segurar [E] para reanimá-lo!', 4200);
      }
    };

    this.player.onPlayerHurt = () => {
      this.audio.sound('hurt');
      if (this.postfx) this.postfx.triggerRecoil(0.55);
    };

    this.player.onEmitNoise = (pos, radius, kind) => {
      if (kind === 'footstep') {
        const loc = this.cabin ? this.cabin.getLocationTag(pos) : 'FOREST';
        const surface = loc === 'BASEMENT' ? 'stone' : loc === 'FOREST' ? 'grass' : 'wood';
        this.audio.sound('footstep', null, {
          surface,
          sprint: Boolean(this.player.isSprinting),
          crouch: Boolean(this.player.isCrouching)
        });
      }
      if (this.zombies) this.zombies.notifyNoise(pos, radius, kind);
    };

    this.player.onPlayerDeath = (source = 'zombie') => {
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
          hardcoreReset,
          deathSource: source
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

      if (focus.type === 'peer_downed' && focus.peerId) {
        return {
          canHoldE: true,
          duration: 2.1 / perkSpeed,
          execute: () => {
            if (this.network.active) this.network.sendRevive(focus.peerId);
          }
        };
      }
      if (focus.type === 'well' && (focus.wellObj || focus.well)) {
        const w = focus.wellObj || focus.well;
        if (w.cooldown <= 0) {
          return {
            canHoldE: true,
            duration: 0.55 / perkSpeed,
            execute: () => this.player.onWellInteract(w)
          };
        }
        return null;
      }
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
        this.audio.sound('pickup');
        this.loot.removePickup(pickup);
        this.itemsLootedCount += res.added;
        this.ui.showToast(
          `${this.ui.t('notifyPickedUp')}: ${this.ui.itemName(def)} x${res.added}`,
          2200
        );
      } else if (res.added > 0 && res.remaining > 0) {
        this.audio.sound('pickup');
        pickup.count = res.remaining;
        this.itemsLootedCount += res.added;
        this.ui.showToast(
          `Pegou parcial (${this.ui.itemName(def)} x${res.added}) — Limite de peso atingido!`,
          3000
        );
      } else {
        this.audio.sound('dry');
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
        this.network.claim(`container_${container.id}`, (ok) => {
          if (ok) this.player.onContainerSearch(container, true);
          else this.ui.showToast('Caixote já aberto ou conexão perdida.', 2500);
        });
        return;
      }
      this.audio.sound('rummage', container.position);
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
          this.spawnWorldDrop(entry.itemId, res.remaining, null, origin, forward);
          names.push(`${this.ui.itemName(def)} x${res.remaining} (no chão)`);
        }
      }
      this.progression.addXP(12);
      // Abrir uma Caixa Militar de Suprimento Aereo tambem entrega o Manifesto Rasgado VANT-07 (Pag. 5/6)!
      if (String(container.id || '').startsWith('airdrop_') && !this.progression.hasStoryFragment('frag_airdrop_manifest')) {
        const fragRes = this.progression.collectStoryFragment('frag_airdrop_manifest');
        if (fragRes?.isNew) {
          names.push('✂ Manifesto Rasgado VANT-07 (Pág. 5/6)');
        }
      }
      this.ui.showToast(`${this.ui.t('notifyContainerOpened')}: ${names.join(', ')}`, 3800);
    };

    this.player.onWindowToggle = (windowObj) => {
      const res = this.cabin.toggleWindow(windowObj);
      if (res.action === 'barricaded_blocked') {
        this.audio.sound('latch');
        this.ui.showToast('Janela bloqueada por tábuas! Segure [X] para remover.', 2400);
      } else {
        this.audio.sound('window', new THREE.Vector3(windowObj.x, windowObj.y, windowObj.z));
        this.network.syncObjectsNow();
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
        this.audio.sound('reload');
        this.inventory.consumeItemById('battery', 1);
        this.player.flashlightBattery = Math.min(100, this.player.flashlightBattery + 65);
        this.ui.showToast('Pilha trocada (+65% Bateria)!', 2200);
      } else if (this.inventory.hasItem('heavy_battery', 1)) {
        this.player.playActionAnimation('battery_swap', { itemId: 'heavy_battery' });
        this.audio.sound('reload');
        this.inventory.consumeItemById('heavy_battery', 1);
        this.player.flashlightBattery = 100;
        this.ui.showToast('Bateria industrial instalada (100%)!', 2200);
      } else {
        this.audio.sound('dry');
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
      } else {
        this.network.syncObjectsNow();
      }
    };

    this.player.onDoorLockToggle = (door) => {
      const lockedNow = this.cabin.toggleDoorLock(door);
      this.audio.sound('latch');
      this.player.doorsLockedCount += 1;
      this.network.syncObjectsNow();
      this.ui.showToast(
        lockedNow ? this.ui.t('notifyDoorLocked') : this.ui.t('notifyDoorUnlocked'),
        2000
      );
      return lockedNow;
    };

    this.player.onLampToggle = (lamp) => {
      const isOn = this.cabin.toggleLamp(lamp);
      this.audio.sound('switch');
      this.network.syncObjectsNow();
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

  hasBlockingGameplayModalOpen() {
    const u = this.ui?.el;
    if (!u) return false;
    const isVisible = (el) => Boolean(el && !el.classList.contains('hidden'));
    return (
      isVisible(u.inventoryModal) ||
      isVisible(u.skillsModal) ||
      isVisible(u.loreReaderModal) ||
      isVisible(u.storyFinaleModal) ||
      isVisible(u.multiplayerModal) ||
      isVisible(u.pauseMenu) ||
      isVisible(u.settingsModal) ||
      isVisible(u.controlsModal) ||
      isVisible(u.infoModal) ||
      isVisible(u.goreModal) ||
      isVisible(u.dawnScreen) ||
      isVisible(u.deathScreen) ||
      Boolean(this.mobile?.isEditingHud) &&
        Boolean(this.mobile?.el?.hudEditorOverlay) &&
        !this.mobile.el.hudEditorOverlay.classList.contains('hidden')
    );
  }

  openSubModalFromGame(kind, payload = null) {
    if (this.state !== 'PLAYING' || this.player.isDead) return;
    if (this.mobile) this.mobile.resetAllTouches();
    this.modalOverlayOpen = true;
    this.player.inventoryOpen = true;
    this.wasLockedDuringPlay = false;
    this.player.keys.clear();
    this.player.unlockPointer();
    if (kind === 'skills') {
      this.ui.openSkillsModal(true);
    } else if (kind === 'lore') {
      this.ui.openLoreReader(payload);
    } else if (kind === 'story_fragment') {
      this.ui.openStoryFragmentReader(payload);
    } else if (kind === 'story_finale') {
      this.ui.openStoryFinaleModal();
    }
  }

  closeSubModalToGame() {
    if (this.mobile) this.mobile.resetAllTouches();
    this.modalOverlayOpen = false;
    if (this.player) this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    if (this.state === 'PLAYING' && this.player && !this.player.isDead) {
      this.player.enabled = true;
      if (!this.mobile?.isActive) {
        this.player.requestLock();
      }
    }
  }

  applyRuntimeSettings() {
    if (this.mobile) {
      this.mobile.syncMobileMode();
      this.mobile.syncFullscreenButtons();
    }
    this.network?.voice?.onSettingsChanged?.();
    const preset = this.getPreset();
    if (this.camera) {
      this.camera.fov = this.settings.fov || 76;
      this.camera.far = preset.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    const maxDpr = this.mobile?.isActive ? 1.25 : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = Boolean(preset.shadows);
    if (this.combat) this.combat.syncGoreSetting();
    this.audio.setVolume();
    if (this.settings.gore === false) this.bloodCameraTime = 0;
    document.body.classList.toggle('bodycam-off', this.settings.bodycam === false);
    this.handleResize();
  }

  handleResize() {
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
    const h = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
    const maxDpr = this.mobile?.isActive ? 1.25 : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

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
    if (this.mobile) this.mobile.resetAllTouches();
    this.player.keys.clear();
    this.player.isPrimaryMouseDown = false;
    this.player.inventoryOpen = true;
    this.modalOverlayOpen = false;
    this.wasLockedDuringPlay = false;
    this.player.unlockPointer();
    this.ui.showInventoryModal(this.inventory);
  }

  closeInventory() {
    if (!this.player) return;
    if (this.mobile) this.mobile.resetAllTouches();
    this.modalOverlayOpen = false;
    this.player.inventoryOpen = false;
    this.ui.showGameplayHUD();
    if (this.state === 'PLAYING' && !this.player.isDead) {
      this.player.enabled = true;
      if (!this.mobile?.isActive) {
        this.player.requestLock();
      }
    }
  }

  bindGlobalKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      // Placar Tatico (§7.13): [Tab] em Co-op ou [F1] em qualquer modo
      if (
        (e.code === 'F1' || (e.code === 'Tab' && this.network.active)) &&
        this.state === 'PLAYING'
      ) {
        e.preventDefault();
        if (!e.repeat) {
          this.scoreboardOpen = true;
          this.refreshScoreboardOverlay();
        }
        return;
      }

      if ((e.code === 'KeyI' || (e.code === 'Tab' && !this.network.active)) && !e.repeat) {
        if (this.state === 'PLAYING' && !this.player.isDead) {
          e.preventDefault();
          if (this.player.inventoryOpen) this.closeInventory();
          else this.openInventory();
        }
        return;
      }

      if (e.code === 'KeyE' && !e.repeat && this.state === 'PLAYING' && this.modalOverlayOpen) {
        const readerOpen = this.ui.el.loreReaderModal && !this.ui.el.loreReaderModal.classList.contains('hidden');
        const finaleOpen = this.ui.el.storyFinaleModal && !this.ui.el.storyFinaleModal.classList.contains('hidden');
        if (readerOpen || finaleOpen) {
          e.preventDefault();
          this.closeSubModalToGame();
          return;
        }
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

    window.addEventListener('keyup', (e) => {
      if (e.code === 'F1' || e.code === 'Tab') {
        if (this.scoreboardOpen) {
          this.scoreboardOpen = false;
          this.ui.setScoreboardVisible(false);
        }
      }
    });
  }

  refreshScoreboardOverlay() {
    if (!this.scoreboardOpen) return;
    const rows = this.network.getScoreboardRows();
    const diff = this.settings.difficulty || 'SURVIVOR';
    const meta = this.network.active && this.network.room
      ? `SALA ${this.network.room.code} // ${diff} // ${this.network.roomSettings.friendlyFire ? 'FF ON' : 'FF OFF'}`
      : `OPERAÇÃO SOLO // ${diff}`;
    this.ui.setScoreboardVisible(true, rows, meta);
  }

  updateNpcOverwatch(dt, isNight) {
    const npc = this.cabin?.survivorNpc;
    if (!npc || !isNight || !this.zombies) return;
    if (this.network.active && !this.network.isHost) return;

    npc.overwatchCooldown = Math.max(0, npc.overwatchCooldown - dt);
    if (npc.overwatchCooldown > 0) return;

    let targetZ = null;
    let bestDist = 25.0;
    for (const z of this.zombies.zombies) {
      if (z.hp <= 0 || z.position.z < 2.2) continue;
      const d = Math.hypot(z.position.x - npc.snipeOrigin.x, z.position.z - npc.snipeOrigin.z);
      if (d < bestDist) {
        bestDist = d;
        targetZ = z;
      }
    }
    if (!targetZ) {
      npc.overwatchCooldown = 1.5;
      return;
    }

    npc.overwatchCooldown = 11.5;
    npc.muzzleTimer = 0.09;
    this.audio.sound('rifle', npc.snipeOrigin);
    this.audio.playVoice('elias_overwatch_shot', {
      channel: 'elias',
      worldPos: npc.snipeOrigin,
      cooldownMs: 26000
    });
    const hitPt = targetZ.position.clone().add(new THREE.Vector3(0, 1.32, 0));
    if (this.combat) {
      this.combat.spawnBulletTracer(npc.snipeOrigin, hitPt);
      this.combat.spawnHitImpactFX(hitPt, true, true);
    }
    if (this.network.active && this.network.isHost) {
      this.network.sendFx('npc_shot', npc.snipeOrigin, hitPt);
    }
    this.zombies.damageZombie(targetZ.id, 46, {
      hitZone: 'head',
      hitPoint: hitPt,
      knockDir: new THREE.Vector3(0, 0, 1),
      knockForce: 0.55,
      staggerSec: 0.35
    });
  }

  startSoloGame() {
    if (this.network.room) this.network.leave();
    this.ui.flashLoadingScreen('INICIANDO GRAVAÇÃO AXON-BC03...', 260);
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
    this.ui.flashLoadingScreen('CONECTANDO AO ESQUADRÃO CO-OP...', 260);
    this.audio.unlock();
    this.network.active = true;
    this.buildWorldSession();
    if (!this.network.isHost) {
      this.zombies.remoteDamageHandler = (id, amount, opts) => this.network.sendHit(id, amount, opts);
      this.combat.isRemoteClient = true;
      this.environment.isRemoteClient = true;
    } else {
      this.combat.isRemoteClient = false;
      this.environment.isRemoteClient = false;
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
    if (this.mobile) this.mobile.resetAllTouches();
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
    if (this.mobile) this.mobile.resetAllTouches();
    if (this.network.room) this.network.leave();
    this.clearPendingVoices();
    this.audio.stopVoiceChannel();
    this.audio.setPlaying(false);
    this.state = 'MENU';
    this.modalOverlayOpen = false;
    this.scoreboardOpen = false;
    this.ui.setScoreboardVisible?.(false);
    this.player.enabled = false;
    this.player.inventoryOpen = false;
    this.player.clearViewmodelState();
    this.inventory.reset();
    this.wasLockedDuringPlay = false;
    if (this.ui.el.damageOverlay) this.ui.el.damageOverlay.style.opacity = '0';
    if (this.ui.el.rifleScopeOverlay) this.ui.el.rifleScopeOverlay.classList.add('hidden');
    if (this.ui.el.crosshair) this.ui.el.crosshair.classList.remove('hidden');
    document.getElementById('ir-vision-overlay')?.classList.add('hidden');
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

  /**
   * Agenda o proximo quadro com um token de geracao. Se o navegador perder o callback
   * (ou o watchdog reiniciar o loop), apenas o token mais novo executa — nunca dois loops.
   */
  armLoop() {
    const token = ++this.__loopToken;
    requestAnimationFrame((t) => {
      if (token !== this.__loopToken) return;
      this.loop(t);
    });
  }

  bindCrashDiagnostics() {
    if (typeof window === 'undefined') return;
    const canvas = this.canvas;
    if (canvas && typeof canvas.addEventListener === 'function') {
      canvas.addEventListener('webglcontextlost', (e) => {
        try { e.preventDefault(); } catch (_err) {}
        this.__ctxLost = true;
        canvas.__ctxLost = true;
        this.recordRuntimeError('webgl-context-lost', new Error('Contexto WebGL perdido'));
        try { this.ui?.showToast?.('⚠ Renderizador reiniciando — aguarde...', 3200); } catch (_e) {}
      }, false);
      canvas.addEventListener('webglcontextrestored', () => {
        this.__ctxLost = false;
        canvas.__ctxLost = false;
        try { this.handleResize(); } catch (_e) {}
        try { this.ui?.showToast?.('✅ Renderizador restaurado.', 2600); } catch (_e) {}
      }, false);
    }

    window.addEventListener('error', (ev) => {
      this.recordRuntimeError('window-error', ev?.error || ev?.message || 'erro desconhecido');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      this.recordRuntimeError('unhandled-rejection', ev?.reason || 'promise rejeitada');
    });
    document.addEventListener('visibilitychange', () => {
      // Ao voltar do segundo plano o relogio de frames fica defasado; zera para o
      // watchdog nao interpretar a pausa do Android como travamento.
      if (document.visibilityState === 'visible') {
        this.lastFrameTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
    });

    this.startFrameWatchdog();
  }

  startFrameWatchdog() {
    if (this.__frameWatchdog) return;
    this.__frameWatchdog = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const age = now - (this.lastFrameTime || now);
      if (age < 3500) return;
      this.recordRuntimeError('frame-stall', new Error(`Sem quadro ha ${Math.round(age)}ms`));
      this.lastFrameTime = now;
      this.armLoop();
    }, 1500);
  }

  recordRuntimeError(kind, err) {
    const message = String(err?.message || err || 'desconhecido');
    const stack = String(err?.stack || '').slice(0, 1600);
    const entry = { at: Date.now(), kind, message, stack };
    if (!Array.isArray(this.__loopErrors)) this.__loopErrors = [];
    this.__loopErrors.push(entry);
    if (this.__loopErrors.length > 50) this.__loopErrors.shift();

    const key = `${kind}:${message}`;
    const now = Date.now();
    if (key !== this.__lastErrorKey || now - (this.__lastErrorLogAt || 0) > 2000) {
      this.__lastErrorKey = key;
      this.__lastErrorLogAt = now;
      try { console.error(`[BODYCAM-${kind}]`, err); } catch (_e) {}
    }
    if (now - (this.__lastErrorToastAt || 0) > 12000) {
      this.__lastErrorToastAt = now;
      try { this.ui?.showToast?.('⚠ Falha interna recuperada — jogo continua.', 2600); } catch (_e) {}
    }
    return entry;
  }

  loop(now) {
    if (typeof now !== 'number' || !Number.isFinite(now)) now = performance.now();
    try {
      this.updateFrame(now);
      this.__consecutiveLoopErrors = 0;
    } catch (err) {
      // Um erro em qualquer sistema (zumbis, audio, rede, HUD) NAO pode mais congelar
      // a tela: registra, segue para o proximo quadro e tenta continuar.
      this.recordRuntimeError('loop', err);
      this.__consecutiveLoopErrors = (this.__consecutiveLoopErrors || 0) + 1;
      this.emergencyRender();
    } finally {
      this.armLoop();
    }
  }

  /**
   * Ultimo recurso quando um sistema lanca erro em todo quadro: desenha a cena direto
   * (para a tela nao ficar numa imagem velha) e, depois de 3 falhas seguidas, solta
   * controles presos e continua movendo a camera — o jogador nunca fica sem andar/olhar.
   */
  emergencyRender() {
    const consecutive = this.__consecutiveLoopErrors || 0;

    if (consecutive === 3) {
      try { this.mobile?.resetAllTouches?.(); } catch (_err) {}
      try { this.player?.keys?.clear?.(); } catch (_err) {}
      try {
        if (
          this.state === 'PLAYING' &&
          this.player &&
          !this.player.isDead &&
          !this.hasBlockingGameplayModalOpen()
        ) {
          this.modalOverlayOpen = false;
          this.player.inventoryOpen = false;
          this.player.enabled = true;
        }
      } catch (_err) {}
    }

    if (consecutive >= 3) {
      // Mantem o controle do jogador mesmo com um subsistema quebrado (zumbis, audio,
      // rede ou HUD). Sem isso a tela continuaria viva, mas sem responder ao toque.
      try {
        if (this.state === 'PLAYING' && this.player && !this.player.isDead) {
          this.player.update(1 / 60, [], this.cabin?.occluders || []);
        }
      } catch (_err) {}
    }

    try {
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    } catch (_err) {}
  }

  updateFrame(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const instFps = 1 / Math.max(0.0005, rawDt);
    this.fpsSmooth = this.fpsSmooth * 0.92 + instFps * 0.08;

    // Garante que o braco/arma em 1a pessoa NUNCA apareca no Menu Principal, Lobby Co-op, Amanhecer ou Game Over!
    if (this.player) {
      this.player.setFirstPersonVisible(this.state === 'PLAYING' || this.state === 'PAUSED');
    }

    if (this.state === 'PLAYING') {
      // Auto-recuperacao contra qualquer dessincronia de estado de modal no celular/PC:
      // se nenhum modal bloqueante estiver visivel no DOM, garante controles 100% destravados!
      if (!this.player.isDead && !this.hasBlockingGameplayModalOpen()) {
        if (this.player.inventoryOpen) this.player.inventoryOpen = false;
        if (this.modalOverlayOpen) this.modalOverlayOpen = false;
        if (!this.player.enabled) this.player.enabled = true;
        if (this.ui?.el?.hud?.classList.contains('hidden')) {
          this.ui.el.hud.classList.remove('hidden');
        }
      }

      let combinedInteractables = this.cabin.interactables;
      if (this.environment?.interactables?.length > 0) {
        combinedInteractables = combinedInteractables.concat(this.environment.interactables);
      }
      if (this.loot) combinedInteractables = combinedInteractables.concat(this.loot.interactables);
      if (this.combat && this.combat.trapInteractables.length > 0) {
        combinedInteractables = combinedInteractables.concat(this.combat.trapInteractables);
      }
      if (this.network.active) {
        const downedPeers = this.network.getDownedInteractables();
        if (downedPeers.length > 0) {
          combinedInteractables = combinedInteractables.concat(downedPeers);
        }
      }

      const prevBleeding = this.player.isBleeding;
      this.player.update(dt, combinedInteractables, this.cabin.occluders);
      this.environment.update(dt, this.player.position);
      const cycleState = this.environment.getCycleState();
      this.cabin.update(dt, cycleState.isNight, cycleState.daylightFactor);
      this.updateNpcOverwatch(dt, cycleState.isNight);

      // Apos alguns minutos de partida (120s), surge fisicamente o Caderno de Paginas Rasgadas ao lado do Sargento Elias!
      this.runPlaySeconds += dt;
      if (
        this.cabin &&
        !this.cabin.eliasBookObj &&
        (!this.network.active || this.network.isHost) &&
        this.runPlaySeconds >= STORY_META.eliasBookSpawnSec
      ) {
        this.cabin.spawnEliasTornBook();
        this.audio.sound('radio', this.cabin.survivorNpc?.worldPos);
        this.audio.playVoice('elias_torn_book_spawn', {
          channel: 'elias',
          worldPos: this.cabin.survivorNpc?.worldPos
        });
        this.ui.showWaveBanner('📖 UM CADERNO RASGADO SURGIU AO LADO DO SARGENTO ELIAS NO SÓTÃO!', 5200);
        this.ui.showToast(
          '🎖 Sargento Elias: "Achei meu Caderno de Campo rasgado aqui no sótão! Suba para ler o trecho!"',
          4600
        );
        this.network.syncObjectsNow();
      }

      if (this.scoreboardOpen) this.refreshScoreboardOverlay();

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
      this.applyTornadoGameplayEffects(dt, locTag);
      if (this.combat) this.combat.update(dt);
      this.network.update(dt);

      const hpRatio = this.player.health / Math.max(1, this.player.maxHealth || 100);
      const staminaRatio = this.player.stamina / Math.max(1, this.player.maxStamina || 100);
      const isStormAudio =
        cycleState.activeEvent === 'STORM' ||
        cycleState.activeEvent === 'HEAVY_RAIN' ||
        cycleState.activeEvent === 'TORNADO';
      this.audio.update(
        dt,
        this.camera,
        this.zombies.zombies,
        cycleState.isNight,
        hpRatio,
        isStormAudio,
        {
          isBloodMoon: cycleState.activeEvent === 'BLOOD_MOON',
          locationTag: locTag,
          generatorRunning: Boolean(this.cabin.generator?.isRunning),
          staminaRatio,
          tornado: cycleState.tornado
        }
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
      if (this.mobile) this.mobile.updateHUD();
    } else if (this.state === 'PAUSED') {
      // Se o menu de pausa nao esta realmente visivel (falha ao abrir, modal fechado
      // por engano), nao deixar o jogador preso num frame parado sem controles.
      if (!this.player?.isDead && !this.hasBlockingGameplayModalOpen()) {
        this.state = 'PLAYING';
        if (this.player) this.player.enabled = true;
        this.ui?.showGameplayHUD?.();
      }
    } else if (this.state === 'MENU') {
      // Camera de vigilancia crepuscular orbitando a cabana 3D iluminada no menu inicial
      if (this.camera && Math.abs(this.camera.fov - (this.settings.fov || 76)) > 0.1) {
        this.camera.fov = this.settings.fov || 76;
        this.camera.updateProjectionMatrix();
      }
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
      if (this.network?.room) {
        this.network.voice?.update?.(dt);
      }
    }

    this.bloodCameraTime = Math.max(0, this.bloodCameraTime - dt);
    if (!this._bloodOverlayEl) {
      this._bloodOverlayEl = document.getElementById('blood-camera-overlay');
    }
    if (this._bloodOverlayEl) {
      const nextBloodOp = this.settings.gore !== false ? Math.min(0.8, this.bloodCameraTime / 2) : 0;
      if (this._lastBloodOpacity !== nextBloodOp) {
        this._lastBloodOpacity = nextBloodOp;
        this._bloodOverlayEl.style.opacity = String(nextBloodOp);
      }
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
        bloodMoon: isBloodMoon ? 1 : 0,
        scopeMode: this.state === 'PLAYING' ? this.player?.scopeProgress || 0 : 0
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  applyTornadoGameplayEffects(dt, locTag) {
    const t = this.environment?.tornado;
    const p = this.player;
    if (!t || !p || p.isDead) return;

    if (this.tornadoWindowWarnTimer > 0) {
      this.tornadoWindowWarnTimer = Math.max(0, this.tornadoWindowWarnTimer - dt);
    }

    if (t.willSpawn && t.phase === 'FORMING' && t.formation >= 0.54 && !this.tornadoSkyWarned) {
      this.tornadoSkyWarned = true;
      this.audio.sound('thunder');
      this.scheduleVoice(1500, 'radio_tornado_forming', {
        channel: 'radio',
        globalBroadcast: true
      });
      this.ui.showToast('☁ Supercélula girando acima das árvores... olhe para o céu!', 4800);
    }

    if (t.phase !== 'TOUCHDOWN') return;

    if (this.zombies && (!this.network.active || this.network.isHost)) {
      this.zombies.applyTornadoForces(t, dt);
    }

    // Rajadas violentas contra janelas e portas sem barricada quando o Tornado passa perto da Cabana
    this.tornadoCabinGustTimer -= dt;
    if (this.tornadoCabinGustTimer <= 0) {
      this.tornadoCabinGustTimer = 3.1;
      const cabinVortexDist = Math.hypot(t.x, t.z);
      if (cabinVortexDist < 28.0 && this.cabin) {
        this.audio.sound('wood_hit', new THREE.Vector3(0, 1.6, -4.8));
        if (!this.network.active || this.network.isHost) {
          const vulnerableWins = this.cabin.windows.filter(
            (w) => !w.isOpen && (!w.barricade || w.barricade.planks.length === 0)
          );
          if (vulnerableWins.length > 0 && Math.random() < 0.42) {
            const pickWin = vulnerableWins[Math.floor(Math.random() * vulnerableWins.length)];
            this.cabin.setWindowOpen(pickWin, true);
            this.audio.sound('window', pickWin.barricade?.worldPos);
            this.network.syncObjectsNow();
          }
        }
      }
    }

    // 1. Porão subterrâneo: abrigo 100% seguro contra sucção e estilhaços!
    if (locTag === 'BASEMENT') {
      p.screenShake = Math.max(p.screenShake, 0.06);
      return;
    }

    // 2. Interior da Cabana / Sótão: seguro longe de aberturas destrancadas/sem tábuas
    if (locTag !== 'FOREST') {
      p.screenShake = Math.max(p.screenShake, 0.14);
      p.tornadoCameraRoll = Math.sin(t.spinTime * 3.1) * 0.014;

      let nearBreachPos = null;
      if (this.cabin) {
        for (const w of this.cabin.windows) {
          if (w.isOpen && (!w.barricade || w.barricade.planks.length === 0) && w.barricade?.worldPos) {
            const d = Math.hypot(
              p.position.x - w.barricade.worldPos.x,
              p.position.z - w.barricade.worldPos.z
            );
            if (d < 2.35 && Math.abs(p.position.y - (w.barricade.worldPos.y - 1.1)) < 1.8) {
              nearBreachPos = w.barricade.worldPos;
              break;
            }
          }
        }
        if (!nearBreachPos) {
          for (const dObj of this.cabin.doors) {
            if (dObj.isOpen && dObj.barricade && dObj.barricade.planks.length === 0 && dObj.barricade.worldPos) {
              const d = Math.hypot(
                p.position.x - dObj.barricade.worldPos.x,
                p.position.z - dObj.barricade.worldPos.z
              );
              if (d < 2.35 && Math.abs(p.position.y) < 1.6) {
                nearBreachPos = dObj.barricade.worldPos;
                break;
              }
            }
          }
        }
      }

      if (nearBreachPos) {
        const bx = nearBreachPos.x - p.position.x;
        const bz = nearBreachPos.z - p.position.z;
        const bLen = Math.max(0.01, Math.hypot(bx, bz));
        p.tornadoPullX = (bx / bLen) * 1.75;
        p.tornadoPullZ = (bz / bLen) * 1.75;
        p.screenShake = Math.max(p.screenShake, 0.32);
        p.takeDamage(4.5 * dt, { bypassInvuln: true, silentDot: true, source: 'tornado' });
        if (this.tornadoWindowWarnTimer <= 0) {
          this.tornadoWindowWarnTimer = 4.2;
          this.audio.sound('tornado_debris_hit', nearBreachPos);
          this.ui.showToast('⚠ Estilhaços entrando pela abertura! Feche/pregue tábuas ou desça ao Porão!', 3400);
        }
      }
      return;
    }

    // 3. Ao ar livre na Floresta: sucção ciclônica em espiral, detritos voadores e núcleo mortal!
    const dx = t.x - p.position.x;
    const dz = t.z - p.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= 32.0) {
      p.screenShake = Math.max(p.screenShake, 0.16);
      p.tornadoCameraRoll = Math.sin(t.spinTime * 3.4) * 0.022;
      return;
    }

    const invDist = 1 / Math.max(0.25, dist);
    const nx = dx * invDist;
    const nz = dz * invDist;
    const tx = -nz;
    const tz = nx;

    const pullFactor = Math.max(0, Math.min(1, 1 - dist / 32.0));
    const braceMult = p.isCrouching ? 0.72 : 1.0;
    const pullSpeed = (1.45 + pullFactor * pullFactor * 7.35) * braceMult;

    p.tornadoPullX = (nx * 0.74 + tx * 0.67) * pullSpeed;
    p.tornadoPullZ = (nz * 0.74 + tz * 0.67) * pullSpeed;
    p.screenShake = Math.max(p.screenShake, 0.22 + pullFactor * 0.72);
    p.tornadoCameraRoll = Math.sin(t.spinTime * 6.5) * (0.035 + pullFactor * 0.11);

    // Zona de estilhaços e galhos (< 15.5m)
    if (dist < 15.5) {
      this.tornadoDebrisHitTimer -= dt;
      if (this.tornadoDebrisHitTimer <= 0) {
        this.tornadoDebrisHitTimer = 0.95;
        const debDmg = 6 + Math.round(pullFactor * 8);
        this.audio.sound('tornado_debris_hit', p.position);
        p.takeDamage(debDmg, { invulnSec: 0.35, source: 'tornado' });
      }
    }

    // Núcleo letal do funil (< 6.8m): arranca o jogador do chão e tritura no vórtice!
    if (dist < 6.8 && !p.isDead) {
      p.velocityY = Math.min(8.8, p.velocityY + (23.5 + pullFactor * 11.5) * dt);
      p.wasAirborne = true;
      p.yaw += dt * 3.2;
      p.takeDamage(28.0 * dt, { bypassInvuln: true, silentDot: true, source: 'tornado' });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__game = new ZombieSurvivalGame();
});
