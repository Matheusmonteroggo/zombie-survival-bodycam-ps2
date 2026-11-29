const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const http = require('node:http');
const { JSDOM } = require('jsdom');
const { Server } = require('socket.io');
const { io: client } = require('socket.io-client');
const { installRooms } = require('../server/rooms');

const until = async (condition, label, timeoutMs = 3500) => {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Timeout waiting for: ${label}`);
    await new Promise((r) => setTimeout(r, 12));
  }
};

async function createBrowserEnv({ url = 'http://localhost/', mobileUA = true } = {}) {
  const THREE = await import('three');
  const CANNON = await import('cannon-es');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });

  Object.defineProperty(dom.window, 'innerWidth', { value: 844, configurable: true, writable: true });
  Object.defineProperty(dom.window, 'innerHeight', { value: 390, configurable: true, writable: true });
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
    localStorage: dom.window.localStorage,
    performance: { now: () => Date.now() },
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

  return { THREE, CANNON, dom, context, loadMod };
}

function dispatchTouch(win, target, type, { changed = [], touches = [] } = {}) {
  const ev = new win.Event(type, { bubbles: true, cancelable: true });
  ev.changedTouches = changed;
  ev.touches = touches;
  ev.targetTouches = touches.filter((t) => !t.target || t.target === target);
  target.dispatchEvent(ev);
  return ev;
}

test('v1.6.0 Pillar 1: Mobile never freezes after opening/closing Inventory or when OS drops touchend (orphaned touch identifiers)', async () => {
  const { THREE, dom, loadMod } = await createBrowserEnv({ mobileUA: true });
  const win = dom.window;
  const doc = win.document;

  const config = (await loadMod('config.js')).namespace;
  const utils = (await loadMod('utils.js')).namespace;
  const inventoryMod = (await loadMod('inventory.js')).namespace;
  const playerMod = (await loadMod('player.js')).namespace;
  const uiMod = (await loadMod('ui.js')).namespace;
  const mobileMod = (await loadMod('mobile.js')).namespace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, 844 / 390, 0.1, 140);
  const collision = new utils.CollisionSystem();
  const textures = utils.createPS2TextureLibrary();
  const settings = { ...config.DEFAULT_SETTINGS };
  const canvas = doc.getElementById('game-canvas');

  const pc = new playerMod.PlayerController(camera, scene, canvas, collision, settings, textures);
  pc.enabled = true;
  const inv = new inventoryMod.InventorySystem();
  inv.addItem('plank', 3);

  let ui;
  let mob;
  const game = {
    state: 'PLAYING',
    modalOverlayOpen: false,
    settings,
    audio: { unlock() {} },
    player: pc,
    inventory: inv,
    combat: { getLoadedAmmo: () => 8 },
    environment: { phase: 'NIGHT' },
    openInventory() {
      mob.resetAllTouches();
      pc.inventoryOpen = true;
      this.modalOverlayOpen = false;
      ui.showInventoryModal(inv);
    },
    closeInventory() {
      mob.resetAllTouches();
      this.modalOverlayOpen = false;
      pc.inventoryOpen = false;
      ui.showGameplayHUD();
      pc.enabled = true;
    },
    handleResize() {}
  };

  ui = new uiMod.UIManager(settings, {
    onCloseInventory: () => game.closeInventory(),
    onSettingsChanged: () => {}
  });
  game.ui = ui;
  mob = new mobileMod.MobileTouchController(game);

  const joyZone = doc.getElementById('mob-joystick-zone');
  const lookPad = doc.getElementById('mob-look-pad');
  const btnBackpack = doc.getElementById('mob-btn-backpack');
  const btnCloseTop = doc.getElementById('btn-close-inventory-top');
  const invModal = doc.getElementById('inventory-modal');

  assert.ok(btnCloseTop, 'Botão superior ✕ FECHAR deve existir na mochila para telas mobile baixas');

  // 1. Jogador está andando E girando a câmera no celular, e abre a mochila pelo botão touch
  const fingerJoy = { identifier: 10, clientX: 120, clientY: 280, target: joyZone };
  const fingerLook = { identifier: 11, clientX: 620, clientY: 210, target: lookPad };
  dispatchTouch(win, joyZone, 'touchstart', { changed: [fingerJoy], touches: [fingerJoy] });
  dispatchTouch(win, lookPad, 'touchstart', {
    changed: [fingerLook],
    touches: [fingerJoy, fingerLook]
  });
  assert.equal(mob.joyTouchId, 10);
  assert.equal(mob.lookTouchId, 11);

  // Toca em 🎒 ITENS enquanto os dedos ainda estavam ativos
  dispatchTouch(win, btnBackpack, 'touchend', { changed: [{ identifier: 12 }], touches: [] });
  assert.equal(pc.inventoryOpen, true, 'Mochila deve abrir no primeiro toque em #mob-btn-backpack');
  assert.equal(mob.joyTouchId, null, 'Abrir mochila deve limpar imediatamente joyTouchId');
  assert.equal(mob.lookTouchId, null, 'Abrir mochila deve limpar imediatamente lookTouchId');
  assert.equal(pc.mobileMoveX, 0);
  assert.equal(pc.mobileMoveY, 0);

  // Fecha a mochila pelo novo botão superior #btn-close-inventory-top
  dispatchTouch(win, btnCloseTop, 'touchend', { changed: [{ identifier: 13 }], touches: [] });
  assert.equal(pc.inventoryOpen, false, 'Botão superior ✕ FECHAR deve fechar a mochila no toque');
  assert.equal(invModal.classList.contains('hidden'), true);

  // Abre novamente e fecha tocando no fundo escuro (backdrop) fora do painel
  game.openInventory();
  assert.equal(pc.inventoryOpen, true);
  dispatchTouch(win, invModal, 'touchend', { changed: [{ identifier: 14 }], touches: [] });
  assert.equal(pc.inventoryOpen, false, 'Tocar fora do painel da mochila deve fechá-la');

  // 2. CENÁRIO CRÍTICO "TRAVA DO NADA": Android/iOS engole touchend e deixa IDs órfãos presos!
  mob.joyTouchId = 77;
  mob.lookTouchId = 88;
  mob.fireTouchId = 99;
  pc.position.set(0, 0, 0);
  const prevYaw = pc.yaw;

  // Novo toque real na tela (e.touches contém apenas os novos dedos 201 e 202 — 77/88/99 sumiram!)
  const newJoy = { identifier: 201, clientX: 130, clientY: 290, target: joyZone };
  const newJoyMoved = { identifier: 201, clientX: 130, clientY: 235, target: joyZone };
  dispatchTouch(win, joyZone, 'touchstart', { changed: [newJoy], touches: [newJoy] });
  dispatchTouch(win, joyZone, 'touchmove', { changed: [newJoyMoved], touches: [newJoyMoved] });

  const newLook = { identifier: 202, clientX: 560, clientY: 200, target: lookPad };
  const newLookMoved = { identifier: 202, clientX: 625, clientY: 185, target: lookPad };
  dispatchTouch(win, lookPad, 'touchstart', {
    changed: [newLook],
    touches: [newJoyMoved, newLook]
  });
  dispatchTouch(win, lookPad, 'touchmove', {
    changed: [newLookMoved],
    touches: [newJoyMoved, newLookMoved]
  });

  assert.equal(mob.joyTouchId, 201, 'Touch órfão 77 deve ser purgado e substituído pelo dedo 201');
  assert.equal(mob.lookTouchId, 202, 'Touch órfão 88 deve ser purgado e substituído pelo dedo 202');
  assert.equal(mob.fireTouchId, null, 'Gatilho órfão 99 deve ser liberado automaticamente');

  pc.update(0.2, [], []);
  assert.ok(Math.hypot(pc.position.x, pc.position.z) > 0.15, 'Jogador deve voltar a andar imediatamente');
  assert.ok(Math.abs(pc.yaw - prevYaw) > 0.2, 'Câmera deve voltar a girar imediatamente');
});

test('v1.6.0 Pillar 2: 3D Proximity Voice Chat attenuates by distance, muffles through walls/basement, and relays WebRTC signaling & speaking state', async (t) => {
  const { dom: mathDom, loadMod } = await createBrowserEnv({ mobileUA: false });
  const voiceMod = (await loadMod('voice.js')).namespace;
  const { computeVoiceProximityParams } = voiceMod;
  mathDom.window.close();

  // 1. Verificação matemática de atenuação espacial 3D, panning estéreo e oclusão acústica
  const near = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: 0, y: 1.6, z: -2.0 },
    inLobby: false
  });
  const mid = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: 0, y: 1.6, z: -12.0 },
    inLobby: false
  });
  const far = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: 0, y: 1.6, z: -25.0 },
    inLobby: false
  });
  const outOfRange = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: 0, y: 1.6, z: -38.0 },
    inLobby: false
  });

  assert.ok(near.finalGain > 0.95 && near.audible, 'Aliado próximo (<2.6m) tem volume cheio');
  assert.ok(near.finalGain > mid.finalGain, 'Aliado a 12m deve soar mais baixo que a 2m');
  assert.ok(mid.finalGain > far.finalGain, 'Aliado a 25m deve soar bem mais baixo que a 12m');
  assert.equal(outOfRange.finalGain, 0, 'Aliado além de 34m na floresta deve ficar inaudível (0)');
  assert.equal(outOfRange.audible, false);

  // Panning direcional esquerda vs direita
  const leftEar = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: -5, y: 1.6, z: -1 }
  });
  const rightEar = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 },
    listenerYaw: 0,
    speakerPos: { x: 5, y: 1.6, z: -1 }
  });
  assert.ok(leftEar.pan < -0.5, `Aliado à esquerda deve panear p/ esquerda (${leftEar.pan})`);
  assert.ok(rightEar.pan > 0.5, `Aliado à direita deve panear p/ direita (${rightEar.pan})`);

  // Oclusão por parede fechada da cabana e pelo porão subterrâneo
  const throughWall = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 }, // CABIN
    speakerPos: { x: 0, y: 1.6, z: 8.5 } // FOREST com portas fechadas
  });
  const throughBasement = computeVoiceProximityParams({
    listenerPos: { x: 0, y: 1.6, z: 0 }, // CABIN
    speakerPos: { x: 0, y: -2.2, z: 0 } // BASEMENT subterrâneo
  });
  assert.equal(throughWall.occlusionType, 'wall');
  assert.ok(throughWall.lowpassHz <= 1650, 'Parede fechada deve aplicar filtro low-pass abafado');
  assert.equal(throughBasement.occlusionType, 'underground');
  assert.ok(
    throughBasement.lowpassHz <= 850 && throughBasement.occlusionGain < throughWall.occlusionGain,
    'Porão subterrâneo deve abafar ainda mais a voz que uma parede de madeira'
  );

  // 2. Teste de integração fim-a-fim: sinalização WebRTC via servidor Socket.IO + ganho 3D dinâmico
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  installRooms(io);
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
  const clients = [];

  t.after(async () => {
    for (const c of clients) {
      c.net.leave();
      c.net.socket?.close();
      c.dom.window.close();
    }
    await new Promise((r) => io.close(r));
  });

  async function spawnVoiceClient(name) {
    const env = await createBrowserEnv({ url: serverUrl, mobileUA: false });
    const { THREE, dom, loadMod: lm } = env;
    dom.window.io = () => client(serverUrl, { forceNew: true, reconnection: false });

    // Mock WebRTC + WebAudio + getUserMedia para validar negociacao SDP/ICE e grafo espacial 3D
    class MockRTCPeerConnection {
      constructor() {
        this.signalingState = 'stable';
        this.connectionState = 'connected';
        this.localDescription = null;
        this.remoteDescription = null;
        this.iceAdded = [];
        this.replacedTracks = [];
        this.transceivers = [];
        this.onicecandidate = null;
        this.ontrack = null;
      }
      makeTransceiver(mid, direction, track = null) {
        const tx = {
          mid,
          direction,
          currentDirection: mid === null ? null : direction,
          stopped: false,
          sender: {
            track,
            replaceTrack: async (tr) => {
              tx.sender.track = tr;
              this.replacedTracks.push(tr);
            }
          },
          receiver: { track: { kind: 'audio', id: `remote-${mid || 'pending'}` } },
          stop() {
            tx.stopped = true;
          }
        };
        return tx;
      }
      addTransceiver(kindOrTrack, opts = {}) {
        const track = kindOrTrack && kindOrTrack.kind === 'audio' ? kindOrTrack : null;
        const tx = this.makeTransceiver(null, opts.direction || 'sendrecv', track);
        this.transceivers.push(tx);
        return tx;
      }
      getTransceivers() {
        return this.transceivers;
      }
      async createOffer() {
        const tx = this.transceivers.find((t) => !t.stopped && t.mid === null) || this.transceivers[0];
        const sending = Boolean(tx && tx.direction !== 'recvonly' && tx.sender.track);
        return {
          type: 'offer',
          sdp:
            'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
            `a=${sending ? 'sendrecv' : 'recvonly'}` +
            (sending ? `\r\na=msid:local ${tx.sender.track.id}` : '')
        };
      }
      async createAnswer() {
        const tx = this.transceivers.find((t) => t.mid === '0') || this.transceivers[0];
        const sending = Boolean(tx && tx.direction === 'sendrecv' && tx.sender.track);
        return {
          type: 'answer',
          sdp:
            'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
            `a=${sending ? 'sendrecv' : 'recvonly'}` +
            (sending ? `\r\na=msid:local ${tx.sender.track.id}` : '')
        };
      }
      async setLocalDescription(desc) {
        this.localDescription = desc;
        if (desc.type === 'offer') {
          this.signalingState = 'have-local-offer';
          const tx = this.transceivers.find((t) => t.mid === null);
          if (tx) tx.mid = '0';
        } else if (desc.type === 'answer') {
          this.signalingState = 'stable';
        }
        if (this.onicecandidate) {
          setTimeout(() => {
            this.onicecandidate?.({
              candidate: { candidate: 'candidate:1 1 UDP 2122252543 127.0.0.1 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 }
            });
          }, 5);
        }
      }
      async setRemoteDescription(desc) {
        this.remoteDescription = desc;
        if (desc.type === 'answer') {
          this.signalingState = 'stable';
          const tx = this.transceivers.find((t) => t.mid === '0');
          if (tx) {
            const theirs = (String(desc.sdp || '').match(/a=(sendrecv|sendonly|recvonly|inactive)/) ||
              [])[1] || 'recvonly';
            // currentDirection reflete o que foi REALMENTE negociado. Usar tx.direction aqui
            // mascararia o bug: o transceiver pode estar "sendrecv" localmente e mesmo assim
            // ter enviado uma oferta recvonly (sem faixa), resultando em nada trafegando.
            const ours =
              (String(this.localDescription?.sdp || '').match(
                /a=(sendrecv|sendonly|recvonly|inactive)/
              ) || [])[1] || tx.direction;
            const sending =
              (ours === 'sendrecv' || ours === 'sendonly') &&
              (theirs === 'sendrecv' || theirs === 'recvonly');
            const receiving =
              (ours === 'sendrecv' || ours === 'recvonly') &&
              (theirs === 'sendrecv' || theirs === 'sendonly');
            tx.currentDirection = sending
              ? receiving
                ? 'sendrecv'
                : 'sendonly'
              : receiving
                ? 'recvonly'
                : 'inactive';
          }
        } else if (desc.type === 'offer') {
          // Chrome cria um NOVO transceiver quando o m-line remoto e inedito; em uma
          // RENEGOCIACAO o m-line existente e reutilizado (nada de mid duplicado).
          const existing = this.transceivers.find((t) => t.mid === '0' && !t.stopped);
          if (!existing) this.transceivers.push(this.makeTransceiver('0', 'recvonly'));
          this.signalingState = 'have-remote-offer';
          setTimeout(() => {
            this.ontrack?.({ track: { kind: 'audio', id: 'remote-audio-track' }, streams: [{ id: 'remote-voice-stream' }] });
          }, 5);
        }
        if (desc.type === 'answer') {
          // O ofertante tambem recebe a faixa remota ao aplicar a resposta.
          setTimeout(() => {
            this.ontrack?.({ track: { kind: 'audio', id: 'remote-audio-track' }, streams: [{ id: 'remote-voice-stream' }] });
          }, 5);
        }
      }
      async addIceCandidate(c) {
        this.iceAdded.push(c);
      }
      close() {
        this.connectionState = 'closed';
      }
    }

    class MockAudioContext {
      constructor() {
        this.state = 'running';
        this.currentTime = 1.0;
        this.destination = {};
        this.listener = {
          positionX: { value: 0 },
          positionY: { value: 0 },
          positionZ: { value: 0 },
          forwardX: { value: 0 },
          forwardY: { value: 0 },
          forwardZ: { value: -1 },
          upX: { value: 0 },
          upY: { value: 1 },
          upZ: { value: 0 }
        };
      }
      resume() {
        return Promise.resolve();
      }
      createMediaStreamSource() {
        return { connect() {}, disconnect() {} };
      }
      createBiquadFilter() {
        return { type: 'lowpass', frequency: { value: 14500 }, Q: { value: 0.7 }, connect() {} };
      }
      createGain() {
        return { gain: { value: 1.0 }, connect() {}, disconnect() {} };
      }
      createAnalyser() {
        return {
          fftSize: 256,
          smoothingTimeConstant: 0.6,
          connect() {},
          getFloatTimeDomainData(buf) {
            buf.fill(0.05);
          }
        };
      }
      createPanner() {
        return {
          panningModel: 'HRTF',
          distanceModel: 'linear',
          positionX: { value: 0 },
          positionY: { value: 0 },
          positionZ: { value: 0 },
          connect() {}
        };
      }
    }

    dom.window.RTCPeerConnection = MockRTCPeerConnection;
    dom.window.AudioContext = MockAudioContext;
    const localMicTrack = {
      id: `local-mic-${name}`,
      kind: 'audio',
      enabled: true,
      readyState: 'live',
      muted: false,
      onended: null,
      stop() {
        this.readyState = 'ended';
      }
    };
    dom.window.navigator.mediaDevices = {
      getUserMedia: async () => ({
        getAudioTracks: () => [localMicTrack],
        getTracks: () => [localMicTrack]
      })
    };

    const config = (await lm('config.js')).namespace;
    const utils = (await lm('utils.js')).namespace;
    const netMod = (await lm('network.js')).namespace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(76, 16 / 9, 0.1, 120);
    const textures = utils.createPS2TextureLibrary();
    const game = {
      scene,
      camera,
      textures,
      state: 'PLAYING',
      modalOverlayOpen: false,
      settings: { ...config.DEFAULT_SETTINGS },
      cabin: {
        doors: [],
        windows: [],
        barricades: [],
        getLocationTag: (p) => (Math.abs(p.x) <= 6 && Math.abs(p.z) <= 5 ? 'CABIN' : 'FOREST'),
        syncBarricadeVisuals() {},
        setWindowOpen() {
          return { action: 'opened' };
        }
      },
      environment: { phase: 'NIGHT', phaseElapsed: 10, dayNumber: 1, skipToNight() {} },
      zombies: { zombies: [], totalKills: 0, updateSpitProjectiles() {} },
      loot: { pickups: [], containers: [] },
      combat: {},
      player: {
        position: new THREE.Vector3(0, 0, 0),
        yaw: 0,
        pitch: 0,
        currentHeight: 1.7,
        isDead: false,
        isDowned: false,
        isCrouching: false,
        isBleeding: false,
        flashlightOn: false,
        inventoryOpen: false,
        clearViewmodelState() {},
        requestLock() {},
        unlockPointer() {}
      },
      ui: { hideAllModals() {}, showGameplayHUD() {}, showToast() {}, showMainMenu() {} },
      quitToMenu() {}
    };

    const net = new netMod.NetworkManager(game);
    net.initSceneLightPool(scene);
    net.el.name.value = name;
    const entry = { net, game, dom, THREE };
    clients.push(entry);
    return entry;
  }

  const host = await spawnVoiceClient('Alfa');
  const guest = await spawnVoiceClient('Bravo');

  host.net.join('room:create');
  await until(() => Boolean(host.net.room), 'host room created');
  guest.net.el.code.value = host.net.room.code;
  guest.net.join('room:join');
  await until(() => guest.net.room && host.net.room.players.length === 2, 'guest joined');

  // Verifica que oferta/resposta/ICE WebRTC completaram automaticamente entre Alfa e Bravo!
  await until(() => {
    const hLink = host.net.voice.peerLinks.get(guest.net.id);
    const gLink = guest.net.voice.peerLinks.get(host.net.id);
    return (
      hLink?.pc?.remoteDescription &&
      gLink?.pc?.remoteDescription &&
      hLink?.gainNode &&
      gLink?.gainNode
    );
  }, 'WebRTC SDP + ICE + Spatial Audio graph established');

  // Bloqueio de segurança: sinalização para ID fora da sala deve ser rejeitada pelo servidor
  const rogueAck = await new Promise((resolve) => {
    host.net.socket.emit(
      'voice:signal',
      { targetId: 'nonexistent_peer_999', type: 'hello' },
      resolve
    );
  });
  assert.equal(rogueAck.ok, false, 'Servidor deve rejeitar voice:signal para alvos fora da sala');

  // Ativa microfone no Bravo e inicia partida para testar atenuação 3D em tempo real
  await guest.net.voice.toggleMicrophone();

  // REGRESSAO v1.6.1 (causa da voz assimetrica no co-op com 4 jogadores):
  // o lado que RESPONDE a oferta nao pode deixar a faixa local num transceiver orfao
  // (mid=null). Ela precisa ser anexada ao transceiver NEGOCIADO (mid=0) e a direcao
  // precisa deixar de ser recvonly, sob pena de jamais transmitir.
  const guestLink = guest.net.voice.peerLinks.get(host.net.id);
  assert.ok(guestLink, 'link WebRTC do host deve existir no guest');
  await until(() => {
    const tx = guestLink.pc.getTransceivers().find((t) => t.mid === '0');
    return Boolean(tx && tx.sender && tx.sender.track && tx.sender.track.id === 'local-mic-Bravo');
  }, 'microfone do guest anexado ao transceiver NEGOCIADO', 8000);
  const guestTx = guestLink.pc.getTransceivers().find((t) => t.mid === '0');
  assert.equal(
    guestLink.sender,
    guestTx.sender,
    'link.sender deve apontar para o sender do transceiver negociado'
  );
  await until(() => {
    const tx = guestLink.pc.getTransceivers().find((t) => t.mid === '0');
    return tx && (tx.currentDirection === 'sendonly' || tx.currentDirection === 'sendrecv');
  }, 'direcao negociada permite enviar (renegocia apos ligar o microfone)', 8000);
  assert.equal(
    guestLink.pc.getTransceivers().filter((t) => t.mid === null && !t.stopped).length,
    0,
    'nada de transceivers orfaos (mid null) segurando a faixa local'
  );
  assert.ok(
    /a=sendrecv/.test(guestLink.pc.localDescription?.sdp || ''),
    'renegociacao deve declarar sendrecv'
  );

  host.net.el.ready.click();
  guest.net.el.ready.click();
  await until(() => host.net.room.players.every((p) => p.ready), 'both ready');
  host.net.el.start.click();
  await until(() => host.net.room.phase === 'playing', 'match started');
  host.net.active = true;
  guest.net.active = true;

  // Bravo perto (2m): volume alto + farol de voz 3D visível acima do capacete!
  host.net.receivePlayer({
    id: guest.net.id,
    name: 'Bravo',
    x: 0,
    y: 0,
    z: -2.0,
    yaw: 0,
    pitch: 0
  });
  guest.net.voice.update(0.2);
  await until(
    () => host.net.voice.peerVoiceStates.get(guest.net.id)?.muted === false,
    'voice:state propagated to host'
  );
  host.net.update(0.2);

  const linkOnHost = host.net.voice.peerLinks.get(guest.net.id);
  const gainAt2m = linkOnHost.gainNode.gain.value;
  const guestPeerRig = host.net.peers.get(guest.net.id);
  assert.ok(gainAt2m > 0.9, `Ganho a 2m deve ser alto (~1.0), obtido ${gainAt2m}`);
  assert.equal(guestPeerRig.voiceBeacon.visible, true, 'Anel 3D de voz deve acender acima do aliado falando');

  // Bravo se afasta para 18m fora na floresta: ganho cai drasticamente e parede abafa!
  host.net.receivePlayer({
    id: guest.net.id,
    name: 'Bravo',
    x: 0,
    y: 0,
    z: -18.0,
    yaw: 0,
    pitch: 0
  });
  host.net.update(0.2);
  const gainAt18m = linkOnHost.gainNode.gain.value;
  assert.ok(gainAt18m < gainAt2m * 0.35, `Ganho a 18m (${gainAt18m}) deve ser bem menor que a 2m (${gainAt2m})`);

  // Bravo se afasta para 42m (>34m): fica 100% silencioso!
  host.net.receivePlayer({
    id: guest.net.id,
    name: 'Bravo',
    x: 0,
    y: 0,
    z: -42.0,
    yaw: 0,
    pitch: 0
  });
  host.net.update(0.2);
  assert.equal(linkOnHost.gainNode.gain.value, 0, 'Além de 34m a voz deve ficar em silêncio absoluto (0)');
  assert.equal(guestPeerRig.voiceBeacon.visible, false);

  // REGRESSAO v1.6.2: em salas cheias os candidatos ICE viajam em lote. Todos precisam
  // ser aplicados; antes o relay derrubava o excedente e alguns pares ficavam sem voz.
  const iceBefore = linkOnHost.pc.iceAdded.length;
  await host.net.voice.handleSignal({
    fromId: guest.net.id,
    type: 'ice',
    candidates: [
      { candidate: 'candidate:2 1 UDP 2122252543 10.0.0.2 50000 typ host', sdpMid: '0', sdpMLineIndex: 0 },
      { candidate: 'candidate:3 1 UDP 2122252543 10.0.0.3 50001 typ host', sdpMid: '0', sdpMLineIndex: 0 },
      { candidate: 'candidate:4 1 UDP 2122252543 10.0.0.4 50002 typ host', sdpMid: '0', sdpMLineIndex: 0 }
    ]
  });
  assert.equal(
    linkOnHost.pc.iceAdded.length,
    iceBefore + 3,
    'lote de candidatos ICE deve ser aplicado por inteiro (sem perder candidatos)'
  );

  // Cliente antigo (candidato unico) continua funcionando.
  await host.net.voice.handleSignal({
    fromId: guest.net.id,
    type: 'ice',
    candidate: { candidate: 'candidate:5 1 UDP 2122252543 10.0.0.5 50003 typ host', sdpMid: '0', sdpMLineIndex: 0 }
  });
  assert.equal(linkOnHost.pc.iceAdded.length, iceBefore + 4, 'candidato ICE unico legado deve ser aceito');

  // REGRESSAO v1.6.2: o watchdog calculava a idade da oferta com performance.now() e
  // comparava com carimbos de Date.now(). Por causa disso o reenvio de uma oferta
  // perdida NUNCA disparava e alguns pares ficavam sem voz para sempre.
  const voiceMgr = host.net.voice;
  const fakeLink = {
    pc: {
      connectionState: 'new',
      signalingState: 'have-local-offer',
      remoteDescription: null,
      localDescription: { type: 'offer', sdp: 'v=0\r\n' },
      getTransceivers: () => []
    },
    createdAt: Date.now() - 30000,
    lastOfferSentAt: Date.now() - 9000,
    offerResends: 0
  };
  const resent = [];
  const originalSendSignal = voiceMgr.sendSignal;
  voiceMgr.sendSignal = (peerId, msg) => { resent.push({ peerId, type: msg.type }); };
  voiceMgr.peerLinks.set('fake_stalled_peer', fakeLink);
  voiceMgr.lastWatchdogAt = 0;
  voiceMgr.runConnectionWatchdog(performance.now());
  voiceMgr.peerLinks.delete('fake_stalled_peer');
  voiceMgr.sendSignal = originalSendSignal;

  assert.equal(resent.length, 1, 'oferta enviada ha 9s sem resposta deve ser reenviada');
  assert.equal(resent[0].type, 'offer', 'o watchdog deve reenviar uma oferta');
  assert.equal(resent[0].peerId, 'fake_stalled_peer');
  assert.equal(fakeLink.offerResends, 1, 'o contador de reenvios deve ser incrementado');
  assert.ok(
    voiceMgr.diagnostics.some((d) => d.type === 'offer-resent'),
    'o reenvio deve ficar registrado no diagnostico de voz'
  );
});

test('v1.6.0 Pillar 3: 1st-person arm + equipped item never remain visible when quitting to Main Menu or Co-op Lobby', async () => {
  const { THREE, dom, loadMod } = await createBrowserEnv({ mobileUA: false });
  const config = (await loadMod('config.js')).namespace;
  const utils = (await loadMod('utils.js')).namespace;
  const playerMod = (await loadMod('player.js')).namespace;
  const netMod = (await loadMod('network.js')).namespace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, 16 / 9, 0.1, 120);
  scene.add(camera);
  const collision = new utils.CollisionSystem();
  const textures = utils.createPS2TextureLibrary();
  const settings = { ...config.DEFAULT_SETTINGS };
  const canvas = dom.window.document.getElementById('game-canvas');

  const pc = new playerMod.PlayerController(camera, scene, canvas, collision, settings, textures);
  pc.resetForNewRun();

  // Equipa machado e acende lanterna durante a partida
  pc.syncEquippedViewmodel('wood_axe');
  pc.setFlashlight(true);
  assert.ok(pc.holderGroup !== null, 'Braço + machado devem existir durante a partida');
  assert.equal(pc.viewmodelAnchor.visible, true, 'Viewmodel 1P visível durante PLAYING');

  // Simula sair da partida para o Menu Principal / Lobby Co-op
  pc.clearViewmodelState();
  assert.equal(pc.holderGroup, null, 'holderGroup (braço + item) deve ser removido ao sair da partida');
  assert.equal(pc.equippedItemId, null, 'equippedItemId deve ser limpo');
  assert.equal(pc.viewmodelAnchor.visible, false, 'viewmodelAnchor preso à câmera deve ficar oculto no menu/lobby');
  assert.equal(pc.leftHandGroup.visible, false, 'Mão esquerda deve ficar oculta no menu/lobby');
  assert.equal(pc.flashlight.intensity, 0, 'Lanterna não deve vazar luz na órbita do menu');

  // Re-equipa arma e abre o Lobby Co-op (network.open() fora de partida ativa)
  pc.resetForNewRun();
  pc.syncEquippedViewmodel('pistol_9mm');
  assert.equal(pc.viewmodelAnchor.visible, true);

  const fakeGame = {
    scene,
    camera,
    textures,
    state: 'MENU',
    settings,
    player: pc,
    ui: { hideAllModals() {}, showMainMenu() {}, showToast() {} },
    quitToMenu() {
      this.state = 'MENU';
      pc.clearViewmodelState();
    }
  };
  const net = new netMod.NetworkManager(fakeGame);
  net.open(); // Entra na tela de Lobby Multiplayer fora de partida

  assert.equal(
    pc.viewmodelAnchor.visible,
    false,
    'Abrir o Lobby Co-op nunca deve exibir o braço segurando item na câmera orbital'
  );
  assert.equal(pc.holderGroup, null);

  // Ao iniciar nova partida, resetForNewRun reabilita a visão em 1ª pessoa limpa
  pc.resetForNewRun();
  pc.syncEquippedViewmodel('hammer');
  assert.equal(pc.viewmodelAnchor.visible, true);
  assert.ok(pc.holderGroup !== null);

  dom.window.close();
});
