import { CONFIG, I18N, saveSettings } from './config.js?v=0.3.0';
import { formatTimeMMSS } from './utils.js?v=0.3.0';
import { ITEMS, RARITY_TIERS, generateItemIcons } from './items.js?v=0.3.0';

export class UIManager {
  constructor(settings, handlers) {
    this.settings = settings;
    this.handlers = handlers;
    this.toastTimeout = null;
    this.hitmarkerTimeout = null;
    this.waveBannerTimeout = null;
    this.returnModalAfterSubpanel = 'main';
    this.itemIcons = generateItemIcons();

    // Selecao atual dentro da Mochila ({ zone: 'hotbar'|'backpack', index: number })
    this.selectedInvSlot = null;

    this.el = {
      hud: document.getElementById('hud'),
      damageOverlay: document.getElementById('damage-flash-overlay'),
      timestamp: document.getElementById('hud-timestamp'),
      location: document.getElementById('hud-location'),
      fps: document.getElementById('hud-fps'),
      compassDir: document.getElementById('hud-compass-dir'),
      compassDeg: document.getElementById('hud-compass-deg'),
      cabinDist: document.getElementById('hud-cabin-dist'),
      waveBanner: document.getElementById('hud-wave-banner'),
      phaseBadge: document.getElementById('hud-phase-badge'),
      timer: document.getElementById('hud-timer'),
      cycleBar: document.getElementById('hud-cycle-bar'),
      killsBadge: document.getElementById('hud-kills-badge'),
      skipHint: document.getElementById('hud-skip-hint'),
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

      lblHealth: document.getElementById('lbl-health'),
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
      lightExposure: document.getElementById('hud-light-exposure'),

      hudHotbar: document.getElementById('hud-hotbar'),
      hotbarEquippedLabel: document.getElementById('hotbar-equipped-label'),
      ammoBox: document.getElementById('hud-ammo-box'),
      ammoMain: document.getElementById('hud-ammo-main'),
      ammoSub: document.getElementById('hud-ammo-sub'),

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
      dawnScreen: document.getElementById('dawn-screen'),

      menuTitle: document.getElementById('menu-title'),
      menuSubtitle: document.getElementById('menu-subtitle'),
      btnPlaySolo: document.getElementById('btn-play-solo'),
      btnMpInfo: document.getElementById('btn-multiplayer-info'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      btnOpenControls: document.getElementById('btn-open-controls'),
      btnOpenCredits: document.getElementById('btn-open-credits'),

      btnResume: document.getElementById('btn-resume'),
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
    this.applyTranslations();

    if (!this.settings.goreWarningAccepted) {
      this.hideAllModals();
      this.el.goreModal.classList.remove('hidden');
    }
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
    this.el.dawnScreen.classList.add('hidden');
    if (this.el.deathScreen) this.el.deathScreen.classList.add('hidden');
    this.el.inventoryModal.classList.add('hidden');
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

    this.el.btnPlaySolo.addEventListener('click', () => {
      this.handlers.onStartSolo();
    });

    this.el.btnMpInfo.addEventListener('click', async () => {
      this.returnModalAfterSubpanel = 'main';
      await this.showMultiplayerStatus();
    });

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

    this.el.rngFov.addEventListener('input', () => {
      this.el.lblFovVal.textContent = this.el.rngFov.value;
    });

    this.el.btnSaveSettings.addEventListener('click', () => {
      this.settings.preset = this.el.selPreset.value;
      this.settings.mouseSensitivity = Number(this.el.rngSens.value);
      this.settings.fov = Number(this.el.rngFov.value);
      this.settings.language = this.el.selLang.value;
      this.settings.headBob = this.el.chkBob.checked;
      this.settings.gore = this.el.chkGore.checked;
      this.settings.showFps = this.el.chkFps.checked;
      this.settings.seed = this.el.inpSeed.value.trim();

      saveSettings(this.settings);
      this.applyTranslations();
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

    // Acoes do Modal da Mochila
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

  syncSettingsForm() {
    this.el.selPreset.value = this.settings.preset;
    this.el.rngSens.value = String(this.settings.mouseSensitivity);
    this.el.lblSensVal.textContent = Number(this.settings.mouseSensitivity).toFixed(1);
    this.el.rngFov.value = String(this.settings.fov);
    this.el.lblFovVal.textContent = String(this.settings.fov);
    this.el.selLang.value = this.settings.language;
    this.el.chkBob.checked = Boolean(this.settings.headBob);
    this.el.chkGore.checked = Boolean(this.settings.gore);
    this.el.chkFps.checked = Boolean(this.settings.showFps);
    this.el.inpSeed.value = this.settings.seed || '';
  }

  applyTranslations() {
    this.el.menuTitle.textContent = this.t('title');
    this.el.menuSubtitle.textContent = this.t('subtitle');
    this.el.btnPlaySolo.textContent = this.t('playSolo');
    this.el.btnMpInfo.textContent = this.t('multiplayerBtn');
    this.el.btnOpenSettings.textContent = this.t('settingsBtn');
    this.el.btnOpenControls.textContent = this.t('controlsBtn');
    this.el.btnOpenCredits.textContent = this.t('creditsBtn');
    this.el.btnResume.textContent = this.t('resumeBtn');
    this.el.btnPauseSkip.textContent = this.t('skipDayBtn');
    this.el.btnQuitMenu.textContent = this.t('backToMenuBtn');
    this.el.btnSaveSettings.textContent = this.t('saveCloseBtn');
    this.el.btnCloseControls.textContent = this.t('closeBtn');
    this.el.btnCloseInfo.textContent = this.t('closeBtn');
    this.el.lblHealth.textContent = this.t('health');
    this.el.lblStamina.textContent = this.t('stamina');
    this.el.lblHunger.textContent = this.t('hunger');
    this.el.lblThirst.textContent = this.t('thirst');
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
    if (this.el.bleedingPill) this.el.bleedingPill.textContent = this.t('bleeding');
    this.el.fps.classList.toggle('hidden', !this.settings.showFps);
  }

  showMainMenu() {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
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

  createSlotDOM(slotData, { keyHint = null, isActive = false, isSelected = false, onClick = null, onDblClick = null }) {
    const cell = document.createElement('div');
    cell.className = 'item-slot';
    if (isActive) cell.classList.add('active');
    if (isSelected) cell.classList.add('selected');

    if (keyHint !== null) {
      const kSpan = document.createElement('span');
      kSpan.className = 'slot-key';
      kSpan.textContent = String(keyHint);
      cell.appendChild(kSpan);
    }

    if (slotData && ITEMS[slotData.itemId]) {
      const def = ITEMS[slotData.itemId];
      const rar = RARITY_TIERS[def.rarity] || RARITY_TIERS.COMMON;
      cell.style.borderBottomColor = rar.colorHex;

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

      if (def.maxDurability && slotData.durability !== null && slotData.durability !== undefined) {
        const dWrap = document.createElement('div');
        dWrap.className = 'slot-durability';
        const dFill = document.createElement('div');
        dFill.className = 'slot-durability-fill';
        const pct = Math.max(0, Math.min(100, (slotData.durability / def.maxDurability) * 100));
        dFill.style.width = `${pct}%`;
        if (pct < 30) dFill.style.background = '#d45248';
        else if (pct < 65) dFill.style.background = '#deb443';
        dWrap.appendChild(dFill);
        cell.appendChild(dWrap);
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
        isActive: inventory.activeHotbarIndex === i,
        onClick: () => {
          inventory.selectHotbar(i);
        }
      });
      this.el.hudHotbar.appendChild(dom);
    }

    const active = inventory.getActiveItem();
    if (!active) {
      this.el.hotbarEquippedLabel.textContent =
        this.settings.language === 'en'
          ? 'EMPTY HANDS • [TAB] BACKPACK'
          : 'MÃOS LIVRES • [TAB] MOCHILA';
    } else {
      const name = this.itemName(active.def).toUpperCase();
      let hint = '';
      if (active.def.category === 'consumable') {
        hint = this.settings.language === 'en' ? ' • [Q / R-CLICK] USE' : ' • [Q / CLIQUE DIR] USAR';
      } else if (active.itemId === 'hammer' || active.itemId === 'plank') {
        hint = this.settings.language === 'en' ? ' • [L-CLICK / HOLD E] NAIL' : ' • [CLIQUE ESQ / SEGURE E] PREGAR';
      } else if (active.itemId === 'crowbar' || active.itemId === 'fire_axe') {
        hint = this.settings.language === 'en' ? ' • [L-CLICK] STRIKE / [HOLD X] PRY' : ' • [CLIQUE ESQ] GOLPEAR / [SEGURE X] ARRANCAR';
      }
      this.el.hotbarEquippedLabel.textContent = `${name}${hint}`;
    }
  }

  renderInventoryModal(inventory) {
    if (this.el.inventoryModal.classList.contains('hidden')) return;

    const totalW = inventory.getTotalWeight();
    const wPct = Math.min(100, (totalW / inventory.maxWeight) * 100);
    this.el.invWeightLabel.textContent = `${this.t('weight')}: ${totalW.toFixed(1)} / ${inventory.maxWeight.toFixed(1)} KG`;
    this.el.invWeightFill.style.width = `${wPct.toFixed(1)}%`;
    this.el.invWeightFill.style.background =
      totalW >= CONFIG.OVERWEIGHT_THRESHOLD ? '#e0a943' : '#73ad62';

    const handleSlotClick = (zone, idx) => {
      const clicked = inventory.getSlot(zone, idx);
      // Se ja havia um slot com item selecionado e clicou num slot diferente, move/troca se segurar Shift ou se clicou em slot vazio!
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
    const durTxt =
      def.maxDurability && selSlot.durability !== null
        ? ` • Durab: ${Math.round(selSlot.durability)}/${def.maxDurability}`
        : '';
    this.el.invInspMeta.textContent = `Peso: ${stackWeight} kg • Qtd: x${selSlot.count}${durTxt}`;
    this.el.invInspDesc.textContent = this.itemDesc(def);

    this.el.btnInvUse.disabled = def.category !== 'consumable';
    this.el.btnInvSplit.disabled = selSlot.count < 2;
    this.el.btnInvTransfer.textContent =
      this.selectedInvSlot.zone === 'hotbar'
        ? 'GUARDAR NA MOCHILA'
        : 'MOVER P/ HOTBAR (1–6)';
  }

  async showMultiplayerStatus() {
    this.hideAllModals();
    this.el.infoTag.textContent = 'REDE & MULTIPLAYER';
    this.el.infoTitle.textContent = 'STATUS DO SERVIDOR';
    this.el.infoBody.textContent = 'Verificando conexão com o servidor Node.js / Socket.IO...';
    this.el.infoModal.classList.remove('hidden');

    try {
      const t0 = performance.now();
      const resp = await fetch('./api/health', { cache: 'no-store' });
      const latency = Math.round(performance.now() - t0);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      this.el.infoBody.innerHTML =
        `<strong>Servidor Node.js + Socket.IO:</strong> ONLINE (${latency} ms)<br>` +
        `<strong>Versão / Etapa Atual:</strong> v${data.version} — Etapa ${data.stage}<br><br>` +
        `Conforme o cronograma incremental da arquitetura, a criação de salas privadas por código, lobby cooperativo e sincronização autoritativa entram na <strong>Etapa 5</strong>. O Modo Solo já está 100% jogável.`;
    } catch (_err) {
      this.el.infoBody.innerHTML =
        `<strong>Servidor Node.js:</strong> MODO ESTÁTICO / OFFLINE<br><br>` +
        `O cliente detectou execução sem backend ativo e permanece 100% funcional no <strong>Modo Solo</strong> independente.`;
    }
  }

  showCredits() {
    this.hideAllModals();
    this.el.infoTag.textContent = 'ARQUITETURA DO PROJETO';
    this.el.infoTitle.textContent = 'CRÉDITOS TÉCNICOS';
    this.el.infoBody.innerHTML =
      `<strong>SOBREVIVÊNCIA ZUMBI — BODYCAM PS2 (v0.3.0)</strong><br>` +
      `Engine 3D: Three.js (ES Modules) + WebGL Low-Res Pixel Pipeline<br>` +
      `Assets: 100% Procedurais (Texturas Bayer Dithering, Malhas Articuladas, Animações em 1ª Pessoa por Item)<br>` +
      `Etapa 3 Ativa: 7 Classes de Zumbi, IA Sensorial + Pathfinding A*, Armas de Fogo/Brancas, Armadilhas, Ondas e Horda.`;
    this.el.infoModal.classList.remove('hidden');
  }

  showDawnScreen(stats) {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
    this.el.dawnStats.innerHTML =
      `<strong>Dia Concluído:</strong> Dia ${stats.dayNumber}<br>` +
      `<strong>Noites Sobrevividas:</strong> ${stats.nightsCompleted}<br>` +
      `<strong>Zumbis Eliminados:</strong> ${stats.zombiesKilled || 0}<br>` +
      `<strong>Tempo Total na Mata:</strong> ${formatTimeMMSS(stats.totalSurvivedSeconds)}<br>` +
      `<strong>Itens Coletados:</strong> ${stats.itemsLootedCount}<br>` +
      `<strong>Tábuas Pregadas:</strong> ${stats.planksBuiltCount}`;
    this.el.dawnScreen.classList.remove('hidden');
  }

  showDeathScreen(stats) {
    this.hideAllModals();
    this.el.hud.classList.add('hidden');
    if (this.el.damageOverlay) this.el.damageOverlay.style.opacity = '0.45';
    this.el.deathStats.innerHTML =
      `<strong>Dia Alcançado:</strong> Dia ${stats.dayNumber}<br>` +
      `<strong>Noites Sobrevividas:</strong> ${stats.nightsCompleted}<br>` +
      `<strong>Zumbis Eliminados:</strong> ${stats.zombiesKilled || 0}<br>` +
      `<strong>Distância Percorrida:</strong> ${Math.round(stats.distanceWalked || 0)} m<br>` +
      `<strong>Tempo Sobrevivido:</strong> ${formatTimeMMSS(stats.totalSurvivedSeconds)}`;
    this.el.deathScreen.classList.remove('hidden');
  }

  flashHitmarker({ killed = false, headshot = false } = {}) {
    if (!this.el.hitmarker) return;
    this.el.hitmarker.classList.remove('hidden');
    this.el.hitmarker.classList.toggle('crit', Boolean(killed || headshot));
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
    this.el.barricadeLabel.textContent = `BARRICADA: ${sum.count}/${sum.maxPlanks} TÁBUAS • ${sum.totalHp}/${sum.maxPossibleHp} HP (${sum.pct}%)`;
    this.el.barricadeFill.style.width = `${sum.pct}%`;
    this.el.barricadeFill.style.background =
      sum.pct > 65 ? '#7cb368' : sum.pct > 32 ? '#deb443' : '#cf4c42';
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
      `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ` +
      `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const locMap = {
      CABIN: this.t('locationCabin'),
      BASEMENT: this.t('locationBasement'),
      ATTIC: this.t('locationAttic'),
      FOREST: this.t('locationForest')
    };
    this.el.location.textContent = locMap[locationTag] || locationTag;

    if (this.settings.showFps) {
      this.el.fps.textContent = `${Math.round(fps)} FPS`;
    }

    const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
    const dirIdx = Math.round(deg / 45) % 8;
    this.el.compassDir.textContent = dirs[dirIdx];
    this.el.compassDeg.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;

    const cabinDist = cabin ? cabin.getDistanceFromCabin(player.position) : Math.hypot(player.position.x, player.position.z);
    this.el.cabinDist.textContent = `CABANA: ${cabinDist.toFixed(1)}m`;
    this.el.cabinDist.style.color =
      cycleState.isNight && cabinDist > CONFIG.HORDE_TRIGGER_DISTANCE ? '#ff6f66' : '';

    const phaseWord = cycleState.isNight ? this.t('nightLabel') : this.t('dayLabel');
    this.el.phaseBadge.textContent = `${phaseWord} ${cycleState.dayNumber} — ${this.t(cycleState.periodKey)}`;
    this.el.phaseBadge.className = `phase-badge ${cycleState.isNight ? 'night' : 'day'}`;
    this.el.timer.textContent = formatTimeMMSS(cycleState.remaining);
    this.el.cycleBar.style.width = `${(cycleState.progress * 100).toFixed(1)}%`;
    this.el.skipHint.classList.toggle('hidden', cycleState.isNight);

    if (zombieStats && this.el.killsBadge) {
      const lblKills = this.settings.language === 'en' ? 'KILLS' : 'ABATES';
      const lblActive = this.settings.language === 'en' ? 'ACTIVE' : 'ATIVOS';
      this.el.killsBadge.textContent = `${lblKills}: ${zombieStats.kills} • ${lblActive}: ${zombieStats.active}`;
    }

    // Vinheta vermelha de dano / sangramento / vida crítica
    if (this.el.damageOverlay) {
      const lowHpPulse =
        player.health < 28 ? (0.20 + 0.12 * Math.sin(performance.now() * 0.009)) : 0;
      const bleedTint = player.isBleeding ? 0.18 : 0;
      const alpha = Math.min(0.88, Math.max(player.damageFlash * 0.85, lowHpPulse + bleedTint));
      this.el.damageOverlay.style.opacity = alpha.toFixed(3);
    }

    this.el.barHealth.style.width = `${player.health}%`;
    this.el.valHealth.textContent = String(Math.round(player.health));
    this.el.barStamina.style.width = `${player.stamina}%`;
    this.el.barStamina.style.background = player.adrenalineTimer > 0 ? '#e6c24c' : '#6c9a5b';
    this.el.valStamina.textContent = String(Math.round(player.stamina));

    this.el.barHunger.style.width = `${player.hunger}%`;
    this.el.barThirst.style.width = `${player.thirst}%`;

    this.el.stance.textContent = player.isCrouching ? this.t('crouching') : this.t('standing');
    if (this.el.bleedingPill) {
      this.el.bleedingPill.classList.toggle('hidden', !player.isBleeding);
    }
    const batPct = Math.round(player.flashlightBattery);
    if (batPct <= 0) {
      this.el.flashlight.textContent = this.t('flashlightEmpty');
    } else {
      const fTxt = player.flashlightOn ? this.t('flashlightOn') : this.t('flashlightOff');
      this.el.flashlight.textContent = `${fTxt} (${batPct}%)`;
    }

    if (inventory) {
      const w = inventory.getTotalWeight();
      this.el.weightPill.textContent = `${this.t('weight')}: ${w.toFixed(1)}/${inventory.maxWeight.toFixed(0)}KG [TAB]`;
      this.el.weightPill.classList.toggle('overweight', inventory.isOverweight());
    }

    if (this.el.ammoBox) {
      if (combatState && combatState.isRanged) {
        this.el.ammoBox.classList.remove('hidden');
        this.el.ammoBox.classList.toggle('empty', combatState.loaded <= 0);
        this.el.ammoMain.innerHTML = `${combatState.loaded} <span class="ammo-sep">/</span> ${combatState.reserve}`;
        if (combatState.reloading) {
          this.el.ammoSub.textContent = this.t('reloading');
        } else if (combatState.loaded <= 0 && combatState.reserve <= 0) {
          this.el.ammoSub.textContent = this.t('outOfAmmo');
        } else {
          this.el.ammoSub.textContent = '[R] RECARREGAR';
        }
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
      this.el.lightExposure.className = `light-exposure-row ${lightExposure.levelKey}`;
      this.el.lightExposure.textContent =
        `${this.t('lightsHudLabel')}: ${lightExposure.activeCount}/${lightExposure.totalCount} • ` +
        `${this.t('detectHudLabel')}: ${lvlMap[lightExposure.levelKey]} (+${lightExposure.bonusPercent}%)`;
    }

    this.el.pointerHint.classList.toggle('hidden', player.isPointerLocked || player.inventoryOpen);

    const focus = player.focusedInteractable;
    if (!focus || player.inventoryOpen) {
      this.el.promptBox.classList.add('hidden');
      this.el.barricadeBox.classList.add('hidden');
      return;
    }

    this.el.promptBox.classList.remove('hidden');
    this.el.promptText.style.color = '#f3f0e0';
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
        if (w.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) {
          parts.push(this.t('promptNailPlank'));
        }
        if (sum && sum.needsRepair) {
          parts.push(this.t('promptRepairBarricade'));
        }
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
        if (d.barricade.planks.length < CONFIG.MAX_BARRICADE_PLANKS) {
          subParts.push('[SEGURE E c/ Martelo/Tábua] +TÁBUA');
        }
        if (sum && sum.needsRepair) {
          subParts.push(this.t('promptRepairBarricade'));
        }
        this.el.promptSub.textContent = subParts.join(' • ');
      } else if (d.isLocked && !d.isOpen) {
        this.el.promptText.textContent = `${doorName}: ${this.t('promptLockedDoor')}`;
        this.el.promptSub.textContent = '';
      } else {
        const actionTxt = d.isOpen ? this.t('promptCloseDoor') : this.t('promptOpenDoor');
        this.el.promptText.textContent = `${actionTxt} ${doorName}`;
        const lockHint = d.isLocked ? this.t('promptUnlockHint') : this.t('promptLockHint');
        const plankHint = d.barricade ? ' • [CLIQUE ESQ c/ Martelo/Tábua] BARRICAR' : '';
        this.el.promptSub.textContent = `${lockHint}${plankHint}`;
      }
    } else if (focus.type === 'lamp') {
      this.el.barricadeBox.classList.add('hidden');
      const l = focus.lamp;
      const lampName = this.settings.language === 'en' ? l.labelEn : l.labelPt;
      const actionTxt = l.isOn ? this.t('promptTurnOffLamp') : this.t('promptTurnOnLamp');
      this.el.promptText.textContent = `${actionTxt} ${lampName}`;
      this.el.promptSub.textContent = l.isOn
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
