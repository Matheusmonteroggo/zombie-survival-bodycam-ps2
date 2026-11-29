import { CONFIG, I18N, saveSettings } from './config.js?v=1.6.2';
import { formatTimeMMSS } from './utils.js?v=1.6.2';
import { ITEMS, RARITY_TIERS, generateItemIcons } from './items.js?v=1.6.2';
import {
  DIFFICULTIES,
  PERKS,
  LORE_NOTES,
  STORY_FRAGMENTS,
  STORY_META,
  ACHIEVEMENTS,
  SKINS
} from './progression.js?v=1.6.2';

export class UIManager {
  constructor(settings, handlers, progression = null) {
    this.settings = settings;
    this.handlers = handlers;
    this.progression = progression;
    this.toastTimeout = null;
    this.achToastTimeout = null;
    this.hitmarkerTimeout = null;
    this.waveBannerTimeout = null;
    this.returnModalAfterSubpanel = 'main';
    this.activeSkillTab = 'perks';
    this.itemIcons = generateItemIcons();

    this.selectedInvSlot = null;
    this.lastInvSlotTap = { zone: null, index: -1, time: 0 };

    this.el = {
      loadingScreen: document.getElementById('loading-screen'),
      loadingTitle: document.getElementById('loading-title'),
      loadingBarFill: document.getElementById('loading-bar-fill'),
      scoreboardOverlay: document.getElementById('scoreboard-overlay'),
      scoreboardMeta: document.getElementById('scoreboard-room-meta'),
      scoreboardTbody: document.getElementById('scoreboard-tbody'),
      hud: document.getElementById('hud'),
      damageOverlay: document.getElementById('damage-flash-overlay'),
      irOverlay: document.getElementById('ir-vision-overlay'),
      timestamp: document.getElementById('hud-timestamp'),
      location: document.getElementById('hud-location'),
      batteryOsd: document.getElementById('hud-battery-osd'),
      irBadge: document.getElementById('hud-ir-badge'),
      fps: document.getElementById('hud-fps'),
      compassTape: document.getElementById('hud-compass-tape'),
      compassDir: document.getElementById('hud-compass-dir'),
      compassDeg: document.getElementById('hud-compass-deg'),
      cabinDist: document.getElementById('hud-cabin-dist'),
      eventPill: document.getElementById('hud-event-pill'),
      waveBanner: document.getElementById('hud-wave-banner'),
      downedBanner: document.getElementById('hud-downed-banner'),
      phaseBadge: document.getElementById('hud-phase-badge'),
      timer: document.getElementById('hud-timer'),
      cycleBar: document.getElementById('hud-cycle-bar'),
      levelBadge: document.getElementById('hud-level-badge'),
      xpFill: document.getElementById('hud-xp-fill'),
      spBadge: document.getElementById('hud-sp-badge'),
      killsBadge: document.getElementById('hud-kills-badge'),
      skipHint: document.getElementById('hud-skip-hint'),

      crosshair: document.getElementById('crosshair'),
      rifleScopeOverlay: document.getElementById('rifle-scope-overlay'),
      rifleScopeZoomLbl: document.getElementById('rifle-scope-zoom-lbl'),
      rifleScopeBreathLbl: document.getElementById('rifle-scope-breath-lbl'),
      hitmarker: document.getElementById('hitmarker'),
      promptBox: document.getElementById('interaction-prompt'),
      promptText: document.getElementById('interaction-text'),
      promptSub: document.getElementById('interaction-subtext'),
      barricadeBox: document.getElementById('barricade-hud-box'),
      barricadeLabel: document.getElementById('barricade-hud-label'),
      barricadeFill: document.getElementById('barricade-hp-fill'),
      holdWrap: document.getElementById('interaction-hold-wrap'),
      holdBar: document.getElementById('interaction-hold-bar'),
      pointerHint: document.getElementById('pointer-hint'),
      toast: document.getElementById('hud-toast'),
      achToast: document.getElementById('achievement-toast'),
      achToastTag: document.getElementById('ach-toast-tag'),
      achToastTitle: document.getElementById('ach-toast-title'),

      lblHealth: document.getElementById('lbl-health'),
      barHealthGhost: document.getElementById('bar-health-ghost'),
      barHealth: document.getElementById('bar-health'),
      valHealth: document.getElementById('val-health'),
      lblStamina: document.getElementById('lbl-stamina'),
      barStamina: document.getElementById('bar-stamina'),
      valStamina: document.getElementById('val-stamina'),
      lblHunger: document.getElementById('lbl-hunger'),
      barHunger: document.getElementById('bar-hunger'),
      lblThirst: document.getElementById('lbl-thirst'),
      barThirst: document.getElementById('bar-thirst'),
      stance: document.getElementById('hud-stance'),
      flashlight: document.getElementById('hud-flashlight'),
      weightPill: document.getElementById('hud-weight-pill'),
      bleedingPill: document.getElementById('hud-bleeding-pill'),
      adrenalinePill: document.getElementById('hud-adrenaline-pill'),
      genPill: document.getElementById('hud-gen-pill'),
      lightExposure: document.getElementById('hud-light-exposure'),

      hudHotbar: document.getElementById('hud-hotbar'),
      hotbarEquippedLabel: document.getElementById('hotbar-equipped-label'),
      ammoBox: document.getElementById('hud-ammo-box'),
      weaponTag: document.getElementById('hud-weapon-tag'),
      ammoMain: document.getElementById('hud-ammo-main'),
      ammoSub: document.getElementById('hud-ammo-sub'),

      skillsModal: document.getElementById('skills-modal'),
      skillsLvlLabel: document.getElementById('skills-lvl-label'),
      skillsSpLabel: document.getElementById('skills-sp-label'),
      tabBtnPerks: document.getElementById('tab-btn-perks'),
      tabBtnSkins: document.getElementById('tab-btn-skins'),
      tabBtnStory: document.getElementById('tab-btn-story'),
      tabBtnLore: document.getElementById('tab-btn-lore'),
      tabBtnAch: document.getElementById('tab-btn-ach'),
      tabPanePerks: document.getElementById('tab-pane-perks'),
      tabPaneSkins: document.getElementById('tab-pane-skins'),
      tabPaneStory: document.getElementById('tab-pane-story'),
      tabPaneLore: document.getElementById('tab-pane-lore'),
      tabPaneAch: document.getElementById('tab-pane-ach'),
      perksGrid: document.getElementById('perks-grid'),
      skinsGrid: document.getElementById('skins-grid'),
      storyPuzzleHeader: document.getElementById('story-puzzle-header'),
      storyPuzzleGrid: document.getElementById('story-puzzle-grid'),
      loreList: document.getElementById('lore-list'),
      achPlatinumBanner: document.getElementById('ach-platinum-banner'),
      achGrid: document.getElementById('ach-grid'),
      btnCloseSkills: document.getElementById('btn-close-skills'),

      loreReaderModal: document.getElementById('lore-reader-modal'),
      lorePaperSheet: document.getElementById('lore-paper-sheet'),
      lorePaperLoc: document.getElementById('lore-paper-loc'),
      lorePaperTitle: document.getElementById('lore-paper-title'),
      loreTornTop: document.getElementById('lore-torn-top'),
      lorePaperBody: document.getElementById('lore-paper-body'),
      loreTornBottom: document.getElementById('lore-torn-bottom'),
      lorePaperClue: document.getElementById('lore-paper-clue'),
      btnCloseLore: document.getElementById('btn-close-lore'),

      storyFinaleModal: document.getElementById('story-finale-modal'),
      storyFinaleTitle: document.getElementById('story-finale-title'),
      storyFinaleCode: document.getElementById('story-finale-code'),
      storyFinaleBody: document.getElementById('story-finale-body'),
      btnCloseStoryFinale: document.getElementById('btn-close-story-finale'),

      inventoryModal: document.getElementById('inventory-modal'),
      invTitle: document.getElementById('inv-title'),
      invWeightLabel: document.getElementById('inv-weight-label'),
      invWeightFill: document.getElementById('inv-weight-fill'),
      invHotbarGrid: document.getElementById('inv-hotbar-grid'),
      invBackpackGrid: document.getElementById('inv-backpack-grid'),
      invInspEmpty: document.getElementById('inv-inspector-empty'),
      invInspContent: document.getElementById('inv-inspector-content'),
      invInspIcon: document.getElementById('inv-insp-icon'),
      invInspRarity: document.getElementById('inv-insp-rarity'),
      invInspName: document.getElementById('inv-insp-name'),
      invInspMeta: document.getElementById('inv-insp-meta'),
      invInspDesc: document.getElementById('inv-insp-desc'),
      btnInvUse: document.getElementById('btn-inv-use'),
      btnInvTransfer: document.getElementById('btn-inv-transfer'),
      btnInvSplit: document.getElementById('btn-inv-split'),
      btnInvDrop: document.getElementById('btn-inv-drop'),
      btnCloseInv: document.getElementById('btn-close-inventory'),
      btnCloseInvTop: document.getElementById('btn-close-inventory-top'),

      goreModal: document.getElementById('gore-warning-modal'),
      mainMenu: document.getElementById('main-menu'),
      pauseMenu: document.getElementById('pause-menu'),
      settingsModal: document.getElementById('settings-modal'),
      controlsModal: document.getElementById('controls-modal'),
      infoModal: document.getElementById('info-modal'),
      multiplayerModal: document.getElementById('multiplayer-modal'),
      dawnScreen: document.getElementById('dawn-screen'),

      menuTitle: document.getElementById('menu-title'),
      menuSubtitle: document.getElementById('menu-subtitle'),
      menuProfileBadge: document.getElementById('menu-profile-badge'),
      diffChipsWrap: document.getElementById('difficulty-chips'),
      diffDescLine: document.getElementById('diff-desc-line'),
      btnPlaySolo: document.getElementById('btn-play-solo'),
      btnMpInfo: document.getElementById('btn-multiplayer-info'),
      btnMenuSkills: document.getElementById('btn-menu-skills'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      btnOpenControls: document.getElementById('btn-open-controls'),
      btnOpenCredits: document.getElementById('btn-open-credits'),

      btnResume: document.getElementById('btn-resume'),
      btnPauseSkills: document.getElementById('btn-pause-skills'),
      btnPauseSkip: document.getElementById('btn-pause-skip-day'),
      btnPauseSettings: document.getElementById('btn-pause-settings'),
      btnPauseControls: document.getElementById('btn-pause-controls'),
      btnQuitMenu: document.getElementById('btn-quit-menu'),

      selPreset: document.getElementById('sel-preset'),
      rngSens: document.getElementById('rng-sens'),
      lblSensVal: document.getElementById('lbl-sens-val'),
      rngFov: document.getElementById('rng-fov'),
      lblFovVal: document.getElementById('lbl-fov-val'),
      selLang: document.getElementById('sel-lang'),
      chkBob: document.getElementById('chk-bob'),
      chkBodycam: document.getElementById('chk-bodycam'),
      rngVolume: document.getElementById('rng-volume'),
      lblVolumeVal: document.getElementById('lbl-volume-val'),
      chkGore: document.getElementById('chk-gore'),
      chkFps: document.getElementById('chk-fps'),
      inpSeed: document.getElementById('inp-seed'),
      selMobileMode: document.getElementById('sel-mobile-mode'),
      rngTouchSens: document.getElementById('rng-touch-sens'),
      lblTouchSensVal: document.getElementById('lbl-touch-sens-val'),
      chkTouchInvert: document.getElementById('chk-touch-invert'),
      selVoiceMode: document.getElementById('sel-voice-mode'),
      rngVoiceVolume: document.getElementById('rng-voice-volume'),
      lblVoiceVolVal: document.getElementById('lbl-voice-vol-val'),
      btnSaveSettings: document.getElementById('btn-save-settings'),

      btnCloseControls: document.getElementById('btn-close-controls'),
      infoTag: document.getElementById('info-modal-tag'),
      infoTitle: document.getElementById('info-modal-title'),
      infoBody: document.getElementById('info-modal-body'),
      btnCloseInfo: document.getElementById('btn-close-info'),

      dawnTitle: document.getElementById('dawn-title'),
      dawnSubtitle: document.getElementById('dawn-subtitle'),
      dawnStats: document.getElementById('dawn-stats'),
      btnContinueEndless: document.getElementById('btn-continue-endless'),
      btnDawnMenu: document.getElementById('btn-dawn-menu'),

      deathScreen: document.getElementById('death-screen'),
      deathTitle: document.getElementById('death-title'),
      deathSubtitle: document.getElementById('death-subtitle'),
      deathStats: document.getElementById('death-stats'),
      btnRetryRun: document.getElementById('btn-retry-run'),
      btnDeathMenu: document.getElementById('btn-death-menu')
    };

    this.bindUIEvents();
    this.syncSettingsForm();
    this.syncDifficultySelector();
    this.applyTranslations();

    if (!this.settings.goreWarningAccepted) {
      this.hideAllModals();
      this.el.goreModal.classList.remove('hidden');
    }
  }

  setBladeText(btn, text) {
    if (!btn) return;
    const lbl = btn.querySelector('.blade-label');
    if (lbl) lbl.textContent = text;
    else btn.textContent = text;
  }

  t(key) {
    const dict = I18N[this.settings.language] || I18N['pt-BR'];
    return dict[key] || key;
  }

  itemName(def) {
    return this.settings.language === 'en' ? def.nameEn : def.namePt;
  }

  itemDesc(def) {
    return this.settings.language === 'en' ? def.descEn : def.descPt;
  }

  hideAllModals() {
    if (this.onVoiceStop) this.onVoiceStop('lore');
    this.el.goreModal.classList.add('hidden');
    this.el.mainMenu.classList.add('hidden');
    this.el.pauseMenu.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.controlsModal.classList.add('hidden');
    this.el.infoModal.classList.add('hidden');
    this.el.multiplayerModal.classList.add('hidden');
    this.el.dawnScreen.classList.add('hidden');
    if (this.el.deathScreen) this.el.deathScreen.classList.add('hidden');
    this.el.inventoryModal.classList.add('hidden');
    if (this.el.skillsModal) this.el.skillsModal.classList.add('hidden');
    if (this.el.loreReaderModal) this.el.loreReaderModal.classList.add('hidden');
    if (this.el.storyFinaleModal) this.el.storyFinaleModal.classList.add('hidden');
  }

  bindUIEvents() {
    document.getElementById('btn-gore-enable').addEventListener('click', () => {
      this.settings.gore = true;
      this.settings.goreWarningAccepted = true;
      saveSettings(this.settings);
      this.syncSettingsForm();
      this.showMainMenu();
    });

    document.getElementById('btn-gore-disable').addEventListener('click', () => {
      this.settings.gore = false;
      this.settings.goreWarningAccepted = true;
      saveSettings(this.settings);
      this.syncSettingsForm();
      this.showMainMenu();
    });

    if (this.el.diffChipsWrap) {
      this.el.diffChipsWrap.querySelectorAll('[data-diff]').forEach((chip) => {
        chip.addEventListener('click', () => {
          const diffKey = chip.getAttribute('data-diff');
          if (DIFFICULTIES[diffKey]) {
            this.settings.difficulty = diffKey;
            saveSettings(this.settings);
            this.syncDifficultySelector();
            if (this.handlers.onDifficultyChanged) this.handlers.onDifficultyChanged(diffKey);
          }
        });
      });
    }

    this.el.btnPlaySolo.addEventListener('click', () => {
      this.handlers.onStartSolo();
    });

    this.el.btnMpInfo.addEventListener('click', async () => {
      this.returnModalAfterSubpanel = 'main';
      this.handlers.onOpenMultiplayer();
    });

    if (this.el.btnMenuSkills) {
      this.el.btnMenuSkills.addEventListener('click', () => {
        this.returnModalAfterSubpanel = 'main';
        this.openSkillsModal();
      });
    }

    if (this.el.btnPauseSkills) {
      this.el.btnPauseSkills.addEventListener('click', () => {
        this.returnModalAfterSubpanel = 'pause';
        this.openSkillsModal();
      });
    }

    if (this.el.btnCloseSkills) {
      this.el.btnCloseSkills.addEventListener('click', () => {
        if (this.returnModalAfterSubpanel === 'gameplay' && this.handlers.onCloseSkillsToGame) {
          this.handlers.onCloseSkillsToGame();
        } else if (this.returnModalAfterSubpanel === 'pause') {
          this.showPauseMenu();
        } else {
          this.showMainMenu();
        }
      });
    }

    if (this.el.tabBtnPerks) {
      this.el.tabBtnPerks.addEventListener('click', () => {
        this.activeSkillTab = 'perks';
        this.renderSkillsModal();
      });
      if (this.el.tabBtnSkins) {
        this.el.tabBtnSkins.addEventListener('click', () => {
          this.activeSkillTab = 'skins';
          this.renderSkillsModal();
        });
      }
      if (this.el.tabBtnStory) {
        this.el.tabBtnStory.addEventListener('click', () => {
          this.activeSkillTab = 'story';
          this.renderSkillsModal();
        });
      }
      this.el.tabBtnLore.addEventListener('click', () => {
        this.activeSkillTab = 'lore';
        this.renderSkillsModal();
      });
      this.el.tabBtnAch.addEventListener('click', () => {
        this.activeSkillTab = 'ach';
        this.renderSkillsModal();
      });
    }

    if (this.el.btnCloseLore) {
      this.el.btnCloseLore.addEventListener('click', () => {
        if (this.handlers.onCloseLoreReader) this.handlers.onCloseLoreReader();
      });
    }

    if (this.el.btnCloseStoryFinale) {
      this.el.btnCloseStoryFinale.addEventListener('click', () => {
        if (this.handlers.onCloseLoreReader) this.handlers.onCloseLoreReader();
      });
    }

    this.el.btnOpenSettings.addEventListener('click', () => {
      this.returnModalAfterSubpanel = 'main';
      this.openSettings();
    });

    this.el.btnOpenControls.addEventListener('click', () => {
      this.returnModalAfterSubpanel = 'main';
      this.openControls();
    });

    this.el.btnOpenCredits.addEventListener('click', () => {
      this.returnModalAfterSubpanel = 'main';
      this.showCredits();
    });

    this.el.btnResume.addEventListener('click', () => {
      this.handlers.onResume();
    });

    this.el.btnPauseSkip.addEventListener('click', () => {
      this.handlers.onSkipDay();
      this.handlers.onResume();
    });

    this.el.btnPauseSettings.addEventListener('click', () => {
      this.returnModalAfterSubpanel = 'pause';
      this.openSettings();
    });

    this.el.btnPauseControls.addEventListener('click', () => {
      this.returnModalAfterSubpanel = 'pause';
      this.openControls();
    });

    this.el.btnQuitMenu.addEventListener('click', () => {
      this.handlers.onQuitToMenu();
    });

    this.el.rngSens.addEventListener('input', () => {
      this.el.lblSensVal.textContent = Number(this.el.rngSens.value).toFixed(1);
    });

    this.el.rngVolume.addEventListener('input', () => {
      this.el.lblVolumeVal.textContent = this.el.rngVolume.value;
    });

    this.el.rngFov.addEventListener('input', () => {
      this.el.lblFovVal.textContent = this.el.rngFov.value;
    });

    if (this.el.rngTouchSens && this.el.lblTouchSensVal) {
      this.el.rngTouchSens.addEventListener('input', () => {
        this.el.lblTouchSensVal.textContent = Number(this.el.rngTouchSens.value).toFixed(1);
      });
    }

    if (this.el.rngVoiceVolume && this.el.lblVoiceVolVal) {
      this.el.rngVoiceVolume.addEventListener('input', () => {
        this.el.lblVoiceVolVal.textContent = String(Math.round(Number(this.el.rngVoiceVolume.value)));
      });
    }

    this.el.btnSaveSettings.addEventListener('click', () => {
      this.settings.preset = this.el.selPreset.value;
      this.settings.mouseSensitivity = Number(this.el.rngSens.value);
      this.settings.fov = Number(this.el.rngFov.value);
      this.settings.language = this.el.selLang.value;
      this.settings.headBob = this.el.chkBob.checked;
      this.settings.bodycam = this.el.chkBodycam.checked;
      this.settings.masterVolume = Number(this.el.rngVolume.value) / 100;
      this.settings.gore = this.el.chkGore.checked;
      this.settings.showFps = this.el.chkFps.checked;
      this.settings.seed = this.el.inpSeed.value.trim();
      if (this.el.selMobileMode) this.settings.mobileMode = this.el.selMobileMode.value;
      if (this.el.rngTouchSens) this.settings.touchSensitivity = Number(this.el.rngTouchSens.value);
      if (this.el.chkTouchInvert) this.settings.touchInvertY = this.el.chkTouchInvert.checked;
      if (this.el.selVoiceMode) this.settings.voiceMode = this.el.selVoiceMode.value;
      if (this.el.rngVoiceVolume) {
        this.settings.voiceVolume = Number(this.el.rngVoiceVolume.value) / 100;
      }

      saveSettings(this.settings);
      this.applyTranslations();
      this.syncDifficultySelector();
      this.handlers.onSettingsChanged(this.settings);

      if (this.returnModalAfterSubpanel === 'pause') this.showPauseMenu();
      else this.showMainMenu();
    });

    this.el.btnCloseControls.addEventListener('click', () => {
      if (this.returnModalAfterSubpanel === 'pause') this.showPauseMenu();
      else this.showMainMenu();
    });

    this.el.btnCloseInfo.addEventListener('click', () => {
      this.showMainMenu();
    });

    this.el.btnContinueEndless.addEventListener('click', () => {
      this.handlers.onContinueEndless();
    });

    this.el.btnDawnMenu.addEventListener('click', () => {
      this.handlers.onQuitToMenu();
    });

    if (this.el.btnRetryRun) {
      this.el.btnRetryRun.addEventListener('click', () => {
        if (this.handlers.onRetryRun) this.handlers.onRetryRun();
      });
    }
    if (this.el.btnDeathMenu) {
      this.el.btnDeathMenu.addEventListener('click', () => {
        this.handlers.onQuitToMenu();
      });
    }

    const bindCloseInventoryBtn = (btn) => {
      if (!btn) return;
      let lastCloseTouchMs = 0;
      btn.addEventListener(
        'touchend',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          lastCloseTouchMs =
            typeof performance !== 'undefined' && typeof performance.now === 'function'
              ? performance.now()
              : Date.now();
          if (this.handlers.onCloseInventory) this.handlers.onCloseInventory();
        },
        { passive: false }
      );
      btn.addEventListener('click', (e) => {
        const now =
          typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
        if (now - lastCloseTouchMs < 350) return;
        e.stopPropagation();
        if (this.handlers.onCloseInventory) this.handlers.onCloseInventory();
      });
    };

    bindCloseInventoryBtn(this.el.btnCloseInv);
    bindCloseInventoryBtn(this.el.btnCloseInvTop);

    // Tocar/clicar fora do painel da mochila (no fundo escuro) fecha a mochila imediatamente!
    if (this.el.inventoryModal) {
      let lastBackdropTouchMs = 0;
      this.el.inventoryModal.addEventListener(
        'touchend',
        (e) => {
          if (e.target !== this.el.inventoryModal) return;
          e.preventDefault();
          e.stopPropagation();
          lastBackdropTouchMs =
            typeof performance !== 'undefined' && typeof performance.now === 'function'
              ? performance.now()
              : Date.now();
          if (this.handlers.onCloseInventory) this.handlers.onCloseInventory();
        },
        { passive: false }
      );
      this.el.inventoryModal.addEventListener('click', (e) => {
        if (e.target !== this.el.inventoryModal) return;
        const now =
          typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
        if (now - lastBackdropTouchMs < 350) return;
        if (this.handlers.onCloseInventory) this.handlers.onCloseInventory();
      });
    }

    this.el.btnInvUse.addEventListener('click', () => {
      if (this.selectedInvSlot && this.handlers.onInvUseSlot) {
        this.handlers.onInvUseSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index);
      }
    });

    this.el.btnInvTransfer.addEventListener('click', () => {
      if (this.selectedInvSlot && this.handlers.onInvTransferSlot) {
        this.handlers.onInvTransferSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index);
      }
    });

    this.el.btnInvSplit.addEventListener('click', () => {
      if (this.selectedInvSlot && this.handlers.onInvSplitSlot) {
        this.handlers.onInvSplitSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index);
      }
    });

    this.el.btnInvDrop.addEventListener('click', () => {
      if (this.selectedInvSlot && this.handlers.onInvDropSlot) {
        this.handlers.onInvDropSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index);
      }
    });
  }

  syncDifficultySelector() {
    const key = DIFFICULTIES[this.settings.difficulty] ? this.settings.difficulty : 'SURVIVOR';
    const def = DIFFICULTIES[key];
    const isEn = this.settings.language === 'en';
    if (this.el.diffChipsWrap) {
      this.el.diffChipsWrap.querySelectorAll('[data-diff]').forEach((chip) => {
        const ck = chip.getAttribute('data-diff');
        const cDef = DIFFICULTIES[ck];
        chip.classList.toggle('active', ck === key);
        if (cDef) chip.textContent = isEn ? cDef.nameEn : cDef.namePt;
      });
    }
    if (this.el.diffDescLine && def) {
      this.el.diffDescLine.textContent = isEn ? def.descEn : def.descPt;
    }
    if (this.el.menuProfileBadge && this.progression) {
      const p = this.progression.data;
      const plat = this.progression.isPlatinumUnlocked?.();
      const storyDone = Boolean(p.storyCompleted);
      this.el.menuProfileBadge.classList.toggle('platinado', Boolean(plat));
      if (plat) {
        this.el.menuProfileBadge.textContent = isEn
          ? `🏆 PLATINUM 100% • LV. ${p.level}`
          : `🏆 PLATINA 100% • NV. ${p.level}`;
      } else if (storyDone) {
        this.el.menuProfileBadge.textContent = isEn
          ? `★ STORY CLEARED • LV. ${p.level}`
          : `★ HISTÓRIA ZERADA • NV. ${p.level}`;
      } else {
        this.el.menuProfileBadge.textContent = isEn
          ? `LV. ${p.level} • ${p.totalKills} KILLS`
          : `NV. ${p.level} • ${p.totalKills} ABATES`;
      }
    }
  }

  syncSettingsForm() {
    this.el.selPreset.value = this.settings.preset;
    this.el.rngSens.value = String(this.settings.mouseSensitivity);
    this.el.lblSensVal.textContent = Number(this.settings.mouseSensitivity).toFixed(1);
    this.el.rngFov.value = String(this.settings.fov);
    this.el.lblFovVal.textContent = String(this.settings.fov);
    this.el.selLang.value = this.settings.language;
    this.el.chkBob.checked = Boolean(this.settings.headBob);
    this.el.chkBodycam.checked = this.settings.bodycam !== false;
    this.el.rngVolume.value = String(Math.round(this.settings.masterVolume * 100));
    this.el.lblVolumeVal.textContent = this.el.rngVolume.value;
    this.el.chkGore.checked = Boolean(this.settings.gore);
    this.el.chkFps.checked = Boolean(this.settings.showFps);
    this.el.inpSeed.value = this.settings.seed || '';
    if (this.el.selMobileMode) {
      this.el.selMobileMode.value = this.settings.mobileMode || 'auto';
    }
    if (this.el.rngTouchSens && this.el.lblTouchSensVal) {
      const ts = Number(this.settings.touchSensitivity || 1.0);
      this.el.rngTouchSens.value = String(ts);
      this.el.lblTouchSensVal.textContent = ts.toFixed(1);
    }
    if (this.el.chkTouchInvert) {
      this.el.chkTouchInvert.checked = Boolean(this.settings.touchInvertY);
    }
    if (this.el.selVoiceMode) {
      this.el.selVoiceMode.value = this.settings.voiceMode || 'open';
    }
    if (this.el.rngVoiceVolume && this.el.lblVoiceVolVal) {
      const vv = Math.round(
        (Number.isFinite(Number(this.settings.voiceVolume)) ? Number(this.settings.voiceVolume) : 1.0) * 100
      );
      this.el.rngVoiceVolume.value = String(vv);
      this.el.lblVoiceVolVal.textContent = String(vv);
    }
  }

  applyTranslations() {
    this.el.menuTitle.textContent = this.t('title');
    this.el.menuSubtitle.textContent = this.t('subtitle');
    this.setBladeText(this.el.btnPlaySolo, this.t('playSolo'));
    this.setBladeText(this.el.btnMpInfo, this.t('multiplayerBtn'));
    this.setBladeText(this.el.btnMenuSkills, this.t('skillsJournalBtn'));
    this.setBladeText(this.el.btnOpenSettings, this.t('settingsBtn'));
    this.setBladeText(this.el.btnOpenControls, this.t('controlsBtn'));
    this.setBladeText(this.el.btnOpenCredits, this.t('creditsBtn'));
    this.setBladeText(this.el.btnResume, this.t('resumeBtn'));
    this.setBladeText(this.el.btnPauseSkip, this.t('skipDayBtn'));
    this.setBladeText(this.el.btnQuitMenu, this.t('backToMenuBtn'));
    this.el.btnSaveSettings.textContent = this.t('saveCloseBtn');
    this.el.btnCloseControls.textContent = this.t('closeBtn');
    this.el.btnCloseInfo.textContent = this.t('closeBtn');
    this.el.invTitle.textContent = this.t('invTitle');
    this.el.btnInvUse.textContent = this.t('invUseBtn');
    this.el.btnInvSplit.textContent = this.t('invSplitBtn');
    this.el.btnInvDrop.textContent = this.t('invDropBtn');
    this.el.dawnTitle.textContent = this.t('dawnTitle');
    this.el.dawnSubtitle.textContent = this.t('dawnSubtitle');
    this.el.btnContinueEndless.textContent = this.t('continueEndlessBtn');
    this.el.btnDawnMenu.textContent = this.t('backToMenuBtn');
    if (this.el.deathTitle) this.el.deathTitle.textContent = this.t('deathTitle');
    if (this.el.deathSubtitle) this.el.deathSubtitle.textContent = this.t('deathSubtitle');
    if (this.el.btnRetryRun) this.el.btnRetryRun.textContent = this.t('retryRunBtn');
    if (this.el.btnDeathMenu) this.el.btnDeathMenu.textContent = this.t('backToMenuBtn');
    if (this.el.bleedingPill) this.el.bleedingPill.textContent = `🩸 ${this.t('bleeding')}`;
    this.el.fps.classList.toggle('hidden', !this.settings.showFps);
    this.syncDifficultySelector();
  }

  setLoadingProgress(pct = 100, label = null) {
    if (!this.el.loadingScreen) return;
    this.el.loadingScreen.classList.remove('hidden');
    if (this.el.loadingBarFill) this.el.loadingBarFill.style.width = `${Math.max(5, Math.min(100, pct))}%`;
    if (label && this.el.loadingTitle) this.el.loadingTitle.textContent = label;
  }

  hideLoadingScreen() {
    if (!this.el.loadingScreen) return;
    this.el.loadingScreen.classList.add('hidden');
  }

  flashLoadingScreen(label = 'CARREGANDO CENÁRIO DA MATA...', durationMs = 320) {
    if (!this.el.loadingScreen) return;
    this.setLoadingProgress(100, label);
    if (this.loadingFlashTimer) clearTimeout(this.loadingFlashTimer);
    this.loadingFlashTimer = setTimeout(() => {
      this.hideLoadingScreen();
    }, durationMs);
  }

  setScoreboardVisible(visible, rows = [], metaText = '') {
    if (!this.el.scoreboardOverlay) return;
    this.el.scoreboardOverlay.classList.toggle('hidden', !visible);
    if (!visible) return;
    if (this.el.scoreboardMeta && metaText) this.el.scoreboardMeta.textContent = metaText;
    if (!this.el.scoreboardTbody) return;
    this.el.scoreboardTbody.replaceChildren();
    for (const r of rows) {
      const tr = document.createElement('tr');
      if (r.isSelf) tr.className = 'self-row';
      const cells = [
        `${r.name}${r.isHost ? ' [HOST]' : ''}`,
        r.status,
        String(r.kills ?? 0),
        String(r.deaths ?? 0),
        String(r.revives ?? 0),
        r.ping ? `${r.ping} ms` : 'LOCAL'
      ];
      for (const c of cells) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.appendChild(td);
      }
      this.el.scoreboardTbody.appendChild(tr);
    }
  }

  showMainMenu() {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
    this.syncDifficultySelector();
    this.el.mainMenu.classList.remove('hidden');
  }

  showGameplayHUD() {
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
  }

  showPauseMenu() {
    this.hideAllModals();
    if (this.el.rifleScopeOverlay) this.el.rifleScopeOverlay.classList.add('hidden');
    if (this.el.crosshair) this.el.crosshair.classList.remove('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.pauseMenu.classList.remove('hidden');
  }

  openSkillsModal(fromGameplay = false) {
    if (fromGameplay) this.returnModalAfterSubpanel = 'gameplay';
    this.hideAllModals();
    if (fromGameplay || this.returnModalAfterSubpanel === 'pause') {
      this.el.hud.classList.remove('hidden');
    }
    this.el.skillsModal.classList.remove('hidden');
    this.renderSkillsModal();
  }

  renderSkillsModal() {
    if (!this.progression || !this.el.skillsModal) return;
    const isEn = this.settings.language === 'en';
    const d = this.progression.data;

    this.el.skillsLvlLabel.textContent = isEn ? `LEVEL ${d.level}` : `NÍVEL ${d.level}`;
    this.el.skillsSpLabel.textContent = isEn
      ? `${d.skillPoints} SKILL POINTS`
      : `${d.skillPoints} PONTOS DISPONÍVEIS`;

    this.el.tabBtnPerks.classList.toggle('active', this.activeSkillTab === 'perks');
    if (this.el.tabBtnSkins) {
      this.el.tabBtnSkins.classList.toggle('active', this.activeSkillTab === 'skins');
    }
    if (this.el.tabBtnStory) {
      this.el.tabBtnStory.classList.toggle('active', this.activeSkillTab === 'story');
      const fragCount = (d.storyFragments || []).length;
      this.el.tabBtnStory.textContent = isEn
        ? `PUZZLE (${fragCount}/${STORY_FRAGMENTS.length})`
        : `QUEBRA-CABEÇA (${fragCount}/${STORY_FRAGMENTS.length})`;
    }
    this.el.tabBtnLore.classList.toggle('active', this.activeSkillTab === 'lore');
    this.el.tabBtnAch.classList.toggle('active', this.activeSkillTab === 'ach');
    this.el.tabBtnLore.textContent = isEn
      ? `DIARIES (${d.notesFound.length}/${LORE_NOTES.length})`
      : `DIÁRIOS (${d.notesFound.length}/${LORE_NOTES.length})`;
    this.el.tabBtnAch.textContent = isEn
      ? `ACHIEVEMENTS (${d.achievements.length}/${ACHIEVEMENTS.length})`
      : `CONQUISTAS (${d.achievements.length}/${ACHIEVEMENTS.length})`;

    this.el.tabPanePerks.classList.toggle('hidden', this.activeSkillTab !== 'perks');
    if (this.el.tabPaneSkins) {
      this.el.tabPaneSkins.classList.toggle('hidden', this.activeSkillTab !== 'skins');
    }
    if (this.el.tabPaneStory) {
      this.el.tabPaneStory.classList.toggle('hidden', this.activeSkillTab !== 'story');
    }
    this.el.tabPaneLore.classList.toggle('hidden', this.activeSkillTab !== 'lore');
    this.el.tabPaneAch.classList.toggle('hidden', this.activeSkillTab !== 'ach');

    // Aba Uniformes / Skins (§7.14)
    if (this.el.skinsGrid) {
      this.el.skinsGrid.innerHTML = '';
      for (const skin of Object.values(SKINS)) {
        const unlocked = skin.isUnlocked(d);
        const equipped = (d.selectedSkin || 'DEFAULT') === skin.id;
        const card = document.createElement('div');
        card.className = `perk-card${equipped ? ' maxed' : ''}`;

        const hexCss = (n) => `#${n.toString(16).padStart(6, '0')}`;
        const info = document.createElement('div');
        info.innerHTML =
          `<div class="skin-swatch-row">` +
          `<span class="skin-swatch" style="background:${hexCss(skin.sleeveHex)}" title="Manga"></span>` +
          `<span class="skin-swatch" style="background:${hexCss(skin.gloveHex)}" title="Luva"></span>` +
          `<div class="perk-title">${isEn ? skin.nameEn : skin.namePt}</div>` +
          `</div>` +
          `<div class="perk-desc">${isEn ? skin.reqEn : skin.reqPt}</div>`;

        const btn = document.createElement('button');
        btn.className = `game-btn${unlocked && !equipped ? ' primary' : ''}`;
        btn.textContent = equipped
          ? isEn
            ? 'EQUIPPED'
            : 'EQUIPADO'
          : unlocked
            ? isEn
              ? 'EQUIP'
              : 'EQUIPAR'
            : isEn
              ? 'LOCKED'
              : 'BLOQUEADO';
        btn.disabled = !unlocked || equipped;
        btn.addEventListener('click', () => {
          if (this.progression.selectSkin(skin.id)) {
            if (this.handlers.onSkinSelected) this.handlers.onSkinSelected(skin);
            this.renderSkillsModal();
          }
        });
        card.append(info, btn);
        this.el.skinsGrid.appendChild(card);
      }
    }

    // Aba Perks
    this.el.perksGrid.innerHTML = '';
    for (const perk of Object.values(PERKS)) {
      const curLvl = this.progression.getPerkLevel(perk.id);
      const maxed = curLvl >= perk.maxLevel;
      const card = document.createElement('div');
      card.className = `perk-card${maxed ? ' maxed' : ''}`;

      const info = document.createElement('div');
      info.innerHTML =
        `<div class="perk-title">${isEn ? perk.nameEn : perk.namePt}</div>` +
        `<div class="perk-desc">${isEn ? perk.descEn : perk.descPt}</div>` +
        `<div class="perk-lvl">${isEn ? 'RANK' : 'NÍVEL'}: ${curLvl} / ${perk.maxLevel}</div>`;

      const btn = document.createElement('button');
      btn.className = `game-btn${!maxed && d.skillPoints > 0 ? ' primary' : ''}`;
      btn.textContent = maxed ? 'MAX' : isEn ? 'UPGRADE (1)' : 'EVOLUIR (1)';
      btn.disabled = maxed || d.skillPoints <= 0;
      btn.addEventListener('click', () => {
        if (this.progression.upgradePerk(perk.id)) {
          if (this.handlers.onPerkUpgraded) this.handlers.onPerkUpgraded(perk.id);
          this.renderSkillsModal();
        }
      });

      card.append(info, btn);
      this.el.perksGrid.appendChild(card);
    }

    // Aba Diarios
    this.el.loreList.innerHTML = '';
    for (const note of LORE_NOTES) {
      const unlocked = d.notesFound.includes(note.id);
      const item = document.createElement('div');
      item.className = `lore-entry${unlocked ? '' : ' locked'}`;
      if (unlocked) {
        item.innerHTML =
          `<h4>${isEn ? note.titleEn : note.titlePt}</h4>` +
          `<p>${isEn ? note.bodyEn : note.bodyPt}</p>`;
      } else {
        item.innerHTML =
          `<h4>??? — ${isEn ? 'UNFOUND DOCUMENT' : 'DOCUMENTO NÃO ENCONTRADO'} (${isEn ? note.locEn : note.locPt})</h4>` +
          `<p>${isEn ? 'Explore the cabin and forest POIs to recover this record.' : 'Explore a cabana e os pontos de interesse na mata para recuperar este registro.'}</p>`;
      }
      this.el.loreList.appendChild(item);
    }

    // Aba Quebra-Cabeca da Historia (Paginas Rasgadas — Dossie Eclipse)
    if (this.el.storyPuzzleHeader && this.el.storyPuzzleGrid) {
      const cipher = this.progression.getReconstructedCipher?.() || '__-__-__';
      const fragsFound = d.storyFragments || [];
      const allFound = fragsFound.length >= STORY_FRAGMENTS.length;
      const statusTxt = d.storyCompleted
        ? isEn
          ? '★ STORY CLEARED — ECLIPSE DOSSIER TRANSMITTED!'
          : '★ HISTÓRIA ZERADA — DOSSIÊ ECLIPSE TRANSMITIDO!'
        : allFound
          ? isEn
            ? '⚡ ALL 6 PAGES ASSEMBLED! Tune the Cabin Military Radio (142.8 MHz) [E] to beat the story!'
            : '⚡ TODAS AS 6 PÁGINAS MONTADAS! Vá ao Rádio Militar (142.8 MHz) na sala e aperte [E] para ZERAR A HISTÓRIA!'
          : isEn
            ? 'After a few minutes in-game, check beside Sgt. Elias in the attic for his Torn Field Book, then follow each clue.'
            : 'Após alguns minutos de jogo, procure o Caderno Rasgado ao lado do Sargento Elias no sótão e siga as pistas.';
      this.el.storyPuzzleHeader.innerHTML =
        `<div><strong>${isEn ? STORY_META.titleEn : STORY_META.titlePt}</strong><div style="font-size:0.76rem;color:#c6d2db;margin-top:3px">${statusTxt}</div></div>` +
        `<div class="story-cipher-pill">${isEn ? 'CODE' : 'SENHA'}: ${cipher}</div>`;

      this.el.storyPuzzleGrid.innerHTML = '';
      for (const frag of STORY_FRAGMENTS) {
        const found = fragsFound.includes(frag.id);
        const card = document.createElement('div');
        card.className = `puzzle-piece-card${found ? '' : ' missing'}`;
        if (found) {
          card.innerHTML =
            `<h4>✂ ${isEn ? frag.titleEn : frag.titlePt}</h4>` +
            `<p>${isEn ? frag.bodyEn : frag.bodyPt}</p>` +
            `<div class="puzzle-piece-clue">${isEn ? frag.clueEn : frag.cluePt}</div>`;
        } else {
          const prevFound =
            frag.pieceNumber === 1 ||
            fragsFound.includes(STORY_FRAGMENTS[frag.pieceNumber - 2]?.id);
          const hintLine =
            frag.pieceNumber === 1
              ? isEn
                ? 'CLUE: Appears beside Sgt. Elias in the cabin attic after a few minutes of survival.'
                : 'PISTA: Surge ao lado do Sargento Elias no sótão após alguns minutos de partida.'
              : prevFound
                ? isEn
                  ? STORY_FRAGMENTS[frag.pieceNumber - 2].clueEn
                  : STORY_FRAGMENTS[frag.pieceNumber - 2].cluePt
                : `${isEn ? 'Location' : 'Local'}: ${isEn ? frag.locEn : frag.locPt}`;
          card.innerHTML =
            `<h4>[ PEDAÇO RASGADO ${frag.pieceNumber}/6 — AUSENTE ]</h4>` +
            `<p>${isEn ? 'Recover this torn sheet to reconstruct another section of the dossier.' : 'Encontre este trecho rasgado para encaixar mais uma parte da história.'}</p>` +
            `<div class="puzzle-piece-clue">${hintLine}</div>`;
        }
        this.el.storyPuzzleGrid.appendChild(card);
      }
    }

    // Aba Conquistas + Trofeu de Platina (100%)
    if (this.el.achPlatinumBanner) {
      const sum = this.progression.getCompletionSummary?.();
      if (sum) {
        this.el.achPlatinumBanner.classList.toggle('platinado', Boolean(sum.hasPlatinum));
        this.el.achPlatinumBanner.innerHTML = sum.hasPlatinum
          ? isEn
            ? `🏆 <strong>PLATINUM UNLOCKED (100%)!</strong> Story cleared, all ${sum.coreTotal}/${sum.coreTotal} achievements &amp; Platinum Ghost uniform unlocked!`
            : `🏆 <strong>JOGO PLATINADO (100%)!</strong> História zerada, todas as ${sum.coreTotal}/${sum.coreTotal} conquistas concluídas e traje Fantasma de Platina liberado!`
          : isEn
            ? `🏆 <strong>PLATINUM PROGRESS:</strong> ${sum.coreUnlocked}/${sum.coreTotal} Core Achievements (${sum.percent}%) • Story Pages ${sum.storyCount}/${sum.storyTotal} • Uniforms ${sum.skinsUnlocked}/${sum.skinsTotal}`
            : `🏆 <strong>PROGRESSO DA PLATINA:</strong> ${sum.coreUnlocked}/${sum.coreTotal} Conquistas Base (${sum.percent}%) • Páginas da História ${sum.storyCount}/${sum.storyTotal} • Uniformes ${sum.skinsUnlocked}/${sum.skinsTotal}`;
      }
    }

    this.el.achGrid.innerHTML = '';
    const orderedAch = [
      ...ACHIEVEMENTS.filter((a) => a.isPlatinum),
      ...ACHIEVEMENTS.filter((a) => !a.isPlatinum)
    ];
    for (const ach of orderedAch) {
      const unlocked = d.achievements.includes(ach.id);
      const card = document.createElement('div');
      card.className = `ach-card${ach.isPlatinum ? ' platinum-card' : ''}${unlocked ? ' unlocked' : ''}`;
      const icon = ach.isPlatinum ? (unlocked ? '🏆 ' : '🔒 ') : unlocked ? '★ ' : '○ ';
      card.innerHTML =
        `<h4>${icon}${isEn ? ach.nameEn : ach.namePt}</h4>` +
        `<p>${isEn ? ach.descEn : ach.descPt}</p>`;
      this.el.achGrid.appendChild(card);
    }
  }

  openLoreReader(note) {
    if (!note || !this.el.loreReaderModal) return;
    const isEn = this.settings.language === 'en';
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
    if (this.el.lorePaperSheet) this.el.lorePaperSheet.classList.remove('torn-fragment');
    if (this.el.loreTornTop) this.el.loreTornTop.classList.add('hidden');
    if (this.el.loreTornBottom) this.el.loreTornBottom.classList.add('hidden');
    if (this.el.lorePaperClue) this.el.lorePaperClue.classList.add('hidden');
    this.el.lorePaperLoc.textContent = isEn ? note.locEn : note.locPt;
    this.el.lorePaperTitle.textContent = isEn ? note.titleEn : note.titlePt;
    this.el.lorePaperBody.textContent = isEn ? note.bodyEn : note.bodyPt;
    this.el.loreReaderModal.classList.remove('hidden');
  }

  openStoryFragmentReader(fragment) {
    if (!fragment || !this.el.loreReaderModal) return;
    const isEn = this.settings.language === 'en';
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
    if (this.el.lorePaperSheet) this.el.lorePaperSheet.classList.add('torn-fragment');
    this.el.lorePaperLoc.textContent = isEn ? fragment.locEn : fragment.locPt;
    this.el.lorePaperTitle.textContent = isEn ? fragment.titleEn : fragment.titlePt;
    if (this.el.loreTornTop) {
      this.el.loreTornTop.textContent = isEn ? fragment.tornTopEn : fragment.tornTopPt;
      this.el.loreTornTop.classList.remove('hidden');
    }
    this.el.lorePaperBody.textContent = isEn ? fragment.bodyEn : fragment.bodyPt;
    if (this.el.loreTornBottom) {
      this.el.loreTornBottom.textContent = isEn ? fragment.tornBottomEn : fragment.tornBottomPt;
      this.el.loreTornBottom.classList.remove('hidden');
    }
    if (this.el.lorePaperClue) {
      this.el.lorePaperClue.textContent = isEn ? fragment.clueEn : fragment.cluePt;
      this.el.lorePaperClue.classList.remove('hidden');
    }
    this.el.loreReaderModal.classList.remove('hidden');
    if (this.onVoiceTrigger && fragment.id) {
      this.onVoiceTrigger(fragment.id, { channel: 'lore' });
    }
  }

  openStoryFinaleModal() {
    if (!this.el.storyFinaleModal) return;
    const isEn = this.settings.language === 'en';
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
    if (this.el.storyFinaleTitle) {
      this.el.storyFinaleTitle.textContent = isEn
        ? STORY_META.epilogueTitleEn
        : STORY_META.epilogueTitlePt;
    }
    if (this.el.storyFinaleCode) {
      this.el.storyFinaleCode.textContent = isEn
        ? `OVERRIDE CODE TRANSMITTED: ${STORY_META.overrideCode}`
        : `CÓDIGO TRANSMITIDO: ${STORY_META.overrideCode}`;
    }
    if (this.el.storyFinaleBody) {
      this.el.storyFinaleBody.textContent = isEn
        ? STORY_META.epilogueBodyEn
        : STORY_META.epilogueBodyPt;
    }
    this.el.storyFinaleModal.classList.remove('hidden');
    if (this.onVoiceTrigger) {
      this.onVoiceTrigger('radio_story_finale_491782', { channel: 'radio', globalBroadcast: true });
    }
  }

  showAchievementToast(title, tag = 'CONQUISTA DESBLOQUEADA', isPlatinum = false) {
    if (!this.el.achToast) return;
    this.el.achToast.classList.toggle('platinum-toast', Boolean(isPlatinum));
    this.el.achToastTag.textContent = tag;
    this.el.achToastTitle.textContent = title;
    this.el.achToast.classList.remove('hidden');
    if (this.achToastTimeout) clearTimeout(this.achToastTimeout);
    this.achToastTimeout = setTimeout(
      () => {
        this.el.achToast.classList.add('hidden');
      },
      isPlatinum ? 6800 : 4500
    );
  }

  showInventoryModal(inventory) {
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
    this.el.inventoryModal.classList.remove('hidden');
    this.renderInventoryModal(inventory);
  }

  openSettings() {
    this.syncSettingsForm();
    this.hideAllModals();
    this.el.settingsModal.classList.remove('hidden');
  }

  openControls() {
    this.hideAllModals();
    this.el.controlsModal.classList.remove('hidden');
  }

  createSlotDOM(slotData, { keyHint = null, isHotbar = false, isActive = false, isSelected = false, onClick = null, onDblClick = null }) {
    const cell = document.createElement('div');
    cell.className = isHotbar ? 'hotbar-slot' : 'inv-cell';
    if (isActive) cell.classList.add('active');
    if (isSelected) cell.classList.add('selected');

    if (keyHint !== null) {
      const kSpan = document.createElement('span');
      kSpan.className = 'slot-index';
      kSpan.textContent = String(keyHint);
      cell.appendChild(kSpan);
    }

    if (slotData && ITEMS[slotData.itemId]) {
      const def = ITEMS[slotData.itemId];
      const rar = RARITY_TIERS[def.rarity] || RARITY_TIERS.COMMON;

      const rarBar = document.createElement('div');
      rarBar.className = 'slot-rarity-bar';
      rarBar.style.background = rar.colorHex;
      cell.appendChild(rarBar);

      const img = document.createElement('img');
      img.className = 'slot-icon';
      img.src = this.itemIcons[slotData.itemId] || '';
      img.alt = this.itemName(def);
      cell.appendChild(img);

      if (slotData.count > 1) {
        const cSpan = document.createElement('span');
        cSpan.className = 'slot-count';
        cSpan.textContent = `x${slotData.count}`;
        cell.appendChild(cSpan);
      }
    }

    if (onClick) cell.addEventListener('click', onClick);
    if (onDblClick) {
      cell.addEventListener('dblclick', onDblClick);
    }
    return cell;
  }

  renderHUDHotbar(inventory) {
    this.el.hudHotbar.innerHTML = '';
    for (let i = 0; i < CONFIG.HOTBAR_SLOTS; i++) {
      const slot = inventory.hotbar[i];
      const dom = this.createSlotDOM(slot, {
        keyHint: i + 1,
        isHotbar: true,
        isActive: inventory.activeHotbarIndex === i,
        onClick: () => {
          if (document.body.classList.contains('hud-editing')) return;
          inventory.selectHotbar(i);
        }
      });
      dom.addEventListener(
        'touchstart',
        (e) => {
          if (document.body.classList.contains('hud-editing')) return;
          e.preventDefault();
          e.stopPropagation();
          inventory.selectHotbar(i);
        },
        { passive: false }
      );
      this.el.hudHotbar.appendChild(dom);
    }

    const active = inventory.getActiveItem();
    if (!active) {
      this.el.hotbarEquippedLabel.textContent =
        this.settings.language === 'en' ? 'UNARMED' : 'MÃOS LIVRES';
    } else {
      this.el.hotbarEquippedLabel.textContent = this.itemName(active.def).toUpperCase();
    }
  }

  renderInventoryModal(inventory) {
    if (this.el.inventoryModal.classList.contains('hidden')) return;

    const totalW = inventory.getTotalWeight();
    const wPct = Math.min(100, (totalW / inventory.maxWeight) * 100);
    this.el.invWeightLabel.textContent = `${this.t('weight')}: ${totalW.toFixed(1)} / ${inventory.maxWeight.toFixed(1)} KG`;
    this.el.invWeightFill.style.width = `${wPct.toFixed(1)}%`;
    this.el.invWeightFill.classList.toggle('over', totalW >= inventory.maxWeight * 0.9);

    const handleSlotDblClick = (zone, idx) => {
      if (inventory.getSlot(zone, idx)) {
        inventory.quickTransfer(zone, idx);
        this.selectedInvSlot = null;
        this.lastInvSlotTap = { zone: null, index: -1, time: 0 };
        this.renderInventoryModal(inventory);
      }
    };

    const handleSlotClick = (zone, idx) => {
      const now =
        typeof performance !== 'undefined' && typeof performance.now === 'function'
          ? performance.now()
          : Date.now();
      const clicked = inventory.getSlot(zone, idx);

      // Duplo toque seguro no mobile (mantido na instancia UIManager mesmo apos re-renderizar o DOM!)
      if (
        clicked &&
        this.lastInvSlotTap.zone === zone &&
        this.lastInvSlotTap.index === idx &&
        now - this.lastInvSlotTap.time < 340
      ) {
        handleSlotDblClick(zone, idx);
        return;
      }
      this.lastInvSlotTap = { zone, index: idx, time: now };

      if (
        this.selectedInvSlot &&
        (this.selectedInvSlot.zone !== zone || this.selectedInvSlot.index !== idx) &&
        inventory.getSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index) &&
        !clicked
      ) {
        inventory.moveOrSwap(this.selectedInvSlot.zone, this.selectedInvSlot.index, zone, idx);
        this.selectedInvSlot = { zone, index: idx };
        this.renderInventoryModal(inventory);
        return;
      }
      this.selectedInvSlot = clicked ? { zone, index: idx } : null;
      this.renderInventoryModal(inventory);
    };

    this.el.invHotbarGrid.innerHTML = '';
    for (let i = 0; i < CONFIG.HOTBAR_SLOTS; i++) {
      const isSel =
        this.selectedInvSlot &&
        this.selectedInvSlot.zone === 'hotbar' &&
        this.selectedInvSlot.index === i;
      this.el.invHotbarGrid.appendChild(
        this.createSlotDOM(inventory.hotbar[i], {
          keyHint: i + 1,
          isSelected: Boolean(isSel),
          onClick: () => handleSlotClick('hotbar', i),
          onDblClick: () => handleSlotDblClick('hotbar', i)
        })
      );
    }

    this.el.invBackpackGrid.innerHTML = '';
    for (let i = 0; i < CONFIG.BACKPACK_SLOTS; i++) {
      const isSel =
        this.selectedInvSlot &&
        this.selectedInvSlot.zone === 'backpack' &&
        this.selectedInvSlot.index === i;
      this.el.invBackpackGrid.appendChild(
        this.createSlotDOM(inventory.backpack[i], {
          isSelected: Boolean(isSel),
          onClick: () => handleSlotClick('backpack', i),
          onDblClick: () => handleSlotDblClick('backpack', i)
        })
      );
    }

    const selSlot = this.selectedInvSlot
      ? inventory.getSlot(this.selectedInvSlot.zone, this.selectedInvSlot.index)
      : null;

    if (!selSlot || !ITEMS[selSlot.itemId]) {
      this.el.invInspEmpty.classList.remove('hidden');
      this.el.invInspContent.classList.add('hidden');
      return;
    }

    const def = ITEMS[selSlot.itemId];
    const rar = RARITY_TIERS[def.rarity] || RARITY_TIERS.COMMON;
    this.el.invInspEmpty.classList.add('hidden');
    this.el.invInspContent.classList.remove('hidden');

    this.el.invInspIcon.src = this.itemIcons[selSlot.itemId] || '';
    this.el.invInspRarity.textContent = this.t(`rarity_${def.rarity}`);
    this.el.invInspRarity.style.color = rar.colorHex;
    this.el.invInspRarity.style.border = `1px solid ${rar.colorHex}`;
    this.el.invInspName.textContent = this.itemName(def);

    const stackWeight = (def.weight * selSlot.count).toFixed(2);
    this.el.invInspMeta.textContent = `Peso: ${stackWeight} kg • Qtd: x${selSlot.count}`;
    this.el.invInspDesc.textContent = this.itemDesc(def);

    this.el.btnInvUse.disabled = def.category !== 'consumable';
    this.el.btnInvSplit.disabled = selSlot.count < 2;
    this.el.btnInvTransfer.textContent =
      this.selectedInvSlot.zone === 'hotbar'
        ? 'GUARDAR NA MOCHILA'
        : 'MOVER P/ HOTBAR (1–6)';
  }

  showCredits() {
    this.hideAllModals();
    this.el.infoTag.textContent = 'ARQUIVO TÉCNICO // BUILD 1.6.2 (TELA NÃO CONGELA NO MOBILE + REPARO AUTOMÁTICO DE VOZ)';
    this.el.infoTitle.textContent = 'NOITE NA MATA — BODYCAM PS2';
    this.el.infoBody.innerHTML =
      `<div><strong>Engine 3D:</strong> Three.js + Cannon-es Ragdoll + GLSL Bodycam Fisheye/IR Pipeline</div>` +
      `<div><strong>Áudio &amp; Voz 3D por Proximidade:</strong> 85 bancos reais ElevenLabs + Chat de Voz Co-op WebRTC com áudio espacial HRTF 3D (atenuação por distância 0–34m e abafamento acústico através de paredes e porão)</div>` +
      `<div><strong>Edição v1.6.2 (Anti-Congelamento Mobile + Voz Autossuficiente):</strong> O loop de renderização agora isola qualquer exceção de frame e sempre reagenda o próximo quadro (fim do congelamento pós-30s), recupera o contexto WebGL e o AudioContext fechado pelo Android, watchdog reinicia quadros parados, chat co-op sem teclado automático e com botão ✕ sempre visível, watchdog de WebRTC que reenvia ofertas perdidas, detecta faixa muda em envio/recepção e agrupa candidatos ICE em lote.</div>` +
      `<div><strong>Edição v1.6.1 (Correção de Voz Co-op):</strong> Microfone do lado que responde a oferta WebRTC agora é anexado ao transceiver negociado (fim da voz assimétrica: todos falam e ouvem), renegociação automática ao ligar o mic no meio da partida, ICE restart simétrico e TURN opcional via <code>/api/ice</code>.</div>` +
      `<div><strong>Edição v1.6.0 (Mobile &amp; Desktop):</strong> Reconciliação anti-travamento multi-toque, Analógico flutuante com Auto-Sprint, HUD ergonômica para 2 dedos, Editor Interativo de HUD, Tela Cheia, Luneta Mil-Dot 2.5x–6.0x e Tornado F4.</div>`;
    this.el.infoModal.classList.remove('hidden');
  }

  showDawnScreen(stats) {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
    const lvlInfo = this.progression ? ` • Nível ${this.progression.data.level}` : '';
    this.el.dawnStats.innerHTML =
      `<div><strong>Dia Concluído:</strong> Dia ${stats.dayNumber}${lvlInfo}</div>` +
      `<div><strong>Noites Sobrevividas:</strong> ${stats.nightsCompleted}</div>` +
      `<div><strong>Infectados Eliminados:</strong> ${stats.zombiesKilled || 0}</div>` +
      `<div><strong>Tempo Total na Mata:</strong> ${formatTimeMMSS(stats.totalSurvivedSeconds)}</div>` +
      `<div><strong>Suprimentos Coletados:</strong> ${stats.itemsLootedCount} • <strong>Tábuas Pregadas:</strong> ${stats.planksBuiltCount}</div>`;
    this.el.dawnScreen.classList.remove('hidden');
  }

  showDeathScreen(stats) {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
    if (this.el.damageOverlay) this.el.damageOverlay.style.opacity = '0.45';
    const hcMsg = stats.hardcoreReset ? `<div style="color:#ff6b61"><strong>MODO HARDCORE:</strong> Progresso de nível reiniciado.</div>` : '';
    const isEn = this.settings.language === 'en';
    const causeLine =
      stats.deathSource === 'tornado'
        ? `<div style="color:#ff8478"><strong>${isEn ? 'Cause of Death' : 'Causa da Morte'}:</strong> ${
            isEn
              ? 'Swept away by the F4 Tornado (shelter inside the Cabin or Cellar!)'
              : 'Arrancado pelo Tornado F4 (abrigue-se na Cabana ou Porão!)'
          }</div>`
        : '';
    this.el.deathStats.innerHTML =
      hcMsg +
      causeLine +
      `<div><strong>Dia Alcançado:</strong> Dia ${stats.dayNumber}</div>` +
      `<div><strong>Noites Sobrevividas:</strong> ${stats.nightsCompleted}</div>` +
      `<div><strong>Infectados Eliminados:</strong> ${stats.zombiesKilled || 0}</div>` +
      `<div><strong>Distância Percorrida:</strong> ${Math.round(stats.distanceWalked || 0)} m</div>` +
      `<div><strong>Tempo de Gravação:</strong> ${formatTimeMMSS(stats.totalSurvivedSeconds)}</div>`;
    this.el.deathScreen.classList.remove('hidden');
  }

  flashHitmarker({ killed = false, headshot = false } = {}) {
    if (!this.el.hitmarker) return;
    this.el.hitmarker.classList.remove('hidden');
    this.el.hitmarker.classList.toggle('kill', Boolean(killed || headshot));
    if (this.hitmarkerTimeout) clearTimeout(this.hitmarkerTimeout);
    this.hitmarkerTimeout = setTimeout(() => {
      this.el.hitmarker.classList.add('hidden');
    }, 150);
  }

  showWaveBanner(message, durationMs = 4600) {
    if (!this.el.waveBanner) return;
    this.el.waveBanner.textContent = message;
    this.el.waveBanner.classList.remove('hidden');
    if (this.waveBannerTimeout) clearTimeout(this.waveBannerTimeout);
    this.waveBannerTimeout = setTimeout(() => {
      this.el.waveBanner.classList.add('hidden');
    }, durationMs);
  }

  showToast(message, durationMs = 3200) {
    this.el.toast.textContent = message;
    this.el.toast.classList.remove('hidden');
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, durationMs);
  }

  renderBarricadeWidget(cabin, barricade) {
    if (!barricade || barricade.planks.length === 0) {
      this.el.barricadeBox.classList.add('hidden');
      return null;
    }
    const sum = cabin.getBarricadeSummary(barricade);
    this.el.barricadeBox.classList.remove('hidden');
    const wireBadge = sum.hasBarbedWire ? ' • ⚡ ARAME FARPADO' : '';
    this.el.barricadeLabel.textContent = `BARRICADA: ${sum.count}/${sum.maxPlanks} • ${sum.pct}%${wireBadge}`;
    this.el.barricadeFill.style.width = `${sum.pct}%`;
    return sum;
  }

  updateHUD({
    player,
    cabin,
    inventory,
    combatState,
    zombieStats,
    cycleState,
    locationTag,
    fps,
    lightExposure
  }) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    this.el.timestamp.textContent =
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
      `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} -0300`;

    const locMap = {
      CABIN: this.t('locationCabin'),
      BASEMENT: this.t('locationBasement'),
      ATTIC: this.t('locationAttic'),
      FOREST: this.t('locationForest')
    };
    this.el.location.textContent = locMap[locationTag] || locationTag;

    const batPct = Math.round(player.flashlightBattery);
    const bars = Math.ceil((batPct / 100) * 4);
    const barStr = '▮'.repeat(Math.max(0, bars)) + '▯'.repeat(Math.max(0, 4 - bars));
    if (this.el.batteryOsd) {
      this.el.batteryOsd.textContent = `[${barStr}] ${batPct}%`;
      this.el.batteryOsd.style.color = batPct <= 18 ? '#ff5c52' : '#c8f5c4';
    }

    if (this.el.irBadge) {
      this.el.irBadge.textContent = player.nightVisionOn ? '● IR NIGHT' : '[N] IR OFF';
      this.el.irBadge.className = `osd-tag ${player.nightVisionOn ? 'ir-on' : 'ir-off'}`;
    }
    if (this.el.irOverlay) {
      this.el.irOverlay.classList.toggle('hidden', !player.nightVisionOn);
    }

    if (this.settings.showFps) {
      this.el.fps.textContent = `${Math.round(fps)} FPS`;
    }

    // Bussola tatica com fita dinamica
    const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
    const dirIdx = Math.round(deg / 45) % 8;
    const prevDir = dirs[(dirIdx + 7) % 8];
    const nextDir = dirs[(dirIdx + 1) % 8];
    this.el.compassDir.textContent = dirs[dirIdx];
    this.el.compassDeg.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;
    if (this.el.compassTape) {
      this.el.compassTape.textContent = `${prevDir} · · · ${dirs[dirIdx]} · · · ${nextDir}`;
    }

    // Reticula dinamica 4-tracos
    if (this.el.crosshair) {
      this.el.crosshair.classList.toggle('spread-sprint', Boolean(player.isSprinting));
      this.el.crosshair.classList.toggle('spread-crouch', Boolean(player.isCrouching && !player.isSprinting));
    }

    const cabinDist = cabin ? cabin.getDistanceFromCabin(player.position) : Math.hypot(player.position.x, player.position.z);
    this.el.cabinDist.textContent = `CABANA ${cabinDist.toFixed(1)}m`;
    this.el.cabinDist.style.color =
      cycleState.isNight && cabinDist > CONFIG.HORDE_TRIGGER_DISTANCE ? '#ff5f57' : '';

    // Evento ativo no topo (incluindo Supercélula / Tornado F4 e Chuva Densa)
    if (this.el.eventPill) {
      const isEn = this.settings.language === 'en';
      if (cycleState.activeEvent) {
        const evNames = isEn
          ? {
              STORM: '⚡ THUNDERSTORM',
              HEAVY_RAIN: '🌧 HEAVY DOWNPOUR',
              BLOOD_MOON: '🩸 BLOOD MOON',
              BLACKOUT: '⚠ CABIN BLACKOUT',
              TORNADO: '🌪 F4 TORNADO — SEEK SHELTER!'
            }
          : {
              STORM: '⚡ TEMPESTADE ELÉTRICA',
              HEAVY_RAIN: '🌧 CHUVA TORRENCIAL',
              BLOOD_MOON: '🩸 LUA DE SANGUE',
              BLACKOUT: '⚠ APAGÃO NA CABANA',
              TORNADO: '🌪 TORNADO F4 — PROCURE ABRIGO!'
            };
        this.el.eventPill.textContent = evNames[cycleState.activeEvent] || cycleState.activeEvent;
        this.el.eventPill.classList.remove('hidden');
      } else if (
        cycleState.tornado &&
        cycleState.tornado.willSpawn &&
        cycleState.tornado.phase === 'FORMING' &&
        cycleState.tornado.formation >= 0.42
      ) {
        const pct = Math.round(cycleState.tornado.formation * 100);
        this.el.eventPill.textContent = isEn
          ? `☁ SUPERCELL FORMING OVERHEAD (${pct}%)`
          : `☁ SUPERCÉLULA SE FORMANDO NO CÉU (${pct}%)`;
        this.el.eventPill.classList.remove('hidden');
      } else {
        this.el.eventPill.classList.add('hidden');
      }
    }

    if (this.el.downedBanner) {
      this.el.downedBanner.classList.toggle('hidden', !player.isDowned);
      if (player.isDowned) {
        this.el.downedBanner.textContent = `⚠ ABATIDO — SANGRANDO (${Math.ceil(player.bleedoutTimer)}s) — AGUARDE REANIMAÇÃO!`;
      }
    }

    // Luneta Tatica Mil-Dot do Rifle de Caca (.308)
    const scopeVisible =
      (player.scopeProgress || 0) >= 0.72 &&
      player.equippedItemId === 'hunting_rifle' &&
      !player.inventoryOpen &&
      !player.isDead &&
      !player.isDowned;
    if (this.el.rifleScopeOverlay) {
      this.el.rifleScopeOverlay.classList.toggle('hidden', !scopeVisible);
      if (scopeVisible) {
        this.el.rifleScopeOverlay.classList.toggle('ir-mode', Boolean(player.nightVisionOn));
        const isEn = this.settings.language === 'en';
        const zoomTxt = (player.scopeZoomLevel || 3.5).toFixed(1);
        if (this.el.rifleScopeZoomLbl) {
          this.el.rifleScopeZoomLbl.textContent = `OPTIC ${zoomTxt}x [SCROLL]`;
        }
        if (this.el.rifleScopeBreathLbl) {
          if (player.isHoldingBreath) {
            this.el.rifleScopeBreathLbl.textContent = isEn ? '◉ BREATH STEADY' : '◉ RESPIRAÇÃO FIRME';
            this.el.rifleScopeBreathLbl.classList.add('holding');
          } else {
            this.el.rifleScopeBreathLbl.textContent = isEn
              ? '[SHIFT] HOLD BREATH'
              : '[SHIFT] PRENDER RESPIRAÇÃO';
            this.el.rifleScopeBreathLbl.classList.remove('holding');
          }
        }
      }
    }
    if (this.el.crosshair) {
      this.el.crosshair.classList.toggle('hidden', scopeVisible);
    }
    if (this.el.hudHotbar && this.el.hudHotbar.parentElement) {
      this.el.hudHotbar.parentElement.style.opacity = scopeVisible ? '0' : '';
    }

    const phaseWord = cycleState.isNight ? this.t('nightLabel') : this.t('dayLabel');
    this.el.phaseBadge.textContent = `${phaseWord} ${cycleState.dayNumber} // ${this.t(cycleState.periodKey)}`;
    this.el.phaseBadge.className = `phase-callsign ${cycleState.isNight ? 'night' : 'day'}`;
    this.el.timer.textContent = formatTimeMMSS(cycleState.remaining);
    this.el.cycleBar.style.width = `${(cycleState.progress * 100).toFixed(1)}%`;
    this.el.skipHint.classList.toggle('hidden', cycleState.isNight);

    // XP / Nivel no HUD
    if (this.progression && this.el.levelBadge) {
      const pd = this.progression.data;
      const need = this.progression.xpForNextLevel(pd.level);
      this.el.levelBadge.textContent = `NV. ${pd.level}`;
      this.el.xpFill.style.width = `${Math.min(100, (pd.xp / need) * 100).toFixed(1)}%`;
      if (this.el.spBadge) {
        this.el.spBadge.classList.toggle('hidden', pd.skillPoints <= 0);
        if (pd.skillPoints > 0) this.el.spBadge.textContent = `[K] +${pd.skillPoints} PT`;
      }
    }

    if (zombieStats && this.el.killsBadge) {
      const lblKills = this.settings.language === 'en' ? 'KILLS' : 'ABATES';
      const lblActive = this.settings.language === 'en' ? 'HOSTILES' : 'ATIVOS';
      this.el.killsBadge.textContent = `${lblKills} ${zombieStats.kills} • ${lblActive} ${zombieStats.active}`;
    }

    if (this.el.damageOverlay) {
      const maxHp = player.maxHealth || 100;
      const lowHpPulse =
        player.health < maxHp * 0.28 ? 0.20 + 0.12 * Math.sin(performance.now() * 0.009) : 0;
      const bleedTint = player.isBleeding ? 0.18 : 0;
      const alpha = Math.min(0.88, Math.max(player.damageFlash * 0.85, lowHpPulse + bleedTint));
      this.el.damageOverlay.style.opacity = alpha.toFixed(3);
    }

    const hpPct = Math.max(0, Math.min(100, (player.health / (player.maxHealth || 100)) * 100));
    const stPct = Math.max(0, Math.min(100, (player.stamina / (player.maxStamina || 100)) * 100));
    this.el.barHealth.style.width = `${hpPct.toFixed(1)}%`;
    if (this.el.barHealthGhost) this.el.barHealthGhost.style.width = `${hpPct.toFixed(1)}%`;
    this.el.valHealth.textContent = String(Math.round(player.health));
    this.el.barStamina.style.width = `${stPct.toFixed(1)}%`;
    this.el.valStamina.textContent = String(Math.round(player.stamina));

    this.el.barHunger.style.width = `${player.hunger}%`;
    this.el.barThirst.style.width = `${player.thirst}%`;

    this.el.stance.textContent = player.isCrouching ? this.t('crouching') : this.t('standing');
    if (this.el.bleedingPill) this.el.bleedingPill.classList.toggle('hidden', !player.isBleeding);
    if (this.el.adrenalinePill) this.el.adrenalinePill.classList.toggle('hidden', player.adrenalineTimer <= 0);
    if (this.el.genPill) {
      const genOn = Boolean(cabin?.generator?.isRunning);
      this.el.genPill.classList.toggle('hidden', !genOn);
      if (genOn) this.el.genPill.textContent = `⚙ GERADOR ${Math.round(cabin.generator.fuel)}%`;
    }

    this.el.flashlight.innerHTML = `<kbd>F</kbd> ${player.flashlightOn ? 'LUZ ON' : 'OFF'}`;

    if (inventory) {
      const w = inventory.getTotalWeight();
      this.el.weightPill.textContent = `${w.toFixed(1)}/${inventory.maxWeight.toFixed(0)}kg`;
    }

    // Leitor de Arma / Municao / Arremessavel no canto inferior direito
    if (this.el.ammoBox) {
      const activeItem = inventory ? inventory.getActiveItem() : null;
      if (combatState && combatState.isRanged && activeItem) {
        this.el.ammoBox.classList.remove('hidden');
        if (this.el.weaponTag) this.el.weaponTag.textContent = this.itemName(activeItem.def);
        this.el.ammoMain.innerHTML = `${combatState.loaded} <span class="ammo-sep">/</span> ${combatState.reserve}`;
        if (combatState.reloading) {
          this.el.ammoSub.textContent = this.t('reloading');
        } else if (combatState.loaded <= 0 && combatState.reserve <= 0) {
          this.el.ammoSub.textContent = this.t('outOfAmmo');
        } else if (activeItem.itemId === 'hunting_rifle') {
          this.el.ammoSub.innerHTML =
            this.settings.language === 'en'
              ? `<kbd>RMB</kbd>/<kbd>Z</kbd> SCOPE • <kbd>R</kbd> RELOAD`
              : `<kbd>DIR</kbd>/<kbd>Z</kbd> LUNETA • <kbd>R</kbd> RECARREGAR`;
        } else {
          this.el.ammoSub.innerHTML = `<kbd>R</kbd> RECARREGAR`;
        }
      } else if (activeItem && activeItem.def.type === 'throwable') {
        this.el.ammoBox.classList.remove('hidden');
        if (this.el.weaponTag) this.el.weaponTag.textContent = this.itemName(activeItem.def);
        this.el.ammoMain.innerHTML = `x${activeItem.count}`;
        this.el.ammoSub.innerHTML = `<kbd>CLIQUE ESQ</kbd> ARREMESSAR`;
      } else {
        this.el.ammoBox.classList.add('hidden');
      }
    }

    if (lightExposure && this.el.lightExposure) {
      const lvlMap = {
        stealth: this.t('lightStealth'),
        medium: this.t('lightMedium'),
        high: this.t('lightHigh'),
        critical: this.t('lightCritical')
      };
      this.el.lightExposure.className = `stealth-signature ${lightExposure.levelKey}`;
      this.el.lightExposure.textContent =
        `◉ ${lvlMap[lightExposure.levelKey]} (+${lightExposure.bonusPercent}%) • LUZES ${lightExposure.activeCount}/${lightExposure.totalCount}`;
    }

    this.el.pointerHint.classList.toggle(
      'hidden',
      player.isPointerLocked || player.inventoryOpen || player.mobileTouchActive
    );

    const focus = player.focusedInteractable;
    if (!focus || player.inventoryOpen) {
      this.el.promptBox.classList.add('hidden');
      this.el.barricadeBox.classList.add('hidden');
      return;
    }

    this.el.promptBox.classList.remove('hidden');
    this.el.promptText.style.color = '#fff3d1';
    const holdProg = player.getHoldProgress();
    this.el.holdWrap.classList.toggle('hidden', holdProg <= 0.02);
    this.el.holdBar.style.width = `${(holdProg * 100).toFixed(0)}%`;

    if (focus.type === 'loot') {
      this.el.barricadeBox.classList.add('hidden');
      const p = focus.pickup;
      const def = ITEMS[p.itemId];
      const rar = RARITY_TIERS[def.rarity] || RARITY_TIERS.COMMON;
      const qtyTxt = p.count > 1 ? ` x${p.count}` : '';
      this.el.promptText.textContent = `${this.t('promptPickup')} ${this.itemName(def).toUpperCase()}${qtyTxt}`;
      this.el.promptText.style.color = rar.colorHex;
      this.el.promptSub.textContent = `${this.t(`rarity_${def.rarity}`)} • ${(def.weight * p.count).toFixed(2)} KG`;
    } else if (focus.type === 'generator') {
      this.el.barricadeBox.classList.add('hidden');
      const g = focus.generator;
      const hasFuelItem =
        inventory &&
        (inventory.getActiveItem()?.itemId === 'fuel_can' || inventory.countItem('fuel_can') > 0);
      this.el.promptText.textContent = g.isRunning
        ? `[E] DESLIGAR GERADOR (${Math.round(g.fuel)}% COMBUSTÍVEL)`
        : g.fuel > 1
          ? `[E] LIGAR GERADOR (${Math.round(g.fuel)}% COMBUSTÍVEL)`
          : `[E] GERADOR SEM GASOLINA (0%)`;
      this.el.promptSub.textContent = hasFuelItem
        ? 'Galão detectado na mochila: [E] também abastece +65%!'
        : 'Mantém luzes no Apagão, acende holofotes e recarrega sua bateria.';
    } else if (focus.type === 'radio') {
      this.el.barricadeBox.classList.add('hidden');
      const r = focus.radio;
      if (this.progression?.canCompleteStory?.()) {
        this.el.promptText.textContent = '[E] TRANSMITIR DOSSIÊ ECLIPSE (CÓDIGO 49-17-82)';
        this.el.promptText.style.color = '#ffe082';
        this.el.promptSub.textContent = '★ Quebra-cabeça completo (6/6)! Pressione [E] para ZERAR A HISTÓRIA!';
      } else {
        this.el.promptText.textContent = '[E] SINTONIZAR RÁDIO MILITAR (142.8 MHz)';
        this.el.promptSub.textContent =
          r.cooldown > 0
            ? `Próximo pedido de Suprimento Aéreo em ${Math.ceil(r.cooldown)}s`
            : cycleState.isNight
              ? 'Sinal limpo! Pressione [E] para previsão e solicitar Queda de Suprimentos!'
              : 'Boletim meteorológico • Pedido aéreo disponível ao anoitecer';
      }
    } else if (focus.type === 'story_fragment') {
      this.el.barricadeBox.classList.add('hidden');
      this.el.promptText.textContent = focus.isBook
        ? '[E] LER CADERNO DE PÁGINAS RASGADAS (SGT. ELIAS)'
        : '[E] RECOLHER PÁGINA RASGADA DO QUEBRA-CABEÇA';
      this.el.promptText.style.color = '#ffd97d';
      this.el.promptSub.textContent = '+65 XP • Reconstrói o Dossiê Operação Eclipse [K]';
    } else if (focus.type === 'note') {
      this.el.barricadeBox.classList.add('hidden');
      this.el.promptText.textContent = '[E] LER REGISTRO DE SOBREVIVENTE';
      this.el.promptText.style.color = '#f5d98e';
      this.el.promptSub.textContent = '+45 XP • Salvo permanentemente nos Diários [K]';
    } else if (focus.type === 'npc') {
      this.el.barricadeBox.classList.add('hidden');
      const npc = focus.npc;
      this.el.promptText.textContent = `[E] ${this.settings.language === 'en' ? npc.nameEn : npc.namePt}`;
      this.el.promptText.style.color = '#9be884';
      const giftReady = npc.lastGiftDay < (cycleState.dayNumber || 1);
      const canGiveFinalPage =
        this.progression &&
        !this.progression.hasStoryFragment('frag_elias_confession') &&
        this.progression.hasStoryFragment('frag_elias_book') &&
        ((this.progression.data.storyFragments || []).length >= 3 || npc.tradesDone >= 1);
      this.el.promptSub.textContent = canGiveFinalPage
        ? '★ Sargento Elias tem a ÚLTIMA PÁGINA RASGADA para te entregar!'
        : giftReady
          ? 'Receber Suprimento de Vigia gratuito • Dá cobertura de rifle à noite!'
          : 'Trocar 2x Sucata ou 2x Tábua por Munição Tática';
    } else if (focus.type === 'well') {
      this.el.barricadeBox.classList.add('hidden');
      const isEn = this.settings.language === 'en';
      const wellRef = focus.wellObj || focus.well;
      const cd = Math.ceil(wellRef?.cooldown || 0);
      if (cd > 0) {
        this.el.promptText.textContent = isEn
          ? `OLD WELL REFILLING (${cd}s)`
          : `POÇO ENCHENDO (${cd}s)`;
        this.el.promptText.style.color = '#9fb6c8';
        this.el.promptSub.textContent = isEn
          ? 'Underground spring water recharging...'
          : 'Água subterrânea acumulando no fundo do poço...';
      } else {
        this.el.promptText.textContent = isEn
          ? '[E] DRAW FRESH WELL WATER (+38 THIRST)'
          : '[E] PUXAR ÁGUA FRESCA DO POÇO (+38 SEDE)';
        this.el.promptText.style.color = '#8ce2ff';
        this.el.promptSub.textContent = isEn
          ? 'Clean cold groundwater • 45s refill cooldown'
          : 'Água fria potável na clareira • Recarga de 45s';
      }
    } else if (focus.type === 'peer_downed') {
      this.el.barricadeBox.classList.add('hidden');
      const pName = (focus.peer?.name || 'Aliado').toUpperCase();
      this.el.promptText.textContent = `[SEGURE E] REANIMAR ${pName}`;
      this.el.promptText.style.color = '#ff8b7b';
      this.el.promptSub.textContent = 'Restaura o aliado ao combate (+30 XP)';
    } else if (focus.type === 'trap') {
      this.el.barricadeBox.classList.add('hidden');
      const tr = focus.trap;
      const def = ITEMS[tr.type];
      if (tr.type === 'bear_trap' && !tr.armed) {
        this.el.promptText.textContent = `[E] ${this.t('promptRearmTrap')} (${this.itemName(def).toUpperCase()})`;
        this.el.promptSub.textContent = this.t('promptPickupTrap');
      } else {
        this.el.promptText.textContent = `${this.itemName(def).toUpperCase()}`;
        this.el.promptSub.textContent = this.t('promptPickupTrap');
      }
    } else if (focus.type === 'container') {
      this.el.barricadeBox.classList.add('hidden');
      const c = focus.container;
      const cName = this.settings.language === 'en' ? c.labelEn : c.labelPt;
      if (c.searched) {
        this.el.promptText.textContent = `${cName}: ${this.t('promptContainerEmpty')}`;
        this.el.promptSub.textContent = '';
      } else {
        this.el.promptText.textContent = `${this.t('promptSearchContainer')} ${cName}`;
        this.el.promptSub.textContent = `${c.itemsInside.length} itens ocultos`;
      }
    } else if (focus.type === 'window') {
      const w = focus.windowObj;
      const wName = this.settings.language === 'en' ? w.labelEn : w.labelPt;
      const sum = this.renderBarricadeWidget(cabin, w.barricade);

      if (w.barricade.planks.length > 0) {
        this.el.promptText.textContent = `${wName}`;
        const parts = [];
        if (w.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) parts.push('[SEGURE E / B] +TÁBUA');
        if (sum && !sum.hasBarbedWire && inventory?.hasItem('barbed_wire', 1)) {
          parts.push('[B] +ARAME FARPADO');
        }
        if (sum && sum.needsRepair) parts.push(this.t('promptRepairBarricade'));
        parts.push(this.t('promptRemovePlank'));
        this.el.promptSub.textContent = parts.join(' • ');
      } else {
        this.el.promptText.textContent = `${w.isOpen ? this.t('promptCloseWindow') : this.t('promptOpenWindow')} (${wName})`;
        this.el.promptSub.textContent = '[SEGURE E / B] PREGAR TÁBUA';
      }
    } else if (focus.type === 'door') {
      const d = focus.door;
      const doorName = this.settings.language === 'en' ? d.labelEn : d.labelPt;
      const sum = this.renderBarricadeWidget(cabin, d.barricade);

      if (d.barricade && d.barricade.planks.length > 0) {
        this.el.promptText.textContent = `${doorName}: ${this.t('promptBarricadedDoor')}`;
        const subParts = [];
        if (d.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) subParts.push('[SEGURE E / B] +TÁBUA');
        if (sum && !sum.hasBarbedWire && inventory?.hasItem('barbed_wire', 1)) {
          subParts.push('[B] +ARAME FARPADO');
        }
        if (sum && sum.needsRepair) subParts.push(this.t('promptRepairBarricade'));
        this.el.promptSub.textContent = subParts.join(' • ');
      } else if (d.isLocked && !d.isOpen) {
        this.el.promptText.textContent = `${doorName}: ${this.t('promptLockedDoor')}`;
        const curHp = Math.max(0, Math.ceil(d.lockHp ?? CONFIG.LOCKED_DOOR_MAX_HP));
        const maxHp = d.maxLockHp || CONFIG.LOCKED_DOOR_MAX_HP;
        this.el.promptSub.textContent = `${this.t('doorIntegrityLabel')}: ${curHp} / ${maxHp} HP`;
      } else {
        const actionTxt = d.isOpen ? this.t('promptCloseDoor') : this.t('promptOpenDoor');
        this.el.promptText.textContent = `${actionTxt} ${doorName}`;
        const lockHint = d.isLocked ? this.t('promptUnlockHint') : this.t('promptLockHint');
        const curHp = Math.max(0, Math.ceil(d.lockHp ?? CONFIG.LOCKED_DOOR_MAX_HP));
        const maxHp = d.maxLockHp || CONFIG.LOCKED_DOOR_MAX_HP;
        this.el.promptSub.textContent = !d.isOpen
          ? `${lockHint} • ${curHp}/${maxHp} HP`
          : lockHint;
      }
    } else if (focus.type === 'lamp') {
      this.el.barricadeBox.classList.add('hidden');
      const l = focus.lamp;
      const lampName = this.settings.language === 'en' ? l.labelEn : l.labelPt;
      const actionTxt = l.isOn ? this.t('promptTurnOffLamp') : this.t('promptTurnOnLamp');
      this.el.promptText.textContent = `${actionTxt} ${lampName}`;
      this.el.promptSub.textContent = cabin.blackoutActive && !cabin.generator?.isRunning
        ? '⚠ APAGÃO: Ligue o Gerador externo para restaurar energia!'
        : l.isOn
          ? `${this.t('lampDecreaseHint')} -${l.detectionPct}%`
          : `${this.t('lampIncreaseHint')} +${l.detectionPct}%`;
    } else if (focus.type === 'bed') {
      this.el.barricadeBox.classList.add('hidden');
      this.el.promptText.textContent = cycleState.isNight
        ? this.t('promptBedNight')
        : this.t('promptSleepBed');
      this.el.promptSub.textContent = '';
    }
  }
}
