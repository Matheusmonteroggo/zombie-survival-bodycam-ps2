const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

async function loadV130Modules() {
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
    config: (await loadMod('config.js')).namespace,
    utils: (await loadMod('utils.js')).namespace,
    world: (await loadMod('world.js')).namespace,
    env: (await loadMod('environment.js')).namespace,
    player: (await loadMod('player.js')).namespace,
    zombies: (await loadMod('zombies.js')).namespace,
    combat: (await loadMod('combat.js')).namespace,
    loot: (await loadMod('loot.js')).namespace,
    inventory: (await loadMod('inventory.js')).namespace,
    audio: (await loadMod('audio.js')).namespace
  };
}

function isEffectivelyVisible(obj, stopAt) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === stopAt) break;
    cur = cur.parent;
  }
  return true;
}

test('v1.3.0 Pillar 1: Heavy-caliber headshot shatters skull with ZERO floating eyes/brows/nose across classes and restores cleanly', async () => {
  const { THREE, config, utils, world, env, zombies, combat, inventory } = await loadV130Modules();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 120);
  const settings = { gore: true, quality: 'MEDIUM' };
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  const forest = new env.ForestEnvironment(
    scene,
    collision,
    textures,
    new utils.SeededRNG('GORE-EYES-TEST'),
    config.CONFIG.GRAPHICS_PRESETS.MEDIUM,
    'GORE-EYES-TEST'
  );
  forest.phase = 'NIGHT';

  const fakePlayer = {
    position: new THREE.Vector3(0, 0, 8),
    isDead: false,
    playActionAnimation() {},
    triggerSwing() {}
  };
  const inv = new inventory.InventorySystem();
  const zm = new zombies.ZombieManager(scene, collision, cabin, forest, textures, settings);
  const cs = new combat.CombatSystem(scene, camera, fakePlayer, inv, zm, cabin, collision, textures, settings);
  zm.onZombieKilled = (z, info) => cs.handleZombieKilled(z, info);

  for (const cls of ['WALKER', 'RUNNER', 'SPITTER', 'STALKER', 'SCREAMER']) {
    const z = zm.spawnZombie(cls, new THREE.Vector3(0, 0, 12));
    assert.ok(z, `spawned ${cls}`);
    assert.equal(z.rig.eyeballs.length, 2, `${cls} exposes both eyeballs`);
    for (const eye of z.rig.eyeballs) {
      assert.equal(eye.parent, z.rig.craniumGroup, `${cls} eyeball is parented inside craniumGroup`);
    }

    scene.updateMatrixWorld(true);
    const headPos = z.rig.craniumGroup.getWorldPosition(new THREE.Vector3());

    // Kill via lethal heavy-caliber headshot (.308 rifle / 12ga shotgun)
    zm.damageZombie(z.id, z.maxHp + 80, {
      hitZone: 'head',
      heavyHeadshot: true,
      knockDir: new THREE.Vector3(0, 0, -1),
      knockForce: 0.75
    });

    const corpse = cs.corpses[cs.corpses.length - 1];
    assert.ok(corpse, `${cls} corpse registered`);
    assert.ok(corpse.headShattered, `${cls} head shattered`);

    assert.equal(corpse.rig.craniumGroup.visible, false, `${cls} cranium hidden`);
    assert.equal(corpse.headShattered.visible, true, `${cls} gore stump visible`);
    assert.ok(corpse.rig.jawMesh.rotation.x > 0.25, `${cls} jaw hangs broken`);

    // Verify ZERO eyeballs or upper-face meshes remain effectively visible under headPivot!
    for (const eye of corpse.rig.eyeballs) {
      assert.equal(
        isEffectivelyVisible(eye, corpse.rig.headPivot),
        false,
        `${cls} eyeball must NEVER float visible after skull explosion`
      );
    }

    const eyeMat = zm.sharedMaterials[cls].eye;
    let visibleEyeMatCount = 0;
    corpse.rig.headPivot.traverse((node) => {
      if (node.isMesh && node.material === eyeMat && isEffectivelyVisible(node, corpse.rig.headPivot)) {
        visibleEyeMatCount += 1;
      }
    });
    assert.equal(visibleEyeMatCount, 0, `${cls} has zero visible eye-material meshes after headshot`);
  }

  // Turning gore off restores full cranium, eyeballs, and jaw alignment
  settings.gore = false;
  cs.syncGoreSetting();
  for (const corpse of cs.corpses) {
    assert.equal(corpse.rig.craniumGroup.visible, true);
    assert.equal(corpse.headShattered, null);
    assert.equal(corpse.rig.jawMesh.rotation.x, 0);
    for (const eye of corpse.rig.eyeballs) {
      assert.equal(isEffectivelyVisible(eye, corpse.rig.headPivot), true);
    }
  }
});

test('v1.3.0 Pillar 2: Match-seeded low-probability Supercell Tornado forms overhead in sky and touches down at <= 2 min remaining', async () => {
  const { THREE, config, utils, env } = await loadV130Modules();

  // 1. Verify low-probability roll across 100 distinct match seeds (~18% expected, strictly rare: 5%..32%)
  const sharedTex = utils.createPS2TextureLibrary();
  const fastPreset = { ...config.CONFIG.GRAPHICS_PRESETS.LOW, treeCount: 4, grassCount: 4 };
  let spawnedCount = 0;
  for (let i = 0; i < 100; i++) {
    const seed = `SOLO-SEED-${1000 + i}`;
    const f = new env.ForestEnvironment(
      new THREE.Scene(),
      new utils.CollisionSystem(),
      sharedTex,
      new utils.SeededRNG(seed),
      fastPreset,
      seed
    );
    if (f.tornado.willSpawn) spawnedCount += 1;
  }
  assert.ok(
    spawnedCount >= 6 && spawnedCount <= 32,
    `Tornado match-start spawn probability is rare (${spawnedCount}/100)`
  );

  // 2. Verify progressive sky formation & <= 120s touchdown climax
  const scene = new THREE.Scene();
  const collision = new utils.CollisionSystem();
  const forest = new env.ForestEnvironment(
    scene,
    collision,
    sharedTex,
    new utils.SeededRNG('TORNADO-CLIMAX-RUN'),
    fastPreset,
    'TORNADO-CLIMAX-RUN'
  );

  assert.equal(forest.tornado.willSpawn, true, 'TORNADO-* seed forces match tornado');
  assert.equal(forest.tornado.phase, 'FORMING', 'Starts forming high in the sky at match start');
  assert.equal(forest.groundVortexGroup.visible, false, 'Ground debris vortex hidden before touchdown');
  assert.equal(forest.getRadioForecastKey(), 'TORNADO_FORMING', 'Radio warns of forming supercell');

  let touchdownFired = 0;
  forest.onTornadoTouchdown = () => {
    touchdownFired += 1;
  };

  const playerPos = new THREE.Vector3(0, 0, 0);
  forest.update(10, playerPos);
  assert.equal(forest.tornadoGroup.visible, true, 'Sky supercell visible when looking up');

  // Verify sky funnel is within LOW drawDistance (82m) so it never clips on PS2 LOW preset
  const dist3D = Math.hypot(forest.tornado.x - playerPos.x, 44.0, forest.tornado.z - playerPos.z);
  assert.ok(dist3D < config.CONFIG.GRAPHICS_PRESETS.LOW.drawDistance, `Sky funnel (${dist3D.toFixed(1)}m) < 82m LOW far clip`);

  const earlyVisibleRings = forest.funnelSegments.filter((r) => r.mesh.visible).length;

  // Advance to Night 400s elapsed (200s remaining > 120s): funnel should be heavily formed overhead, not yet touched down
  forest.phase = 'NIGHT';
  forest.phaseElapsed = 400;
  forest.update(1.0, playerPos);
  assert.equal(forest.tornado.phase, 'FORMING');
  assert.ok(forest.tornado.formation > 0.78, `Funnel formation grew to ${forest.tornado.formation.toFixed(2)}`);
  const lateVisibleRings = forest.funnelSegments.filter((r) => r.mesh.visible).length;
  assert.ok(lateVisibleRings > earlyVisibleRings, 'More funnel cloud rings descend as formation progresses');

  // Advance to 2 minutes remaining before dawn (phaseElapsed = 481 -> remaining = 119s <= 120s): TOUCHDOWN!
  forest.phaseElapsed = config.CONFIG.NIGHT_DURATION - 119;
  forest.update(0.5, playerPos);
  assert.equal(forest.tornado.phase, 'TOUCHDOWN', 'Tornado touches down with ~2 minutes remaining');
  assert.equal(touchdownFired, 1, 'onTornadoTouchdown callback fired');
  assert.equal(forest.groundVortexGroup.visible, true, 'Violent ground debris vortex activated');
  assert.equal(forest.getCycleState().activeEvent, 'TORNADO');

  // Co-op snapshot replication check
  const peerForest = new env.ForestEnvironment(
    new THREE.Scene(),
    new utils.CollisionSystem(),
    sharedTex,
    new utils.SeededRNG('DORMANT-PEER'),
    fastPreset,
    'DORMANT-PEER'
  );
  peerForest.isRemoteClient = true;
  peerForest.applyTornadoSyncState(forest.getTornadoSyncState());
  assert.equal(peerForest.tornado.phase, 'TOUCHDOWN');
  assert.ok(Math.abs(peerForest.tornado.x - forest.tornado.x) < 0.01);
});

test('v1.3.0 Pillar 3: Tornado sweeps & lifts outdoor zombies while sparing Cabin shelter, plus Storm/Tornado stealth muffling', async () => {
  const { THREE, config, utils, world, env, zombies } = await loadV130Modules();
  const scene = new THREE.Scene();
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const cabin = new world.CabinWorld(scene, collision, textures);
  const forest = new env.ForestEnvironment(
    scene,
    collision,
    textures,
    new utils.SeededRNG('TORNADO-PHYSICS'),
    config.CONFIG.GRAPHICS_PRESETS.MEDIUM,
    'TORNADO-PHYSICS'
  );
  forest.phase = 'NIGHT';
  forest.triggerTornadoTouchdown();
  forest.tornado.x = 18;
  forest.tornado.z = 0;

  const zm = new zombies.ZombieManager(scene, collision, cabin, forest, textures, { gore: true });

  const outdoorZ = zm.spawnZombie('WALKER', new THREE.Vector3(21, 0, 0)); // 3m from funnel core!
  const cabinZ = zm.spawnZombie('WALKER', new THREE.Vector3(0, 0.18, 0)); // Inside cabin!
  const startOutdoorHp = outdoorZ.hp;
  const startCabinHp = cabinZ.hp;

  const dummyPlayer = { position: new THREE.Vector3(0, 0.18, 0), isDead: false, takeDamage() {} };
  for (let i = 0; i < 12; i++) {
    zm.update(0.1, dummyPlayer, []);
    zm.applyTornadoForces(forest.tornado, 0.1);
  }

  assert.ok(outdoorZ.position.y > 1.2, `Outdoor zombie lifted into funnel (y=${outdoorZ.position.y.toFixed(2)}m)`);
  assert.ok(outdoorZ.hp < startOutdoorHp, 'Outdoor zombie shredded by tornado debris');
  assert.equal(cabinZ.hp, startCabinHp, 'Zombie sheltered inside cabin is spared by outdoor funnel');
  assert.ok(cabinZ.position.y < 0.25, 'Sheltered cabin zombie stays on cabin floor (not lifted)');

  // Verify weather stealth muffling: zombie at 12m does NOT hear a 16m noise during Tornado (16 * 0.55 = 8.8m < 12m)
  const listenerZ = zm.spawnZombie('WALKER', new THREE.Vector3(-25, 0, 0));
  listenerZ.state = 'WANDER';
  zm.notifyNoise(new THREE.Vector3(-13, 0, 0), 16.0, 'footstep'); // 12m away
  assert.equal(listenerZ.state, 'WANDER', 'Tornado roar muffles 16m footstep noise at 12m distance');

  // Clear tornado & events -> same 16m noise at 12m alerts the zombie!
  forest.tornado.phase = 'DISSIPATED';
  forest.clearDynamicEvent();
  zm.notifyNoise(new THREE.Vector3(-13, 0, 0), 16.0, 'footstep');
  assert.equal(listenerZ.state, 'INVESTIGATE', 'In calm weather, 16m noise alerts zombie at 12m');
});

test('v1.3.0 Pillar 4: Old Well water draw, Cabin Fireplace warmth, Adrenaline Second-Wind Shove, and Tornado 3D Audio', async () => {
  const { THREE, dom, config, utils, env, player, audio } = await loadV130Modules();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const forest = new env.ForestEnvironment(
    scene,
    collision,
    textures,
    new utils.SeededRNG('POLISH-SEED'),
    config.CONFIG.GRAPHICS_PRESETS.MEDIUM,
    'TORNADO-POLISH'
  );

  // 1. Old Well interactable exists, focuses via raycast, passes non-null wellObj + worldPos on [E], & animates cooldown
  assert.ok(forest.wellObj, 'Old Well object exposed');
  assert.ok(forest.wellObj.worldPos && typeof forest.wellObj.worldPos.x === 'number', 'Well has valid Vector3 worldPos');
  const wellEntry = forest.interactables.find((i) => i.type === 'well');
  assert.ok(wellEntry && wellEntry.wellObj === forest.wellObj && wellEntry.well === forest.wellObj, 'Well entry exposes both wellObj and well');
  forest.wellObj.cooldown = 45;
  forest.wellObj.animTimer = 1.0;
  forest.update(1.0, new THREE.Vector3(0, 0, 0));
  assert.equal(forest.wellObj.cooldown, 44);
  forest.wellObj.cooldown = 0;

  // 2. PlayerController: Well [E] raycast + Fireplace warmth (+25% stamina regen) & Adrenaline Second-Wind Shove
  const domEl = {
    addEventListener() {},
    requestPointerLock() {}
  };
  const pc = new player.PlayerController(camera, scene, domEl, collision, { headBob: true }, textures);
  pc.enabled = true;

  // Stand 2.1m south of the Old Well (-21, wellY, 17) looking straight north (yaw = 0)
  let interactedWell = null;
  pc.onWellInteract = (w) => { interactedWell = w; };
  pc.position.set(forest.wellObj.x, forest.wellObj.y, forest.wellObj.z + 2.1);
  pc.yaw = 0;
  pc.pitch = 0;
  pc.syncCamera(0, 0.016);
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  pc.updateInteractionRaycast(forest.interactables, 0.016, forest.occluders);
  assert.ok(pc.focusedInteractable && pc.focusedInteractable.type === 'well', 'Looking at Old Well focuses well interactable');
  pc.triggerShortInteract();
  assert.equal(interactedWell, forest.wellObj, 'Pressing [E] passes real wellObj to onWellInteract');

  // Near fireplace (-4.72, 0.18, 3.68) vs outdoors (12, 0, 12)
  pc.position.set(-4.5, 0.18, 3.5);
  pc.stamina = 40;
  pc.update(1.0, [], []);
  const stamWarm = pc.stamina;

  pc.position.set(12, 0, 12);
  pc.stamina = 40;
  pc.update(1.0, [], []);
  const stamCold = pc.stamina;
  assert.ok(stamWarm > stamCold + 1.0, `Fireplace warmth boosts stamina regen (${stamWarm.toFixed(1)} vs ${stamCold.toFixed(1)})`);

  // Adrenaline Second-Wind Shove when HP <= 28% even at low stamina!
  pc.health = 22;
  pc.stamina = 3;
  pc.shoveCooldown = 0;
  pc.secondWindCooldown = 0;
  let capturedForce = 0;
  let secondWindTriggered = 0;
  pc.onSecondWind = () => {
    secondWindTriggered += 1;
  };
  pc.onShove = (_orig, _fwd, forceMult) => {
    capturedForce = forceMult;
  };
  assert.equal(pc.triggerShove(), true, 'Second-wind allows desperate shove at critical HP');
  assert.equal(secondWindTriggered, 1);
  assert.ok(Math.abs(capturedForce - 1.35) < 0.01, `Force boosted by 1.35x (${capturedForce})`);
  assert.equal(pc.stamina, 21, 'Restored +18 stamina immediately');
  assert.equal(pc.secondWindCooldown, 16.0);

  // 3. GameAudio new SFX & 6th continuous tornadoPanner layer
  let createdPanners = 0;
  class FakeAudioNode {
    connect() {
      return this;
    }
  }
  class FakeParam {
    constructor(v = 0) {
      this.value = v;
    }
    setValueAtTime(v) {
      this.value = v;
    }
    exponentialRampToValueAtTime(v) {
      this.value = v;
    }
    setTargetAtTime(v) {
      this.value = v;
    }
  }
  const prevCtx = dom.window.AudioContext;
  dom.window.AudioContext = class FakeAudioCtx {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.sampleRate = 22050;
      this.destination = new FakeAudioNode();
      this.listener = { positionX: new FakeParam(), positionY: new FakeParam(), positionZ: new FakeParam() };
    }
    createGain() {
      const n = new FakeAudioNode();
      n.gain = new FakeParam(1);
      return n;
    }
    createBiquadFilter() {
      const n = new FakeAudioNode();
      n.type = 'lowpass';
      n.frequency = new FakeParam(400);
      n.Q = new FakeParam(1);
      return n;
    }
    createOscillator() {
      const n = new FakeAudioNode();
      n.frequency = new FakeParam(220);
      n.start = () => {};
      n.stop = () => {};
      return n;
    }
    createBuffer(_ch, len) {
      const arr = new Float32Array(len);
      return { getChannelData: () => arr };
    }
    createBufferSource() {
      const n = new FakeAudioNode();
      n.playbackRate = new FakeParam(1);
      n.start = () => {};
      return n;
    }
    createPanner() {
      createdPanners += 1;
      const n = new FakeAudioNode();
      n.positionX = new FakeParam();
      n.positionY = new FakeParam();
      n.positionZ = new FakeParam();
      return n;
    }
  };
  try {
    const ga = new audio.GameAudio({ masterVolume: 0.8, sfxVolume: 0.8, ambientVolume: 0.8 });
    await ga.unlock();
    ga.setPlaying(true);
    assert.ok(ga.ambient.tornadoPanner, '6th ambient layer tornadoPanner initialized');
    assert.ok(createdPanners >= 3, 'Fireplace, generator, and tornado 3D panners created');
    for (const sfx of ['low_ammo_ping', 'well_water', 'second_wind', 'tornado_siren', 'tornado_debris_hit']) {
      ga.sound(sfx);
    }
    forest.triggerTornadoTouchdown();
    ga.update(0.016, camera, [], true, 0.8, true, {
      locationTag: 'FOREST',
      tornado: forest.tornado
    });
    assert.ok(ga.ambient.tornadoNoise.gain.gain.value > 0.5, 'Tornado rumble rises loudly on touchdown');
  } finally {
    dom.window.AudioContext = prevCtx;
  }
});

test('v1.4.3: Hunting Rifle Optical Scope zooms FOV, steadies breath with Shift, hides 1P mesh, and exits on weapon switch/reload', async () => {
  const { THREE, utils, player } = await loadV130Modules();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, 1.77, 0.1, 100);
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const domEl = {
    addEventListener() {},
    requestPointerLock() {}
  };
  const pc = new player.PlayerController(
    camera,
    scene,
    domEl,
    collision,
    { fov: 76, headBob: true },
    textures
  );
  pc.enabled = true;
  pc.syncEquippedViewmodel('hunting_rifle');
  assert.equal(pc.canUseRifleScope(), true);

  // Engage Scope + Hold Breath (Shift)
  pc.isScopeHeld = true;
  pc.keys.add('ShiftLeft');
  for (let i = 0; i < 16; i++) {
    pc.update(0.02, [], []);
  }
  assert.equal(pc.scopeProgress, 1);
  assert.ok(camera.fov < 23 && camera.fov > 20, `Expected ~21.7° 3.5x scoped FOV, got ${camera.fov}`);
  assert.equal(pc.isHoldingBreath, true, 'Holding Shift while scoped activates steady breath');
  assert.equal(pc.isSprinting, false, 'Shift does not sprint while scoped');
  assert.equal(pc.holderGroup.visible, false, '1P rifle viewmodel hidden when looking through optic');

  // Variable zoom up to 6.0x narrows FOV further
  pc.scopeZoomLevel = 6.0;
  pc.update(0.02, [], []);
  assert.ok(camera.fov < 14, `Expected <14° 6.0x scoped FOV, got ${camera.fov}`);

  // Switching away from hunting_rifle exits scope and restores base FOV
  pc.syncEquippedViewmodel('pistol_9mm');
  assert.equal(pc.isAimingScope(), false);
  for (let i = 0; i < 16; i++) {
    pc.update(0.02, [], []);
  }
  assert.equal(pc.scopeProgress, 0);
  assert.ok(Math.abs(camera.fov - 76) < 0.2, 'Camera FOV restored to 76° after un-scoping');
});

test('v1.4.4: Constant Light Topology (ZERO shader-recompile freezes on Lamp toggle, Generator start/stop, Blackout, Day/Night, Molotov, Airdrop & Torn Book)', async () => {
  const { THREE, config, utils, world, env, player, zombies, combat, loot, inventory } = await loadV130Modules();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, 1.77, 0.1, 120);
  scene.add(camera);
  const textures = utils.createPS2TextureLibrary();
  const collision = new utils.CollisionSystem();
  const rng = new utils.SeededRNG('PERF-SEED-144');

  const cabin = new world.CabinWorld(scene, collision, textures);
  const forest = new env.ForestEnvironment(
    scene,
    collision,
    textures,
    rng,
    config.CONFIG.GRAPHICS_PRESETS.MEDIUM,
    'PERF-SEED-144'
  );
  const lootMgr = new loot.LootManager(scene, textures, new utils.SeededRNG('LOOT-144'), forest, collision);
  const pc = new player.PlayerController(camera, scene, { addEventListener() {}, requestPointerLock() {} }, collision, { fov: 76, headBob: true }, textures);
  const zm = new zombies.ZombieManager(scene, collision, cabin, forest, textures, { gore: true });
  const inv = new inventory.InventorySystem();
  const cs = new combat.CombatSystem(scene, camera, pc, inv, zm, cabin, collision, textures, { gore: true });

  function snapshotLightSignature() {
    let visiblePoint = 0;
    let totalPoint = 0;
    let visibleSpot = 0;
    let totalSpot = 0;
    scene.traverse((obj) => {
      if (obj.isPointLight) {
        totalPoint++;
        if (isEffectivelyVisible(obj, scene)) visiblePoint++;
      } else if (obj.isSpotLight) {
        totalSpot++;
        if (isEffectivelyVisible(obj, scene)) visibleSpot++;
      }
    });
    return `${visiblePoint}/${totalPoint}|${visibleSpot}/${totalSpot}`;
  }

  const baselineSig = snapshotLightSignature();
  const [ptCounts, spCounts] = baselineSig.split('|');
  const [visPt, totPt] = ptCounts.split('/').map(Number);
  const [visSp, totSp] = spCounts.split('/').map(Number);
  assert.equal(visPt, totPt, 'Every PointLight starts visible=true (off lights use intensity=0)');
  assert.equal(visSp, totSp, 'Every SpotLight starts visible=true (off lights use intensity=0)');

  // 1. Toggle every Cabin Lamp OFF and ON
  for (const lamp of cabin.lamps) {
    cabin.toggleLamp(lamp);
    cabin.update(0.016, true, 0.0);
    assert.equal(snapshotLightSignature(), baselineSig, `Lamp ${lamp.id} toggle caused zero light topology change`);
    cabin.toggleLamp(lamp);
    cabin.update(0.016, true, 0.0);
    assert.equal(snapshotLightSignature(), baselineSig);
  }

  // 2. Activate & Stop Diesel Generator + Blackout
  cabin.blackoutActive = true;
  cabin.update(0.016, true, 0.0);
  assert.equal(snapshotLightSignature(), baselineSig, 'Blackout caused zero light topology change');
  assert.equal(cabin.lamps[0].light.intensity, 0);

  cabin.generator.isRunning = true;
  cabin.update(0.016, true, 0.0);
  assert.equal(snapshotLightSignature(), baselineSig, 'Starting Generator caused zero light topology change');
  assert.ok(cabin.generator.floodLights[0].intensity > 3.0, 'Generator floodlight illuminates exterior');

  cabin.generator.isRunning = false;
  cabin.blackoutActive = false;
  cabin.update(0.016, false, 1.0);
  assert.equal(snapshotLightSignature(), baselineSig, 'Stopping Generator & Daylight transition caused zero light topology change');
  assert.equal(cabin.generator.floodLights[0].intensity, 0);

  // 3. Molotov fire zone ignite & expire + Supply Drop + Elias Torn Book
  cs.igniteFireZone(new THREE.Vector3(3, 0, 8));
  cs.update(0.016);
  assert.equal(snapshotLightSignature(), baselineSig, 'Molotov ignition uses pooled PointLight (zero topology change)');
  assert.ok(cs.fireLightPool[0].intensity > 1.0);

  lootMgr.spawnSupplyDrop(20, 20);
  lootMgr.update(0.016);
  assert.equal(snapshotLightSignature(), baselineSig, 'Supply Drop flare uses pooled PointLight (zero topology change)');
  assert.ok(lootMgr.airdropFlareLight.intensity > 1.0);

  cabin.spawnEliasTornBook();
  cabin.spawnBasementStoryFragment();
  cabin.update(0.016, true, 0.0);
  assert.equal(snapshotLightSignature(), baselineSig, 'Spawning Torn Book & Story Fragment adds zero PointLights');
});


