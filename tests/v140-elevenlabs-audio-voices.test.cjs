const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

async function loadAudioModule() {
  const THREE = await import('three');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/'
  });
  const context = vm.createContext({
    window: dom.window,
    document: dom.window.document,
    console,
    Math,
    Date,
    Float32Array,
    Uint8Array,
    setTimeout,
    clearTimeout
  });
  const cache = new Map();
  const threeMod = new vm.SyntheticModule(
    Object.keys(THREE),
    function () {
      for (const k of Object.keys(THREE)) this.setExport(k, THREE[k]);
    },
    { context }
  );
  await threeMod.link(() => threeMod);
  await threeMod.evaluate();

  const jsRoot = path.join(__dirname, '..', 'public', 'js');
  async function loadJs(file) {
    const clean = file.split('?')[0];
    if (cache.has(clean)) return cache.get(clean);
    const code = fs.readFileSync(path.join(jsRoot, clean), 'utf8');
    const mod = new vm.SourceTextModule(code, {
      context,
      identifier: clean
    });
    cache.set(clean, mod);
    await mod.link(async (spec) => {
      if (spec === 'three') return threeMod;
      if (spec.startsWith('./')) return loadJs(spec.slice(2));
      throw new Error(`Unexpected specifier: ${spec}`);
    });
    await mod.evaluate();
    return mod;
  }

  const audioMod = await loadJs('audio.js');
  return { THREE, dom, audio: audioMod.namespace };
}

class FakeParam {
  constructor(v = 0) {
    this.value = v;
  }
  setValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
  exponentialRampToValueAtTime(v) { this.value = v; }
  setTargetAtTime(v) { this.value = v; }
}

class FakeAudioNode {
  constructor() {
    this.connections = [];
  }
  connect(dest) {
    this.connections.push(dest);
    return dest;
  }
}

function createFakeAudioEnv() {
  const events = {
    startedBuffers: [],
    stoppedBuffers: [],
    filters: [],
    panners: []
  };

  class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 1.0;
      this.sampleRate = 44100;
      this.destination = new FakeAudioNode();
      this.listener = {
        positionX: new FakeParam(),
        positionY: new FakeParam(),
        positionZ: new FakeParam(),
        forwardX: new FakeParam(),
        forwardY: new FakeParam(),
        forwardZ: new FakeParam(-1),
        upX: new FakeParam(),
        upY: new FakeParam(1),
        upZ: new FakeParam()
      };
    }
    createDynamicsCompressor() {
      const n = new FakeAudioNode();
      n.threshold = new FakeParam();
      n.knee = new FakeParam();
      n.ratio = new FakeParam();
      n.attack = new FakeParam();
      n.release = new FakeParam();
      return n;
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
      events.filters.push(n);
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
      n.buffer = null;
      n.loop = false;
      n.playbackRate = new FakeParam(1);
      n.start = () => { events.startedBuffers.push(n); };
      n.stop = () => { events.stoppedBuffers.push(n); };
      return n;
    }
    createPanner() {
      const n = new FakeAudioNode();
      n.positionX = new FakeParam();
      n.positionY = new FakeParam();
      n.positionZ = new FakeParam();
      events.panners.push(n);
      return n;
    }
  }

  return { FakeAudioContext, events };
}

test('v1.4.1 Pillar 1: All 83 real audio files exist (>8KB), Player has ZERO spoken voice lines, and zero API keys exist in workspace', async () => {
  const { audio } = await loadAudioModule();
  const manifest = audio.ELEVENLABS_AUDIO_MANIFEST;
  const keys = Object.keys(manifest);
  assert.equal(keys.length, 85, 'Manifest must register 85 real audio assets (6 loops + 57 SFX + 10 PT-BR Radio + 8 Elias + 4 Lore recordings)');
  assert.ok(!keys.some((k) => k.startsWith('player_')), 'Player must have ZERO spoken voice lines');

  const publicDir = path.join(__dirname, '..', 'public');
  assert.ok(
    !fs.existsSync(path.join(publicDir, 'assets', 'audio', 'voices', 'player')),
    'voices/player directory must be removed for silent Bodycam protagonist'
  );

  let totalBytes = 0;
  for (const [key, relUrl] of Object.entries(manifest)) {
    const absPath = path.join(publicDir, relUrl.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(absPath), `Missing audio asset for ${key}: ${absPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size >= 8000, `Audio asset ${key} too small (${stat.size} bytes)`);
    totalBytes += stat.size;
  }
  assert.ok(totalBytes > 7_000_000, `Expected >7MB total audio bank, got ${totalBytes}`);

  // Security invariant: zero leaked API keys anywhere in project files
  const scanDirs = [path.join(__dirname, '..', 'public', 'js'), path.join(__dirname, '..', 'server'), __dirname];
  for (const dir of scanDirs) {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isFile()) {
        const text = fs.readFileSync(full, 'utf8');
        assert.ok(!/sk_[a-f0-9]{32,}/i.test(text), `API key leak check failed in ${full}`);
      }
    }
  }
});

test('v1.4.0 Pillar 2: Hybrid Sample + Procedural SFX playback and 6-layer seamless ambient loop upgrade', async () => {
  const { THREE, dom, audio } = await loadAudioModule();
  const { FakeAudioContext, events } = createFakeAudioEnv();
  dom.window.AudioContext = FakeAudioContext;

  const ga = new audio.GameAudio({ masterVolume: 0.85, sfxVolume: 0.85, ambientVolume: 0.8 });
  await ga.unlock();
  ga.setPlaying(true);

  // Fallback procedural works before buffers load
  ga.sound('gunshot');
  ga.sound('footstep', null, { surface: 'stone', sprint: true });
  ga.sound('door_locked_hit');
  ga.sound('door_locked_breach');

  // Populate decoded ElevenLabs buffers and verify sample routing + surface/class resolution
  for (const key of [
    'pistol_shot',
    'shotgun_shot',
    'footstep_stone',
    'footstep_grass',
    'footstep_wood',
    'zombie_groan_brute',
    'zombie_groan_runner',
    'well_water_draw',
    'tornado_siren',
    'door_locked_hit',
    'door_locked_breach'
  ]) {
    ga.sampleBuffers.set(key, { tag: key, duration: 1.5 });
  }

  const beforeCount = events.startedBuffers.length;
  ga.sound('gunshot', new THREE.Vector3(1, 1, 1));
  ga.sound('footstep', null, { surface: 'stone', sprint: true });
  ga.sound('groan', new THREE.Vector3(4, 0, -4), 'BRUTE');
  ga.sound('well_water', new THREE.Vector3(-8, 0, 4));
  ga.sound('door_locked_hit', new THREE.Vector3(0, 1, 5));
  ga.sound('door_locked_breach', new THREE.Vector3(0, 1, 5));

  const recentTags = events.startedBuffers.slice(beforeCount).map((s) => s.buffer?.tag);
  assert.deepEqual(recentTags, [
    'pistol_shot',
    'footstep_stone',
    'zombie_groan_brute',
    'well_water_draw',
    'door_locked_hit',
    'door_locked_breach'
  ]);

  // Seamless ambient loop upgrade for all 6 continuous layers
  for (const loopKey of [
    'loop_wind_forest',
    'loop_heavy_rain',
    'loop_horror_drone',
    'loop_fireplace',
    'loop_generator',
    'loop_tornado_roar'
  ]) {
    const loopBuf = { tag: loopKey, duration: 12.0 };
    ga.sampleBuffers.set(loopKey, loopBuf);
    ga.upgradeAmbientLayerToSample(loopKey, loopBuf);
  }
  assert.equal(ga.ambient.wind.src.buffer.tag, 'loop_wind_forest');
  assert.equal(ga.ambient.canopy.src.buffer.tag, 'loop_heavy_rain');
  assert.equal(ga.ambient.droneSampleSrc.buffer.tag, 'loop_horror_drone');
  assert.equal(ga.ambient.fire.src.buffer.tag, 'loop_fireplace');
  assert.equal(ga.ambient.genSampleSrc.buffer.tag, 'loop_generator');
  assert.equal(ga.ambient.tornadoNoise.src.buffer.tag, 'loop_tornado_roar');
});

test('v1.4.1 Pillar 3: Multi-channel PT-BR Voice Engine (VHF 142.8 MHz filter, 3D Elias spatialization, cooldowns, Lore stop) & silent Player check', async () => {
  const { THREE, dom, audio } = await loadAudioModule();
  const { FakeAudioContext, events } = createFakeAudioEnv();
  dom.window.AudioContext = FakeAudioContext;

  const ga = new audio.GameAudio({ masterVolume: 0.9, sfxVolume: 0.9, ambientVolume: 0.8 });
  await ga.unlock();
  ga.setPlaying(true);

  for (const k of Object.keys(audio.ELEVENLABS_AUDIO_MANIFEST)) {
    if (
      k.startsWith('radio_') ||
      k.startsWith('elias_') ||
      (k.startsWith('frag_') && k !== 'frag_explosion')
    ) {
      ga.sampleBuffers.set(k, { tag: k, duration: 4.5 });
    }
  }
  ga.sampleBuffers.set('radio_static_tune', { tag: 'radio_static_tune', duration: 1.2 });

  // 1. Radio 142.8 MHz creates natural highpass + lowpass VHF walkie-talkie filter chain + static squelch
  const filtersBefore = events.filters.length;
  assert.equal(ga.playVoice('radio_tornado_touchdown', { globalBroadcast: true }), true);
  const newFilters = events.filters.slice(filtersBefore);
  assert.ok(newFilters.some((f) => f.type === 'highpass' && f.frequency.value === 340));
  assert.ok(newFilters.some((f) => f.type === 'lowpass' && f.frequency.value === 3450));

  // 2. Sargento Elias 3D attic voice creates spatial panner at Elias coordinates
  const pannersBefore = events.panners.length;
  assert.equal(
    ga.playVoice('elias_daily_gift', { worldPos: new THREE.Vector3(2.4, 3.6, -1.5) }),
    true
  );
  assert.equal(events.panners.length, pannersBefore + 1);
  assert.equal(events.panners.at(-1).positionY.value, 3.6);

  // 3. Cooldown anti-spam works cleanly on sniper callouts
  assert.equal(ga.playVoice('elias_overwatch_shot', { cooldownMs: 26000 }), true);
  assert.equal(ga.playVoice('elias_overwatch_shot', { cooldownMs: 26000 }), false);

  // 4. Story Fragment voice starts on 'lore' channel and stops cleanly when modal closes
  assert.equal(ga.playVoice('frag_camp_burned'), true);
  assert.ok(ga.activeVoices.has('lore'));
  ga.stopVoiceChannel('lore');
  assert.ok(!ga.activeVoices.has('lore'));

  // 5. Verify all 22 PT-BR voice keys are wired and main.js has ZERO spoken player_* voices
  const mainSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'main.js'), 'utf8');
  assert.ok(!mainSource.includes('player_low_ammo') && !mainSource.includes('player_reloading') && !mainSource.includes('player_hurt_grunt'));

  const combinedSource =
    mainSource +
    '\n' +
    fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'ui.js'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'progression.js'), 'utf8');

  const voiceKeys = Object.keys(audio.ELEVENLABS_AUDIO_MANIFEST).filter(
    (k) =>
      (k.startsWith('radio_') && k !== 'radio_static_tune') ||
      k.startsWith('elias_') ||
      (k.startsWith('frag_') && k !== 'frag_explosion')
  );
  assert.equal(voiceKeys.length, 22, 'Must have 22 PT-BR voice keys (10 Radio + 8 Elias + 4 Lore)');
  for (const vk of voiceKeys) {
    assert.ok(combinedSource.includes(vk), `Voice key ${vk} must be wired in gameplay/UI/story code`);
  }
});
