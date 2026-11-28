import { CONFIG, I18N, saveSettings } from './config.js';
import { formatTimeMMSS } from './utils.js';
import { ITEMS, RARITY_TIERS, generateItemIcons } from './items.js';
import { DIFFICULTIES, PERKS, LORE_NOTES, ACHIEVEMENTS } from './progression.js';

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

    this.el = {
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
      phaseBadge: document.getElementById('hud-phase-badge'),
      timer: document.getElementById('hud-timer'),
      cycleBar: document.getElementById('hud-cycle-bar'),
      levelBadge: document.getElementById('hud-level-badge'),
      xpFill: document.getElementById('hud-xp-fill'),
      spBadge: document.getElementById('hud-sp-badge'),
      killsBadge: document.getElementById('hud-kills-badge'),
      skipHint: document.getElementById('hud-skip-hint'),

      crosshair: document.getElementById('crosshair'),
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
      tabBtnLore: document.getElementById('tab-btn-lore'),
      tabBtnAch: document.getElementById('tab-btn-ach'),
      tabPanePerks: document.getElementById('tab-pane-perks'),
      tabPaneLore: document.getElementById('tab-pane-lore'),
      tabPaneAch: document.getElementById('tab-pane-ach'),
      perksGrid: document.getElementById('perks-grid'),
      loreList: document.getElementById('lore-list'),
      achGrid: document.getElementById('ach-grid'),
      btnCloseSkills: document.getElementById('btn-close-skills'),

      loreReaderModal: document.getElementById('lore-reader-modal'),
      lorePaperLoc: document.getElementById('lore-paper-loc'),
      lorePaperTitle: document.getElementById('lore-paper-title'),
      lorePaperBody: document.getElementById('lore-paper-body'),
      btnCloseLore: document.getElementById('btn-close-lore'),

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

    this.el.btnCloseInv.addEventListener('click', () => {
      if (this.handlers.onCloseInventory) this.handlers.onCloseInventory();
    });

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
      this.el.menuProfileBadge.textContent = isEn
        ? `LV. ${p.level} • ${p.totalKills} KILLS`
        : `NV. ${p.level} • ${p.totalKills} ABATES`;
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
    this.el.tabBtnLore.classList.toggle('active', this.activeSkillTab === 'lore');
    this.el.tabBtnAch.classList.toggle('active', this.activeSkillTab === 'ach');
    this.el.tabBtnLore.textContent = isEn
      ? `DIARIES (${d.notesFound.length}/${LORE_NOTES.length})`
      : `DIÁRIOS (${d.notesFound.length}/${LORE_NOTES.length})`;
    this.el.tabBtnAch.textContent = isEn
      ? `ACHIEVEMENTS (${d.achievements.length}/${ACHIEVEMENTS.length})`
      : `CONQUISTAS (${d.achievements.length}/${ACHIEVEMENTS.length})`;

    this.el.tabPanePerks.classList.toggle('hidden', this.activeSkillTab !== 'perks');
    this.el.tabPaneLore.classList.toggle('hidden', this.activeSkillTab !== 'lore');
    this.el.tabPaneAch.classList.toggle('hidden', this.activeSkillTab !== 'ach');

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

    // Aba Conquistas
    this.el.achGrid.innerHTML = '';
    for (const ach of ACHIEVEMENTS) {
      const unlocked = d.achievements.includes(ach.id);
      const card = document.createElement('div');
      card.className = `ach-card${unlocked ? ' unlocked' : ''}`;
      card.innerHTML =
        `<h4>${unlocked ? '★ ' : '○ '}${isEn ? ach.nameEn : ach.namePt}</h4>` +
        `<p>${isEn ? ach.descEn : ach.descPt}</p>`;
      this.el.achGrid.appendChild(card);
    }
  }

  openLoreReader(note) {
    if (!note || !this.el.loreReaderModal) return;
    const isEn = this.settings.language === 'en';
    this.hideAllModals();
    this.el.hud.classList.remove('hidden');
    this.el.lorePaperLoc.textContent = isEn ? note.locEn : note.locPt;
    this.el.lorePaperTitle.textContent = isEn ? note.titleEn : note.titlePt;
    this.el.lorePaperBody.textContent = isEn ? note.bodyEn : note.bodyPt;
    this.el.loreReaderModal.classList.remove('hidden');
  }

  showAchievementToast(title, tag = 'CONQUISTA DESBLOQUEADA') {
    if (!this.el.achToast) return;
    this.el.achToastTag.textContent = tag;
    this.el.achToastTitle.textContent = title;
    this.el.achToast.classList.remove('hidden');
    if (this.achToastTimeout) clearTimeout(this.achToastTimeout);
    this.achToastTimeout = setTimeout(() => {
      this.el.achToast.classList.add('hidden');
    }, 4500);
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
    if (onDblClick) cell.addEventListener('dblclick', onDblClick);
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
        onClick: () => inventory.selectHotbar(i)
      });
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

    const handleSlotClick = (zone, idx) => {
      const clicked = inventory.getSlot(zone, idx);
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

    const handleSlotDblClick = (zone, idx) => {
      if (inventory.getSlot(zone, idx)) {
        inventory.quickTransfer(zone, idx);
        this.selectedInvSlot = null;
        this.renderInventoryModal(inventory);
      }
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
    this.el.infoTag.textContent = 'ARQUIVO TÉCNICO // BUILD 0.8.0';
    this.el.infoTitle.textContent = 'NOITE NA MATA — BODYCAM PS2';
    this.el.infoBody.innerHTML =
      `<div><strong>Engine 3D:</strong> Three.js + Cannon-es Ragdoll + GLSL Bodycam Fisheye/IR Pipeline</div>` +
      `<div><strong>Áudio:</strong> Web Audio API 100% Procedural ( Batimento Cardíaco, Trovões, Gerador, Armas, Zumbis )</div>` +
      `<div><strong>Sistemas v0.8.0:</strong> Ondas Progressivas Balanceadas, Visão Noturna IR [N], Empurrão [V], Molotov &amp; Granada, Gerador &amp; Rádio Militar, Eventos Climáticos, Perks, Diários e Co-op Online.</div>`;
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
    this.el.deathStats.innerHTML =
      hcMsg +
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
    this.el.barricadeLabel.textContent = `BARRICADA: ${sum.count}/${sum.maxPlanks} • ${sum.pct}%`;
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

    // Evento ativo no topo
    if (this.el.eventPill) {
      if (cycleState.activeEvent) {
        const evNames = {
          STORM: '⚡ TEMPESTADE ELÉTRICA',
          BLOOD_MOON: '🩸 LUA DE SANGUE',
          BLACKOUT: '⚠ APAGÃO NA CABANA'
        };
        this.el.eventPill.textContent = evNames[cycleState.activeEvent] || cycleState.activeEvent;
        this.el.eventPill.classList.remove('hidden');
      } else {
        this.el.eventPill.classList.add('hidden');
      }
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

    this.el.pointerHint.classList.toggle('hidden', player.isPointerLocked || player.inventoryOpen);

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
      this.el.promptText.textContent = '[E] SINTONIZAR RÁDIO MILITAR (142.8 MHz)';
      this.el.promptSub.textContent =
        r.cooldown > 0
          ? `Próximo pedido de Suprimento Aéreo em ${Math.ceil(r.cooldown)}s`
          : cycleState.isNight
            ? 'Sinal limpo! Pressione [E] para previsão e solicitar Queda de Suprimentos!'
            : 'Boletim meteorológico • Pedido aéreo disponível ao anoitecer';
    } else if (focus.type === 'note') {
      this.el.barricadeBox.classList.add('hidden');
      this.el.promptText.textContent = '[E] LER REGISTRO DE SOBREVIVENTE';
      this.el.promptText.style.color = '#f5d98e';
      this.el.promptSub.textContent = '+45 XP • Salvo permanentemente nos Diários [K]';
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
        if (w.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) parts.push(this.t('promptNailPlank'));
        if (sum && sum.needsRepair) parts.push(this.t('promptRepairBarricade'));
        parts.push(this.t('promptRemovePlank'));
        this.el.promptSub.textContent = parts.join(' • ');
      } else {
        this.el.promptText.textContent = `${w.isOpen ? this.t('promptCloseWindow') : this.t('promptOpenWindow')} (${wName})`;
        this.el.promptSub.textContent = this.t('promptNailPlank');
      }
    } else if (focus.type === 'door') {
      const d = focus.door;
      const doorName = this.settings.language === 'en' ? d.labelEn : d.labelPt;
      const sum = this.renderBarricadeWidget(cabin, d.barricade);

      if (d.barricade && d.barricade.planks.length > 0) {
        this.el.promptText.textContent = `${doorName}: ${this.t('promptBarricadedDoor')}`;
        const subParts = [];
        if (d.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) subParts.push('[SEGURE E] +TÁBUA');
        if (sum && sum.needsRepair) subParts.push(this.t('promptRepairBarricade'));
        this.el.promptSub.textContent = subParts.join(' • ');
      } else if (d.isLocked && !d.isOpen) {
        this.el.promptText.textContent = `${doorName}: ${this.t('promptLockedDoor')}`;
        this.el.promptSub.textContent = '';
      } else {
        const actionTxt = d.isOpen ? this.t('promptCloseDoor') : this.t('promptOpenDoor');
        this.el.promptText.textContent = `${actionTxt} ${doorName}`;
        const lockHint = d.isLocked ? this.t('promptUnlockHint') : this.t('promptLockHint');
        this.el.promptSub.textContent = lockHint;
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
