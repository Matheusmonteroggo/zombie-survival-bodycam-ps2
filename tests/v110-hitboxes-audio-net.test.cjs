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
    performance: { now: () => 1000 },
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

  const utils = (await loadMod('utils.js')).namespace;
  const world = (await loadMod('world.js')).namespace;
  const env = (await loadMod('environment.js')).namespace;
  const loot = (await loadMod('loot.js')).namespace;
  const audio = (await loadMod('audio.js')).namespace;
  const zombies = (await loadMod('zombies.js')).namespace;
  const network = (await loadMod('network.js')).namespace;
  const config = (await loadMod('config.js')).namespace;
  return { THREE, context, dom, utils, world, env, loot, audio, zombies, network, config };
}

test('v1.1.0 Pillar 1: OBB collision, dynamic window/door hitboxes, cabin structural colliders, POI/log/container/airdrop hitboxes & occluders', async () => {
  const { THREE, utils, world, env, loot, config } = await loadGameModules();
  const scene = new THREE.Scene();
  const rng = new utils.SeededRNG('V110-HITBOX-SEED');
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();

  const cabin = new world.CabinWorld(scene, collision, textures);
  const forest = new env.ForestEnvironment(scene, collision, textures, rng, {
    treeCount: 180,
    grassCount: 400,
    drawDistance: 120,
    shadows: false,
    renderScale: 1
  });
  const lootMgr = new loot.LootManager(scene, textures, rng, forest, collision);

  // 1. Structural Cabin Colliders (attic eaves/gables, stairwell guard, stair rails, furniture, windows, doors, generator)
  const boxTags = new Set(collision.boxes.map((b) => b.tag));
  for (const requiredTag of [
    'attic-eave',
    'attic-wall',
    'attic-gable',
    'basement-stair-guard',
    'attic-stair-rail-l-low',
    'attic-stair-rail-r-high',
    'fireplace',
    'chimney-attic',
    'living-table',
    'bedroom-bed',
    'bathroom-sink',
    `window-upper-${cabin.windows[0].id}`,
    `window-${cabin.windows[0].id}`
  ]) {
    assert.ok(boxTags.has(requiredTag), `Missing structural collider tag: ${requiredTag}`);
  }

  // Physical probe on outdoor diesel generator — must push player out!
  const genPos = cabin.generator.worldPos;
  const genProbe = { x: genPos.x, z: genPos.z };
  collision.resolveHorizontal(genProbe, 0.34, 0, 1.7);
  assert.ok(
    Math.hypot(genProbe.x - genPos.x, genProbe.z - genPos.z) > 0.15,
    'Diesel generator collider must physically block player'
  );

  // 2. Dynamic Window Colliders:
  const frontWin = cabin.windows[0];
  assert.equal(frontWin.isOpen, false);
  const standAttemptClosed = { x: frontWin.x, z: frontWin.z };
  collision.resolveHorizontal(standAttemptClosed, 0.34, 0, 1.7);
  assert.ok(
    Math.hypot(standAttemptClosed.x - frontWin.x, standAttemptClosed.z - frontWin.z) > 0.05,
    'Closed window must block standing player'
  );

  // Player standing on window sill (footY = frontWin.y - frontWin.h*0.5 + 0.05) crouching into closed window: blocked!
  const sillFootY = frontWin.y - frontWin.h * 0.5 + 0.02;
  const crouchAttemptClosed = { x: frontWin.x, z: frontWin.z };
  collision.resolveHorizontal(crouchAttemptClosed, 0.28, sillFootY, 0.72);
  assert.ok(
    Math.hypot(crouchAttemptClosed.x - frontWin.x, crouchAttemptClosed.z - frontWin.z) > 0.05,
    'Closed window lower sash must block crouching through opening'
  );

  // Open window: upper sash still blocks standing height on sill, while crouched height passes cleanly!
  cabin.setWindowOpen(frontWin, true);
  assert.equal(frontWin.colliderBox.active, false);
  assert.equal(frontWin.upperSashCollider.active, true);

  const standAttemptOpen = { x: frontWin.x, z: frontWin.z };
  collision.resolveHorizontal(standAttemptOpen, 0.28, sillFootY, 1.25);
  assert.ok(
    Math.hypot(standAttemptOpen.x - frontWin.x, standAttemptOpen.z - frontWin.z) > 0.05,
    'Upper fixed window sash must block tall posture'
  );

  const crouchAttemptOpen = { x: frontWin.x, z: frontWin.z };
  collision.resolveHorizontal(crouchAttemptOpen, 0.28, sillFootY, 0.55);
  assert.equal(crouchAttemptOpen.z, frontWin.z, 'Open unbarricaded window lower opening is clear');

  // Barricading an open window reactivates lower collider and blocks crouching!
  cabin.addBarricadePlank(frontWin.barricade);
  assert.equal(frontWin.colliderBox.active, true);
  const crouchAttemptBarricaded = { x: frontWin.x, z: frontWin.z };
  collision.resolveHorizontal(crouchAttemptBarricaded, 0.28, sillFootY, 0.55);
  assert.ok(
    Math.hypot(crouchAttemptBarricaded.x - frontWin.x, crouchAttemptBarricaded.z - frontWin.z) > 0.05,
    'Barricaded window must block crouching player'
  );

  // 3. Dynamic Oriented Door Leaf Collider (OBB):
  const frontDoor = cabin.doors[0];
  const doorMidX = frontDoor.hingeX + frontDoor.width * 0.5;
  const doorMidZ = frontDoor.hingeZ;
  assert.equal(frontDoor.isOpen, false);
  const doorClosedProbe = { x: doorMidX, z: doorMidZ };
  collision.resolveHorizontal(doorClosedProbe, 0.28, 0, 1.7);
  assert.notEqual(doorClosedProbe.z, doorMidZ, 'Closed front door OBB must block doorway');

  cabin.toggleDoor(frontDoor);
  frontDoor.currentAngle = frontDoor.openAngle;
  cabin.updateDoorCollider(frontDoor);
  const doorOpenWalkway = { x: doorMidX, z: doorMidZ };
  collision.resolveHorizontal(doorOpenWalkway, 0.24, 0, 1.7);
  assert.equal(doorOpenWalkway.z, doorMidZ, 'Open front door clears doorway center');

  // 4. Forest POI OBBs, 42 fallen logs, 8 loot containers, and Military Supply Drop crate collider + occluders
  const obbTags = new Set(collision.obbs.map((o) => o.tag));
  assert.ok(obbTags.has('poi-car'), 'Abandoned car must use rotated OBB');
  assert.ok(obbTags.has('poi-tent'), 'Torn camp tent must use rotated OBB');
  assert.ok(obbTags.has('fallen-log'), 'Fallen forest logs must use rotated OBBs');
  assert.equal(
    collision.obbs.filter((o) => o.tag === 'fallen-log').length,
    42,
    'All 42 fallen logs must have OBB colliders'
  );
  const containerColliderCount =
    collision.boxes.filter((b) => String(b.tag).startsWith('container-')).length +
    collision.obbs.filter((o) => String(o.tag).startsWith('container-')).length;
  assert.equal(
    containerColliderCount,
    lootMgr.containers.length,
    'Every searchable world loot container (AABB or rotated OBB) must have a collider'
  );
  assert.ok(forest.occluders.length >= 10, 'Forest POIs must expose raycast occluders');
  assert.ok(lootMgr.occluders.length >= 8, 'Loot containers must expose raycast occluders');

  // Supply Drop default coordinates + landing collider activation
  const drop = lootMgr.spawnSupplyDrop();
  assert.ok(drop && Number.isFinite(drop.x) && Number.isFinite(drop.z));
  assert.equal(drop.colliderBox.active, false, 'Falling supply drop collider starts inactive');
  lootMgr.update(8.0); // Advance until parachute lands
  assert.equal(drop.landed, true);
  assert.equal(drop.colliderBox.active, true, 'Landed supply drop crate activates solid collider');
});

test('v1.1.0 Pillar 2: GameAudio continuous 5-layer ambient soundscape, 3D spatial emitters, and 38+ procedural SFX recipes', async () => {
  const { THREE, context, audio } = await loadGameModules();
  let startedNodes = 0;
  let pannersCreated = 0;

  const makeParam = (init = 0) => ({
    value: init,
    setValueAtTime(v) {
      this.value = v;
    },
    setTargetAtTime(v) {
      this.value = v;
    },
    exponentialRampToValueAtTime(v) {
      this.value = v;
    },
    linearRampToValueAtTime(v) {
      this.value = v;
    }
  });
  const makeNode = () => ({
    gain: makeParam(1),
    frequency: makeParam(440),
    Q: makeParam(1),
    playbackRate: makeParam(1),
    threshold: makeParam(-7),
    knee: makeParam(12),
    ratio: makeParam(6),
    attack: makeParam(0.003),
    release: makeParam(0.16),
    positionX: makeParam(0),
    positionY: makeParam(0),
    positionZ: makeParam(0),
    connect(dest) {
      return dest;
    },
    start() {
      startedNodes++;
    },
    stop() {}
  });

  class FullFakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 1.0;
      this.sampleRate = 8000;
      this.destination = makeNode();
      this.listener = {
        positionX: makeParam(0),
        positionY: makeParam(0),
        positionZ: makeParam(0),
        forwardX: makeParam(0),
        forwardY: makeParam(0),
        forwardZ: makeParam(-1),
        upX: makeParam(0),
        upY: makeParam(1),
        upZ: makeParam(0)
      };
    }
    createGain() {
      return makeNode();
    }
    createDynamicsCompressor() {
      return makeNode();
    }
    createBufferSource() {
      return makeNode();
    }
    createBiquadFilter() {
      return makeNode();
    }
    createOscillator() {
      return makeNode();
    }
    createPanner() {
      pannersCreated++;
      return makeNode();
    }
    createBuffer(_ch, len) {
      return { getChannelData: () => new Float32Array(len) };
    }
    async resume() {
      this.state = 'running';
    }
  }

  context.window.AudioContext = FullFakeAudioContext;
  const gameAudio = new audio.GameAudio({
    masterVolume: 0.85,
    sfxVolume: 0.9,
    ambientVolume: 0.95
  });

  await gameAudio.unlock();
  gameAudio.setPlaying(true);

  assert.ok(gameAudio.ambient, 'Continuous ambient layers must be created on unlock');
  assert.ok(gameAudio.ambient.wind && gameAudio.ambient.canopy && gameAudio.ambient.droneGain);
  assert.ok(
    gameAudio.ambient.fire && gameAudio.ambient.genGain,
    '3D fireplace and generator loops must exist'
  );
  assert.ok(pannersCreated >= 2, '3D spatial panners created for cabin fireplace and diesel generator');

  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 1.6, 0);

  // Outdoor storm + Blood Moon vs Indoor cabin dampening + Generator running
  gameAudio.update(0.5, cam, [], true, 0.25, true, {
    isBloodMoon: true,
    locationTag: 'FOREST',
    generatorRunning: true,
    staminaRatio: 0.15
  });
  const outdoorWind = gameAudio.ambient.wind.gain.gain.value;
  assert.ok(gameAudio.ambient.genGain.gain.value > 0.1, 'Running generator hum ramps up');

  gameAudio.update(0.5, cam, [], true, 0.9, false, {
    isBloodMoon: false,
    locationTag: 'BASEMENT',
    generatorRunning: false,
    staminaRatio: 1.0
  });
  const basementWind = gameAudio.ambient.wind.gain.gain.value;
  assert.ok(basementWind < outdoorWind, 'Basement dampens outdoor wind volume');

  // Fire every single procedural SFX recipe (38+ sounds) to guarantee zero runtime errors
  const pos3d = new THREE.Vector3(3, 1, -2);
  const allSfx = [
    ['gunshot', pos3d],
    ['smg', pos3d],
    ['shotgun', pos3d],
    ['rifle', pos3d],
    ['reload', null],
    ['dry', null],
    ['melee', null, 'blade'],
    ['melee', null, 'heavy'],
    ['melee', null, 'blunt'],
    ['shove', null],
    ['impact', pos3d],
    ['flesh', pos3d],
    ['headshot', pos3d],
    ['explosion', pos3d],
    ['molotov_break', pos3d],
    ['trap_arm', pos3d],
    ['trap_snap', pos3d],
    ['footstep', null, { surface: 'wood', sprint: false, crouch: false }],
    ['footstep', null, { surface: 'stone', sprint: true, crouch: false }],
    ['footstep', null, { surface: 'grass', sprint: false, crouch: true }],
    ['jump', null],
    ['land', null, 1.4],
    ['equip', null],
    ['flashlight', null],
    ['nightvision', null, true],
    ['pickup', null],
    ['drop', null],
    ['rummage', pos3d],
    ['consume', null, 'water'],
    ['consume', null, 'bandage'],
    ['consume', null, 'canned_food'],
    ['door', pos3d],
    ['latch', pos3d],
    ['switch', pos3d],
    ['window', pos3d],
    ['glass_break', pos3d],
    ['hammer', pos3d],
    ['pry', pos3d],
    ['wire', pos3d],
    ['wood_hit', pos3d],
    ['wood_break', pos3d],
    ['generator', pos3d],
    ['radio', pos3d],
    ['thunder', null],
    ['wave_horn', null],
    ['dawn_chime', null],
    ['levelup', null],
    ['ui', null],
    ['hurt', null],
    ['scream', pos3d],
    ['acid_spit', pos3d],
    ['acid_hit', pos3d],
    ['zombie_attack', pos3d],
    ['brute_step', pos3d],
    ['groan', pos3d],
    ['bird', pos3d],
    ['cricket', pos3d],
    ['owl', pos3d],
    ['twig_snap', pos3d],
    ['wood_creak', pos3d],
    ['fire_pop', pos3d],
    ['heartbeat', null],
    ['breath', null]
  ];

  const beforeCount = startedNodes;
  for (const [kind, p, detail] of allSfx) {
    gameAudio.sound(kind, p, detail);
  }
  assert.ok(startedNodes > beforeCount + 90, 'All 38+ procedural SFX recipes synthesize audio nodes cleanly');
});

test('v1.1.0 Pillar 3: Complete server multiplayer replication (drops, traps, airdrops, lamps, radio, NPC, 3D held weapons/FX, and full rejoin snapshot)', async (t) => {
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  installRooms(io);
  await new Promise((res) => httpServer.listen(0, '127.0.0.1', res));
  const port = httpServer.address().port;
  const url = `http://127.0.0.1:${port}`;

  const sockets = [];
  const connectClient = () => {
    const s = client(url, { transports: ['websocket'], forceNew: true });
    sockets.push(s);
    return s;
  };
  t.after(async () => {
    for (const s of sockets) s.disconnect();
    await new Promise((res) => io.close(res));
    httpServer.close();
  });

  const emitAck = (sock, ev, payload) =>
    new Promise((resolve) => sock.emit(ev, payload, resolve));
  const onceEvent = (sock, ev) =>
    new Promise((resolve) => sock.once(ev, resolve));

  const host = connectClient();
  const peerB = connectClient();
  const peerC = connectClient();

  const created = await emitAck(host, 'room:create', {
    name: 'HostAlpha',
    skin: 'SPEC_OPS',
    difficulty: 'NIGHTMARE',
    friendlyFire: true,
    gore: true
  });
  assert.equal(created.ok, true);
  const code = created.room.code;

  const joinedB = await emitAck(peerB, 'room:join', { code, name: 'Bravo', skin: 'RANGER' });
  const joinedC = await emitAck(peerC, 'room:join', { code, name: 'Charlie', skin: 'CRIMSON' });
  assert.equal(joinedB.ok, true);
  assert.equal(joinedC.ok, true);

  await emitAck(host, 'room:ready', true);
  await emitAck(peerB, 'room:ready', true);
  await emitAck(peerC, 'room:ready', true);
  const started = await emitAck(host, 'room:start', {});
  assert.equal(started.ok, true);

  // 1. Move replication with 3D held weapon, pitch, moving & sprinting
  const movePromise = onceEvent(host, 'game:move');
  peerB.emit('game:move', {
    x: 2.5,
    y: 0,
    z: -1.4,
    yaw: 1.2,
    pitch: -0.35,
    item: 'shotgun_12g',
    moving: true,
    sprinting: true,
    skin: 'RANGER',
    kills: 4,
    dead: false,
    downed: false,
    crouching: false,
    bleeding: false,
    flashlight: true
  });
  const relayedMove = await movePromise;
  assert.equal(relayedMove.item, 'shotgun_12g');
  assert.equal(relayedMove.moving, true);
  assert.equal(relayedMove.sprinting, true);
  assert.ok(Math.abs(relayedMove.pitch - -0.35) < 0.001);

  // 2. Dropped Item Replication & Anti-Dupe Claiming
  const dropBroadcastP = onceEvent(host, 'game:drop');
  const dropAck = await emitAck(peerB, 'game:drop', {
    itemId: 'shotgun_12g',
    count: 1,
    durability: 92,
    loadedAmmo: 5,
    x: 1.2,
    y: 0,
    z: 2.1,
    rotY: 0.7
  });
  assert.equal(dropAck.ok, true);
  assert.equal(dropAck.drop.uid, 'loot_net_1');
  const hostDrop = await dropBroadcastP;
  assert.equal(hostDrop.uid, 'loot_net_1');
  assert.equal(hostDrop.loadedAmmo, 5);

  // Second drop that stays on the ground for rejoin snapshot verification
  const drop2Ack = await emitAck(host, 'game:drop', {
    itemId: 'medkit',
    count: 2,
    durability: null,
    loadedAmmo: null,
    x: -1.5,
    y: 0,
    z: 0.5,
    rotY: 0.2
  });
  assert.equal(drop2Ack.ok, true);
  assert.equal(drop2Ack.drop.uid, 'loot_net_2');

  // Host claims loot_net_1; PeerC simultaneously tries to claim loot_net_1 -> rejected!
  const claim1 = await emitAck(host, 'game:claim', { id: 'loot_net_1' });
  const claimDupe = await emitAck(peerC, 'game:claim', { id: 'loot_net_1' });
  assert.equal(claim1.ok, true);
  assert.equal(claimDupe.ok, false, 'Server must prevent duplicate claiming of dropped items');

  // 3. Authoritative Trap Lifecycle (place -> state snap -> pickup anti-dupe)
  const trapPlaceP = onceEvent(host, 'game:trap');
  const placedTrap = await emitAck(peerB, 'game:trap', {
    op: 'place',
    trapType: 'bear_trap',
    x: 0.4,
    y: 0,
    z: 4.8,
    durability: 99
  });
  assert.equal(placedTrap.ok, true);
  assert.equal(placedTrap.trap.id, 'trap_1');
  const hostTrapEv = await trapPlaceP;
  assert.equal(hostTrapEv.op, 'place');
  assert.equal(hostTrapEv.trap.id, 'trap_1');

  // Host triggers zombie snap on trap_1
  const trapSnapP = onceEvent(peerB, 'game:trap');
  const snapAck = await emitAck(host, 'game:trap', {
    op: 'state',
    id: 'trap_1',
    armed: false,
    snapped: true,
    durability: 99
  });
  assert.equal(snapAck.ok, true);
  const peerSnapEv = await trapSnapP;
  assert.equal(peerSnapEv.armed, false);
  assert.equal(peerSnapEv.snapped, true);

  // Place a second spike trap that remains active for rejoin snapshot
  const trap2 = await emitAck(host, 'game:trap', {
    op: 'place',
    trapType: 'spike_trap',
    x: -2.2,
    y: 0,
    z: 4.6,
    durability: 4
  });
  assert.equal(trap2.ok, true);

  // Atomic trap pickup on trap_1: PeerB succeeds, PeerC fails!
  const pick1 = await emitAck(peerB, 'game:trap', { op: 'pickup', id: 'trap_1' });
  const pickDupe = await emitAck(peerC, 'game:trap', { op: 'pickup', id: 'trap_1' });
  assert.equal(pick1.ok, true);
  assert.equal(pickDupe.ok, false, 'Server must prevent duplicate trap pickup');

  // 4. Military Supply Drop Replication
  const airdropP = onceEvent(peerB, 'game:airdrop');
  const airdropAck = await emitAck(host, 'game:airdrop', {
    x: 22.4,
    z: -19.8,
    items: [
      { itemId: 'hunting_rifle', count: 1 },
      { itemId: 'ammo_rifle', count: 12 }
    ]
  });
  assert.equal(airdropAck.ok, true);
  assert.equal(airdropAck.airdrop.id, 'airdrop_1');
  const peerAirdrop = await airdropP;
  assert.equal(peerAirdrop.x, 22.4);
  assert.equal(peerAirdrop.items[0].itemId, 'hunting_rifle');

  // 5. Lamps, Radio, NPC, Generator & Wired Barricade Object Replication
  const lampObjP = onceEvent(peerB, 'game:object');
  host.emit('game:object', { type: 'lamp', index: 1, on: false });
  const lampObj = await lampObjP;
  assert.equal(lampObj.type, 'lamp');
  assert.equal(lampObj.on, false);

  const radioObjP = onceEvent(peerB, 'game:object');
  host.emit('game:object', { type: 'radio', index: 0, cooldown: 175, dropsCalled: 1 });
  const radioObj = await radioObjP;
  assert.equal(radioObj.type, 'radio');
  assert.equal(radioObj.cooldown, 175);
  assert.equal(radioObj.dropsCalled, 1);

  const npcObjP = onceEvent(peerB, 'game:object');
  peerB.emit('game:object', { type: 'npc', index: 0, lastGiftDay: 2, tradesDone: 3 });
  // Wait on host for peerB's NPC update
  const hostNpcObj = await onceEvent(host, 'game:object');
  assert.equal(hostNpcObj.type, 'npc');
  assert.equal(hostNpcObj.lastGiftDay, 2);
  assert.equal(hostNpcObj.tradesDone, 3);
  void radioObjP;

  // 6. Real-Time Combat & World FX Replication (gunshot tracer, NPC shot, Spitter acid)
  for (const fxKind of ['gunshot', 'melee', 'npc_shot', 'spit', 'barricade_hit']) {
    const fxP = onceEvent(peerB, 'game:fx');
    host.emit('game:fx', {
      kind: fxKind,
      weaponId: 'hunting_rifle',
      destroyed: true,
      dmg: 16,
      x: 1,
      y: 1.5,
      z: 2,
      vx: 0,
      vy: 1,
      vz: 8
    });
    const gotFx = await fxP;
    assert.equal(gotFx.kind, fxKind);
  }

  // 7. World state + Full Reconnect (`room:rejoin`) Snapshot Restoration
  host.emit('game:world', {
    phase: 'NIGHT',
    elapsed: 64.5,
    day: 2,
    nightsCompleted: 1,
    totalSurvived: 410,
    wave: 3,
    event: 'STORM',
    eventTimer: 42,
    zombies: [{ id: 1, cls: 'BRUTE', x: 4, y: 0, z: 9, yaw: 3.1, hp: 310, maxHp: 340, state: 'CHASE' }]
  });
  await new Promise((r) => setTimeout(r, 40));

  // Disconnect PeerC and rejoin with token — verify 100% of room state is restored!
  peerC.disconnect();
  await new Promise((r) => setTimeout(r, 40));
  const peerCReconnected = connectClient();
  const rejoined = await emitAck(peerCReconnected, 'room:rejoin', {
    code,
    token: joinedC.token
  });
  assert.equal(rejoined.ok, true);
  assert.equal(rejoined.world.event, 'STORM');
  assert.equal(rejoined.world.wave, 3);
  assert.equal(rejoined.drops.length, 1, 'Remaining unclaimed drop restored on rejoin');
  assert.equal(rejoined.drops[0].uid, 'loot_net_2');
  assert.equal(rejoined.traps.length, 1, 'Active spike_trap restored on rejoin');
  assert.equal(rejoined.traps[0].id, 'trap_2');
  assert.equal(rejoined.airdrops.length, 1, 'Military supply drop restored on rejoin');
  assert.equal(rejoined.airdrops[0].id, 'airdrop_1');
  assert.ok(rejoined.claims.includes('loot_net_1'));
  assert.ok(rejoined.objects.some((o) => o.type === 'lamp' && o.index === 1 && o.on === false));
  assert.ok(rejoined.objects.some((o) => o.type === 'radio' && o.cooldown === 175));
  assert.ok(rejoined.objects.some((o) => o.type === 'npc' && o.tradesDone === 3));
  assert.ok(rejoined.positions.some((pos) => pos.item === 'shotgun_12g' && pos.moving === true));
});
