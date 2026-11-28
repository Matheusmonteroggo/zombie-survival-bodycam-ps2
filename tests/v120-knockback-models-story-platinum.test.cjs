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

async function loadV120Modules() {
  const THREE = await import('three');
  const CANNON = await import('cannon-es');
  const dom = new JSDOM(
    fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'),
    { url: 'http://localhost/' }
  );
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
    performance: { now: () => 1200 },
    console,
    Math,
    Date,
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
        return loadMod(spec);
      });
      await mod.evaluate();
    }
    return mod;
  }

  return {
    THREE,
    dom,
    context,
    utils: (await loadMod('utils.js')).namespace,
    world: (await loadMod('world.js')).namespace,
    env: (await loadMod('environment.js')).namespace,
    zombies: (await loadMod('zombies.js')).namespace,
    combat: (await loadMod('combat.js')).namespace,
    inventory: (await loadMod('inventory.js')).namespace,
    progression: (await loadMod('progression.js')).namespace,
    network: (await loadMod('network.js')).namespace,
    audio: (await loadMod('audio.js')).namespace
  };
}

test('v1.2.0 Pillar 1: Zombies never backward-teleport on single hit, 8-pellet shotgun blast, or lethal ragdoll transition', async () => {
  const { THREE, utils, world, zombies, combat, inventory } = await loadV120Modules();
  const scene = new THREE.Scene();
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  const envState = { phase: 'NIGHT', phaseElapsed: 15, dayNumber: 1 };
  const zm = new zombies.ZombieManager(scene, collision, cabin, envState, textures, { gore: true });

  const camera = new THREE.PerspectiveCamera(75, 1.6, 0.1, 100);
  const player = {
    position: new THREE.Vector3(0, 0, 12),
    isDead: false,
    currentHeight: 1.7,
    stamina: 100,
    adrenalineTimer: 0,
    playActionAnimation() {},
    triggerSwing() {}
  };
  const inv = new inventory.InventorySystem();
  const cs = new combat.CombatSystem(scene, camera, player, inv, zm, cabin, collision, textures, { gore: true });
  zm.onZombieKilled = (z, info) => cs.handleZombieKilled(z, info);

  // 1. Golpe pesado nao-letal: zero deslocamento instantaneo no frame 0, deslocamento suave integrado por dt
  const z1 = zm.spawnZombie('WALKER', new THREE.Vector3(0, 0, 8.0));
  const startZ = z1.position.z;
  zm.damageZombie(z1.id, 18, {
    hitZone: 'body',
    knockDir: new THREE.Vector3(0, 0, -1),
    knockForce: 1.7,
    staggerSec: 0.4
  });
  assert.equal(z1.position.z, startZ, 'Zero instant position snap on the hit frame');
  assert.ok(z1.knockVelZ < -1.0, 'Smooth knockback velocity registered');

  zm.update(0.016, player, []);
  const delta1Frame = Math.abs(z1.position.z - startZ);
  assert.ok(delta1Frame > 0.01 && delta1Frame < 0.08, `Single 60fps frame moves smoothly (${delta1Frame.toFixed(4)}m)`);

  // 2. Escopeta (8 balins simultaneos): velocidade limitada sem empilhar teleporte de 3+ metros
  const z2 = zm.spawnZombie('BRUTE', new THREE.Vector3(3, 0, 8.0));
  for (let p = 0; p < 8; p++) {
    zm.damageZombie(z2.id, 12, {
      hitZone: 'body',
      knockDir: new THREE.Vector3(0, 0, -1),
      knockForce: 0.55
    });
  }
  assert.equal(z2.position.z, 8.0, 'Zero instant snap across 8 simultaneous shotgun pellets');
  assert.ok(Math.hypot(z2.knockVelX, z2.knockVelZ) <= 3.5, 'Multi-pellet knockback speed is safely clamped');

  // 3. Golpe letal: o cadaver/ragdoll nasce exatamente onde o zumbi estava e nao ejeta em alta velocidade
  const z3 = zm.spawnZombie('WALKER', new THREE.Vector3(-3, 0, 8.0));
  zm.damageZombie(z3.id, 999, {
    hitZone: 'head',
    heavyHeadshot: true,
    knockDir: new THREE.Vector3(0, 0, -1),
    knockForce: 1.5
  });
  assert.equal(cs.corpses.length, 1);
  const corpse = cs.corpses[0];
  assert.equal(corpse.root.position.z, 8.0, 'Corpse root starts at exact pre-death coordinate');
  cs.updateCorpses(1 / 60);
  for (const node of corpse.physics.nodes) {
    const v = node.body.velocity;
    assert.ok(Math.hypot(v.x, v.y, v.z) <= 5.61, 'Ragdoll rigid-body speed is clamped against depenetration spikes');
  }
});

test('v1.2.0 Pillar 2: Upgraded sculpted articulated 3D models for Sargento Elias NPC and Co-op Operatives', async () => {
  const { THREE, utils, world, progression, network } = await loadV120Modules();
  const scene = new THREE.Scene();
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);

  // Sargento Elias articulado no sotao
  const npc = cabin.survivorNpc;
  assert.ok(npc && npc.torso.isGroup && npc.head.isGroup && npc.rifleGroup.isGroup, 'Elias uses articulated Three.Groups');
  assert.ok(npc.head.children.length >= 10, 'Elias head has skull, jaw/beard, nose, eyes, bandage, and beret');
  assert.ok(npc.rifleGroup.children.length >= 6 && npc.muzzleFlashMesh, 'Elias rifle has stock, receiver, barrel, scope, and muzzle flash');
  assert.ok(npc.sideCrate, 'Elias has side crate ready for the timed Torn Field Book');

  npc.muzzleTimer = 0.08;
  cabin.update(0.02, true, 0);
  assert.equal(npc.muzzleFlashMesh.visible, true, 'Elias 3D muzzle flash lights up when firing overwatch');

  // Co-op Operative 3D Avatar articulado
  const fakeGame = {
    scene,
    textures,
    state: 'PLAYING',
    settings: { difficulty: 'SURVIVOR', gore: true },
    ui: { hideAllModals() {}, showToast() {}, showMainMenu() {} },
    player: { keys: new Set(), position: new THREE.Vector3(), unlockPointer() {}, requestLock() {} }
  };
  const net = new network.NetworkManager(fakeGame);
  const rig = net.createPeerAvatarRig('peer_test_1', progression.SKINS.PLATINUM_GHOST);
  assert.ok(rig.bodyRig && rig.torsoPivot && rig.head && rig.leftKnee && rig.rightKnee && rig.leftElbow && rig.rightElbow);
  assert.ok(rig.torsoPivot.children.length >= 10, 'Peer torso includes plate carrier, pouches, AXON bodycam + REC LED, torch, backpack, and antenna');
  assert.ok(rig.hitMeshes.length >= 6, 'Friendly-fire hitboxes cover head, helmet, torso, pelvis, and thighs');

  // Testa pose agachada articulada (sem achatar root.scale.y!)
  net.active = true;
  net.room = { code: 'TST120', hostId: 'me', players: [{ id: 'peer_2', name: 'Bravo', connected: true }] };
  net.id = 'me';
  net.receivePlayer({
    id: 'peer_2',
    name: 'Bravo',
    skin: 'PLATINUM_GHOST',
    item: 'shotgun_12g',
    x: 2,
    y: 0,
    z: 4,
    yaw: 0.5,
    pitch: -0.2,
    moving: true,
    sprinting: false,
    crouching: true,
    downed: false,
    dead: false,
    flashlight: true
  });
  const peer = net.peers.get('peer_2');
  assert.equal(peer.root.scale.y, 1, 'Crouching peer never squashes root.scale.y');
  for (let i = 0; i < 15; i++) net.animatePeers(0.03);
  assert.ok(peer.leftKnee.rotation.x < -0.8 && peer.bodyRig.position.y < -0.2, 'Crouching peer bends knees backward and lowers hips naturally');
});

test('v1.2.0 Pillar 3 & 4: Timed Torn Book beside Elias, 6-piece Story Puzzle reconstruction, Co-op sync, and Platinum Trophy (100%)', async () => {
  const { THREE, utils, world, env, progression } = await loadV120Modules();
  const scene = new THREE.Scene();
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  const rng = new utils.SeededRNG('V120-SEED');
  const forest = new env.ForestEnvironment(scene, collision, textures, rng, {
    treeCount: 40,
    grassCount: 40,
    drawDistance: 90,
    shadows: false
  });
  cabin.placeOutdoorLoreNotes(forest);

  // No inicio da partida (t=0), o Caderno Rasgado ainda NAO apareceu ao lado do Sargento Elias!
  assert.equal(cabin.eliasBookObj, null, 'Elias Torn Book does not exist at t=0');
  assert.equal(cabin.survivorNpc.bookSpawned, false);
  assert.equal(progression.STORY_META.eliasBookSpawnSec, 120);

  // Apos alguns minutos (ou gatilho de spawn), o livro surge fisicamente ao lado de Elias e entra nos interactables
  const book = cabin.spawnEliasTornBook();
  assert.ok(book && book.isBook && cabin.survivorNpc.bookSpawned === true);
  const distToElias = book.group.position.distanceTo(new THREE.Vector3(-1.08, 3.268, 3.45));
  assert.ok(distToElias < 0.75, `Torn Book spawns right beside Sgt. Elias (${distToElias.toFixed(2)}m)`);
  assert.ok(
    cabin.interactables.some((it) => it.type === 'story_fragment' && it.fragmentId === 'frag_elias_book' && it.isBook),
    'Torn Book is raycast-interactable'
  );

  // Progressao do Quebra-Cabeca da Historia + Cifra 49-17-82 + Platina 100%
  const prog = new progression.ProgressionSystem();
  assert.equal(prog.getReconstructedCipher(), '__-__-__');
  assert.equal(prog.unlockAchievement('platinum_trophy'), false, 'Platinum cannot be forced before all 12 core achievements');
  assert.equal(progression.SKINS.PLATINUM_GHOST.isUnlocked(prog.data), false);

  prog.collectStoryFragment('frag_elias_book');
  assert.equal(prog.getReconstructedCipher(), '49-__-__');
  assert.ok(prog.data.achievements.includes('elias_ally'), 'Reading Elias Torn Book unlocks elias_ally');

  prog.collectStoryFragment('frag_basement_ledger');
  assert.equal(prog.getReconstructedCipher(), '49-17-__');

  for (const f of progression.STORY_FRAGMENTS) {
    prog.collectStoryFragment(f.id);
  }
  assert.equal(prog.getReconstructedCipher(), '49-17-82');
  assert.ok(prog.data.achievements.includes('puzzle_solver'), 'All 6 torn pages unlock puzzle_solver');
  assert.equal(prog.canCompleteStory(), true);

  assert.equal(prog.completeStory(), true);
  assert.equal(prog.data.storyCompleted, true);
  assert.ok(prog.data.achievements.includes('story_completed'), 'Transmitting code on radio beats the story');

  // Completa as demais conquistas de gameplay (diarios, combate, barricadas, gerador, radio, chefe, perks, alvorada pesadelo)
  prog.recordKill('BRUTE'); // first_blood + brute_slayer
  for (let i = 0; i < 10; i++) prog.recordPlankBuilt(); // carpenter
  prog.unlockAchievement('power_restored');
  prog.unlockAchievement('air_drop');
  for (const n of progression.LORE_NOTES) prog.collectNote(n.id); // historian
  prog.recordDawnSurvived(); // dawn_survivor
  prog.addXP(600);
  prog.upgradePerk('vitality');
  prog.upgradePerk('gunslinger'); // perk_master

  assert.equal(prog.isPlatinumUnlocked(), false, '11/12 core achievements: Platinum still waiting for final achievement');

  let platinumFired = false;
  prog.onPlatinum = () => {
    platinumFired = true;
  };
  prog.unlockAchievement('nightmare_dawn'); // 12/12!

  assert.equal(platinumFired, true, 'Unlocking the 12th core achievement automatically triggers Platinum!');
  assert.equal(prog.isPlatinumUnlocked(), true);
  assert.equal(prog.getCompletionSummary().percent, 100);
  assert.equal(progression.SKINS.PLATINUM_GHOST.isUnlocked(prog.data), true, 'Platinum Ghost skin unlocked at 100%');

  // Verifica replicacao Co-op no servidor (bookSpawned + PLATINUM_GHOST + story_clear)
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  installRooms(io);
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const port = httpServer.address().port;
  const cHost = client(`http://127.0.0.1:${port}`, { forceNew: true });
  const cGuest = client(`http://127.0.0.1:${port}`, { forceNew: true });

  try {
    const createRes = await new Promise((r) => cHost.emit('room:create', { name: 'Host' }, r));
    await new Promise((r) => cGuest.emit('room:join', { code: createRes.room.code, name: 'Guest' }, r));
    await new Promise((r) => cHost.emit('room:ready', true, r));
    await new Promise((r) => cGuest.emit('room:ready', true, r));
    await new Promise((r) => cHost.emit('room:start', {}, r));

    const npcEventPromise = new Promise((r) => cGuest.on('game:object', (d) => d.type === 'npc' && r(d)));
    cHost.emit('game:object', { type: 'npc', index: 0, lastGiftDay: 1, tradesDone: 1, bookSpawned: true });
    const npcSynced = await npcEventPromise;
    assert.equal(npcSynced.bookSpawned, true, 'Server replicates Elias Torn Book spawn to Co-op peers');

    const movePromise = new Promise((r) => cGuest.on('game:move', r));
    cHost.emit('game:move', { x: 1, y: 0, z: 2, yaw: 0, skin: 'PLATINUM_GHOST' });
    const moveSynced = await movePromise;
    assert.equal(moveSynced.skin, 'PLATINUM_GHOST', 'Server accepts and replicates PLATINUM_GHOST operative skin');
  } finally {
    cHost.close();
    cGuest.close();
    io.close();
    httpServer.close();
  }
});

test('Attic Staircase has wide base foyer (~1.93m) and zombies (Walker, Runner, Crawler, Brute) climb up to attack in attic and descend back down', async () => {
  const { THREE, world, zombies, utils } = await loadV120Modules();
  const scene = new THREE.Scene();
  const collision = new utils.CollisionSystem();
  const textures = utils.createPS2TextureLibrary();
  const cabin = new world.CabinWorld(scene, collision, textures);

  // 1. Verifica espaco amplo na base da escada (antes era apenas ~0.62m ate a parede sul Z=4.88; agora ~1.93m!)
  const nav = cabin.atticStairNav;
  assert.ok(nav, 'Cabin exposes atticStairNav geometry');
  const clearApproachDepth = 4.88 - nav.bottomZ;
  const clearStairWidth = nav.maxX - nav.minX;
  assert.ok(clearApproachDepth >= 1.85, `Wide landing space in front of attic stairs (${clearApproachDepth.toFixed(2)}m >= 1.85m)`);
  assert.ok(clearStairWidth >= 1.35, `Wide attic stair channel (${clearStairWidth.toFixed(2)}m >= 1.35m)`);

  const envStub = {
    phase: 'NIGHT',
    phaseElapsed: 15,
    dayNumber: 1,
    activeEvent: 'NONE',
    getTerrainHeight: () => 0
  };
  const zm = new zombies.ZombieManager(scene, collision, cabin, envStub, textures, { gore: true });

  // Spawna 4 classes distintas (incluindo BRUTE gigante e CRAWLER) em cantos diferentes do terreo
  const zWalker = zm.spawnZombie('WALKER', new THREE.Vector3(-3.8, 0, 3.8), { forceChase: true });
  const zRunner = zm.spawnZombie('RUNNER', new THREE.Vector3(0.1, 0, -0.6), { forceChase: true });
  const zCrawler = zm.spawnZombie('CRAWLER', new THREE.Vector3(3.4, 0, 3.9), { forceChase: true });
  const zBrute = zm.spawnZombie('BRUTE', new THREE.Vector3(-0.2, 0, 4.1), { forceChase: true });

  let atticHits = 0;
  const playerInAttic = {
    position: new THREE.Vector3(-1.35, 3.0, 2.45),
    isDead: false,
    isBleeding: false,
    flashlightOn: true,
    isCrouching: false,
    currentHeight: 1.72,
    takeDamage: () => {
      atticHits += 1;
    }
  };

  // Simula 14 segundos em 60 FPS com o jogador no sotao
  const dt = 1 / 60;
  for (let step = 0; step < 14 * 60; step++) {
    zm.update(dt, playerInAttic, []);
  }

  for (const z of [zWalker, zRunner, zCrawler, zBrute]) {
    assert.ok(
      z.position.y >= 2.85,
      `${z.classKey} climbed all the way up the attic stairs (final y=${z.position.y.toFixed(2)}, pos=${z.position.x.toFixed(2)},${z.position.z.toFixed(2)})`
    );
  }
  assert.ok(atticHits >= 3, `Zombies reached and attacked player inside attic (hits=${atticHits})`);

  // Agora o jogador corre de volta para o terreo: os zumbis devem contornar o guarda-corpo e descer a escada!
  let groundHits = 0;
  const playerDownstairs = {
    ...playerInAttic,
    position: new THREE.Vector3(-2.1, 0.0, 3.85),
    takeDamage: () => {
      groundHits += 1;
    }
  };
  for (let step = 0; step < 14 * 60; step++) {
    zm.update(dt, playerDownstairs, []);
  }

  assert.ok(
    zRunner.position.y <= 0.15 && zWalker.position.y <= 0.15,
    `Runner (${zRunner.position.y.toFixed(2)}) & Walker (${zWalker.position.y.toFixed(2)}) climbed back down to ground floor`
  );
  assert.ok(groundHits >= 1, `Zombies resumed attacking player on ground floor after descending (hits=${groundHits})`);
});

