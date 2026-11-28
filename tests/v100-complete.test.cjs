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

async function loadGameModules() {
  const THREE = await import('three');
  const CANNON = await import('cannon-es');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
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
    localStorage: dom.window.localStorage,
    performance: { now: () => 1000 },
    console,
    Math,
    Date,
    Uint8Array,
    Uint8ClampedArray,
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

  function getMod(filePath) {
    const abs = path.resolve(filePath);
    if (!cache.has(abs)) {
      cache.set(
        abs,
        new vm.SourceTextModule(fs.readFileSync(abs, 'utf8'), { context, identifier: abs })
      );
    }
    return cache.get(abs);
  }

  async function importMod(relPath) {
    const mod = getMod(relPath);
    if (mod.status === 'unlinked') {
      await mod.link((spec, ref) => {
        if (spec === 'three') return threeMod;
        if (spec === 'cannon-es') return cannonMod;
        const cleanSpec = spec.split('?')[0];
        return getMod(path.resolve(path.dirname(ref.identifier), cleanSpec));
      });
    }
    if (mod.status === 'linked') await mod.evaluate();
    return mod.namespace;
  }

  return {
    THREE,
    dom,
    utils: await importMod('public/js/utils.js'),
    items: await importMod('public/js/items.js'),
    progression: await importMod('public/js/progression.js'),
    world: await importMod('public/js/world.js'),
    zombies: await importMod('public/js/zombies.js'),
    inventory: await importMod('public/js/inventory.js'),
    combat: await importMod('public/js/combat.js')
  };
}

test('v1.0.0: Operative Skins, Barbed Wire item/barricade thorns, and Attic Survivor NPC Sargento Elias', async (t) => {
  const { THREE, dom, utils, items, progression, world } = await loadGameModules();
  t.after(() => dom.window.close());

  // 1. Skins desbloqueaveis (§7.14)
  const prog = new progression.ProgressionSystem();
  assert.ok(progression.SKINS.DEFAULT && progression.SKINS.RANGER && progression.SKINS.SPEC_OPS && progression.SKINS.CRIMSON);
  assert.equal(prog.getSelectedSkin().id, 'DEFAULT');
  assert.equal(prog.selectSkin('RANGER'), false); // bloqueado no nivel 1
  prog.addXP(200); // sobe para nivel 2+
  assert.equal(prog.selectSkin('RANGER'), true);
  assert.equal(prog.getSelectedSkin().id, 'RANGER');

  const textures = utils.createPS2TextureLibrary();
  items.applyOperativeSkinToHands(textures, prog.getSelectedSkin());
  const handMesh = items.createFirstPersonHandMesh(textures);
  assert.equal(handMesh.children[0].material.color.getHex(), progression.SKINS.RANGER.sleeveHex);
  assert.equal(handMesh.children[1].material.color.getHex(), progression.SKINS.RANGER.gloveHex);

  // 2. Item Arame Farpado + malha 3D + icone
  assert.ok(items.ITEMS.barbed_wire);
  const wireMesh = items.createItemMesh3D('barbed_wire', textures);
  assert.ok(wireMesh.children.length >= 2);
  const icons = items.generateItemIcons();
  assert.ok(icons.barbed_wire);

  // 3. Barricada reforçada com Arame Farpado reflete dano de espinhos e reduz dano nas tabuas
  const scene = new THREE.Scene();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  assert.ok(cabin.survivorNpc, 'NPC Sargento Elias deve existir no sotao');
  assert.ok(cabin.interactables.some((it) => it.type === 'npc'));

  const barr = cabin.barricades[0];
  assert.equal(cabin.addBarbedWire(barr).ok, false); // exige ao menos 1 tabua
  cabin.addBarricadePlank(barr, 100);
  const wRes = cabin.addBarbedWire(barr);
  assert.equal(wRes.ok, true);
  assert.equal(barr.hasBarbedWire, true);
  assert.equal(barr.wireGroup.visible, true);

  const strike = cabin.damageBarricade(barr, 50);
  assert.equal(strike.hit, true);
  assert.ok(strike.thornsDamage > 0, 'Deve causar dano de espinhos ao zumbi atacante');
  assert.ok(barr.planks[0].hp > 55, 'Arame farpado deve reduzir o dano sofrido pela tabua');
});

test('v1.0.0: Light vs Charged Heavy Melee scaling and Zombie Window Climb animation', async (t) => {
  const { THREE, dom, utils, world, zombies, inventory, combat } = await loadGameModules();
  t.after(() => dom.window.close());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1.33, 0.05, 80);
  camera.position.set(0, 1.35, 8.0);
  camera.lookAt(0, 1.35, 5.0);
  camera.updateMatrixWorld();

  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  scene.updateMatrixWorld(true);
  const env = { phase: 'NIGHT', activeEvent: null, getCycleState: () => ({ isNight: true }) };
  const zm = new zombies.ZombieManager(scene, collision, cabin, env, textures, { gore: true });

  const inv = new inventory.InventorySystem();
  inv.addItem('machete', 1);
  inv.selectHotbar(0);

  const mockPlayer = {
    position: new THREE.Vector3(0, 0, 8.0),
    stamina: 100,
    adrenalineTimer: 0,
    isDead: false,
    isDowned: false,
    screenShake: 0,
    triggerSwing() {},
    playActionAnimation() {}
  };

  const cs = new combat.CombatSystem(scene, camera, mockPlayer, inv, zm, cabin, collision, textures, {
    gore: true,
    language: 'pt-BR'
  });

  const zLight = zm.spawnZombie('BRUTE', new THREE.Vector3(0, 0, 6.65));
  scene.updateMatrixWorld(true);
  const hpBeforeLight = zLight.hp;
  cs.performMeleeStrike(false);
  const lightDealt = hpBeforeLight - zLight.hp;
  assert.ok(lightDealt > 0, 'Golpe leve deve atingir o zumbi');

  cs.meleeCooldown = 0;
  mockPlayer.stamina = 100;
  const hpBeforeHeavy = zLight.hp;
  cs.performMeleeStrike(true);
  const heavyDealt = hpBeforeHeavy - zLight.hp;
  assert.ok(heavyDealt > lightDealt * 1.45, `Golpe pesado (${heavyDealt}) deve causar mais dano que o golpe leve (${lightDealt})`);

  // Escalada de janela aberta (§7.6)
  const groundWin = cabin.windows.find((w) => w.y < 2.2);
  cabin.setWindowOpen(groundWin, true);
  const ep = cabin.getCabinEntryPoints().find((e) => e.kind === 'window' && e.windowObj === groundWin);
  assert.ok(ep && ep.isPassable());

  const climber = zm.spawnZombie('WALKER', ep.outsidePos.clone());
  climber.state = 'CHASE';
  const insidePlayer = {
    position: new THREE.Vector3(0, 0, 0),
    currentHeight: 1.7,
    isDead: false,
    isCrouching: false,
    flashlightOn: true,
    takeDamage() {}
  };
  zm.chooseTargetPoint(climber, insidePlayer);
  assert.equal(climber.state, 'CLIMB_WINDOW');
  zm.update(0.44, insidePlayer, []);
  assert.ok(climber.position.y > 0.3, 'Zumbi escalando janela deve elevar-se sobre o peitoril');
  zm.update(0.60, insidePlayer, []);
  assert.equal(climber.state, 'CHASE');
});

test('v1.0.0: Co-op host settings, ally revive, friendly fire, ping, and barbed-wire/generator sync', async (t) => {
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  installRooms(io);
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${httpServer.address().port}`;

  const c1 = client(url, { forceNew: true, reconnection: false });
  const c2 = client(url, { forceNew: true, reconnection: false });
  t.after(async () => {
    c1.close();
    c2.close();
    await new Promise((r) => io.close(r));
  });

  const emitAck = (sock, ev, payload) => new Promise((res) => sock.emit(ev, payload, res));

  const created = await emitAck(c1, 'room:create', {
    name: 'HostAlpha',
    skin: 'SPEC_OPS',
    difficulty: 'SURVIVOR',
    friendlyFire: false,
    gore: true
  });
  assert.equal(created.ok, true);
  assert.equal(created.room.settings.difficulty, 'SURVIVOR');

  const joined = await emitAck(c2, 'room:join', {
    name: 'MedicBravo',
    code: created.room.code,
    skin: 'RANGER'
  });
  assert.equal(joined.ok, true);

  // Host altera dificuldade e ativa Fogo Amigo no lobby
  const cfgRes = await emitAck(c1, 'room:settings', {
    difficulty: 'NIGHTMARE',
    friendlyFire: true,
    gore: false
  });
  assert.equal(cfgRes.ok, true);
  assert.equal(cfgRes.settings.difficulty, 'NIGHTMARE');
  assert.equal(cfgRes.settings.friendlyFire, true);

  await emitAck(c1, 'room:ready', true);
  await emitAck(c2, 'room:ready', true);
  const started = await emitAck(c1, 'room:start', {});
  assert.equal(started.ok, true);

  // Ping / RTT
  const pingRes = await emitAck(c1, 'room:ping', { t0: 1234, lastRtt: 18 });
  assert.equal(pingRes.t0, 1234);

  // Fogo Amigo ativado entrega game:attack com source friendly_fire
  const ffAttackPromise = new Promise((res) => c2.once('game:attack', res));
  c1.emit('game:ff', { target: joined.id, damage: 15 });
  const ffHit = await ffAttackPromise;
  assert.equal(ffHit.source, 'friendly_fire');
  assert.equal(ffHit.damage, 15);

  // Jogador 2 fica abatido (downed) e Jogador 1 o reanima (game:revive -> game:revived + revives=1)
  c2.emit('game:move', { x: 1, y: 0, z: 2, yaw: 0, downed: true, dead: false });
  await new Promise((r) => setTimeout(r, 60));

  const revivedPromise = new Promise((res) => c2.once('game:revived', res));
  const revAck = await emitAck(c1, 'game:revive', { target: joined.id });
  assert.equal(revAck.ok, true);
  const revEvent = await revivedPromise;
  assert.equal(revEvent.by, 'HostAlpha');

  // Sincronizacao de barricada com arame farpado e gerador
  const objEvents = [];
  c2.on('game:object', (o) => objEvents.push(o));
  c1.emit('game:object', { type: 'barricade', index: 0, wired: true, hp: [100, 85] });
  c1.emit('game:object', { type: 'generator', index: 0, running: true, fuel: 78 });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(objEvents.length, 2);
  assert.equal(objEvents[0].wired, true);
  assert.equal(objEvents[1].type, 'generator');
  assert.equal(objEvents[1].fuel, 78);
});
