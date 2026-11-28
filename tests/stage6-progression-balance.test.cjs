const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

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
      await mod.link(async (spec, ref) => {
        if (spec === 'three') return threeMod;
        if (spec === 'cannon-es') return cannonMod;
        if (spec.startsWith('three/addons/')) {
          const addonFile = path.resolve(
            'node_modules/three/examples/jsm',
            spec.slice('three/addons/'.length)
          );
          return getMod(addonFile);
        }
        const clean = spec.split('?')[0];
        return getMod(path.resolve(path.dirname(ref.identifier), clean));
      });
    }
    if (mod.status === 'linked') await mod.evaluate();
    return mod.namespace;
  }

  return {
    THREE,
    dom,
    progressionMod: await importMod('public/js/progression.js'),
    zombiesMod: await importMod('public/js/zombies.js'),
    combatMod: await importMod('public/js/combat.js'),
    inventoryMod: await importMod('public/js/inventory.js'),
    worldMod: await importMod('public/js/world.js'),
    utilsMod: await importMod('public/js/utils.js')
  };
}

test('Wave 1 is balanced (4 slow zombies, zero specials, 7.8s spacing, 3 night subwaves, horde grace warning)', async () => {
  const { THREE, zombiesMod } = await loadGameModules();
  const scene = new THREE.Scene();
  const collision = { boxes: [], getSupportHeight: () => 0, resolveHorizontal() {} };
  let cabinDist = 0;
  const cabin = {
    doors: [],
    windows: [],
    barricades: [],
    getCabinEntryPoints: () => [],
    getDistanceFromCabin: () => cabinDist,
    getLightExposure: () => ({ litPositions: [] })
  };
  const env = { phase: 'NIGHT', phaseElapsed: 0, dayNumber: 1 };
  const zm = new zombiesMod.ZombieManager(scene, collision, cabin, env, {}, { gore: true });
  const player = { position: new THREE.Vector3(0, 0, 0) };

  // Wave 1 class pool must ONLY contain WALKER and CRAWLER (never RUNNER/SPITTER/BRUTE)
  for (let i = 0; i < 60; i++) {
    const cls = zm.pickWaveClass(1);
    assert.ok(cls === 'WALKER' || cls === 'CRAWLER', `Unexpected Wave 1 class: ${cls}`);
  }

  // Trigger Night start -> Wave 1 begins with 4 total wave spawns, spawning 1st after 1.4s
  zm.updateWaveAndHordeDirector(0.1, player);
  assert.equal(zm.waveNumber, 1);
  assert.equal(zm.nightSpawnsRemaining, 4);
  assert.equal(zm.zombies.length, 0);

  zm.updateWaveAndHordeDirector(1.6, player);
  assert.equal(zm.zombies.length, 1, 'Only 1 zombie spawns initially instead of a sudden pack');

  // Even after 4 seconds more, a second zombie has NOT spawned yet (7.8s cadence)
  zm.updateWaveAndHordeDirector(4.0, player);
  assert.equal(zm.zombies.length, 1);

  // Drain remaining Wave 1 spawns and verify concurrent cap <= 5
  for (let i = 0; i < 12; i++) zm.updateWaveAndHordeDirector(4.0, player);
  assert.ok(zm.zombies.length <= 5, `Wave 1 concurrent zombies (${zm.zombies.length}) must stay <= 5`);

  // Subwave 2 triggers at 200s into the 10-minute night
  env.phaseElapsed = 205;
  zm.nightSpawnsRemaining = 0;
  zm.updateWaveAndHordeDirector(0.5, player);
  assert.equal(zm.waveNumber, 2);

  // Stepping >12m from cabin gives a 3.2s warning before triggering forest horde
  cabinDist = 15;
  let warned = false;
  zm.onHordeWarning = () => { warned = true; };
  zm.updateWaveAndHordeDirector(1.0, player);
  assert.equal(warned, true);
  assert.equal(zm.hordeActive, false, 'Horde waits for 3.2s grace warning');
});

test('ProgressionSystem awards XP, levels up, upgrades perks, unlocks lore achievements, and resets on Hardcore', async () => {
  const { progressionMod } = await loadGameModules();
  const prog = new progressionMod.ProgressionSystem();

  let leveledTo = 0;
  prog.onLevelUp = (lvl) => { leveledTo = lvl; };
  prog.addXP(150);
  assert.equal(prog.data.level, 2);
  assert.equal(leveledTo, 2);
  assert.equal(prog.data.skillPoints, 1);

  assert.equal(prog.upgradePerk('vitality'), true);
  assert.equal(prog.getModifiers().maxHealth, 115);
  assert.equal(prog.data.skillPoints, 0);

  let historianUnlocked = false;
  prog.onAchievement = (a) => { if (a.id === 'historian') historianUnlocked = true; };
  for (const n of progressionMod.LORE_NOTES) {
    prog.collectNote(n.id);
  }
  assert.equal(historianUnlocked, true);

  prog.resetForHardcoreDeath();
  assert.equal(prog.data.level, 1);
  assert.equal(prog.getPerkLevel('vitality'), 0);
  // Permanent achievements remain unlocked across runs
  assert.ok(prog.data.achievements.includes('historian'));
});

test('Shove staggers front zombies, Molotov creates damaging fire zone, Frag Grenade blasts zombies, and Generator handles Blackout', async () => {
  const { THREE, zombiesMod, combatMod, inventoryMod, worldMod, utilsMod } = await loadGameModules();
  const scene = new THREE.Scene();
  const textures = utilsMod.createPS2TextureLibrary();
  const collision = new utilsMod.CollisionSystem();
  const cabin = new worldMod.CabinWorld(scene, collision, textures);

  // Generator & Blackout verification
  assert.ok(cabin.generator, 'Cabin has 3D diesel generator');
  assert.ok(cabin.radio, 'Cabin has 3D military radio');
  cabin.blackoutActive = true;
  cabin.update(0.1, true, 0);
  const litDuringBlackoutNoGen = cabin.getLightExposure(false, true).activeCount;
  assert.equal(litDuringBlackoutNoGen, 0, 'Blackout cuts cabin lamps when generator is off');

  cabin.generator.isRunning = true;
  cabin.update(0.1, true, 0);
  const litWithGen = cabin.getLightExposure(false, true).activeCount;
  assert.ok(litWithGen > 0, 'Running generator powers cabin lamps during blackout');

  // Combat throwables & Shove verification
  const env = { phase: 'NIGHT', phaseElapsed: 10, dayNumber: 1 };
  const zm = new zombiesMod.ZombieManager(scene, collision, cabin, env, textures, { gore: true });
  const camera = new THREE.PerspectiveCamera(75, 1.6, 0.1, 100);
  camera.position.set(0, 1.6, 10);
  camera.lookAt(0, 1.0, 6);
  camera.updateMatrixWorld();

  const player = {
    position: new THREE.Vector3(0, 0, 10),
    isDead: false,
    stamina: 100,
    adrenalineTimer: 0,
    playActionAnimation() {},
    triggerSwing() {}
  };
  const inv = new inventoryMod.InventorySystem();
  const combat = new combatMod.CombatSystem(
    scene, camera, player, inv, zm, cabin, collision, textures, { gore: true }
  );

  // 1. Shove [V]
  const z1 = zm.spawnZombie('WALKER', new THREE.Vector3(0, 0, 8.4));
  const pushed = zm.shoveZombies(player.position, new THREE.Vector3(0, 0, -1), 2.4, 1.0);
  assert.equal(pushed, 1);
  assert.ok(z1.staggerTimer > 0.5);
  assert.ok(z1.position.z < 8.0, 'Zombie was physically pushed away');

  // 2. Molotov Fire Zone DoT
  const hpBeforeFire = z1.hp;
  combat.igniteFireZone(z1.position.clone());
  assert.equal(combat.fireZones.length, 1);
  combat.updateThrowablesAndFire(0.2);
  assert.ok(z1.hp < hpBeforeFire, 'Molotov fire zone deals DoT damage to zombie');

  // 3. Frag Grenade AoE Blast
  const z2 = zm.spawnZombie('WALKER', new THREE.Vector3(4, 0, 8));
  combat.detonateFragGrenade(new THREE.Vector3(4.2, 0.1, 8.1));
  assert.ok(!zm.zombies.includes(z2), 'Close-range frag grenade kills Walker and spawns ragdoll');
});
