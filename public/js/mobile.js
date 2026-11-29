import { clamp } from './utils.js?v=1.6.2';
import { ITEMS } from './items.js?v=1.6.2';
import { saveSettings } from './config.js?v=1.6.2';

export const MOBILE_HUD_STORAGE_KEY = 'bodycam_ps2_mobile_hud_v1';

export const MOBILE_WIDGET_DEFS = [
  { id: 'joystick', labelPt: 'Analógico Esquerdo', labelEn: 'Left Analog Stick' },
  { id: 'fire', labelPt: 'Gatilho Principal (Atirar/Golpe)', labelEn: 'Primary Trigger (Fire/Melee)' },
  { id: 'scope', labelPt: 'Mira / Luneta / Secundário', labelEn: 'Aim / Scope / Secondary' },
  { id: 'reload', labelPt: 'Recarregar / Reparar [R]', labelEn: 'Reload / Repair [R]' },
  { id: 'interact', labelPt: 'Ação Contextual [E / X]', labelEn: 'Context Action [E / X]' },
  { id: 'jump', labelPt: 'Pular', labelEn: 'Jump' },
  { id: 'crouch', labelPt: 'Agachar', labelEn: 'Crouch' },
  { id: 'shove', labelPt: 'Empurrão Tático [V]', labelEn: 'Tactical Shove [V]' },
  { id: 'quickActions', labelPt: 'Atalhos [B] Barricar / [Q] Cura', labelEn: 'Quick [B] Barricade / [Q] Heal' },
  { id: 'utilityBar', labelPt: 'Barra Tática Superior', labelEn: 'Top Tactical Bar' },
  { id: 'hotbar', labelPt: 'Cinturão Rápido (Slots 1–6)', labelEn: 'Quick Belt (Slots 1–6)' },
  { id: 'vitals', labelPt: 'Barras Vitais (HP / Stamina)', labelEn: 'Vital Bars (HP / Stamina)' },
  { id: 'ammo', labelPt: 'Contador de Munição', labelEn: 'Ammo Counter' }
];

export const MOBILE_HUD_PRESETS = {
  ergonomic_2thumb: {
    joystick: { x: 15, y: 73, scale: 1.0, opacity: 0.9 },
    fire: { x: 85, y: 71, scale: 1.06, opacity: 0.95 },
    scope: { x: 72, y: 57, scale: 1.0, opacity: 0.92 },
    reload: { x: 73, y: 85, scale: 0.98, opacity: 0.9 },
    interact: { x: 60, y: 69, scale: 1.0, opacity: 0.95 },
    jump: { x: 93, y: 53, scale: 0.96, opacity: 0.88 },
    crouch: { x: 86, y: 89, scale: 0.94, opacity: 0.88 },
    shove: { x: 82, y: 45, scale: 0.94, opacity: 0.88 },
    quickActions: { x: 31, y: 89, scale: 0.94, opacity: 0.88 },
    utilityBar: { x: 50, y: 13.5, scale: 0.92, opacity: 0.92 },
    hotbar: { x: 50, y: 90, scale: 0.92, opacity: 0.94 },
    vitals: { x: 16, y: 24, scale: 0.86, opacity: 0.94 },
    ammo: { x: 88, y: 26, scale: 0.88, opacity: 0.94 }
  },
  compact: {
    joystick: { x: 14, y: 75, scale: 0.88, opacity: 0.86 },
    fire: { x: 86, y: 73, scale: 0.94, opacity: 0.92 },
    scope: { x: 74, y: 60, scale: 0.88, opacity: 0.88 },
    reload: { x: 75, y: 86, scale: 0.86, opacity: 0.86 },
    interact: { x: 63, y: 71, scale: 0.9, opacity: 0.92 },
    jump: { x: 94, y: 56, scale: 0.85, opacity: 0.84 },
    crouch: { x: 87, y: 90, scale: 0.84, opacity: 0.84 },
    shove: { x: 84, y: 48, scale: 0.84, opacity: 0.84 },
    quickActions: { x: 30, y: 90, scale: 0.84, opacity: 0.84 },
    utilityBar: { x: 50, y: 13, scale: 0.84, opacity: 0.9 },
    hotbar: { x: 50, y: 91, scale: 0.84, opacity: 0.92 },
    vitals: { x: 15, y: 23, scale: 0.78, opacity: 0.92 },
    ammo: { x: 89, y: 25, scale: 0.8, opacity: 0.92 }
  },
  lefthanded: {
    joystick: { x: 85, y: 73, scale: 1.0, opacity: 0.9 },
    fire: { x: 15, y: 71, scale: 1.06, opacity: 0.95 },
    scope: { x: 28, y: 57, scale: 1.0, opacity: 0.92 },
    reload: { x: 27, y: 85, scale: 0.98, opacity: 0.9 },
    interact: { x: 40, y: 69, scale: 1.0, opacity: 0.95 },
    jump: { x: 7, y: 53, scale: 0.96, opacity: 0.88 },
    crouch: { x: 14, y: 89, scale: 0.94, opacity: 0.88 },
    shove: { x: 18, y: 45, scale: 0.94, opacity: 0.88 },
    quickActions: { x: 69, y: 89, scale: 0.94, opacity: 0.88 },
    utilityBar: { x: 50, y: 13.5, scale: 0.92, opacity: 0.92 },
    hotbar: { x: 50, y: 90, scale: 0.92, opacity: 0.94 },
    vitals: { x: 16, y: 24, scale: 0.86, opacity: 0.94 },
    ammo: { x: 88, y: 26, scale: 0.88, opacity: 0.94 }
  }
};

export function clampWidgetLayout(entry, fallback = { x: 50, y: 50, scale: 1, opacity: 0.9 }) {
  const src = entry && typeof entry === 'object' ? entry : fallback;
  return {
    x: Math.round(clamp(Number.isFinite(Number(src.x)) ? Number(src.x) : fallback.x, 4, 96) * 10) / 10,
    y: Math.round(clamp(Number.isFinite(Number(src.y)) ? Number(src.y) : fallback.y, 4.5, 95) * 10) / 10,
    scale:
      Math.round(clamp(Number.isFinite(Number(src.scale)) ? Number(src.scale) : fallback.scale, 0.6, 1.65) * 100) /
      100,
    opacity:
      Math.round(
        clamp(Number.isFinite(Number(src.opacity)) ? Number(src.opacity) : fallback.opacity, 0.25, 1.0) * 100
      ) / 100
  };
}

export function clonePresetLayout(presetName = 'ergonomic_2thumb') {
  const base = MOBILE_HUD_PRESETS[presetName] || MOBILE_HUD_PRESETS.ergonomic_2thumb;
  const out = {};
  for (const def of MOBILE_WIDGET_DEFS) {
    out[def.id] = clampWidgetLayout(base[def.id], MOBILE_HUD_PRESETS.ergonomic_2thumb[def.id]);
  }
  return out;
}

export function loadMobileHudConfig(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallbackWidgets = clonePresetLayout('ergonomic_2thumb');
  const defaultConfig = {
    preset: 'ergonomic_2thumb',
    widgets: fallbackWidgets
  };
  if (!storage) return defaultConfig;
  try {
    const raw = storage.getItem(MOBILE_HUD_STORAGE_KEY);
    if (!raw) return defaultConfig;
    const parsed = JSON.parse(raw);
    const preset = MOBILE_HUD_PRESETS[parsed?.preset] ? parsed.preset : 'ergonomic_2thumb';
    const base = clonePresetLayout(preset);
    const widgets = {};
    for (const def of MOBILE_WIDGET_DEFS) {
      widgets[def.id] = clampWidgetLayout(parsed?.widgets?.[def.id], base[def.id]);
    }
    return { preset, widgets };
  } catch (_err) {
    return defaultConfig;
  }
}

export function saveMobileHudConfig(
  config,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !config) return false;
  try {
    storage.setItem(MOBILE_HUD_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch (_err) {
    return false;
  }
}

export function computeAnalogVector(
  dx,
  dy,
  maxRadius = 52,
  deadzone = 0.11,
  autoSprintThreshold = 0.86
) {
  const safeRadius = Math.max(16, Number(maxRadius) || 52);
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, safeRadius);
  const rawMag = clampedDist / safeRadius;
  const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;

  const knobX = Math.cos(angle) * clampedDist;
  const knobY = Math.sin(angle) * clampedDist;

  if (rawMag <= deadzone) {
    return {
      rawMag,
      normMag: 0,
      moveX: 0,
      moveY: 0,
      knobX,
      knobY,
      autoSprint: false
    };
  }

  const normMag = clamp((rawMag - deadzone) / (1 - deadzone), 0, 1);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const moveX = clamp(dirX * normMag, -1, 1);
  const moveY = clamp(-dirY * normMag, -1, 1); // tela -Y (cima) => frente +Y no mundo 3D
  const autoSprint = rawMag >= autoSprintThreshold && -dirY >= 0.58;

  return {
    rawMag,
    normMag,
    moveX,
    moveY,
    knobX,
    knobY,
    autoSprint
  };
}

export function detectTouchHardware(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const nav = win.navigator || {};
  const coarse = Boolean(win.matchMedia && win.matchMedia('(pointer: coarse)').matches);
  const anyCoarse = Boolean(win.matchMedia && win.matchMedia('(any-pointer: coarse)').matches);
  const touchPoints = Number(nav.maxTouchPoints || nav.msMaxTouchPoints || 0);
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|BlackBerry|Opera Mini|IEMobile/i.test(
    String(nav.userAgent || '')
  );
  return Boolean(coarse || mobileUA || (anyCoarse && touchPoints > 0 && win.innerWidth <= 1366));
}

export class MobileTouchController {
  constructor(game) {
    this.game = game;
    this.hudConfig = loadMobileHudConfig();
    this.isActive = false;
    this.isEditingHud = false;
    this.editorReturnContext = 'gameplay';
    this.selectedWidgetId = 'fire';
    this.orientationBannerDismissed = false;

    // Identificadores multi-toque independentes
    this.joyTouchId = null;
    this.joyOriginX = 0;
    this.joyOriginY = 0;
    this.joyMaxRadius = 52;

    this.lookTouchId = null;
    this.lookLastX = 0;
    this.lookLastY = 0;

    this.fireTouchId = null;
    this.fireLastX = 0;
    this.fireLastY = 0;

    this.interactTouchId = null;
    this.removeTouchId = null;
    this.breathTouchId = null;
    this.voicePttTouchId = null;

    // Estado de arraste no Editor de HUD
    this.dragState = null;

    this.el = {};
    this.widgetDomMap = new Map();
    this.cacheDOM();
    this.bindEvents();
    this.syncMobileMode();
    this.applyHudLayoutToDOM();
    this.syncViewportMetrics();
    this.syncFullscreenButtons();
  }

  cacheDOM() {
    if (typeof document === 'undefined') return;
    this.el = {
      hud: document.getElementById('hud'),
      mobileControls: document.getElementById('mobile-controls'),
      lookPad: document.getElementById('mob-look-pad'),
      joyZone: document.getElementById('mob-joystick-zone'),
      joyWidget: document.getElementById('mob-widget-joystick'),
      joyRing: document.getElementById('mob-joy-ring'),
      joyKnob: document.getElementById('mob-joy-knob'),
      joySprintBadge: document.getElementById('mob-joy-sprint-badge'),

      btnFire: document.getElementById('mob-btn-fire'),
      fireIcon: document.getElementById('mob-fire-icon'),
      fireLabel: document.getElementById('mob-fire-label'),
      fireChargeArc: document.getElementById('mob-fire-charge-arc'),

      btnScope: document.getElementById('mob-btn-scope'),
      scopeLabel: document.getElementById('mob-scope-label'),
      scopeSubcluster: document.getElementById('mob-scope-subcluster'),
      btnScopeZoomIn: document.getElementById('mob-btn-zoom-in'),
      btnScopeZoomOut: document.getElementById('mob-btn-zoom-out'),
      btnScopeBreath: document.getElementById('mob-btn-hold-breath'),

      btnReload: document.getElementById('mob-btn-reload'),
      btnJump: document.getElementById('mob-btn-jump'),
      btnCrouch: document.getElementById('mob-btn-crouch'),
      btnShove: document.getElementById('mob-btn-shove'),

      interactCluster: document.getElementById('mob-widget-interact'),
      btnInteract: document.getElementById('mob-btn-interact'),
      interactLabel: document.getElementById('mob-interact-label'),
      interactHoldArc: document.getElementById('mob-interact-hold-arc'),
      btnRemovePlank: document.getElementById('mob-btn-remove-plank'),
      removeHoldArc: document.getElementById('mob-remove-hold-arc'),

      btnQuickBarricade: document.getElementById('mob-btn-barricade'),
      btnQuickHeal: document.getElementById('mob-btn-quick-heal'),

      btnFlashlight: document.getElementById('mob-btn-flashlight'),
      btnNightVision: document.getElementById('mob-btn-ir'),
      btnBackpack: document.getElementById('mob-btn-backpack'),
      btnPerks: document.getElementById('mob-btn-perks'),
      btnCoopBoard: document.getElementById('mob-btn-coop-board'),
      btnCoopChat: document.getElementById('mob-btn-coop-chat'),
      btnVoice: document.getElementById('mob-btn-voice'),
      btnSkipDay: document.getElementById('mob-btn-skip-day'),
      btnOpenHudEditor: document.getElementById('mob-btn-hud-editor'),
      btnFullscreenHud: document.getElementById('mob-btn-fullscreen'),
      btnPauseHud: document.getElementById('mob-btn-pause'),

      // Botoes extras de Tela Cheia / Editor HUD nos Menus
      btnMenuFullscreen: document.getElementById('btn-menu-fullscreen'),
      btnMenuHudEditor: document.getElementById('btn-menu-hud-editor'),
      btnPauseFullscreen: document.getElementById('btn-pause-fullscreen'),
      btnPauseHudEditor: document.getElementById('btn-pause-hud-editor'),
      btnSettingsHudEditor: document.getElementById('btn-settings-hud-editor'),

      // Aviso discreto de orientacao vertical
      orientationBanner: document.getElementById('mobile-orientation-hint'),
      btnDismissOrientation: document.getElementById('btn-dismiss-orientation'),

      // Modal / Painel do Editor Interativo de HUD Mobile
      hudEditorOverlay: document.getElementById('mobile-hud-editor'),
      hudEditorPanel: document.getElementById('mob-editor-panel'),
      btnToggleEditorCollapse: document.getElementById('btn-mob-editor-collapse'),
      editorSelectedName: document.getElementById('mob-editor-selected-name'),
      editorCoordsReadout: document.getElementById('mob-editor-coords'),
      rngWidgetScale: document.getElementById('rng-mob-widget-scale'),
      lblWidgetScale: document.getElementById('lbl-mob-widget-scale'),
      rngWidgetOpacity: document.getElementById('rng-mob-widget-opacity'),
      lblWidgetOpacity: document.getElementById('lbl-mob-widget-opacity'),
      selHudPreset: document.getElementById('sel-mob-hud-preset'),
      chkFloatingStick: document.getElementById('chk-mob-floating-stick'),
      chkAutoSprint: document.getElementById('chk-mob-auto-sprint'),
      chkFireAim: document.getElementById('chk-mob-fire-aim'),
      btnResetHud: document.getElementById('btn-mob-hud-reset'),
      btnSaveHud: document.getElementById('btn-mob-hud-save'),
      btnCloseHud: document.getElementById('btn-mob-editor-close')
    };

    document.querySelectorAll('[data-hud-widget]').forEach((node) => {
      const id = node.getAttribute('data-hud-widget');
      if (id) this.widgetDomMap.set(id, node);
    });
  }

  shouldEnableMobileMode() {
    const mode = this.game?.settings?.mobileMode || 'auto';
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return detectTouchHardware(typeof window !== 'undefined' ? window : null);
  }

  syncMobileMode(forceTouchDetected = false) {
    const mode = this.game?.settings?.mobileMode || 'auto';
    let nextActive = this.shouldEnableMobileMode();
    if (forceTouchDetected && mode === 'auto') {
      nextActive = true;
    }

    this.isActive = nextActive;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('mobile-mode', this.isActive);
      document.body.classList.toggle(
        'mobile-lefthanded',
        this.isActive && this.hudConfig.preset === 'lefthanded'
      );
    }

    if (this.el.mobileControls) {
      this.el.mobileControls.classList.toggle('hidden', !this.isActive && !this.isEditingHud);
    }

    if (this.game?.player) {
      this.game.player.mobileTouchActive = this.isActive;
      if (!this.isActive) {
        this.resetAllTouches();
      }
    }

    this.applyHudLayoutToDOM();
    this.updateOrientationBanner();
    return this.isActive;
  }

  applyHudLayoutToDOM() {
    if (typeof document === 'undefined') return;
    const applyCustomPositions = this.isActive || this.isEditingHud;

    for (const def of MOBILE_WIDGET_DEFS) {
      const node = this.widgetDomMap.get(def.id);
      if (!node) continue;
      const cfg = clampWidgetLayout(
        this.hudConfig.widgets[def.id],
        MOBILE_HUD_PRESETS.ergonomic_2thumb[def.id]
      );
      this.hudConfig.widgets[def.id] = cfg;

      if (applyCustomPositions) {
        node.style.left = `${cfg.x}%`;
        node.style.top = `${cfg.y}%`;
        node.style.right = 'auto';
        node.style.bottom = 'auto';
        node.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
        node.style.opacity = String(cfg.opacity);
      } else if (def.id === 'hotbar' || def.id === 'vitals' || def.id === 'ammo') {
        node.style.left = '';
        node.style.top = '';
        node.style.right = '';
        node.style.bottom = '';
        node.style.transform = '';
        node.style.opacity = '';
      }

      node.classList.toggle(
        'hud-widget-selected',
        this.isEditingHud && this.selectedWidgetId === def.id
      );
    }

    if (typeof document !== 'undefined') {
      document.body.classList.toggle(
        'mobile-lefthanded',
        (this.isActive || this.isEditingHud) && this.hudConfig.preset === 'lefthanded'
      );
    }
  }

  syncViewportMetrics() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : window.innerWidth);
    const vh = Math.round(vv ? vv.height : window.innerHeight);
    document.documentElement.style.setProperty('--app-vw', `${vw}px`);
    document.documentElement.style.setProperty('--app-vh', `${vh}px`);
    document.body.classList.toggle('is-portrait', vh > vw);
    document.body.classList.toggle('is-short-landscape', vw >= vh && vh <= 520);
    this.updateOrientationBanner();
  }

  updateOrientationBanner() {
    if (!this.el.orientationBanner || typeof window === 'undefined') return;
    const isPortrait = window.innerHeight > window.innerWidth;
    const shouldShow = this.isActive && isPortrait && !this.orientationBannerDismissed && !this.isEditingHud;
    this.el.orientationBanner.classList.toggle('hidden', !shouldShow);
  }

  isFullscreenActive() {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.msFullscreenElement
    );
  }

  async toggleFullscreen() {
    if (typeof document === 'undefined') return false;
    const isEn = this.game?.settings?.language === 'en';
    try {
      if (this.isFullscreenActive()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
        this.syncFullscreenButtons();
        return false;
      }

      const root = document.documentElement;
      if (root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: 'hide' });
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      } else {
        this.game?.ui?.showToast?.(
          isEn
            ? 'On iPhone/Safari: tap Share > Add to Home Screen for Fullscreen!'
            : 'No iPhone/Safari: toque em Compartilhar ▸ Adicionar à Tela de Início para Tela Cheia!',
          3800
        );
        return false;
      }

      if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
      this.syncFullscreenButtons();
      setTimeout(() => {
        this.syncViewportMetrics();
        this.game?.handleResize?.();
      }, 120);
      return true;
    } catch (_err) {
      this.game?.ui?.showToast?.(
        isEn
          ? 'Fullscreen blocked by browser — rotate horizontally or Add to Home Screen.'
          : 'Tela cheia bloqueada pelo navegador — gire na horizontal ou Adicione à Tela Inicial.',
        3400
      );
      return false;
    }
  }

  syncFullscreenButtons() {
    const active = this.isFullscreenActive();
    const isEn = this.game?.settings?.language === 'en';
    const labelFull = active
      ? isEn
        ? '🗗 EXIT FULLSCREEN'
        : '🗗 SAIR TELA CHEIA'
      : isEn
        ? '⛶ FULLSCREEN'
        : '⛶ TELA CHEIA';

    if (this.el.btnMenuFullscreen) {
      this.el.btnMenuFullscreen.textContent = labelFull;
      this.el.btnMenuFullscreen.classList.toggle('active', active);
    }
    if (this.el.btnPauseFullscreen) {
      const span = this.el.btnPauseFullscreen.querySelector('.blade-label');
      if (span) span.textContent = labelFull;
      else this.el.btnPauseFullscreen.textContent = labelFull;
    }
    if (this.el.btnFullscreenHud) {
      this.el.btnFullscreenHud.textContent = active ? '🗗' : '⛶';
      this.el.btnFullscreenHud.classList.toggle('active', active);
    }
  }

  hasAnyTrackedTouch() {
    return (
      this.joyTouchId !== null ||
      this.lookTouchId !== null ||
      this.fireTouchId !== null ||
      this.interactTouchId !== null ||
      this.removeTouchId !== null ||
      this.breathTouchId !== null ||
      this.voicePttTouchId !== null
    );
  }

  isTouchIdClaimed(id) {
    if (id === null || id === undefined) return false;
    return (
      id === this.joyTouchId ||
      id === this.lookTouchId ||
      id === this.fireTouchId ||
      id === this.interactTouchId ||
      id === this.removeTouchId ||
      id === this.breathTouchId ||
      id === this.voicePttTouchId
    );
  }

  pickUnclaimedTouch(e) {
    const pools = [e?.targetTouches, e?.changedTouches];
    for (const list of pools) {
      if (!list || typeof list.length !== 'number') continue;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t && !this.isTouchIdClaimed(t.identifier)) {
          return t;
        }
      }
    }
    return e?.changedTouches?.[0] || null;
  }

  // Reconcilia os identificadores rastreados contra a lista real de dedos ativos na tela (e.touches):
  // elimina 100% qualquer travamento de analogico/camera se o Android/iOS engolir um touchend!
  reconcileActiveTouches(touchList) {
    if (!touchList || typeof touchList.length !== 'number') return;
    if (touchList.length === 0) {
      if (this.hasAnyTrackedTouch()) {
        this.resetAllTouches();
      }
      return;
    }

    const liveIds = new Set();
    for (let i = 0; i < touchList.length; i++) {
      const t = touchList[i];
      if (t && t.identifier !== undefined) {
        liveIds.add(t.identifier);
      }
    }

    if (this.joyTouchId !== null && !liveIds.has(this.joyTouchId)) {
      this.releaseJoystick();
    }
    if (this.lookTouchId !== null && !liveIds.has(this.lookTouchId)) {
      this.lookTouchId = null;
    }
    if (this.fireTouchId !== null && !liveIds.has(this.fireTouchId)) {
      this.fireTouchId = null;
      this.el.btnFire?.classList.remove('pressed');
      this.game?.player?.endPrimaryTouch();
    }
    if (this.interactTouchId !== null && !liveIds.has(this.interactTouchId)) {
      this.interactTouchId = null;
      this.el.btnInteract?.classList.remove('pressed');
      this.game?.player?.endInteractTouch();
    }
    if (this.removeTouchId !== null && !liveIds.has(this.removeTouchId)) {
      this.removeTouchId = null;
      this.el.btnRemovePlank?.classList.remove('pressed');
      this.game?.player?.endRemovePlankTouch();
    }
    if (this.breathTouchId !== null && !liveIds.has(this.breathTouchId)) {
      this.breathTouchId = null;
      this.el.btnScopeBreath?.classList.remove('active');
      this.game?.player?.setHoldBreathTouch(false);
    }
    if (this.voicePttTouchId !== null && !liveIds.has(this.voicePttTouchId)) {
      this.voicePttTouchId = null;
      this.game?.network?.voice?.endPushToTalk?.();
    }
  }

  bindEvents() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Watchdog em fase de captura ANTES de todos os controles: purga toques orfaos instantaneamente!
    window.addEventListener(
      'touchstart',
      (e) => {
        this.reconcileActiveTouches(e.touches);
        if (this.game?.audio) this.game.audio.unlock();
        if (!this.isActive && (this.game?.settings?.mobileMode || 'auto') === 'auto') {
          this.syncMobileMode(true);
          this.game?.handleResize?.();
        }
      },
      { passive: true, capture: true }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        this.reconcileActiveTouches(e.touches);
      },
      { passive: true, capture: true }
    );

    window.addEventListener(
      'touchend',
      (e) => {
        if (e.touches && e.touches.length === 0) {
          // Agenda apos os handlers especificos de touchend (interagir curto / golpe carregado)
          setTimeout(() => {
            if (this.hasAnyTrackedTouch()) this.resetAllTouches();
          }, 0);
        } else {
          this.reconcileActiveTouches(e.touches);
        }
      },
      { passive: true, capture: true }
    );

    window.addEventListener(
      'touchcancel',
      (e) => {
        if (!e.touches || e.touches.length === 0) {
          this.resetAllTouches();
        } else {
          this.reconcileActiveTouches(e.touches);
        }
      },
      { passive: true, capture: true }
    );

    window.addEventListener('blur', () => this.resetAllTouches());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetAllTouches();
    });
    window.addEventListener('contextmenu', () => {
      if (this.isActive) this.resetAllTouches();
    });

    const onViewportChange = () => {
      this.syncViewportMetrics();
      this.syncFullscreenButtons();
      this.game?.handleResize?.();
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', () => {
      this.resetAllTouches();
      setTimeout(onViewportChange, 90);
    });
    document.addEventListener('fullscreenchange', () => {
      this.resetAllTouches();
      onViewportChange();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      this.resetAllTouches();
      onViewportChange();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onViewportChange);
      window.visualViewport.addEventListener('scroll', onViewportChange);
    }

    if (this.el.btnDismissOrientation) {
      this.el.btnDismissOrientation.addEventListener('click', () => {
        this.orientationBannerDismissed = true;
        this.updateOrientationBanner();
      });
    }

    // Botoes de Tela Cheia
    [this.el.btnMenuFullscreen, this.el.btnPauseFullscreen, this.el.btnFullscreenHud].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFullscreen();
      });
    });

    // Botoes de abrir o Editor de HUD Mobile
    if (this.el.btnMenuHudEditor) {
      this.el.btnMenuHudEditor.addEventListener('click', () => this.openEditor('main'));
    }
    if (this.el.btnPauseHudEditor) {
      this.el.btnPauseHudEditor.addEventListener('click', () => this.openEditor('pause'));
    }
    if (this.el.btnSettingsHudEditor) {
      this.el.btnSettingsHudEditor.addEventListener('click', () => this.openEditor('settings'));
    }
    if (this.el.btnOpenHudEditor) {
      this.el.btnOpenHudEditor.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openEditor('gameplay');
      });
    }

    this.bindJoystickTouch();
    this.bindLookPadTouch();
    this.bindCombatButtonsTouch();
    this.bindUtilityButtons();
    this.bindHudEditorControls();
  }

  canProcessGameplayTouch() {
    if (!this.isActive || this.isEditingHud) return false;
    const g = this.game;
    if (!g || g.state !== 'PLAYING' || !g.player || g.player.isDead) return false;
    if (g.player.inventoryOpen || g.modalOverlayOpen) return false;
    return true;
  }

  bindJoystickTouch() {
    const zone = this.el.joyZone;
    const joyWidget = this.el.joyWidget;
    if (!zone || !joyWidget) return;

    const handleStart = (e) => {
      if (this.isEditingHud) return;
      this.reconcileActiveTouches(e.touches);
      if (!this.canProcessGameplayTouch() || this.joyTouchId !== null) return;
      const touch = this.pickUnclaimedTouch(e);
      if (!touch) return;
      e.preventDefault();
      e.stopPropagation();

      this.joyTouchId = touch.identifier;
      const rect = this.el.joyRing ? this.el.joyRing.getBoundingClientRect() : joyWidget.getBoundingClientRect();
      this.joyMaxRadius = Math.max(34, rect.width * 0.44);

      if (this.game.settings.mobileFloatingStick !== false) {
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const clampedX = clamp(touch.clientX, 68, vw * 0.88);
        const clampedY = clamp(touch.clientY, vh * 0.34, vh - 68);
        this.joyOriginX = clampedX;
        this.joyOriginY = clampedY;
        const cfg = this.hudConfig.widgets.joystick;
        joyWidget.style.left = `${(clampedX / vw) * 100}%`;
        joyWidget.style.top = `${(clampedY / vh) * 100}%`;
        joyWidget.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
      } else {
        this.joyOriginX = rect.left + rect.width * 0.5;
        this.joyOriginY = rect.top + rect.height * 0.5;
      }

      joyWidget.classList.add('active');
      this.updateJoystickFromPoint(touch.clientX, touch.clientY);
    };

    const handleMove = (e) => {
      if (this.joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          this.updateJoystickFromPoint(t.clientX, t.clientY);
          break;
        }
      }
    };

    const handleEnd = (e) => {
      if (this.joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          this.releaseJoystick();
          break;
        }
      }
    };

    zone.addEventListener('touchstart', handleStart, { passive: false });
    joyWidget.addEventListener('touchstart', handleStart, { passive: false });
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd, { passive: true });
    window.addEventListener('touchcancel', handleEnd, { passive: true });
  }

  updateJoystickFromPoint(clientX, clientY) {
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const vec = computeAnalogVector(
      dx,
      dy,
      this.joyMaxRadius,
      0.11,
      this.game?.settings?.mobileAutoSprint !== false ? 0.85 : 9.9
    );

    if (this.el.joyKnob) {
      this.el.joyKnob.style.transform = `translate(calc(-50% + ${vec.knobX.toFixed(1)}px), calc(-50% + ${vec.knobY.toFixed(1)}px))`;
    }
    if (this.el.joySprintBadge) {
      this.el.joySprintBadge.classList.toggle('active', vec.autoSprint);
    }
    if (this.game?.player) {
      this.game.player.setMobileAnalog(vec.moveX, vec.moveY, vec.autoSprint);
    }
  }

  releaseJoystick() {
    this.joyTouchId = null;
    if (this.el.joyKnob) {
      this.el.joyKnob.style.transform = 'translate(-50%, -50%)';
    }
    if (this.el.joySprintBadge) {
      this.el.joySprintBadge.classList.remove('active');
    }
    if (this.el.joyWidget) {
      this.el.joyWidget.classList.remove('active');
      const cfg = this.hudConfig.widgets.joystick;
      if (cfg) {
        this.el.joyWidget.style.left = `${cfg.x}%`;
        this.el.joyWidget.style.top = `${cfg.y}%`;
        this.el.joyWidget.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
      }
    }
    if (this.game?.player) {
      this.game.player.setMobileAnalog(0, 0, false);
    }
  }

  bindLookPadTouch() {
    const pad = this.el.lookPad;
    if (!pad) return;

    pad.addEventListener(
      'touchstart',
      (e) => {
        if (this.isEditingHud) return;
        this.reconcileActiveTouches(e.touches);
        if (!this.canProcessGameplayTouch()) return;
        if (this.lookTouchId !== null) return;
        const t = this.pickUnclaimedTouch(e);
        if (!t) return;
        e.preventDefault();
        this.lookTouchId = t.identifier;
        this.lookLastX = t.clientX;
        this.lookLastY = t.clientY;
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.lookTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.lookTouchId) {
            if (this.canProcessGameplayTouch()) {
              e.preventDefault();
              const dx = t.clientX - this.lookLastX;
              const dy = t.clientY - this.lookLastY;
              this.game.player.applyTouchLook(
                dx,
                dy,
                this.game.settings.touchSensitivity || 1.0,
                Boolean(this.game.settings.touchInvertY)
              );
            }
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
            break;
          }
        }
      },
      { passive: false }
    );

    const endLook = (e) => {
      if (this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };
    window.addEventListener('touchend', endLook, { passive: true });
    window.addEventListener('touchcancel', endLook, { passive: true });
  }

  bindCombatButtonsTouch() {
    // 1. Gatilho Principal (Suporta 2-Dedos: Mirar Arrastando Enquanto Segura o Botão Fogo/Golpe!)
    if (this.el.btnFire) {
      this.el.btnFire.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud) return;
          this.reconcileActiveTouches(e.touches);
          if (!this.canProcessGameplayTouch() || this.fireTouchId !== null) return;
          const t = this.pickUnclaimedTouch(e);
          if (!t) return;
          e.preventDefault();
          e.stopPropagation();
          this.fireTouchId = t.identifier;
          this.fireLastX = t.clientX;
          this.fireLastY = t.clientY;
          this.el.btnFire.classList.add('pressed');
          this.game.player.startPrimaryTouch();
        },
        { passive: false }
      );

      window.addEventListener(
        'touchmove',
        (e) => {
          if (this.fireTouchId === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === this.fireTouchId) {
              if (this.canProcessGameplayTouch() && this.game.settings.mobileAimAssistFire !== false) {
                e.preventDefault();
                const dx = t.clientX - this.fireLastX;
                const dy = t.clientY - this.fireLastY;
                this.game.player.applyTouchLook(
                  dx,
                  dy,
                  (this.game.settings.touchSensitivity || 1.0) * 0.88,
                  Boolean(this.game.settings.touchInvertY)
                );
              }
              this.fireLastX = t.clientX;
              this.fireLastY = t.clientY;
              break;
            }
          }
        },
        { passive: false }
      );

      const endFire = (e) => {
        if (this.fireTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.fireTouchId) {
            this.fireTouchId = null;
            this.el.btnFire?.classList.remove('pressed');
            this.game?.player?.endPrimaryTouch();
            break;
          }
        }
      };
      window.addEventListener('touchend', endFire, { passive: true });
      window.addEventListener('touchcancel', endFire, { passive: true });
    }

    // Helper para botoes taticos instantaneos (sem atraso de 300ms!)
    const bindInstantTap = (btn, callback) => {
      if (!btn) return;
      btn.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud) return;
          if (!this.canProcessGameplayTouch()) return;
          e.preventDefault();
          e.stopPropagation();
          btn.classList.add('pressed');
          callback();
        },
        { passive: false }
      );
      const clearPressed = () => btn.classList.remove('pressed');
      btn.addEventListener('touchend', clearPressed, { passive: true });
      btn.addEventListener('touchcancel', clearPressed, { passive: true });
    };

    // 2. Mira Optica / Acao Secundaria
    bindInstantTap(this.el.btnScope, () => {
      this.game.player.toggleScopeTouch();
    });
    bindInstantTap(this.el.btnScopeZoomIn, () => {
      this.game.player.stepScopeZoom(0.5);
    });
    bindInstantTap(this.el.btnScopeZoomOut, () => {
      this.game.player.stepScopeZoom(-0.5);
    });

    // Botao Prender Respiracao (Hold Breath enquanto na Luneta)
    if (this.el.btnScopeBreath) {
      this.el.btnScopeBreath.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud || !this.canProcessGameplayTouch()) return;
          const t = e.changedTouches[0];
          if (!t) return;
          e.preventDefault();
          e.stopPropagation();
          this.breathTouchId = t.identifier;
          this.el.btnScopeBreath.classList.add('active');
          this.game.player.setHoldBreathTouch(true);
        },
        { passive: false }
      );
      const endBreath = (e) => {
        if (this.breathTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.breathTouchId) {
            this.breathTouchId = null;
            this.el.btnScopeBreath?.classList.remove('active');
            this.game?.player?.setHoldBreathTouch(false);
            break;
          }
        }
      };
      window.addEventListener('touchend', endBreath, { passive: true });
      window.addEventListener('touchcancel', endBreath, { passive: true });
    }

    // 3. Recarregar / Reparar [R], Pular, Agachar, Empurrao [V], Barricada [B], Cura [Q]
    bindInstantTap(this.el.btnReload, () => this.game.player.handleReloadOrRepairKey());
    bindInstantTap(this.el.btnJump, () => this.game.player.tryJump());
    bindInstantTap(this.el.btnCrouch, () => {
      this.game.player.wantsCrouch = !this.game.player.wantsCrouch;
    });
    bindInstantTap(this.el.btnShove, () => this.game.player.triggerShove());
    bindInstantTap(this.el.btnQuickBarricade, () => {
      if (this.game.player.onQuickBarricadeKey) this.game.player.onQuickBarricadeKey();
    });
    bindInstantTap(this.el.btnQuickHeal, () => {
      if (this.game.player.onUseActiveConsumable) this.game.player.onUseActiveConsumable();
    });

    // 4. Botao Contextual [E] (Toque Curto OU Segurar com anel de progresso!)
    if (this.el.btnInteract) {
      this.el.btnInteract.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud || !this.canProcessGameplayTouch() || this.interactTouchId !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          e.preventDefault();
          e.stopPropagation();
          this.interactTouchId = t.identifier;
          this.el.btnInteract.classList.add('pressed');
          this.game.player.startInteractTouch();
        },
        { passive: false }
      );
      const endInteract = (e) => {
        if (this.interactTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.interactTouchId) {
            this.interactTouchId = null;
            this.el.btnInteract?.classList.remove('pressed');
            this.game?.player?.endInteractTouch();
            break;
          }
        }
      };
      window.addEventListener('touchend', endInteract, { passive: true });
      window.addEventListener('touchcancel', endInteract, { passive: true });
    }

    // 5. Botao Contextual [Segure X] Arrancar Tabua
    if (this.el.btnRemovePlank) {
      this.el.btnRemovePlank.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud || !this.canProcessGameplayTouch() || this.removeTouchId !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          e.preventDefault();
          e.stopPropagation();
          this.removeTouchId = t.identifier;
          this.el.btnRemovePlank.classList.add('pressed');
          this.game.player.startRemovePlankTouch();
        },
        { passive: false }
      );
      const endRemove = (e) => {
        if (this.removeTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.removeTouchId) {
            this.removeTouchId = null;
            this.el.btnRemovePlank?.classList.remove('pressed');
            this.game?.player?.endRemovePlankTouch();
            break;
          }
        }
      };
      window.addEventListener('touchend', endRemove, { passive: true });
      window.addEventListener('touchcancel', endRemove, { passive: true });
    }
  }

  bindUtilityButtons() {
    const bindUtil = (btn, fn) => {
      if (!btn) return;
      let lastTouchFireMs = 0;
      btn.addEventListener(
        'touchend',
        (e) => {
          if (this.isEditingHud) return;
          e.preventDefault();
          e.stopPropagation();
          lastTouchFireMs =
            typeof performance !== 'undefined' && typeof performance.now === 'function'
              ? performance.now()
              : Date.now();
          fn();
        },
        { passive: false }
      );
      btn.addEventListener('click', (e) => {
        if (this.isEditingHud) return;
        const now =
          typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
        if (now - lastTouchFireMs < 350) return;
        e.stopPropagation();
        fn();
      });
    };

    bindUtil(this.el.btnFlashlight, () => {
      if (this.canProcessGameplayTouch()) this.game.player.toggleFlashlight();
    });
    bindUtil(this.el.btnNightVision, () => {
      if (this.canProcessGameplayTouch()) this.game.player.toggleNightVision();
    });
    bindUtil(this.el.btnBackpack, () => {
      if (this.game.state === 'PLAYING' && !this.game.player.isDead) {
        this.resetAllTouches();
        if (this.game.player.inventoryOpen) this.game.closeInventory();
        else this.game.openInventory();
      }
    });
    bindUtil(this.el.btnPerks, () => {
      if (this.game.state === 'PLAYING' && !this.game.player.isDead) {
        this.resetAllTouches();
        if (this.game.modalOverlayOpen) this.game.closeSubModalToGame();
        else this.game.openSubModalFromGame('skills');
      }
    });
    bindUtil(this.el.btnCoopBoard, () => {
      if (this.game.state === 'PLAYING') {
        this.game.scoreboardOpen = !this.game.scoreboardOpen;
        if (this.game.scoreboardOpen) this.game.refreshScoreboardOverlay();
        else this.game.ui.setScoreboardVisible(false);
      }
    });
    bindUtil(this.el.btnCoopChat, () => {
      if (this.game.network?.active && this.game.state === 'PLAYING') {
        this.resetAllTouches();
        document.getElementById('mp-chat-open')?.click();
      }
    });

    // Botao de Voz 3D Mobile: suporta Toque (Voz Aberta) e Segurar p/ Falar (PTT)!
    if (this.el.btnVoice) {
      let lastVoiceTouchMs = 0;
      this.el.btnVoice.addEventListener(
        'touchstart',
        (e) => {
          if (this.isEditingHud || !this.game?.network?.active) return;
          const voice = this.game.network.voice;
          if (!voice) return;
          e.preventDefault();
          e.stopPropagation();
          if (voice.mode === 'ptt') {
            const t = this.pickUnclaimedTouch(e);
            if (t) {
              this.voicePttTouchId = t.identifier;
              voice.startPushToTalk();
            }
          }
        },
        { passive: false }
      );
      const endVoiceTouch = (e) => {
        if (this.isEditingHud) return;
        const voice = this.game?.network?.voice;
        if (!voice) return;
        if (this.voicePttTouchId !== null) {
          for (let i = 0; i < (e.changedTouches?.length || 0); i++) {
            if (e.changedTouches[i].identifier === this.voicePttTouchId) {
              this.voicePttTouchId = null;
              voice.endPushToTalk();
              break;
            }
          }
          return;
        }
        if (e.type === 'touchend' && e.currentTarget === this.el.btnVoice && voice.mode !== 'ptt') {
          e.preventDefault();
          e.stopPropagation();
          lastVoiceTouchMs =
            typeof performance !== 'undefined' && typeof performance.now === 'function'
              ? performance.now()
              : Date.now();
          voice.toggleMicrophone();
        }
      };
      this.el.btnVoice.addEventListener('touchend', endVoiceTouch, { passive: false });
      window.addEventListener('touchend', endVoiceTouch, { passive: true });
      window.addEventListener('touchcancel', endVoiceTouch, { passive: true });
      this.el.btnVoice.addEventListener('click', (e) => {
        if (this.isEditingHud || !this.game?.network?.active) return;
        const now =
          typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
        if (now - lastVoiceTouchMs < 350) return;
        e.stopPropagation();
        this.game.network.voice?.toggleMicrophone?.();
      });
    }
    bindUtil(this.el.btnSkipDay, () => {
      if (this.canProcessGameplayTouch()) {
        this.game.trySkipDay();
      }
    });
    bindUtil(this.el.btnPauseHud, () => {
      if (this.game.state === 'PLAYING') {
        this.resetAllTouches();
        this.game.pauseGame();
      }
    });
  }

  bindHudEditorControls() {
    if (!this.el.hudEditorOverlay) return;

    // Arraste universal (Toque ou Mouse via Pointer Events) em qualquer widget [data-hud-widget]
    for (const [widgetId, node] of this.widgetDomMap.entries()) {
      node.addEventListener('pointerdown', (e) => {
        if (!this.isEditingHud) return;
        e.preventDefault();
        e.stopPropagation();
        this.selectEditorWidget(widgetId);

        const cfg = this.hudConfig.widgets[widgetId];
        this.dragState = {
          widgetId,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origPctX: cfg.x,
          origPctY: cfg.y
        };
        try {
          node.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignorado em ambientes sinteticos
        }
      });

      node.addEventListener('pointermove', (e) => {
        if (!this.isEditingHud || !this.dragState) return;
        if (this.dragState.widgetId !== widgetId || this.dragState.pointerId !== e.pointerId) return;
        e.preventDefault();
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const dxPct = ((e.clientX - this.dragState.startX) / vw) * 100;
        const dyPct = ((e.clientY - this.dragState.startY) / vh) * 100;

        const cur = this.hudConfig.widgets[widgetId];
        this.hudConfig.widgets[widgetId] = clampWidgetLayout({
          ...cur,
          x: this.dragState.origPctX + dxPct,
          y: this.dragState.origPctY + dyPct
        });
        this.applyHudLayoutToDOM();
        this.syncEditorInspector();
      });

      const finishDrag = (e) => {
        if (this.dragState && this.dragState.pointerId === e.pointerId) {
          this.dragState = null;
          saveMobileHudConfig(this.hudConfig);
        }
      };
      node.addEventListener('pointerup', finishDrag);
      node.addEventListener('pointercancel', finishDrag);
    }

    if (this.el.btnToggleEditorCollapse && this.el.hudEditorPanel) {
      this.el.btnToggleEditorCollapse.addEventListener('click', () => {
        const collapsed = this.el.hudEditorPanel.classList.toggle('collapsed');
        this.el.btnToggleEditorCollapse.textContent = collapsed ? '▼ EXPANDIR' : '▲ RECOLHER';
      });
    }

    if (this.el.rngWidgetScale) {
      this.el.rngWidgetScale.addEventListener('input', () => {
        const cur = this.hudConfig.widgets[this.selectedWidgetId];
        if (!cur) return;
        cur.scale = clamp(Number(this.el.rngWidgetScale.value) / 100, 0.6, 1.65);
        this.hudConfig.widgets[this.selectedWidgetId] = clampWidgetLayout(cur);
        this.applyHudLayoutToDOM();
        this.syncEditorInspector();
        saveMobileHudConfig(this.hudConfig);
      });
    }

    if (this.el.rngWidgetOpacity) {
      this.el.rngWidgetOpacity.addEventListener('input', () => {
        const cur = this.hudConfig.widgets[this.selectedWidgetId];
        if (!cur) return;
        cur.opacity = clamp(Number(this.el.rngWidgetOpacity.value) / 100, 0.25, 1.0);
        this.hudConfig.widgets[this.selectedWidgetId] = clampWidgetLayout(cur);
        this.applyHudLayoutToDOM();
        this.syncEditorInspector();
        saveMobileHudConfig(this.hudConfig);
      });
    }

    if (this.el.selHudPreset) {
      this.el.selHudPreset.addEventListener('change', () => {
        this.applyPreset(this.el.selHudPreset.value);
      });
    }

    if (this.el.chkFloatingStick) {
      this.el.chkFloatingStick.addEventListener('change', () => {
        this.game.settings.mobileFloatingStick = this.el.chkFloatingStick.checked;
        saveSettings(this.game.settings);
      });
    }

    if (this.el.chkAutoSprint) {
      this.el.chkAutoSprint.addEventListener('change', () => {
        this.game.settings.mobileAutoSprint = this.el.chkAutoSprint.checked;
        saveSettings(this.game.settings);
      });
    }

    if (this.el.chkFireAim) {
      this.el.chkFireAim.addEventListener('change', () => {
        this.game.settings.mobileAimAssistFire = this.el.chkFireAim.checked;
        saveSettings(this.game.settings);
      });
    }

    if (this.el.btnResetHud) {
      this.el.btnResetHud.addEventListener('click', () => {
        const preset = this.el.selHudPreset?.value || 'ergonomic_2thumb';
        this.applyPreset(preset);
      });
    }

    if (this.el.btnSaveHud) {
      this.el.btnSaveHud.addEventListener('click', () => {
        saveMobileHudConfig(this.hudConfig);
        saveSettings(this.game.settings);
        this.closeEditor();
      });
    }

    // Saida garantida do editor mesmo se a tela for curta e os botoes de salvar
    // ficarem fora da area visivel (landscape de celular com barra de endereco).
    if (this.el.btnCloseHud) {
      this.el.btnCloseHud.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.closeEditor();
      });
    }
  }

  applyPreset(presetName) {
    const validPreset = MOBILE_HUD_PRESETS[presetName] ? presetName : 'ergonomic_2thumb';
    this.hudConfig.preset = validPreset;
    this.hudConfig.widgets = clonePresetLayout(validPreset);
    saveMobileHudConfig(this.hudConfig);
    this.applyHudLayoutToDOM();
    this.syncEditorInspector();
  }

  selectEditorWidget(widgetId) {
    if (!this.hudConfig.widgets[widgetId]) return;
    this.selectedWidgetId = widgetId;
    this.applyHudLayoutToDOM();
    this.syncEditorInspector();
  }

  syncEditorInspector() {
    const def = MOBILE_WIDGET_DEFS.find((w) => w.id === this.selectedWidgetId) || MOBILE_WIDGET_DEFS[0];
    const cfg = this.hudConfig.widgets[def.id];
    if (!cfg) return;
    const isEn = this.game?.settings?.language === 'en';

    if (this.el.editorSelectedName) {
      this.el.editorSelectedName.textContent = isEn ? def.labelEn : def.labelPt;
    }
    if (this.el.editorCoordsReadout) {
      this.el.editorCoordsReadout.textContent = `X ${cfg.x.toFixed(0)}% · Y ${cfg.y.toFixed(0)}%`;
    }
    if (this.el.rngWidgetScale) {
      this.el.rngWidgetScale.value = String(Math.round(cfg.scale * 100));
    }
    if (this.el.lblWidgetScale) {
      this.el.lblWidgetScale.textContent = `${Math.round(cfg.scale * 100)}%`;
    }
    if (this.el.rngWidgetOpacity) {
      this.el.rngWidgetOpacity.value = String(Math.round(cfg.opacity * 100));
    }
    if (this.el.lblWidgetOpacity) {
      this.el.lblWidgetOpacity.textContent = `${Math.round(cfg.opacity * 100)}%`;
    }
    if (this.el.selHudPreset) {
      this.el.selHudPreset.value = this.hudConfig.preset || 'ergonomic_2thumb';
    }
    if (this.el.chkFloatingStick) {
      this.el.chkFloatingStick.checked = this.game.settings.mobileFloatingStick !== false;
    }
    if (this.el.chkAutoSprint) {
      this.el.chkAutoSprint.checked = this.game.settings.mobileAutoSprint !== false;
    }
    if (this.el.chkFireAim) {
      this.el.chkFireAim.checked = this.game.settings.mobileAimAssistFire !== false;
    }
  }

  openEditor(returnContext = 'gameplay') {
    this.resetAllTouches();
    this.editorReturnContext = returnContext;
    this.isEditingHud = true;

    // Se o usuario abriu o editor no PC para testar/ajustar, ativa modo mobile automaticamente caso estivesse 'off'
    if (this.game.settings.mobileMode === 'off') {
      this.game.settings.mobileMode = 'on';
      saveSettings(this.game.settings);
    }

    if (this.game.ui) {
      this.game.ui.hideAllModals();
    }
    if (this.game.player) {
      this.game.player.unlockPointer();
    }
    this.game.modalOverlayOpen = true;

    document.body.classList.add('mobile-mode', 'hud-editing');
    if (this.el.hud) this.el.hud.classList.remove('hidden');
    if (this.el.mobileControls) this.el.mobileControls.classList.remove('hidden');
    if (this.el.interactCluster) this.el.interactCluster.classList.add('preview-visible');
    if (this.el.hudEditorOverlay) this.el.hudEditorOverlay.classList.remove('hidden');

    this.applyHudLayoutToDOM();
    this.selectEditorWidget(this.selectedWidgetId || 'fire');
    this.updateOrientationBanner();
  }

  closeEditor() {
    this.isEditingHud = false;
    this.dragState = null;
    document.body.classList.remove('hud-editing');
    if (this.el.hudEditorOverlay) this.el.hudEditorOverlay.classList.add('hidden');
    if (this.el.interactCluster) this.el.interactCluster.classList.remove('preview-visible');

    this.syncMobileMode();

    const ctx = this.editorReturnContext;
    if (ctx === 'main') {
      this.game.modalOverlayOpen = false;
      this.game.ui.showMainMenu();
    } else if (ctx === 'settings') {
      this.game.ui.openSettings();
    } else if (ctx === 'pause') {
      this.game.modalOverlayOpen = false;
      this.game.ui.showPauseMenu();
    } else {
      this.game.modalOverlayOpen = false;
      if (this.game.player) {
        this.game.player.inventoryOpen = false;
        if (this.game.state === 'PLAYING' && !this.game.player.isDead) {
          this.game.player.enabled = true;
        }
      }
      this.game.ui.showGameplayHUD();
    }
  }

  resetAllTouches() {
    this.releaseJoystick();
    this.lookTouchId = null;
    this.fireTouchId = null;
    this.interactTouchId = null;
    this.removeTouchId = null;
    this.breathTouchId = null;
    if (this.voicePttTouchId !== null) {
      this.voicePttTouchId = null;
      this.game?.network?.voice?.endPushToTalk?.();
    }
    this.el.btnFire?.classList.remove('pressed');
    this.el.btnInteract?.classList.remove('pressed');
    this.el.btnRemovePlank?.classList.remove('pressed');
    this.el.btnScopeBreath?.classList.remove('active');
    if (this.game?.player) {
      this.game.player.resetMobileInputs();
    }
  }

  updateHUD() {
    if (!this.isActive && !this.isEditingHud) return;
    if (!this.canProcessGameplayTouch() && this.hasAnyTrackedTouch()) {
      this.resetAllTouches();
    }
    const g = this.game;
    const p = g?.player;
    const inv = g?.inventory;
    if (!p || !inv) return;
    const isEn = g.settings.language === 'en';

    const activeSlot = inv.getActiveItem();
    const def = activeSlot ? activeSlot.def : null;

    // 1. Icone & rotulo dinamico do Gatilho Principal + Anel de Golpe Pesado Carregado
    if (this.el.fireIcon && this.el.fireLabel) {
      if (def?.type === 'ranged') {
        this.el.fireIcon.textContent = '🔫';
        this.el.fireLabel.textContent = isEn ? 'FIRE' : 'FOGO';
      } else if (def?.type === 'throwable') {
        this.el.fireIcon.textContent = '💣';
        this.el.fireLabel.textContent = isEn ? 'THROW' : 'LANÇAR';
      } else if (def?.type === 'trap') {
        this.el.fireIcon.textContent = '🪤';
        this.el.fireLabel.textContent = isEn ? 'TRAP' : 'ARMAR';
      } else if (def?.type === 'consumable') {
        this.el.fireIcon.textContent = '💊';
        this.el.fireLabel.textContent = isEn ? 'USE' : 'USAR';
      } else {
        this.el.fireIcon.textContent = '🪓';
        this.el.fireLabel.textContent = isEn ? 'STRIKE' : 'GOLPE';
      }
    }

    if (this.el.fireChargeArc) {
      const chargePct = p.meleeCharging ? clamp(p.meleeChargeTime / 0.36, 0, 1) : 0;
      const circumference = 226.2; // 2 * PI * 36
      this.el.fireChargeArc.style.strokeDashoffset = String(
        circumference * (1 - chargePct)
      );
      this.el.btnFire?.classList.toggle('heavy-ready', p.meleeCharging && p.meleeChargeTime >= 0.36);
    }

    // 2. Botao de Mira Optica / Luneta + Sub-cluster de Zoom & Folego
    const hasScopeWeapon = p.equippedItemId === 'hunting_rifle';
    const isScoped = hasScopeWeapon && p.scopeProgress > 0.25;
    if (this.el.btnScope && this.el.scopeLabel) {
      if (hasScopeWeapon) {
        this.el.btnScope.classList.remove('dimmed');
        this.el.btnScope.classList.toggle('active', isScoped);
        this.el.scopeLabel.textContent = isScoped ? `${p.scopeZoomLevel.toFixed(1)}x` : isEn ? 'SCOPE' : 'MIRA';
      } else if (def?.type === 'trap') {
        this.el.btnScope.classList.remove('dimmed', 'active');
        this.el.scopeLabel.textContent = isEn ? 'PLACE' : 'ARMAR';
      } else if (def?.type === 'consumable') {
        this.el.btnScope.classList.remove('dimmed', 'active');
        this.el.scopeLabel.textContent = isEn ? 'USE' : 'USAR';
      } else {
        this.el.btnScope.classList.remove('active');
        this.el.btnScope.classList.add('dimmed');
        this.el.scopeLabel.textContent = isEn ? 'AIM' : 'MIRA';
      }
    }
    if (this.el.scopeSubcluster) {
      this.el.scopeSubcluster.classList.toggle('hidden', !isScoped || this.isEditingHud);
    }
    if (this.el.btnScopeBreath) {
      this.el.btnScopeBreath.classList.toggle('active', Boolean(p.isHoldingBreath));
    }

    // 3. Botao Recarregar [R] pulsa quando o pente esta baixo ou zerado
    if (this.el.btnReload) {
      let lowMag = false;
      if (def?.type === 'ranged' && g.combat) {
        const mag = g.combat.getLoadedAmmo(def.id);
        lowMag = mag <= Math.max(1, Math.floor((def.magSize || 6) * 0.25));
      }
      this.el.btnReload.classList.toggle('alert-pulse', lowMag);
    }

    // 4. Postura Agachado & Segundo Folego no Empurrao [V]
    if (this.el.btnCrouch) {
      this.el.btnCrouch.classList.toggle('active', Boolean(p.isCrouching));
    }
    if (this.el.btnShove) {
      const secondWindReady = p.health <= p.maxHealth * 0.28 && p.secondWindCooldown <= 0;
      this.el.btnShove.classList.toggle('second-wind', secondWindReady);
    }

    // 5. Botao Contextual Inteligente [E] & [Segure X] Arrancar Tabua
    const target = p.focusedInteractable;
    if (this.el.interactCluster && this.el.btnInteract && this.el.interactLabel) {
      const hasTarget = Boolean(target) || this.isEditingHud;
      this.el.interactCluster.classList.toggle('has-target', hasTarget);

      if (target) {
        let shortTxt = isEn ? 'INTERACT' : 'INTERAGIR';
        if (target.type === 'door') {
          shortTxt = target.door?.isOpen ? (isEn ? 'CLOSE' : 'FECHAR') : isEn ? 'OPEN' : 'ABRIR';
        } else if (target.type === 'window') {
          shortTxt = isEn ? 'WINDOW' : 'JANELA';
        } else if (target.type === 'well') {
          shortTxt = isEn ? 'DRINK' : 'BEBER';
        } else if (target.type === 'loot' || target.type === 'trap_pickup') {
          shortTxt = isEn ? 'TAKE' : 'PEGAR';
        } else if (target.type === 'container' || target.type === 'supply_drop') {
          shortTxt = isEn ? 'SEARCH' : 'ABRIR';
        } else if (target.type === 'generator') {
          shortTxt = isEn ? 'GENERATOR' : 'GERADOR';
        } else if (target.type === 'radio') {
          shortTxt = isEn ? 'RADIO' : 'RÁDIO';
        } else if (target.type === 'elias_npc') {
          shortTxt = 'SGT. ELIAS';
        } else if (target.type === 'lore_note' || target.type === 'story_fragment') {
          shortTxt = isEn ? 'READ' : 'LER';
        } else if (target.type === 'bed') {
          shortTxt = isEn ? 'SLEEP' : 'DORMIR';
        } else if (target.type === 'downed_ally') {
          shortTxt = isEn ? 'REVIVE' : 'REVIVER';
        }
        this.el.interactLabel.textContent = shortTxt;
      } else {
        this.el.interactLabel.textContent = isEn ? 'USE [E]' : 'AÇÃO [E]';
      }

      if (this.el.interactHoldArc) {
        const holdRatio = p.getInteractHoldProgress ? p.getInteractHoldProgress() : 0;
        const circumference = 163.4; // 2 * PI * 26
        this.el.interactHoldArc.style.strokeDashoffset = String(circumference * (1 - holdRatio));
      }

      const barr = target ? target.barricade || (target.door && target.door.barricade) : null;
      const showRemove = Boolean(barr && barr.planks && barr.planks.length > 0);
      if (this.el.btnRemovePlank) {
        this.el.btnRemovePlank.classList.toggle('hidden', !showRemove && !this.isEditingHud);
      }
      if (this.el.removeHoldArc) {
        const remRatio = p.getRemoveHoldProgress ? p.getRemoveHoldProgress() : 0;
        const circumference = 113.1; // 2 * PI * 18
        this.el.removeHoldArc.style.strokeDashoffset = String(circumference * (1 - remRatio));
      }
    }

    // 6. Barra Tatica Superior (Lanterna, IR, Pular Dia, Co-op)
    if (this.el.btnFlashlight) {
      this.el.btnFlashlight.classList.toggle('active', Boolean(p.flashlightOn));
    }
    if (this.el.btnNightVision) {
      this.el.btnNightVision.classList.toggle('active-ir', Boolean(p.nightVisionOn));
    }
    if (this.el.btnSkipDay) {
      const canSkipDay = Boolean(g.environment?.phase === 'DAY');
      this.el.btnSkipDay.classList.toggle('hidden', !canSkipDay);
    }
    const isCoop = Boolean(g.network?.active);
    if (this.el.btnCoopBoard) this.el.btnCoopBoard.classList.toggle('hidden', !isCoop);
    if (this.el.btnCoopChat) this.el.btnCoopChat.classList.toggle('hidden', !isCoop);
    if (this.el.btnVoice) this.el.btnVoice.classList.toggle('hidden', !isCoop);
  }
}
