const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

// Load the actual browser ES modules without changing the CommonJS server package.
async function loadSystems() {
  const THREE = await import('three');
  const CANNON = await import('cannon-es');
  const context = vm.createContext({ console, Math, Uint8Array, Float32Array, Int32Array, document: {
    createElement: () => {
      const canvas = {};
      canvas.getContext = () => ({
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        putImageData: image => { canvas.pixels = image.data; }
      });
      return canvas;
    }
  }});
  const modules = new Map();
  const cannonModule = new vm.SyntheticModule(Object.keys(CANNON), function () { for (const key of Object.keys(CANNON)) this.setExport(key, CANNON[key]); }, { context });
  const threeModule = new vm.SyntheticModule(Object.keys(THREE), function () {
    for (const key of Object.keys(THREE)) this.setExport(key, THREE[key]);
  }, { context });
  function getModule(filename) {
    if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), { context, identifier: filename }));
    return modules.get(filename);
  }
  const linker = (specifier, parent) => specifier === 'three' ? threeModule : specifier === 'cannon-es' ? cannonModule : getModule(path.resolve(path.dirname(parent.identifier), specifier.split('?')[0]));
  const zombieModule = getModule(path.resolve('public/js/zombies.js'));
  await zombieModule.link(linker); await zombieModule.evaluate();
  const combatModule = getModule(path.resolve('public/js/combat.js'));
  await combatModule.link(linker); await combatModule.evaluate();
  const audioModule = getModule(path.resolve('public/js/audio.js'));
  await audioModule.link(linker); await audioModule.evaluate();
  return { THREE, ZombieManager: zombieModule.namespace.ZombieManager, CombatSystem: combatModule.namespace.CombatSystem,
    GameAudio: audioModule.namespace.GameAudio, context };
}

async function setup() {
  const { THREE, ZombieManager, CombatSystem } = await loadSystems();
  const scene = new THREE.Scene();
  const collision = { boxes: [], getSupportHeight: () => 0, resolveHorizontal() {} };
  const cabin = { getCabinEntryPoints: () => [], getDistanceFromCabin: () => 0, occluders: [] };
  const env = { phase: 'DAY', dayNumber: 1 };
  const settings = { gore: true };
  const textures = { fabricDirty: null };
  const manager = new ZombieManager(scene, collision, cabin, env, textures, settings);
  const combat = new CombatSystem(scene, new THREE.PerspectiveCamera(), {}, {}, manager, cabin, collision, textures, settings);
  manager.onZombieKilled = (z, info) => combat.handleZombieKilled(z, info);
  return { THREE, scene, collision, cabin, env, settings, manager, combat };
}

test('all spawn routes are night-only and survivors remain at dawn', async () => {
  const { THREE, env, manager } = await setup();
  const player = { position: new THREE.Vector3() };
  for (let i = 0; i < 10; i++) manager.updateWaveAndHordeDirector(5, player);
  assert.equal(manager.zombies.length, 0);
  assert.equal(manager.spawnZombie('WALKER', new THREE.Vector3()), null);
  env.phase = 'NIGHT';
  manager.updateWaveAndHordeDirector(2, player);
  assert.ok(manager.zombies.length > 0);
  env.phase = 'DAY';
  const count = manager.zombies.length;
  for (let i = 0; i < 10; i++) manager.updateWaveAndHordeDirector(5, player);
  assert.equal(manager.zombies.length, count);
  assert.equal(manager.nightSpawnsRemaining, 0);
});

test('limb wounds stay attached through death, limp and gore toggle', async () => {
  const { THREE, scene, env, settings, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const zombie = manager.spawnZombie('WALKER', new THREE.Vector3(0, 0, 0));
  zombie.yaw = 0;
  scene.updateMatrixWorld(true);
  const foot = zombie.rig.hitboxes.find(h => h.userData.hitZone === 'leftLeg' && h.geometry.type === 'SphereGeometry');
  const position = new THREE.Vector3(); foot.getWorldPosition(position);
  const ray = new THREE.Raycaster(position.clone().add(new THREE.Vector3(0, 0, 1)), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(foot)[0];
  assert.ok(hit, 'foot can be hit independently');
  combat.addImpactWound(hit);
  const wound = foot.children.find(c => c.userData.impactWound);
  assert.ok(wound);
  manager.damageZombie(zombie.id, 20, { hitZone: foot.userData.hitZone, hitPoint: hit.point });
  assert.equal(zombie.legDamage.leftLeg, 20);
  assert.equal(zombie.legDamage.rightLeg, 0);
  manager.animateZombieRig(zombie, 0.1, 1, 5);
  assert.notEqual(zombie.rig.bodyRig.rotation.z, 0);
  manager.damageZombie(zombie.id, 100, { hitZone: 'body', knockDir: new THREE.Vector3(0, 0, 1) });
  assert.equal(manager.hitboxMeshes.length, 0);
  assert.equal(combat.corpses[0].root, zombie.rig.root);
  assert.equal(wound.parent, foot);
  assert.ok(zombie.rig.headPivot.parent && zombie.rig.leftArmPivot.parent && zombie.rig.leftLegPivot.parent);
  for (let i = 0; i < 90; i++) combat.updateCorpses(1 / 60);
  assert.ok(zombie.rig.torsoPivot.getWorldPosition(new THREE.Vector3()).y < 0.9, 'physics lets the body fall');
  settings.gore = false;
  combat.syncGoreSetting();
  assert.equal(wound.parent, null);
  assert.equal(combat.bloodDecals.length, 0);
  combat.addImpactWound(hit);
  assert.equal(foot.children.filter(c => c.userData.impactWound).length, 0);
  combat.clearAll();
  assert.equal(combat.corpses.length, 0);
});


test('all zombie classes have working articulated limbs and stable death poses', async () => {
  const { THREE, env, manager, combat } = await setup();
  env.phase = 'NIGHT';
  for (const key of ['WALKER', 'RUNNER', 'BRUTE', 'CRAWLER', 'SPITTER', 'SCREAMER', 'STALKER']) {
    const z = manager.spawnZombie(key, new THREE.Vector3());
    assert.equal(z.rig.elbows.length, 2);
    assert.equal(z.rig.knees.length, key === 'CRAWLER' ? 0 : 2);
    manager.animateZombieRig(z, 0.1, 1, 3);
    manager.damageZombie(z.id, 999, { hitZone: 'head', knockDir: new THREE.Vector3(0, 0, 1) });
  }
  combat.updateCorpses(0.4);
  for (const corpse of combat.corpses) {
    assert.ok(corpse.pivots.every(p => Number.isFinite(p.rotation.x)));
    assert.ok(corpse.rig.headPivot.parent);
  }
  assert.equal(combat.corpses.length, 7);
});

test('audio unlocks on demand, follows volume, pauses and spatializes', async () => {
  const { THREE, GameAudio, context } = await loadSystems();
  const events = [];
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; },
    setValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; } });
  const node = () => ({ gain: param(), frequency: param(), positionX: param(), positionY: param(), positionZ: param(),
    connect(other) { return other; }, start() { events.push('start'); }, stop() {} });
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 100;
      this.destination = node(); this.listener = { positionX: param(), positionY: param(), positionZ: param(), forwardX: param(), forwardY: param(), forwardZ: param() }; }
    createGain() { return node(); } createBufferSource() { return node(); }
    createBiquadFilter() { return node(); } createOscillator() { return node(); }
    createPanner() { events.push('panner'); return node(); }
    createBuffer(_channels, size) { return { getChannelData: () => new Float32Array(size) }; }
    async resume() { this.state = 'running'; }
  }
  context.window = { AudioContext: FakeAudioContext };
  const settings = { masterVolume: 0.5 };
  const audio = new GameAudio(settings);
  assert.equal(audio.context, null);
  await audio.unlock();
  assert.equal(audio.master.gain.value, 0.5);
  audio.setPlaying(true);
  audio.sound('gunshot');
  audio.sound('impact', new THREE.Vector3(2, 1, 0));
  assert.ok(events.includes('panner'));
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(1, 2, 3);
  audio.update(0.1, camera, [], false);
  assert.equal(audio.context.listener.positionX.value, 1);
  settings.masterVolume = 0; audio.setVolume();
  assert.equal(audio.master.gain.value, 0);
  audio.setPlaying(false);
  const before = events.length; audio.sound('footstep');
  assert.equal(events.length, before);
});


test('zombie skin and clothes use distinct coherent pixel textures and varied silhouettes', async () => {
  const { THREE, env, manager } = await setup();
  const walker = manager.sharedMaterials.WALKER;
  const runner = manager.sharedMaterials.RUNNER;
  assert.notEqual(walker.skin.map, runner.skin.map);
  assert.notEqual(walker.skin.map, walker.shirt.map);
  assert.notEqual(walker.shirt.map, walker.pants.map);
  for (const tex of [walker.skin.map, walker.shirt.map, walker.pants.map]) {
    assert.equal(tex.magFilter, THREE.NearestFilter);
    assert.equal(tex.image.pixels.length, 64 * 64 * 4);
    const values = new Set();
    for (let i = 0; i < tex.image.pixels.length; i += 4) values.add(tex.image.pixels[i]);
    assert.ok(values.size > 12, 'texture contains shaded stains and detail');
  }
  env.phase = 'NIGHT';
  const z1 = manager.spawnZombie('WALKER', new THREE.Vector3());
  const z2 = manager.spawnZombie('WALKER', new THREE.Vector3(3, 0, 0));
  assert.ok(z1.rig.torsoPivot.children.some(c => c.geometry?.type === 'ShapeGeometry'), 'torn clothing');
  assert.ok(z1.rig.headPivot.children.some(c => c.geometry?.type === 'SphereGeometry'));
  assert.notEqual(z1.id, z2.id);
  let disposed = 0;
  walker.skin.map.addEventListener('dispose', () => disposed++);
  manager.disposeMaterials();
  assert.equal(disposed, 1);
});

test('localized layered wounds drip, pools grow, and gore off clears effects', async () => {
  const { THREE, scene, env, settings, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const zombie = manager.spawnZombie('WALKER', new THREE.Vector3());
  scene.updateMatrixWorld(true);
  const foot = zombie.rig.hitboxes.find(h => h.userData.hitZone === 'leftLeg' && h.geometry.type === 'SphereGeometry');
  const footPos = foot.getWorldPosition(new THREE.Vector3());
  const injury = combat.woundNearestPart(zombie, footPos, ['leftLeg', 'rightLeg'], 'heavy');
  assert.equal(injury.hitZone, 'leftLeg');
  const wound = foot.children.find(c => c.userData.impactWound);
  assert.ok(wound);
  assert.equal(wound.children.length, 3);
  assert.equal(wound.userData.hitZone, 'leftLeg');
  combat.updateBleedingWounds(0.6);
  assert.ok(combat.particles.some(p => p.leavesBlood));
  manager.damageZombie(zombie.id, 999, { hitZone: injury.hitZone, hitPoint: injury.hitPoint });
  combat.updateCorpses(0.8);
  assert.equal(combat.bloodDecals.length, 1);
  const pool = combat.bloodDecals[0];
  assert.equal(pool.scale.x, 0.25);
  combat.update(0.5);
  assert.ok(pool.scale.x > 0.25);
  settings.gore = false;
  combat.syncGoreSetting();
  assert.equal(wound.parent, null);
  assert.equal(combat.bleedingWounds.length, 0);
  assert.equal(combat.bloodDecals.length, 0);
  assert.ok(combat.particles.every(p => !p.leavesBlood && p.mesh.material !== combat.sharedMats.blood));
  combat.update(1);
  assert.equal(combat.bloodDecals.length, 0);
});

test('wounds and particle counts remain bounded during repeated hits', async () => {
  const { THREE, scene, env, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const zombie = manager.spawnZombie('WALKER', new THREE.Vector3());
  scene.updateMatrixWorld(true);
  const mesh = zombie.rig.hitboxes.find(h => h.userData.hitZone === 'body');
  const center = mesh.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster(center.clone().add(new THREE.Vector3(0, 0, 1)), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(mesh)[0];
  assert.ok(hit);
  for (let i = 0; i < 60; i++) {
    combat.addImpactWound(hit);
    combat.spawnHitImpactFX(hit.point, true, true);
  }
  assert.equal(mesh.children.filter(c => c.userData.impactWound).length, 6);
  assert.ok(combat.bleedingWounds.length <= 48);
  assert.ok(combat.particles.length <= 180);
  combat.clearAll();
  assert.equal(combat.particles.length, 0);
  assert.equal(combat.bleedingWounds.length, 0);
});

test('only a lethal axe hit on the struck limb severs it; disabling gore restores it', async () => {
  const { THREE, env, settings, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const z = manager.spawnZombie('WALKER', new THREE.Vector3());
  const oldParent = z.rig.leftArmPivot.parent;
  manager.damageZombie(z.id, 100, { hitZone: 'leftArm', canSever: true, knockDir: new THREE.Vector3(0,0,1) });
  const corpse = combat.corpses[0];
  assert.equal(corpse.detached.part, z.rig.leftArmPivot);
  assert.equal(z.rig.leftArmPivot.parent, oldParent);
  assert.equal(corpse.physics.joints.get(z.rig.leftArmPivot).broken, true);
  assert.equal(z.rig.rightArmPivot.parent, z.rig.torsoPivot);
  assert.equal(z.rig.headPivot.parent, z.rig.torsoPivot);
  combat.updateCorpses(0.1);
  settings.gore = false; combat.syncGoreSetting();
  assert.equal(corpse.detached, null);
  assert.equal(corpse.physics.joints.get(z.rig.leftArmPivot).broken, false);
  assert.equal(z.rig.leftArmPivot.parent, oldParent);
  const z2 = manager.spawnZombie('WALKER', new THREE.Vector3());
  manager.damageZombie(z2.id, 100, { hitZone:'head', canSever:true });
  assert.equal(combat.corpses[1].detached, null);
});

test('ragdolls simulate articulated bodies, break joints, drip and clean up physics', async () => {
  const { THREE, scene, env, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const sounds = []; combat.onSound = kind => sounds.push(kind);
  const z = manager.spawnZombie('WALKER', new THREE.Vector3());
  scene.updateMatrixWorld(true);
  manager.damageZombie(z.id, 999, { hitZone: 'leftArm', canSever: true, knockDir: new THREE.Vector3(1, 0, 0) });
  const corpse = combat.corpses[0], rag = corpse.physics;
  assert.equal(rag.nodes.length, 10);
  assert.equal(rag.joints.size, 9);
  assert.ok(rag.joints.get(z.rig.leftArmPivot).broken);
  assert.ok(sounds.includes('bone'));
  for (let i = 0; i < 90; i++) combat.updateCorpses(1 / 60);
  assert.ok(combat.particles.some(p => p.leavesBlood), 'a severed joint produces blood drips');
  const torso = rag.nodes.find(n => n.name === 'body').body;
  assert.ok(torso.position.y > -0.2 && torso.position.y < 0.8, 'corpse settles on terrain');
  assert.ok(Number.isFinite(torso.quaternion.w));
  combat.clearAll();
  assert.equal(combat.ragdoll.world.bodies.length, 0);
  assert.equal(combat.ragdoll.world.constraints.length, 0);
});

test('physics is bounded and floor colliders preserve trapdoor holes', async () => {
  const { THREE, collision, env, manager, combat } = await setup();
  collision.cabinBounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  collision.floors = [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0,
    hole: { minX: 1, maxX: 2, minZ: 1, maxZ: 2 } },
    { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: -2.6, hole: null }];
  env.phase = 'NIGHT';
  for (let i = 0; i < 10; i++) {
    const z = manager.spawnZombie('WALKER', new THREE.Vector3(0, 0, 0));
    manager.damageZombie(z.id, 999, { hitZone: 'body', knockDir: new THREE.Vector3(0, 0, 1) });
  }
  assert.equal(combat.ragdoll.active.length, 8);
  assert.equal(combat.corpses[0].physics, null);
  const rag = combat.ragdoll.active[0];
  const topFloors = rag.statics.filter(b => Math.abs(b.position.y + 0.06) < 0.001);
  assert.equal(topFloors.length, 4);
  for (const b of topFloors) {
    const half = b.shapes[0].halfExtents;
    assert.ok(!(1.5 > b.position.x-half.x && 1.5 < b.position.x+half.x &&
      1.5 > b.position.z-half.z && 1.5 < b.position.z+half.z), 'the hatch is not covered by physics');
  }
  combat.clearAll();
  assert.equal(combat.ragdoll.world.bodies.length, 0);
  assert.equal(combat.ragdoll.world.constraints.length, 0);
});

test('a ragdoll can fall through a hatch onto the basement floor', async () => {
  const { THREE, collision, env, manager, combat } = await setup();
  collision.cabinBounds = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };
  collision.floors = [
    { minX: -6, maxX: 6, minZ: -6, maxZ: 6, y: 0, hole: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 } },
    { minX: -6, maxX: 6, minZ: -6, maxZ: 6, y: -2.6, hole: null }
  ];
  env.phase = 'NIGHT';
  const z = manager.spawnZombie('WALKER', new THREE.Vector3());
  manager.damageZombie(z.id, 999, { hitZone: 'body', knockDir: new THREE.Vector3(0, 0, 0) });
  for (let i = 0; i < 180; i++) combat.updateCorpses(1 / 60);
  const y = combat.corpses[0].physics.nodes.find(n => n.name === 'body').body.position.y;
  assert.ok(y < -1.7 && y > -2.7, `landed in the basement: ${y}`);
  combat.clearAll();
});

test('impact sound distinguishes flesh and hard surfaces without requiring gore', async () => {
  const { THREE, combat, settings } = await setup();
  const sounds = []; combat.onSound = kind => sounds.push(kind);
  settings.gore = false;
  combat.spawnHitImpactFX(new THREE.Vector3(), true);
  combat.spawnHitImpactFX(new THREE.Vector3(), false);
  assert.deepEqual(sounds, ['flesh', 'impact']);
  assert.ok(combat.particles.every(p => !p.leavesBlood));
  combat.clearAll();
});

test('shooting foot/leg severs only that lower leg, collapses zombie into crawler, and never detaches unhit limbs on death', async () => {
  const { THREE, scene, env, settings, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const z = manager.spawnZombie('WALKER', new THREE.Vector3(0, 0, 0));
  scene.updateMatrixWorld(true);
  const bindHead = z.rig.headPivot.position.clone();
  const bindLeftArm = z.rig.leftArmPivot.position.clone();
  const bindRightArm = z.rig.rightArmPivot.position.clone();

  // Heavy shot to left foot/leg while alive (<80 HP so zombie survives crippled!)
  const res = manager.damageZombie(z.id, 42, {
    hitZone: 'leftLeg',
    subZone: 'leftFoot',
    allowLiveSever: true,
    knockDir: new THREE.Vector3(0, 0, -1),
    knockForce: 0.45
  });
  assert.equal(res.killed, false);
  assert.equal(res.limbSevered, true);
  assert.equal(z.forcedCrawler, true);
  assert.equal(z.severedLive.leftLeg, true);
  assert.equal(z.severedLive.rightLeg, false);
  assert.equal(z.severedLive.leftArm, false);
  assert.equal(z.severedLive.rightArm, false);
  assert.equal(z.rig.knees[0].visible, false);
  assert.equal(z.rig.knees[1].visible, true);
  assert.equal(combat.severedLimbs.length, 1);

  // Animate crawler transition and finish off with torso shot
  manager.animateZombieRig(z, 0.25, 0.8, 3.0);
  assert.ok(z.rig.torsoPivot.position.y < 0.7, 'crippled zombie collapses toward floor');

  manager.damageZombie(z.id, 90, {
    hitZone: 'body',
    knockDir: new THREE.Vector3(0, 0, -1),
    knockForce: 0.85
  });
  for (let i = 0; i < 60; i++) combat.update(1 / 60);

  // Unhit head & arms never detach from their anatomical sockets!
  assert.ok(z.rig.headPivot.position.distanceTo(bindHead) < 0.001);
  assert.ok(z.rig.leftArmPivot.position.distanceTo(bindLeftArm) < 0.001);
  assert.ok(z.rig.rightArmPivot.position.distanceTo(bindRightArm) < 0.001);

  // Toggling gore off cleans up severed chunks and restores visibility
  settings.gore = false;
  combat.syncGoreSetting();
  assert.equal(combat.severedLimbs.length, 0);
  combat.clearAll();
});

test('heavy caliber headshot shatters cranium without detaching limbs and restores when gore disabled', async () => {
  const { THREE, scene, env, settings, manager, combat } = await setup();
  env.phase = 'NIGHT';
  const z = manager.spawnZombie('RUNNER', new THREE.Vector3(0, 0, 0));
  scene.updateMatrixWorld(true);
  manager.damageZombie(z.id, 120, {
    hitZone: 'head',
    heavyHeadshot: true,
    knockDir: new THREE.Vector3(0, 0, -1),
    knockForce: 0.75
  });
  const corpse = combat.corpses[0];
  assert.ok(corpse.headShattered);
  assert.equal(corpse.rig.craniumGroup.visible, false);
  assert.equal(corpse.detached, null);
  settings.gore = false;
  combat.syncGoreSetting();
  assert.equal(corpse.headShattered, null);
  assert.equal(corpse.rig.craniumGroup.visible, true);
  combat.clearAll();
});
