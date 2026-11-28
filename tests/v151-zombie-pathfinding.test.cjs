const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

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

  const utils = (await loadMod('utils.js')).namespace;
  return {
    THREE,
    utils,
    sharedTextures: utils.createPS2TextureLibrary(),
    world: (await loadMod('world.js')).namespace,
    zombies: (await loadMod('zombies.js')).namespace
  };
}

let cachedMods = null;
async function createWorldAndZombieHarness() {
  if (!cachedMods) cachedMods = await loadGameModules();
  const { THREE, utils, sharedTextures, world, zombies } = cachedMods;
  const scene = new THREE.Scene();
  const collision = new utils.CollisionSystem();
  const textures = sharedTextures;
  const cabin = new world.CabinWorld(scene, collision, textures);

  const env = { phase: 'NIGHT', dayNumber: 2, activeEvent: null };
  const manager = new zombies.ZombieManager(scene, collision, cabin, env, textures, { gore: true });
  // Disable wave auto-spawning so tests strictly measure our spawned test zombies
  manager.updateWaveAndHordeDirector = () => {};

  const makePlayer = (x, y, z) => ({
    position: new THREE.Vector3(x, y, z),
    currentHeight: 1.72,
    isDead: false,
    hits: 0,
    takeDamage() {
      this.hits++;
    }
  });

  return { THREE, scene, collision, cabin, env, manager, makePlayer };
}

function setDoor(cabin, id, isOpen, isLocked = false) {
  const door = cabin.doors.find((d) => d.id === id);
  door.isOpen = isOpen;
  door.isLocked = isLocked;
  door.targetAngle = isOpen ? door.openAngle : 0;
  door.currentAngle = door.targetAngle;
  door.pivot.rotation.y = door.currentAngle;
  cabin.updateDoorCollider(door);
  return door;
}

function countPlaneCrossings(zHistory, planeZ, deadband = 0.22) {
  let lastSide = 0;
  let crossings = 0;
  for (const zVal of zHistory) {
    const diff = zVal - planeZ;
    if (Math.abs(diff) < deadband) continue;
    const side = diff > 0 ? 1 : -1;
    if (lastSide !== 0 && side !== lastSide) crossings++;
    lastSide = side;
  }
  return crossings;
}

test('v1.5.1: Zombie climbs Bedroom window and exits OPEN bedroom_door around bed & chair into Living Room with zero ping-pong', async () => {
  const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
  const winBed = cabin.windows.find((w) => w.id === 'win_back_bed');
  winBed.glassBroken = true;
  winBed.planks = 0;
  setDoor(cabin, 'bedroom_door', true, false);

  const player = makePlayer(0.0, 0.0, 2.5); // Living room
  const z = manager.spawnZombie('WALKER', new THREE.Vector3(-3.55, 0, -6.25), { forceChase: true });
  assert.ok(z, 'Zombie spawned at night');

  const zHist = [];
  const dt = 1 / 30;
  for (let step = 0; step < 480; step++) {
    cabin.update(dt);
    manager.update(dt, player);
    zHist.push(z.position.z);
    if (player.hits > 0) break;
  }

  const finalDist = Math.hypot(z.position.x - player.position.x, z.position.z - player.position.z);
  assert.ok(
    player.hits > 0 || finalDist <= z.cfg.attackRange + 0.1,
    `Expected zombie to reach Living Room player, ended at (${z.position.x.toFixed(2)}, ${z.position.z.toFixed(2)}), dist=${finalDist.toFixed(2)}`
  );
  assert.equal(
    countPlaneCrossings(zHist, -5.0, 0.25),
    1,
    'Zombie crossed Bedroom exterior window threshold exactly once (no window ping-pong)'
  );
  assert.equal(
    countPlaneCrossings(zHist, -0.2, 0.22),
    1,
    'Zombie crossed open bedroom_door threshold exactly once (no doorway ping-pong)'
  );
});

test('v1.5.1: Zombie climbs Bedroom window, opens CLOSED unlocked bedroom_door, and reaches Living Room without wall-trapping', async () => {
  const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
  const winBed = cabin.windows.find((w) => w.id === 'win_back_bed');
  winBed.glassBroken = true;
  winBed.planks = 0;

  const bedDoor = setDoor(cabin, 'bedroom_door', false, false);
  assert.equal(bedDoor.isOpen, false);

  const player = makePlayer(0.2, 0.0, 2.6);
  const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-3.55, 0, -6.1), { forceChase: true });

  const zHist = [];
  const dt = 1 / 30;
  for (let step = 0; step < 450; step++) {
    cabin.update(dt);
    manager.update(dt, player);
    zHist.push(z.position.z);
    if (player.hits > 0) break;
  }

  assert.equal(bedDoor.isOpen, true, 'Zombie forced open the closed interior bedroom_door');
  assert.ok(
    player.hits > 0,
    `Zombie reached and struck player in Living Room after opening closed bedroom_door (pos=${z.position.x.toFixed(2)}, ${z.position.z.toFixed(2)})`
  );
  assert.equal(
    countPlaneCrossings(zHist, -0.2, 0.22),
    1,
    'Zombie crossed bedroom_door threshold once without bouncing back into Bedroom'
  );
});

test('v1.5.1: Zombie inside Bedroom bashes LOCKED bedroom_door and routes to Attic, Basement, or Outside without ping-pong', async () => {
  // Sub-case A: Locked bedroom_door -> Attic player
  {
    const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
    const bedDoor = cabin.doors.find((d) => d.id === 'bedroom_door');
    bedDoor.isOpen = false;
    bedDoor.isLocked = true;
    bedDoor.lockHp = 45;
    cabin.updateDoorCollider(bedDoor);

    const playerAttic = makePlayer(0.2, 3.0, -2.4);
    const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-3.2, 0, -3.5), { forceChase: true });

    const dt = 1 / 30;
    for (let step = 0; step < 650; step++) {
      cabin.update(dt);
      manager.update(dt, playerAttic);
      if (playerAttic.hits > 0) break;
    }

    assert.equal(bedDoor.isOpen, true, 'Locked bedroom_door was breached');
    assert.ok(
      playerAttic.hits > 0 && z.position.y >= 2.7,
      `Zombie exited Bedroom and climbed Attic stairs to hit player (pos=${z.position.x.toFixed(2)}, ${z.position.y.toFixed(2)}, ${z.position.z.toFixed(2)})`
    );
  }

  // Sub-case B: Bedroom -> Basement player
  {
    const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
    setDoor(cabin, 'bedroom_door', true, false);

    const playerBasement = makePlayer(2.2, -2.6, -1.2);
    const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-3.2, 0, -3.5), { forceChase: true });

    const dt = 1 / 30;
    for (let step = 0; step < 650; step++) {
      cabin.update(dt);
      manager.update(dt, playerBasement);
      if (playerBasement.hits > 0) break;
    }

    assert.ok(
      playerBasement.hits > 0 && z.position.y <= -2.3,
      `Zombie exited Bedroom and descended Basement stairs to hit player (pos=${z.position.x.toFixed(2)}, ${z.position.y.toFixed(2)}, ${z.position.z.toFixed(2)})`
    );
  }

  // Sub-case C: Bedroom -> Outside player (exits via exterior door, zero ping-pong)
  {
    const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
    setDoor(cabin, 'bedroom_door', true, false);
    setDoor(cabin, 'front_door', true, false);

    const playerOutside = makePlayer(0.0, 0.0, 8.2);
    const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-3.2, 0, -3.5), { forceChase: true });

    const zHist = [];
    const dt = 1 / 30;
    for (let step = 0; step < 520; step++) {
      cabin.update(dt);
      manager.update(dt, playerOutside);
      zHist.push(z.position.z);
      if (playerOutside.hits > 0) break;
    }

    assert.ok(
      playerOutside.hits > 0,
      `Zombie exited Bedroom -> Main Floor -> front_door to reach player outside (pos=${z.position.x.toFixed(2)}, ${z.position.z.toFixed(2)})`
    );
    assert.equal(countPlaneCrossings(zHist, -0.2, 0.22), 1, 'Single crossing of bedroom_door');
    assert.equal(countPlaneCrossings(zHist, 5.0, 0.25), 1, 'Single crossing of front_door');
  }
});

test('v1.5.1: Bathroom exit & Main Floor -> closed Bedroom entry do not swing through partition walls', async () => {
  const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();

  // Part 1: Zombie in Living Room adjacent to Bedroom partition wall while player is inside Bedroom
  const bedDoor = setDoor(cabin, 'bedroom_door', false, false);

  const playerInBedroom = makePlayer(-4.2, 0.0, -0.65); // Just north of solid Bedroom south wall!
  const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-4.2, 0.0, 0.25), { forceChase: true }); // Just south of wall (0.9m apart across solid wall!)

  // Step 1 frame: zombie MUST NOT hit player through the solid partition wall!
  manager.update(1 / 30, playerInBedroom);
  assert.equal(playerInBedroom.hits, 0, 'Zombie cannot melee-strike player through Bedroom partition wall');

  // Continue simulation: zombie routes around to bedroom_door, opens it, and hits player inside Bedroom!
  const zHist = [];
  for (let step = 0; step < 420; step++) {
    cabin.update(1 / 30);
    manager.update(1 / 30, playerInBedroom);
    zHist.push(z.position.z);
    if (playerInBedroom.hits > 0) break;
  }
  assert.equal(bedDoor.isOpen, true, 'Zombie routed to bedroom_door and opened it from Main Floor side');
  assert.ok(playerInBedroom.hits > 0, 'Zombie entered Bedroom and hit player');
  assert.equal(countPlaneCrossings(zHist, -0.2, 0.22), 1, 'Entered Bedroom once with zero ping-pong');

  // Part 2: Zombie inside Bathroom with closed bathroom_door exits cleanly into Living Room
  const bathDoor = setDoor(cabin, 'bathroom_door', false, false);

  manager.zombies.length = 0;
  const playerLiving = makePlayer(0.0, 0.0, 2.2);
  const zBath = manager.spawnZombie('WALKER', new THREE.Vector3(0.1, 0.0, -3.5), { forceChase: true });
  const zBathHist = [];
  for (let step = 0; step < 420; step++) {
    cabin.update(1 / 30);
    manager.update(1 / 30, playerLiving);
    zBathHist.push(zBath.position.z);
    if (playerLiving.hits > 0) break;
  }
  assert.equal(bathDoor.isOpen, true, 'Bathroom door opened by zombie');
  assert.ok(playerLiving.hits > 0, 'Bathroom zombie reached Living Room player');
  assert.equal(countPlaneCrossings(zBathHist, -1.8, 0.22), 1, 'Crossed bathroom_door once without ping-pong');
});

test('v1.5.1: Multi-zombie horde (including tall/wide BRUTE) traverses windows and narrow interior/exterior doors without lintel block or separation ping-pong', async () => {
  const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
  const winBed = cabin.windows.find((w) => w.id === 'win_back_bed');
  winBed.glassBroken = true;
  winBed.planks = 0;
  setDoor(cabin, 'bedroom_door', true, false);
  setDoor(cabin, 'front_door', true, false);

  const player = makePlayer(0.0, 0.0, 2.0);

  // Spawn 3 zombies (including a massive BRUTE height=2.28 radius=0.52) outside Bedroom window
  const bedPack = [
    manager.spawnZombie('BRUTE', new THREE.Vector3(-3.55, 0, -6.1), { forceChase: true }),
    manager.spawnZombie('RUNNER', new THREE.Vector3(-3.25, 0, -6.55), { forceChase: true }),
    manager.spawnZombie('WALKER', new THREE.Vector3(-3.85, 0, -6.75), { forceChase: true })
  ];

  // Spawn 3 zombies (including another BRUTE) stacked tight outside front_door
  const frontPack = [
    manager.spawnZombie('WALKER', new THREE.Vector3(0.0, 0, 6.05), { forceChase: true }),
    manager.spawnZombie('RUNNER', new THREE.Vector3(0.12, 0, 6.55), { forceChase: true }),
    manager.spawnZombie('BRUTE', new THREE.Vector3(-0.12, 0, 7.05), { forceChase: true })
  ];

  const allZombies = [...bedPack, ...frontPack];
  const histories = new Map(allZombies.map((z) => [z.id, []]));

  const dt = 1 / 30;
  for (let step = 0; step < 560; step++) {
    cabin.update(dt);
    manager.update(dt, player);
    for (const z of allZombies) {
      histories.get(z.id).push(z.position.z);
    }
  }

  for (const z of bedPack) {
    const d = Math.hypot(z.position.x - player.position.x, z.position.z - player.position.z);
    assert.ok(
      d <= z.cfg.attackRange + 0.95,
      `Bedroom pack ${z.classKey} reached player in Living Room (dist=${d.toFixed(2)}, pos=${z.position.x.toFixed(2)},${z.position.z.toFixed(2)})`
    );
    const hist = histories.get(z.id);
    assert.equal(
      countPlaneCrossings(hist, -5.0, 0.25),
      1,
      `Bedroom pack ${z.classKey} crossed window threshold once`
    );
    assert.equal(
      countPlaneCrossings(hist, -0.2, 0.22),
      1,
      `Bedroom pack ${z.classKey} crossed bedroom_door once without neighbor ping-pong`
    );
  }

  for (const z of frontPack) {
    const d = Math.hypot(z.position.x - player.position.x, z.position.z - player.position.z);
    assert.ok(
      d <= z.cfg.attackRange + 0.95,
      `Front pack ${z.classKey} cleared front_door lintel/jambs and reached player (dist=${d.toFixed(2)}, pos=${z.position.x.toFixed(2)},${z.position.z.toFixed(2)})`
    );
    const hist = histories.get(z.id);
    assert.equal(
      countPlaneCrossings(hist, 5.0, 0.25),
      1,
      `Front pack ${z.classKey} crossed front_door once without separation bounce-back`
    );
  }
});

test('v1.5.1: All 5 windows clear interior furniture & dynamic player kiting (Bedroom -> Living Room -> Outside) has zero ping-pong', async () => {
  // Part A: All 5 windows simultaneously
  {
    const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
    for (const w of cabin.windows) {
      w.isOpen = true;
      w.glassBroken = true;
      w.planks = 0;
      if (w.barricade) w.barricade.planks.length = 0;
    }
    setDoor(cabin, 'bedroom_door', true, false);

    const player = makePlayer(0.0, 0.0, 1.4);
    const windowSpawns = [
      new THREE.Vector3(-3.35, 0, 6.2), // win_front_l
      new THREE.Vector3(3.35, 0, 6.2), // win_front_r
      new THREE.Vector3(-7.2, 0, 1.5), // win_west_liv
      new THREE.Vector3(7.2, 0, -2.05), // win_east_kit (adjacent to kitchen counter!)
      new THREE.Vector3(-3.55, 0, -6.2) // win_back_bed (adjacent to bedroom bed + bedroom_door!)
    ];
    const spawned = windowSpawns.map((pos, idx) =>
      manager.spawnZombie(idx % 2 === 0 ? 'RUNNER' : 'WALKER', pos, { forceChase: true })
    );

    const dt = 1 / 30;
    for (let step = 0; step < 480; step++) {
      cabin.update(dt);
      manager.update(dt, player);
    }

    for (let idx = 0; idx < spawned.length; idx++) {
      const z = spawned[idx];
      const d = Math.hypot(z.position.x - player.position.x, z.position.z - player.position.z);
      assert.ok(
        d <= z.cfg.attackRange + 0.95,
        `Window #${idx} zombie cleared furniture and reached Living Room player (dist=${d.toFixed(2)}, pos=${z.position.x.toFixed(2)},${z.position.z.toFixed(2)})`
      );
    }
  }

  // Part B: Dynamic kiting Bedroom -> Living Room -> Outside
  {
    const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();
    const winBed = cabin.windows.find((w) => w.id === 'win_back_bed');
    winBed.isOpen = true;
    winBed.glassBroken = true;
    winBed.planks = 0;
    setDoor(cabin, 'bedroom_door', true, false);
    setDoor(cabin, 'front_door', true, false);

    const player = makePlayer(-4.4, 0.0, -2.1); // Starts inside Bedroom
    const z = manager.spawnZombie('RUNNER', new THREE.Vector3(-3.55, 0, -6.2), { forceChase: true });
    const zHist = [];
    const dt = 1 / 30;

    for (let step = 0; step < 560; step++) {
      if (step === 85) {
        player.hits = 0;
        player.position.set(0.0, 0.0, 2.4); // Player kites to Living Room!
      }
      if (step === 220) {
        player.hits = 0;
        player.position.set(0.0, 0.0, 8.2); // Player kites out front_door!
      }
      cabin.update(dt);
      manager.update(dt, player);
      zHist.push(z.position.z);
      if (step > 230 && player.hits > 0) break;
    }

    assert.ok(player.hits > 0, 'Zombie dynamically tracked kiting player from Bedroom -> Living Room -> Outside');
    assert.equal(countPlaneCrossings(zHist, -5.0, 0.25), 1, 'Entered win_back_bed once');
    assert.equal(countPlaneCrossings(zHist, -0.2, 0.22), 1, 'Exited bedroom_door once');
    assert.equal(countPlaneCrossings(zHist, 5.0, 0.25), 1, 'Exited front_door once');
  }
});

test('v1.5.2: Zombies breach locked doors (exterior & interior), and Locked Door HP > Full 5-Plank Barricade HP > Window HP', async () => {
  const { THREE, cabin, manager, makePlayer } = await createWorldAndZombieHarness();

  // 1. Verify configured HP hierarchy on every cabin door, barricade, and window
  const frontDoor = cabin.doors.find((d) => d.id === 'front_door');
  const bedDoor = cabin.doors.find((d) => d.id === 'bedroom_door');
  const winFront = cabin.windows.find((w) => w.id === 'win_front_l');

  const windowMaxHp = winFront.maxBreachHp;
  const fullBarricadeMaxHp = 5 * 100;
  const lockedDoorMaxHp = frontDoor.maxLockHp;

  assert.ok(windowMaxHp > 0, `Window has positive breach HP (${windowMaxHp})`);
  assert.ok(
    fullBarricadeMaxHp > windowMaxHp,
    `Full 5-plank barricade (${fullBarricadeMaxHp} HP) > Window (${windowMaxHp} HP)`
  );
  assert.ok(
    lockedDoorMaxHp > fullBarricadeMaxHp && lockedDoorMaxHp > windowMaxHp,
    `Locked door (${lockedDoorMaxHp} HP) > Full 5-plank barricade (${fullBarricadeMaxHp} HP) and Window (${windowMaxHp} HP)`
  );
  assert.equal(bedDoor.maxLockHp, lockedDoorMaxHp, 'Interior doors share full locked door toughness');

  // 2. Count exact zombie strikes (25 dmg/hit) to breach Window vs Full 5-Plank Barricade vs Locked Door
  const entries = cabin.getCabinEntryPoints();
  const winEntry = entries.find((e) => e.id === 'win_front_l');
  const frontEntry = entries.find((e) => e.id === 'front_door');

  // 2a. Closed Window
  cabin.setWindowOpen(winFront, false);
  let winStrikes = 0;
  while (!winEntry.isPassable() && winStrikes < 100) {
    const r = cabin.zombieStrikeEntry(winEntry, 25);
    winStrikes++;
    assert.ok(r.worldPos, 'Window strike emits 3D worldPos for SFX');
    if (r.breached) break;
  }
  assert.equal(winFront.isOpen, true, 'Closed window breached');

  // 2b. Full 5-Plank Barricade on unlocked open window
  for (let p = 0; p < 5; p++) {
    winEntry.barricade.planks.push({ hp: 100, maxHp: 100 });
  }
  cabin.syncBarricadeVisuals(winEntry.barricade);
  let barricadeStrikes = 0;
  while (!winEntry.isPassable() && barricadeStrikes < 100) {
    cabin.zombieStrikeEntry(winEntry, 25);
    barricadeStrikes++;
  }
  assert.equal(winEntry.barricade.planks.length, 0, 'All 5 barricade planks destroyed');

  // 2c. Full-HP Locked Door (no planks)
  setDoor(cabin, 'front_door', false, true);
  frontDoor.lockHp = frontDoor.maxLockHp;
  let lockedDoorStrikes = 0;
  let lastRes = null;
  while (!frontEntry.isPassable() && lockedDoorStrikes < 100) {
    lastRes = cabin.zombieStrikeEntry(frontEntry, 25);
    lockedDoorStrikes++;
    assert.ok(lastRes.worldPos, 'Locked door strike emits 3D worldPos for wood-slam SFX & splinters');
  }
  assert.equal(frontDoor.isOpen, true, 'Full-HP locked door breached open');
  assert.equal(frontDoor.isLocked, false, 'Breached door lock is disengaged');
  assert.equal(lastRes.brokeLock, true, 'Final strike signals brokeLock');

  assert.ok(
    lockedDoorStrikes > barricadeStrikes && barricadeStrikes > winStrikes,
    `Expected strike count LockedDoor (${lockedDoorStrikes}) > Barricade (${barricadeStrikes}) > Window (${winStrikes})`
  );

  // 3. Full live AI simulation: BRUTE outside a FULL-HP (650 HP) locked front_door batters it down and hits player inside!
  setDoor(cabin, 'front_door', false, true);
  frontDoor.lockHp = frontDoor.maxLockHp; // Full 650 HP!
  // Barricade nearby front windows so the Brute commits to smashing the locked front_door
  for (const w of cabin.windows) {
    cabin.setWindowOpen(w, false);
    if (w.barricade) {
      w.barricade.planks = Array.from({ length: 5 }, () => ({ hp: 100, maxHp: 100 }));
      cabin.syncBarricadeVisuals(w.barricade);
    }
  }

  const player = makePlayer(0.0, 0.0, 2.2);
  const brute = manager.spawnZombie('BRUTE', new THREE.Vector3(0.0, 0, 6.2), { forceChase: true });
  let attackEvents = 0;
  let sawBrokeLock = false;
  manager.onBarricadeAttacked = (res) => {
    if (res?.hitLockedDoor) attackEvents++;
    if (res?.brokeLock) sawBrokeLock = true;
  };

  const dt = 1 / 30;
  for (let step = 0; step < 600; step++) {
    cabin.update(dt);
    manager.update(dt, player);
    if (player.hits > 0) break;
  }

  assert.ok(attackEvents >= 8, `Brute pounded full-HP locked door multiple times (${attackEvents} slams)`);
  assert.equal(sawBrokeLock, true, 'onBarricadeAttacked received brokeLock event');
  assert.equal(frontDoor.isOpen, true, 'Full-HP locked front_door was smashed open by Brute');
  assert.ok(player.hits > 0, 'Brute entered through breached front_door and hit player');
});
