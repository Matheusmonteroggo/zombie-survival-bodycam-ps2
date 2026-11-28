const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

async function loadMobileTestEnv({ mobileUA = true, width = 844, height = 390 } = {}) {
  const THREE = await import('three');
  const CANNON = await import('cannon-es');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    pretendToBeVisual: true
  });

  Object.defineProperty(dom.window, 'innerWidth', { value: width, configurable: true, writable: true });
  Object.defineProperty(dom.window, 'innerHeight', { value: height, configurable: true, writable: true });
  Object.defineProperty(dom.window.navigator, 'maxTouchPoints', {
    value: mobileUA ? 5 : 0,
    configurable: true
  });
  Object.defineProperty(dom.window.navigator, 'userAgent', {
    value: mobileUA
      ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'
      : 'Mozilla/5.0 (X11; Linux x86_64) Chrome/126.0 Safari/537.36',
    configurable: true
  });
  dom.window.matchMedia = (q) => ({
    matches: mobileUA && q.includes('coarse'),
    media: q,
    addEventListener() {},
    removeEventListener() {}
  });

  dom.window.HTMLCanvasElement.prototype.getContext = () => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    arc() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}
  });
  dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';

  const context = vm.createContext({
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    screen: {
      orientation: {
        lockedTo: null,
        lock(mode) {
          this.lockedTo = mode;
          return Promise.resolve();
        }
      }
    },
    localStorage: dom.window.localStorage,
    performance: { now: () => 1500 },
    console,
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Map,
    Set,
    JSON,
    Date,
    Promise,
    Uint8Array,
    Uint8ClampedArray,
    Uint16Array,
    Float32Array,
    Int32Array,
    setTimeout,
    clearTimeout
  });

  const cache = new Map();
  const synth = (ns) =>
    new vm.SyntheticModule(
      Object.keys(ns),
      function () {
        for (const k of Object.keys(ns)) this.setExport(k, ns[k]);
      },
      { context }
    );
  const threeMod = synth(THREE);
  const cannonMod = synth(CANNON);

  async function loadMod(relPath) {
    const cleanRel = relPath.split('?')[0];
    const abs = path.resolve(__dirname, '..', 'public', 'js', cleanRel);
    if (cache.has(abs)) return cache.get(abs);
    const code = fs.readFileSync(abs, 'utf8');
    const mod = new vm.SourceTextModule(code, { context, identifier: abs });
    cache.set(abs, mod);
    if (mod.status === 'unlinked') {
      await mod.link(async (spec) => {
        if (spec === 'three') return threeMod;
        if (spec === 'cannon-es') return cannonMod;
        const resolved = path.resolve(path.dirname(abs), spec.split('?')[0]);
        const rel = path.relative(path.join(__dirname, '..', 'public', 'js'), resolved);
        return loadMod(rel);
      });
    }
    if (mod.status === 'linked') await mod.evaluate();
    return mod;
  }

  const configMod = await loadMod('config.js');
  const utilsMod = await loadMod('utils.js');
  const playerMod = await loadMod('player.js');
  const mobileMod = await loadMod('mobile.js');

  return {
    THREE,
    dom,
    context,
    config: configMod.namespace,
    utils: utilsMod.namespace,
    player: playerMod.namespace,
    mobile: mobileMod.namespace
  };
}

test('v1.5.0: Analógico virtual respeita zona morta, velocidade proporcional e Auto-Sprint ao empurrar para cima', async () => {
  const { mobile } = await loadMobileTestEnv();
  const { computeAnalogVector } = mobile;

  // Dentro da zona morta (<=11%)
  const idle = computeAnalogVector(2, -3, 52, 0.11, 0.86);
  assert.equal(idle.moveX, 0);
  assert.equal(idle.moveY, 0);
  assert.equal(idle.autoSprint, false);

  // Inclinação leve para frente (~40% do raio): movimento furtivo proporcional, sem correr
  const stealth = computeAnalogVector(0, -21, 52, 0.11, 0.86);
  assert.ok(stealth.moveY > 0.25 && stealth.moveY < 0.45, `moveY proporcional esperado, obtido ${stealth.moveY}`);
  assert.equal(stealth.autoSprint, false);

  // Empurrão total para cima (-Y na tela => +moveY no mundo 3D): ativa Auto-Sprint!
  const sprint = computeAnalogVector(0, -50, 52, 0.11, 0.86);
  assert.ok(sprint.moveY > 0.94);
  assert.equal(sprint.autoSprint, true);

  // Empurrão total para trás (+Y na tela => -moveY): NUNCA ativa Auto-Sprint andando de costas
  const backward = computeAnalogVector(0, 50, 52, 0.11, 0.86);
  assert.ok(backward.moveY < -0.94);
  assert.equal(backward.autoSprint, false);
});

test('v1.5.0: PlayerController funciona no celular sem Pointer Lock (analógico proporcional, mira touch, auto-fire SMG, golpe pesado e luneta)', async () => {
  const { THREE, dom, config, utils, player } = await loadMobileTestEnv();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, 844 / 390, 0.1, 140);
  const collision = new utils.CollisionSystem();
  const textures = utils.createPS2TextureLibrary();
  const settings = { ...config.DEFAULT_SETTINGS };
  const canvas = dom.window.document.getElementById('game-canvas');

  const pc = new player.PlayerController(camera, scene, canvas, collision, settings, textures);
  pc.enabled = true;
  pc.mobileTouchActive = true;
  assert.equal(pc.isPointerLocked, false, 'Celular não depende de Pointer Lock');

  // 1. Movimento proporcional no analógico (inclinação leve vs corrida total)
  pc.position.set(0, 0, 0);
  pc.yaw = 0;
  pc.setMobileAnalog(0, 0.35, false);
  pc.update(0.2, [], []);
  const creepDist = Math.abs(pc.position.z);
  assert.ok(creepDist > 0.1, 'Deve andar suavemente com inclinação parcial do analógico');

  pc.position.set(0, 0, 0);
  pc.setMobileAnalog(0, 1.0, true);
  pc.update(0.2, [], []);
  const sprintDist = Math.abs(pc.position.z);
  assert.ok(
    sprintDist > creepDist * 2.1,
    `Auto-sprint total (${sprintDist.toFixed(2)}m) deve ser bem mais rápido que inclinação leve (${creepDist.toFixed(2)}m)`
  );
  pc.setMobileAnalog(0, 0, false);

  // 2. Mira Touch + desaceleração automática na Luneta 6.0x do Rifle
  const startYaw = pc.yaw;
  pc.applyTouchLook(60, -25, 1.0, false);
  const hipDeltaYaw = Math.abs(pc.yaw - startYaw);
  assert.ok(hipDeltaYaw > 0.25, 'Mira touch deve girar a câmera suavemente');

  pc.syncEquippedViewmodel('hunting_rifle');
  assert.equal(pc.toggleScopeTouch(), true, 'Botão Mira no celular deve ativar a luneta do rifle');
  pc.stepScopeZoom(2.5); // até 6.0x
  assert.equal(pc.scopeZoomLevel, 6.0);
  pc.scopeProgress = 1.0;
  pc.setHoldBreathTouch(true);
  pc.update(0.05, [], []);
  assert.equal(pc.isHoldingBreath, true, 'Botão AR mobile deve prender a respiração na luneta');

  const scopedYawBefore = pc.yaw;
  pc.applyTouchLook(60, 0, 1.0, false);
  const scopedDeltaYaw = Math.abs(pc.yaw - scopedYawBefore);
  assert.ok(
    scopedDeltaYaw < hipDeltaYaw * 0.35,
    'Sensibilidade do toque deve reduzir automaticamente com zoom 6.0x para precisão'
  );
  pc.toggleScopeTouch();
  pc.scopeProgress = 0;

  // 3. Disparo automático contínuo (SMG) segurando o botão Fogo sem Pointer Lock + Golpe Pesado Carregado
  const combatEvents = [];
  pc.onPrimaryCombatAction = (type, fromAutoHold, isHeavy) => {
    combatEvents.push({ type, fromAutoHold, isHeavy });
  };

  pc.syncEquippedViewmodel('smg_9mm');
  pc.startPrimaryTouch();
  pc.update(0.05, [], []);
  pc.endPrimaryTouch();
  assert.ok(
    combatEvents.some((e) => e.type === 'ranged' && e.fromAutoHold === false) &&
      combatEvents.some((e) => e.type === 'ranged' && e.fromAutoHold === true),
    'Segurar o botão FOGO no celular deve manter rajada automática na SMG sem Pointer Lock'
  );

  combatEvents.length = 0;
  pc.syncEquippedViewmodel('crowbar');
  pc.startPrimaryTouch();
  pc.update(0.42, [], []); // >= 0.36s carrega Golpe Pesado!
  pc.endPrimaryTouch();
  assert.deepEqual(combatEvents[0], { type: 'melee', fromAutoHold: false, isHeavy: true });
});

test('v1.5.0: Editor de HUD Mobile mapeia todos os 13 widgets, alterna Presets (2 Dedos / Compacto / Canhoto), salva no localStorage e controla Tela Cheia', async () => {
  const { dom, config, mobile } = await loadMobileTestEnv({ mobileUA: true, width: 844, height: 390 });
  let fsActive = false;
  dom.window.document.documentElement.requestFullscreen = async () => {
    fsActive = true;
    Object.defineProperty(dom.window.document, 'fullscreenElement', {
      value: dom.window.document.documentElement,
      configurable: true
    });
  };
  dom.window.document.exitFullscreen = async () => {
    fsActive = false;
    Object.defineProperty(dom.window.document, 'fullscreenElement', {
      value: null,
      configurable: true
    });
  };

  const fakeGame = {
    state: 'PLAYING',
    modalOverlayOpen: false,
    settings: { ...config.DEFAULT_SETTINGS },
    audio: { unlock() {} },
    player: {
      mobileTouchActive: false,
      isDead: false,
      inventoryOpen: false,
      health: 100,
      maxHealth: 100,
      secondWindCooldown: 0,
      scopeProgress: 0,
      scopeZoomLevel: 3.5,
      resetMobileInputs() {},
      setMobileAnalog() {},
      unlockPointer() {}
    },
    inventory: {
      getActiveItem: () => ({ def: { id: 'pistol', type: 'ranged', magSize: 12 } })
    },
    combat: { getLoadedAmmo: () => 2 },
    environment: { phase: 'DAY' },
    ui: {
      hideAllModals() {},
      showGameplayHUD() {},
      showMainMenu() {},
      openSettings() {},
      showPauseMenu() {},
      showToast() {}
    },
    handleResize() {}
  };

  const ctrl = new mobile.MobileTouchController(fakeGame);
  assert.equal(ctrl.isActive, true, 'Modo Mobile deve ativar automaticamente em hardware touch');
  assert.equal(dom.window.document.body.classList.contains('mobile-mode'), true);
  assert.equal(dom.window.document.body.classList.contains('is-short-landscape'), true);
  assert.equal(ctrl.widgetDomMap.size, 13, 'Todos os 13 widgets configuráveis devem existir no HTML');

  // Preset Canhoto espelha analógico p/ direita e gatilho de fogo p/ esquerda
  ctrl.applyPreset('lefthanded');
  assert.equal(ctrl.hudConfig.widgets.joystick.x, 85);
  assert.equal(ctrl.hudConfig.widgets.fire.x, 15);
  assert.equal(dom.window.document.body.classList.contains('mobile-lefthanded'), true);

  // Abrir Editor de HUD, customizar posição/escala/opacidade do botão Fogo e persistir
  ctrl.openEditor('gameplay');
  assert.equal(ctrl.isEditingHud, true);
  ctrl.selectEditorWidget('fire');
  ctrl.hudConfig.widgets.fire = mobile.clampWidgetLayout({ x: 81.5, y: 66.2, scale: 1.35, opacity: 0.8 });
  ctrl.applyHudLayoutToDOM();
  mobile.saveMobileHudConfig(ctrl.hudConfig, dom.window.localStorage);
  ctrl.closeEditor();

  const reloaded = mobile.loadMobileHudConfig(dom.window.localStorage);
  assert.equal(reloaded.widgets.fire.x, 81.5);
  assert.equal(reloaded.widgets.fire.y, 66.2);
  assert.equal(reloaded.widgets.fire.scale, 1.35);
  assert.equal(reloaded.widgets.fire.opacity, 0.8);

  // Atualizar telemetria dinâmica da HUD Mobile (pente baixo pulsa recarga + botão FOGO com arma)
  ctrl.updateHUD();
  assert.equal(dom.window.document.getElementById('mob-fire-label').textContent, 'FOGO');
  assert.equal(
    dom.window.document.getElementById('mob-btn-reload').classList.contains('alert-pulse'),
    true,
    'Botão Recarregar deve pulsar quando munição no pente está baixa'
  );

  // Tela Cheia (Fullscreen API + trava de orientação landscape)
  const entered = await ctrl.toggleFullscreen();
  assert.equal(entered, true);
  assert.equal(fsActive, true);
  assert.ok(
    dom.window.document.getElementById('btn-menu-fullscreen').textContent.includes('SAIR'),
    'Rótulo do botão Tela Cheia deve alternar ao entrar em tela cheia'
  );
  const exited = await ctrl.toggleFullscreen();
  assert.equal(exited, false);
});
