import * as THREE from 'three';
import { clamp } from './utils.js?v=1.6.2';

export const ELEVENLABS_AUDIO_MANIFEST = {
  // 6 Camadas Contínuas de Ambiência (Seamless Loops)
  loop_wind_forest: './assets/audio/ambient/loop_wind_forest.mp3',
  loop_heavy_rain: './assets/audio/ambient/loop_heavy_rain.mp3',
  loop_horror_drone: './assets/audio/ambient/loop_horror_drone.mp3',
  loop_fireplace: './assets/audio/ambient/loop_fireplace.mp3',
  loop_generator: './assets/audio/ambient/loop_generator.mp3',
  loop_tornado_roar: './assets/audio/ambient/loop_tornado_roar.mp3',

  // Armas, Combate & Gore
  pistol_shot: './assets/audio/sfx/pistol_shot.mp3',
  smg_shot: './assets/audio/sfx/smg_shot.mp3',
  shotgun_shot: './assets/audio/sfx/shotgun_shot.mp3',
  rifle_shot: './assets/audio/sfx/rifle_shot.mp3',
  weapon_reload: './assets/audio/sfx/weapon_reload.mp3',
  weapon_dry_click: './assets/audio/sfx/weapon_dry_click.mp3',
  low_ammo_ping: './assets/audio/sfx/low_ammo_ping.mp3',
  melee_swing: './assets/audio/sfx/melee_swing.mp3',
  shove_impact: './assets/audio/sfx/shove_impact.mp3',
  hit_flesh: './assets/audio/sfx/hit_flesh.mp3',
  headshot_splatter: './assets/audio/sfx/headshot_splatter.mp3',
  bone_break: './assets/audio/sfx/bone_break.mp3',
  molotov_shatter_fire: './assets/audio/sfx/molotov_shatter_fire.mp3',
  frag_explosion: './assets/audio/sfx/frag_explosion.mp3',

  // Zumbis (7 Classes)
  zombie_groan_walker: './assets/audio/sfx/zombie_groan_walker.mp3',
  zombie_groan_runner: './assets/audio/sfx/zombie_groan_runner.mp3',
  zombie_groan_brute: './assets/audio/sfx/zombie_groan_brute.mp3',
  zombie_screamer: './assets/audio/sfx/zombie_screamer.mp3',
  zombie_acid_spit: './assets/audio/sfx/zombie_acid_spit.mp3',
  zombie_attack_bite: './assets/audio/sfx/zombie_attack_bite.mp3',
  zombie_brute_step: './assets/audio/sfx/zombie_brute_step.mp3',

  // Clima, Cabana, Armadilhas & Sobrevivência
  thunder_crack: './assets/audio/sfx/thunder_crack.mp3',
  tornado_siren: './assets/audio/sfx/tornado_siren.mp3',
  tornado_debris_hit: './assets/audio/sfx/tornado_debris_hit.mp3',
  radio_static_tune: './assets/audio/sfx/radio_static_tune.mp3',
  nightvision_on: './assets/audio/sfx/nightvision_on.mp3',
  wave_horn: './assets/audio/sfx/wave_horn.mp3',
  dawn_chime: './assets/audio/sfx/dawn_chime.mp3',
  well_water_draw: './assets/audio/sfx/well_water_draw.mp3',
  door_creak: './assets/audio/sfx/door_creak.mp3',
  door_locked_hit: './assets/audio/sfx/door_locked_hit.mp3',
  door_locked_breach: './assets/audio/sfx/door_locked_breach.mp3',
  window_slide: './assets/audio/sfx/window_slide.mp3',
  glass_break: './assets/audio/sfx/glass_break.mp3',
  hammer_nail: './assets/audio/sfx/hammer_nail.mp3',
  crowbar_pry: './assets/audio/sfx/crowbar_pry.mp3',
  wood_break: './assets/audio/sfx/wood_break.mp3',
  barbed_wire: './assets/audio/sfx/barbed_wire.mp3',
  bear_trap_arm: './assets/audio/sfx/bear_trap_arm.mp3',
  bear_trap_snap: './assets/audio/sfx/bear_trap_snap.mp3',
  footstep_wood: './assets/audio/sfx/footstep_wood.mp3',
  footstep_grass: './assets/audio/sfx/footstep_grass.mp3',
  footstep_stone: './assets/audio/sfx/footstep_stone.mp3',
  heartbeat_loop: './assets/audio/sfx/heartbeat_loop.mp3',
  breath_exhausted: './assets/audio/sfx/breath_exhausted.mp3',
  owl_hoot: './assets/audio/sfx/owl_hoot.mp3',
  cricket_night: './assets/audio/sfx/cricket_night.mp3',
  forest_bird: './assets/audio/sfx/forest_bird.mp3',
  twig_snap: './assets/audio/sfx/twig_snap.mp3',
  distant_howl: './assets/audio/sfx/distant_howl.mp3',
  cabin_creak: './assets/audio/sfx/cabin_creak.mp3',
  page_turn: './assets/audio/sfx/page_turn.mp3',
  loot_pickup: './assets/audio/sfx/loot_pickup.mp3',
  crate_rummage: './assets/audio/sfx/crate_rummage.mp3',
  consume_item: './assets/audio/sfx/consume_item.mp3',
  flashlight_click: './assets/audio/sfx/flashlight_click.mp3',
  platinum_fanfare: './assets/audio/sfx/platinum_fanfare.mp3',

  // Dublagens PT-BR Nativas: Rádio Militar 142.8 MHz (10)
  radio_nightfall: './assets/audio/voices/radio/radio_nightfall.wav',
  radio_storm: './assets/audio/voices/radio/radio_storm.wav',
  radio_heavy_rain: './assets/audio/voices/radio/radio_heavy_rain.wav',
  radio_blackout: './assets/audio/voices/radio/radio_blackout.wav',
  radio_blood_moon: './assets/audio/voices/radio/radio_blood_moon.mp3',
  radio_tornado_forming: './assets/audio/voices/radio/radio_tornado_forming.mp3',
  radio_tornado_touchdown: './assets/audio/voices/radio/radio_tornado_touchdown.mp3',
  radio_airdrop_inbound: './assets/audio/voices/radio/radio_airdrop_inbound.wav',
  radio_no_signal_cooldown: './assets/audio/voices/radio/radio_no_signal_cooldown.wav',
  radio_story_finale_491782: './assets/audio/voices/radio/radio_story_finale_491782.mp3',

  // Dublagens PT-BR: Sargento Elias no Sótão (8)
  elias_daily_gift: './assets/audio/voices/elias/elias_daily_gift.mp3',
  elias_trade_done: './assets/audio/voices/elias/elias_trade_done.mp3',
  elias_trade_need_items: './assets/audio/voices/elias/elias_trade_need_items.mp3',
  elias_torn_book_spawn: './assets/audio/voices/elias/elias_torn_book_spawn.mp3',
  elias_final_page_confession: './assets/audio/voices/elias/elias_final_page_confession.mp3',
  elias_overwatch_shot: './assets/audio/voices/elias/elias_overwatch_shot.mp3',
  elias_tornado_warning: './assets/audio/voices/elias/elias_tornado_warning.mp3',
  elias_blood_moon: './assets/audio/voices/elias/elias_blood_moon.mp3',

  // Gravações Dubladas de Áudio/Relatos Pessoais do Dossiê Eclipse (4 — Operador Bodycam 100% silencioso)
  frag_elias_book: './assets/audio/voices/lore/frag_elias_book.mp3',
  frag_basement_ledger: './assets/audio/voices/lore/frag_basement_ledger.mp3',
  frag_camp_burned: './assets/audio/voices/lore/frag_camp_burned.mp3',
  frag_elias_confession: './assets/audio/voices/lore/frag_elias_confession.mp3'
};

// Engine Híbrida ElevenLabs + Web Audio API 3D v1.4.4:
// - 93 bancos reais gerados via ElevenLabs (6 loops contínuos, 55 SFX táticos/terror e 32 dublagens PT-BR)
// - Cadeia de filtro VHF Walkie-Talkie 142.8 MHz em tempo real para transmissões de rádio + espacialização 3D HRTF/equalpower
// - Fallback procedural instantâneo para carregamento assíncrono zero-bloqueio e compatibilidade total com testes Node
export class GameAudio {
  constructor(settings) {
    this.settings = settings || {};
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.ambientBus = null;
    this.voiceBus = null;
    this.limiter = null;
    this.whiteNoise = null;
    this.brownNoise = null;
    this.ambient = null;
    this.playing = false;

    this.sampleBuffers = new Map();
    this.sampleLoadStarted = false;
    this.activeVoices = new Map();
    this.voiceCooldowns = new Map();

    this.groanTimer = 1.6;
    this.heartTimer = 0.8;
    this.breathTimer = 1.4;
    this.cricketTimer = 0.8;
    this.wildlifeTimer = 2.5;
    this.nightFoleyTimer = 5.0;
    this.creakTimer = 4.2;
    this.firePopTimer = 0.45;
  }

  get context() {
    return this.ctx;
  }

  /**
   * O Android/WebView pode fechar o AudioContext (pressao de memoria, segundo plano).
   * Sem isso, cada `createBufferSource()`/`createGain()` lanca e derruba o frame.
   * Recria no maximo a cada 2.5s e retorna false enquanto o novo contexto nao existe.
   */
  ensureLiveContext() {
    if (this.ctx && this.ctx.state !== 'closed') return true;
    if (!this.ctx) return false;
    const now = Date.now();
    if (now - (this.lastContextReviveAt || 0) < 2500) return false;
    this.lastContextReviveAt = now;
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this.sfxBus = null;
    this.ambientBus = null;
    this.voiceBus = null;
    try {
      this.unlock().catch(() => {});
    } catch (_err) {}
    return false;
  }

  async unlock() {
    const AudioCtx =
      typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AudioCtx) return;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -7;
        this.limiter.knee.value = 12;
        this.limiter.ratio.value = 6;
        this.limiter.attack.value = 0.003;
        this.limiter.release.value = 0.16;
        this.limiter.connect(this.ctx.destination);
        this.master.connect(this.limiter);
      } else {
        this.master.connect(this.ctx.destination);
      }

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.connect(this.master);

      this.voiceBus = this.ctx.createGain();
      this.voiceBus.connect(this.master);

      this.buildNoiseBuffers();
      this.startAmbient();
      this.preloadSampleBank();
    }

    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      await this.ctx.resume().catch(() => {});
    }
    this.setVolume();
  }

  buildNoiseBuffers() {
    const len = this.ctx.sampleRate * 3;
    this.whiteNoise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    this.brownNoise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);

    const wOut = this.whiteNoise.getChannelData(0);
    const bOut = this.brownNoise.getChannelData(0);
    let lastBrown = 0;

    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wOut[i] = w;
      lastBrown = (lastBrown + 0.025 * w) / 1.025;
      bOut[i] = clamp(lastBrown * 3.4, -1, 1);
    }
  }

  setPlaying(playing) {
    this.playing = Boolean(playing);
    this.setVolume();
  }

  setVolume() {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ensureLiveContext();
      return;
    }
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    const masterVol = this.settings.masterVolume ?? 0.8;
    const sfxVol = this.settings.sfxVolume ?? 0.85;
    const ambVol = this.settings.ambientVolume ?? 0.92;

    this.master.gain.setTargetAtTime(clamp(masterVol, 0, 1.35), now, 0.04);

    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(clamp(sfxVol * 1.12, 0, 1.35), now, 0.05);
    }
    if (this.voiceBus) {
      this.voiceBus.gain.setTargetAtTime(clamp(sfxVol * 1.24, 0, 1.45), now, 0.05);
    }
    if (this.ambientBus) {
      const targetAmb = this.playing ? clamp(ambVol * 1.12, 0, 1.35) : 0;
      this.ambientBus.gain.setTargetAtTime(targetAmb, now, 0.06);
    }
  }

  makeLoopNoise(buffer, filterType, freq, q = 0.8) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    if (filter.Q) filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(filter);
    filter.connect(gain);
    src.start();
    return { src, filter, gain };
  }

  makeSpatialPanner(x, y, z, refDist = 2.6, maxDist = 26, rolloff = 1.25) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = refDist;
    p.maxDistance = maxDist;
    p.rolloffFactor = rolloff;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else {
      p.setPosition(x, y, z);
    }
    return p;
  }

  startAmbient() {
    if (!this.ctx || this.ambient) return;

    // 1. Vento na mata com rajadas orgânicas (LFO duplo modulando filtro e volume)
    const wind = this.makeLoopNoise(this.brownNoise, 'bandpass', 390, 0.65);
    wind.gain.gain.value = 0.22;
    wind.gain.connect(this.ambientBus);

    const windLfo = this.ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.13;
    const windLfoDepth = this.ctx.createGain();
    windLfoDepth.gain.value = 145;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(wind.filter.frequency);
    windLfo.start();

    const gustLfo = this.ctx.createOscillator();
    gustLfo.type = 'sine';
    gustLfo.frequency.value = 0.07;
    const gustDepth = this.ctx.createGain();
    gustDepth.gain.value = 0.055;
    gustLfo.connect(gustDepth);
    gustDepth.connect(wind.gain.gain);
    gustLfo.start();

    // 2. Farfalhar de copas das árvores / Chuva torrencial em tempestades
    const canopy = this.makeLoopNoise(this.whiteNoise, 'bandpass', 1350, 0.55);
    canopy.gain.gain.value = 0.045;
    canopy.gain.connect(this.ambientBus);

    // 3. Sub-drone atmosférico PS2 (tensão sutil de dia, terror denso à noite / Lua de Sangue)
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 155;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.045;
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambientBus);

    const droneA = this.ctx.createOscillator();
    droneA.type = 'triangle';
    droneA.frequency.value = 55.0;
    const droneB = this.ctx.createOscillator();
    droneB.type = 'sawtooth';
    droneB.frequency.value = 55.45;
    const droneBGain = this.ctx.createGain();
    droneBGain.gain.value = 0.35;
    droneA.connect(droneFilter);
    droneB.connect(droneBGain);
    droneBGain.connect(droneFilter);
    droneA.start();
    droneB.start();

    // 4. Lareira 3D da cabana (-4.72, 0.68, 3.68) — brasa viva contínua
    const fire = this.makeLoopNoise(this.brownNoise, 'bandpass', 280, 0.85);
    const firePanner = this.makeSpatialPanner(-4.72, 0.68, 3.68, 2.2, 16, 1.35);
    fire.gain.gain.value = 0.24;
    fire.gain.connect(firePanner);
    firePanner.connect(this.ambientBus);

    // 5. Gerador Diesel 3D (6.55, 0.4, 2.35) — ronco mecânico contínuo quando ligado
    const genFilter = this.ctx.createBiquadFilter();
    genFilter.type = 'lowpass';
    genFilter.frequency.value = 210;
    const genGain = this.ctx.createGain();
    genGain.gain.value = 0.0001;
    const genPanner = this.makeSpatialPanner(6.55, 0.4, 2.35, 2.8, 28, 1.2);

    const genOsc = this.ctx.createOscillator();
    genOsc.type = 'sawtooth';
    genOsc.frequency.value = 47;
    const genSub = this.ctx.createOscillator();
    genSub.type = 'square';
    genSub.frequency.value = 23.5;
    const genSubGain = this.ctx.createGain();
    genSubGain.gain.value = 0.45;

    const genChug = this.ctx.createOscillator();
    genChug.type = 'sine';
    genChug.frequency.value = 15.5;
    const genChugDepth = this.ctx.createGain();
    genChugDepth.gain.value = 42;
    genChug.connect(genChugDepth);
    genChugDepth.connect(genFilter.frequency);

    genOsc.connect(genFilter);
    genSub.connect(genSubGain);
    genSubGain.connect(genFilter);
    genFilter.connect(genGain);
    genGain.connect(genPanner);
    genPanner.connect(this.ambientBus);
    genOsc.start();
    genSub.start();
    genChug.start();

    // 6. Tornado Supercélula 3D — rugido grave de locomotiva + uivo ciclônico espacializado
    const tornadoNoise = this.makeLoopNoise(this.brownNoise, 'lowpass', 240, 0.9);
    const tornadoHowl = this.makeLoopNoise(this.whiteNoise, 'bandpass', 620, 1.35);
    const tornadoSub = this.ctx.createOscillator();
    tornadoSub.type = 'sawtooth';
    tornadoSub.frequency.value = 36.5;
    const tornadoSubFilter = this.ctx.createBiquadFilter();
    tornadoSubFilter.type = 'lowpass';
    tornadoSubFilter.frequency.value = 92;
    const tornadoSubGain = this.ctx.createGain();
    tornadoSubGain.gain.value = 0.0001;
    const tornadoPanner = this.makeSpatialPanner(0, 38, -36, 9.0, 120, 0.85);

    tornadoSub.connect(tornadoSubFilter);
    tornadoSubFilter.connect(tornadoSubGain);
    tornadoNoise.gain.connect(tornadoPanner);
    tornadoHowl.gain.connect(tornadoPanner);
    tornadoSubGain.connect(tornadoPanner);
    tornadoPanner.connect(this.ambientBus);
    tornadoSub.start();

    this.ambient = {
      wind,
      canopy,
      droneFilter,
      droneGain,
      droneA,
      droneB,
      fire,
      firePanner,
      genOsc,
      genSub,
      genGain,
      genFilter,
      tornadoNoise,
      tornadoHowl,
      tornadoSub,
      tornadoSubGain,
      tornadoPanner
    };
  }

  preloadSampleBank() {
    if (
      this.sampleLoadStarted ||
      !this.ctx ||
      typeof this.ctx.decodeAudioData !== 'function' ||
      typeof fetch !== 'function'
    ) {
      return;
    }
    // Só dispara o fetch em ambiente de navegador HTTP/HTTPS real (evita ruído em testes JSDOM localhost)
    if (
      typeof window !== 'undefined' &&
      window.location &&
      window.location.hostname === 'localhost' &&
      !window.location.port
    ) {
      return;
    }

    this.sampleLoadStarted = true;
    const entries = Object.entries(ELEVENLABS_AUDIO_MANIFEST);
    let cursor = 0;
    const worker = async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        const [key, url] = entries[idx];
        try {
          const res = await fetch(`${url}?v=1.6.2`);
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          if (!arr || arr.byteLength < 256) continue;
          const audioBuf = await this.ctx.decodeAudioData(arr.slice(0));
          if (audioBuf) {
            this.sampleBuffers.set(key, audioBuf);
            if (key.startsWith('loop_')) {
              this.upgradeAmbientLayerToSample(key, audioBuf);
            }
          }
        } catch {
          // Mantém fallback procedural caso algum arquivo falte
        }
      }
    };
    for (let w = 0; w < 6; w++) {
      worker();
    }
  }

  upgradeAmbientLayerToSample(loopKey, audioBuf) {
    if (!this.ctx || !this.ambient || !audioBuf) return;
    const a = this.ambient;
    const makeSampleLoop = (destNode, filterFreq = null) => {
      const src = this.ctx.createBufferSource();
      src.buffer = audioBuf;
      src.loop = true;
      src.connect(destNode);
      src.start(0);
      if (filterFreq && destNode.frequency) {
        destNode.frequency.value = filterFreq;
      }
      return src;
    };

    try {
      if (loopKey === 'loop_wind_forest' && a.wind) {
        try { a.wind.src.stop(); } catch {}
        a.wind.filter.type = 'lowpass';
        a.wind.src = makeSampleLoop(a.wind.filter, 2400);
      } else if (loopKey === 'loop_heavy_rain' && a.canopy) {
        try { a.canopy.src.stop(); } catch {}
        a.canopy.filter.type = 'lowpass';
        a.canopy.src = makeSampleLoop(a.canopy.filter, 3200);
      } else if (loopKey === 'loop_horror_drone' && a.droneFilter) {
        try { a.droneA.stop(); } catch {}
        try { a.droneB.stop(); } catch {}
        a.droneFilter.frequency.value = 900;
        a.droneSampleSrc = makeSampleLoop(a.droneFilter, 900);
      } else if (loopKey === 'loop_fireplace' && a.fire) {
        try { a.fire.src.stop(); } catch {}
        a.fire.filter.type = 'lowpass';
        a.fire.src = makeSampleLoop(a.fire.filter, 3600);
      } else if (loopKey === 'loop_generator' && a.genFilter) {
        try { a.genOsc.stop(); } catch {}
        try { a.genSub.stop(); } catch {}
        a.genFilter.frequency.value = 2600;
        a.genSampleSrc = makeSampleLoop(a.genFilter, 2600);
      } else if (loopKey === 'loop_tornado_roar' && a.tornadoNoise) {
        try { a.tornadoNoise.src.stop(); } catch {}
        a.tornadoNoise.filter.type = 'lowpass';
        a.tornadoNoise.src = makeSampleLoop(a.tornadoNoise.filter, 3400);
      }
    } catch {
      // Mantém nós procedurais ativos em caso de erro
    }
  }

  resolveSampleSfxSpec(kind, detail) {
    switch (kind) {
      case 'gunshot': return { key: 'pistol_shot', vol: 0.92, jitter: 0.05 };
      case 'smg': return { key: 'smg_shot', vol: 0.82, jitter: 0.06 };
      case 'shotgun': return { key: 'shotgun_shot', vol: 0.98, jitter: 0.04 };
      case 'rifle': return { key: 'rifle_shot', vol: 0.96, jitter: 0.04 };
      case 'reload': return { key: 'weapon_reload', vol: 0.72, jitter: 0.04 };
      case 'dry': return { key: 'weapon_dry_click', vol: 0.75, jitter: 0.03 };
      case 'low_ammo_ping': return { key: 'low_ammo_ping', vol: 0.72, jitter: 0.03 };
      case 'melee':
      case 'swing': return { key: 'melee_swing', vol: 0.78, jitter: 0.08 };
      case 'shove': return { key: 'shove_impact', vol: 0.85, jitter: 0.06 };
      case 'flesh': return { key: 'hit_flesh', vol: 0.82, jitter: 0.08 };
      case 'headshot': return { key: 'headshot_splatter', vol: 0.94, jitter: 0.05 };
      case 'bone': return { key: 'bone_break', vol: 0.86, jitter: 0.06 };
      case 'molotov': return { key: 'molotov_shatter_fire', vol: 0.92, jitter: 0.04 };
      case 'explosion': return { key: 'frag_explosion', vol: 1.0, jitter: 0.04 };
      case 'footstep': {
        const surf = detail && typeof detail === 'object' ? detail.surface : detail;
        const scale =
          detail && typeof detail === 'object'
            ? detail.sprint ? 0.78 : detail.crouch ? 0.30 : 0.52
            : 0.52;
        if (surf === 'stone') return { key: 'footstep_stone', vol: scale, jitter: 0.09 };
        if (surf === 'grass' || surf === 'forest' || surf === 'dirt') {
          return { key: 'footstep_grass', vol: scale, jitter: 0.09 };
        }
        return { key: 'footstep_wood', vol: scale, jitter: 0.09 };
      }
      case 'breath': return { key: 'breath_exhausted', vol: 0.48, jitter: 0.04 };
      case 'door': return { key: 'door_creak', vol: 0.72, jitter: 0.05 };
      case 'door_locked_hit': return { key: 'door_locked_hit', vol: 0.92, jitter: 0.06 };
      case 'door_locked_breach': return { key: 'door_locked_breach', vol: 0.98, jitter: 0.04 };
      case 'window': return { key: 'window_slide', vol: 0.68, jitter: 0.05 };
      case 'glass_break': return { key: 'glass_break', vol: 0.88, jitter: 0.05 };
      case 'switch':
      case 'flashlight': return { key: 'flashlight_click', vol: 0.64, jitter: 0.04 };
      case 'scope_toggle': return { key: 'flashlight_click', vol: 0.36, jitter: 0.08 };
      case 'scope_zoom': return { key: 'flashlight_click', vol: 0.24, jitter: 0.12 };
      case 'hammer': return { key: 'hammer_nail', vol: 0.82, jitter: 0.06 };
      case 'pry': return { key: 'crowbar_pry', vol: 0.80, jitter: 0.05 };
      case 'wood_break': return { key: 'wood_break', vol: 0.90, jitter: 0.05 };
      case 'wire': return { key: 'barbed_wire', vol: 0.74, jitter: 0.05 };
      case 'trap_arm': return { key: 'bear_trap_arm', vol: 0.80, jitter: 0.04 };
      case 'trap_snap': return { key: 'bear_trap_snap', vol: 0.94, jitter: 0.04 };
      case 'pickup': return { key: 'loot_pickup', vol: 0.68, jitter: 0.06 };
      case 'rummage':
      case 'container': return { key: 'crate_rummage', vol: 0.74, jitter: 0.05 };
      case 'consume': return { key: 'consume_item', vol: 0.74, jitter: 0.04 };
      case 'groan': {
        if (detail === 'BRUTE') return { key: 'zombie_groan_brute', vol: 0.88, jitter: 0.07 };
        if (detail === 'SCREAMER') return { key: 'zombie_screamer', vol: 0.76, jitter: 0.06 };
        if (detail === 'RUNNER' || detail === 'STALKER') {
          return { key: 'zombie_groan_runner', vol: 0.78, jitter: 0.08 };
        }
        return { key: 'zombie_groan_walker', vol: 0.74, jitter: 0.08 };
      }
      case 'zombie_attack': return { key: 'zombie_attack_bite', vol: 0.88, jitter: 0.07 };
      case 'brute_step': return { key: 'zombie_brute_step', vol: 0.88, jitter: 0.05 };
      case 'acid_spit': return { key: 'zombie_acid_spit', vol: 0.84, jitter: 0.06 };
      case 'scream': return { key: 'zombie_screamer', vol: 0.96, jitter: 0.04 };
      case 'thunder': return { key: 'thunder_crack', vol: 0.95, jitter: 0.06 };
      case 'radio': return { key: 'radio_static_tune', vol: 0.72, jitter: 0.03 };
      case 'nightvision': return { key: 'nightvision_on', vol: 0.68, jitter: 0.02 };
      case 'wave_horn': return { key: 'wave_horn', vol: 0.86, jitter: 0.02 };
      case 'dawn_chime': return { key: 'dawn_chime', vol: 0.84, jitter: 0.0 };
      case 'heartbeat': return { key: 'heartbeat_loop', vol: 0.72, jitter: 0.03 };
      case 'insect':
      case 'cricket': return { key: 'cricket_night', vol: 0.34, jitter: 0.08 };
      case 'bird': return { key: 'forest_bird', vol: 0.38, jitter: 0.08 };
      case 'owl': return { key: 'owl_hoot', vol: 0.52, jitter: 0.06 };
      case 'twig_snap': return { key: 'twig_snap', vol: 0.58, jitter: 0.08 };
      case 'distant_howl': return { key: 'distant_howl', vol: 0.56, jitter: 0.05 };
      case 'cabin_creak': return { key: 'cabin_creak', vol: 0.46, jitter: 0.07 };
      case 'page_turn': return { key: 'page_turn', vol: 0.72, jitter: 0.05 };
      case 'platinum': return { key: 'platinum_fanfare', vol: 0.92, jitter: 0.0 };
      case 'well_water': return { key: 'well_water_draw', vol: 0.84, jitter: 0.04 };
      case 'tornado_siren': return { key: 'tornado_siren', vol: 0.92, jitter: 0.02 };
      case 'tornado_debris_hit': return { key: 'tornado_debris_hit', vol: 0.86, jitter: 0.07 };
      default: return null;
    }
  }

  playSampleBuffer(key, dest, vol = 0.8, jitter = 0.04) {
    const buf = this.sampleBuffers.get(key);
    if (!buf || !this.ctx || !dest) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (src.playbackRate && jitter > 0) {
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
    }
    const g = this.ctx.createGain();
    g.gain.value = clamp(vol, 0.01, 1.35);
    src.connect(g);
    g.connect(dest);
    src.start(0);
    return true;
  }

  stopVoiceChannel(channel = null) {
    if (!channel) {
      for (const ch of [...this.activeVoices.keys()]) {
        this.stopVoiceChannel(ch);
      }
      return;
    }
    const prev = this.activeVoices.get(channel);
    if (prev) {
      try { prev.stop(); } catch {}
      this.activeVoices.delete(channel);
    }
  }

  // Reproduz dublagens reais em PT-BR (Rádio Militar 142.8 MHz com filtro walkie-talkie, Sargento Elias 3D, Player Bodycam e Fitas de Lore!)
  playVoice(voiceKey, opts = {}) {
    if (!this.ensureLiveContext()) return false;
    if (!this.ctx) return false;
    if (!this.ctx || !this.master) return false;
    const channel =
      opts.channel ||
      (voiceKey.startsWith('radio_')
        ? 'radio'
        : voiceKey.startsWith('elias_')
          ? 'elias'
          : voiceKey.startsWith('frag_')
            ? 'lore'
            : 'player');

    const nowMs = Date.now();
    if (opts.cooldownMs) {
      const until = this.voiceCooldowns.get(voiceKey) || 0;
      if (nowMs < until) return false;
      this.voiceCooldowns.set(voiceKey, nowMs + opts.cooldownMs);
    }

    const buf = this.sampleBuffers.get(voiceKey);
    if (!buf) {
      // Se ainda estiver baixando o .mp3 na abertura, busca sob demanda e toca assim que decodificar!
      const url = ELEVENLABS_AUDIO_MANIFEST[voiceKey];
      if (url && typeof fetch === 'function' && typeof this.ctx.decodeAudioData === 'function') {
        fetch(`${url}?v=1.6.2`)
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((ab) => (ab ? this.ctx.decodeAudioData(ab.slice(0)) : null))
          .then((decoded) => {
            if (decoded) {
              this.sampleBuffers.set(voiceKey, decoded);
              this.playVoice(voiceKey, { ...opts, cooldownMs: 0 });
            }
          })
          .catch(() => {});
      }
      return false;
    }

    if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      this.ctx.resume().catch(() => {});
    }

    this.stopVoiceChannel(channel);

    const bus = this.voiceBus || this.sfxBus || this.master;
    let targetNode = bus;

    // Espacialização 3D suave para Elias no sótão ou Rádio na mesa (exceto alertas globais urgentes)
    if (opts.worldPos && !opts.globalBroadcast) {
      const p = this.makeSpatialPanner(
        opts.worldPos.x,
        opts.worldPos.y,
        opts.worldPos.z,
        channel === 'elias' ? 6.0 : 5.0,
        channel === 'elias' ? 44.0 : 38.0,
        0.78
      );
      p.connect(bus);
      targetNode = p;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gainNode = this.ctx.createGain();
    gainNode.gain.value = opts.volume ?? (channel === 'radio' ? 1.12 : channel === 'elias' ? 1.08 : 0.96);

    if (channel === 'radio' || channel === 'lore') {
      // Filtro autêntico de Transceptor Militar VHF 142.8 MHz / Gravador preservando naturalidade da voz PT-BR
      if (channel === 'radio') {
        this.playSampleBuffer('radio_static_tune', targetNode, 0.36, 0.02);
      }
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = channel === 'radio' ? 340 : 180;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = channel === 'radio' ? 3450 : 4800;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(gainNode);
    } else {
      src.connect(gainNode);
    }

    gainNode.connect(targetNode);
    this.activeVoices.set(channel, src);
    src.onended = () => {
      if (this.activeVoices.get(channel) === src) {
        this.activeVoices.delete(channel);
        if (channel === 'radio' && this.playing) {
          this.playSampleBuffer('flashlight_click', targetNode, 0.28, 0.02);
        }
      }
    };
    src.start(channel === 'radio' ? this.ctx.currentTime + 0.14 : 0);
    return true;
  }

  out(worldPos, bus = 'sfx') {
    const targetBus = bus === 'ambient' ? this.ambientBus || this.master : this.sfxBus || this.master;
    if (!worldPos || !this.ctx) return targetBus;

    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 2.6;
    p.maxDistance = 54;
    p.rolloffFactor = 1.05;
    if (p.positionX) {
      p.positionX.value = worldPos.x;
      p.positionY.value = worldPos.y;
      p.positionZ.value = worldPos.z;
    } else {
      p.setPosition(worldPos.x, worldPos.y, worldPos.z);
    }
    p.connect(targetBus);
    return p;
  }

  tone(type, f0, f1, dur, vol, dest, delay = 0) {
    if (!this.ctx || !dest) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, f0), t);
    if (f1 && f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    }
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  burst(dur, freq, vol, dest, type = 'bandpass', delay = 0, q = 0.9, useBrown = false) {
    if (!this.ctx || !dest) return;
    const buf = useBrown ? this.brownNoise : this.whiteNoise;
    if (!buf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = buf;
    if (src.playbackRate) src.playbackRate.value = 0.88 + Math.random() * 0.26;
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(40, freq), t);
    if (filter.Q) filter.Q.value = q;
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 1.4, dur + 0.03);
  }

  sound(kind, worldPos = null, detail = null) {
    if (!this.ensureLiveContext()) return;
    if (!this.ctx || !this.master || (!this.playing && kind !== 'ui')) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const dest = this.out(worldPos, 'sfx');
    const ambDest = worldPos ? this.out(worldPos, 'ambient') : this.ambientBus || dest;

    // Tenta tocar sample real ElevenLabs se já estiver decodificado em memória!
    const sampleSpec = this.resolveSampleSfxSpec(kind, detail);
    if (sampleSpec && this.sampleBuffers.has(sampleSpec.key)) {
      const target =
        kind === 'tornado_siren' || kind === 'thunder' || kind === 'cricket' || kind === 'insect' || kind === 'bird' || kind === 'owl' || kind === 'distant_howl' || kind === 'cabin_creak'
          ? ambDest
          : dest;
      if (this.playSampleBuffer(sampleSpec.key, target, sampleSpec.vol, sampleSpec.jitter)) {
        return;
      }
    }

    const pitchJitter = 0.93 + Math.random() * 0.14;

    switch (kind) {
      // === ARMAS DE FOGO E COMBATE ===
      case 'gunshot':
        this.burst(0.16, 1350 * pitchJitter, 0.72, dest, 'lowpass', 0, 0.7);
        this.burst(0.32, 420, 0.28, dest, 'bandpass', 0.03, 0.6, true);
        this.tone('sawtooth', 195 * pitchJitter, 46, 0.12, 0.52, dest);
        this.tone('sine', 105, 38, 0.15, 0.38, dest);
        break;

      case 'smg':
        this.burst(0.12, 1650 * pitchJitter, 0.62, dest, 'lowpass', 0, 0.8);
        this.tone('sawtooth', 230 * pitchJitter, 58, 0.09, 0.44, dest);
        this.tone('triangle', 130, 44, 0.10, 0.28, dest);
        break;

      case 'shotgun':
        this.burst(0.28, 920 * pitchJitter, 0.92, dest, 'lowpass', 0, 0.65);
        this.burst(0.46, 320, 0.42, dest, 'lowpass', 0.04, 0.5, true);
        this.tone('sawtooth', 138, 32, 0.22, 0.68, dest);
        this.tone('sine', 82, 28, 0.26, 0.52, dest);
        // Pump-action rack metálico logo após o disparo
        this.burst(0.055, 2400, 0.18, dest, 'bandpass', 0.24, 1.8);
        this.burst(0.065, 1950, 0.20, dest, 'bandpass', 0.33, 1.8);
        break;

      case 'rifle':
        this.burst(0.24, 1950 * pitchJitter, 0.86, dest, 'lowpass', 0, 0.75);
        this.burst(0.52, 380, 0.36, dest, 'bandpass', 0.05, 0.55, true);
        this.tone('sawtooth', 265 * pitchJitter, 40, 0.19, 0.62, dest);
        this.tone('sine', 96, 30, 0.24, 0.44, dest);
        break;

      case 'reload':
        this.burst(0.05, 2200, 0.22, dest, 'bandpass', 0.0, 2.0);
        this.tone('triangle', 520, 310, 0.05, 0.14, dest, 0.02);
        this.burst(0.06, 1750, 0.25, dest, 'bandpass', 0.26, 1.8);
        this.tone('square', 440, 680, 0.045, 0.15, dest, 0.28);
        this.burst(0.07, 2650, 0.26, dest, 'bandpass', 0.52, 2.1);
        break;

      case 'dry':
        this.tone('square', 1350, 580, 0.032, 0.22, dest);
        this.burst(0.025, 3200, 0.16, dest, 'highpass');
        break;

      case 'melee':
      case 'swing': {
        const isBlade = detail === 'blade';
        const isHeavy = detail === 'heavy';
        this.burst(isHeavy ? 0.19 : 0.13, isBlade ? 1850 : 620, 0.30, dest, 'bandpass', 0, 1.1);
        this.tone(
          isBlade ? 'sine' : 'triangle',
          (isHeavy ? 175 : isBlade ? 420 : 250) * pitchJitter,
          isHeavy ? 58 : 95,
          isHeavy ? 0.18 : 0.12,
          0.24,
          dest
        );
        break;
      }

      case 'shove':
        this.burst(0.14, 460, 0.34, dest, 'bandpass', 0, 0.8, true);
        this.tone('triangle', 150, 52, 0.13, 0.30, dest);
        break;

      case 'flesh':
        this.burst(0.11, 680 * pitchJitter, 0.42, dest, 'bandpass', 0, 0.85);
        this.burst(0.07, 1650, 0.22, dest, 'bandpass', 0.01, 1.4);
        this.tone('triangle', 148 * pitchJitter, 50, 0.10, 0.34, dest);
        break;

      case 'headshot':
        this.burst(0.13, 1950 * pitchJitter, 0.48, dest, 'bandpass', 0, 1.2);
        this.burst(0.14, 720, 0.44, dest, 'bandpass', 0.015, 0.8);
        this.tone('sawtooth', 420, 92, 0.09, 0.34, dest);
        break;

      case 'bone':
        this.burst(0.085, 2250 * pitchJitter, 0.46, dest, 'bandpass', 0, 1.5);
        this.burst(0.11, 780, 0.34, dest, 'bandpass', 0.02, 0.9);
        this.tone('square', 540, 125, 0.08, 0.28, dest);
        break;

      case 'impact':
        this.burst(0.075, 1450 * pitchJitter, 0.28, dest, 'bandpass', 0, 1.3);
        this.tone('triangle', 260 * pitchJitter, 82, 0.065, 0.20, dest);
        break;

      // === PASSOS POR SUPERFÍCIE, SALTO E FOLEY CORPORAL ===
      case 'footstep': {
        const surf = typeof detail === 'string' ? detail : detail?.surface || 'wood';
        const sprint = Boolean(detail?.sprint);
        const crouch = Boolean(detail?.crouch);
        const scale = sprint ? 1.38 : crouch ? 0.52 : 1.0;

        if (surf === 'stone') {
          this.burst(0.055, 1650 * pitchJitter, 0.22 * scale, dest, 'bandpass', 0, 1.4);
          this.tone('triangle', 180 * pitchJitter, 68, 0.055, 0.18 * scale, dest);
        } else if (surf === 'grass' || surf === 'forest' || surf === 'dirt') {
          this.burst(0.095, 1250 * pitchJitter, 0.24 * scale, dest, 'bandpass', 0, 0.75);
          this.burst(0.065, 420, 0.18 * scale, dest, 'lowpass', 0.01, 0.7, true);
          this.tone('sine', 96 * pitchJitter, 44, 0.065, 0.16 * scale, dest);
        } else {
          // Piso de tábuas de madeira da cabana + leve rangido ocasional
          this.burst(0.07, 460 * pitchJitter, 0.26 * scale, dest, 'lowpass', 0, 0.9, true);
          this.tone('triangle', 122 * pitchJitter, 48, 0.075, 0.24 * scale, dest);
          if (Math.random() < 0.24) {
            this.tone('sine', 340 * pitchJitter, 275, 0.09, 0.06 * scale, dest, 0.02);
          }
        }
        break;
      }

      case 'jump':
        this.burst(0.09, 580, 0.22, dest, 'bandpass', 0, 0.9);
        this.tone('sine', 95, 148, 0.085, 0.20, dest);
        break;

      case 'land':
        this.burst(0.12, 380, 0.36, dest, 'lowpass', 0, 0.8, true);
        this.burst(0.08, 1150, 0.18, dest, 'bandpass', 0.015, 1.1);
        this.tone('triangle', 118, 38, 0.12, 0.34, dest);
        break;

      case 'breath':
        this.burst(0.28, 780, 0.11, dest, 'bandpass', 0, 1.2);
        this.burst(0.32, 620, 0.09, dest, 'bandpass', 0.34, 1.1);
        break;

      // === CABANA, PORTAS, JANELAS, BARRICADAS, ARMADILHAS E LOOT ===
      case 'door':
        this.tone('sawtooth', 185 * pitchJitter, 118, 0.24, 0.14, dest);
        this.tone('sine', 290 * pitchJitter, 210, 0.18, 0.09, dest, 0.04);
        this.burst(0.05, 1250, 0.16, dest, 'bandpass', 0.18, 1.6);
        break;

      case 'window':
        this.burst(0.20, 680 * pitchJitter, 0.22, dest, 'bandpass', 0, 1.1, true);
        this.tone('triangle', 165, 115, 0.18, 0.12, dest);
        this.burst(0.045, 1500, 0.16, dest, 'bandpass', 0.17, 1.8);
        break;

      case 'glass_break':
        this.burst(0.22, 3400, 0.52, dest, 'highpass', 0, 0.9);
        this.tone('square', 1850, 740, 0.11, 0.22, dest, 0.01);
        this.tone('sine', 2450, 1120, 0.09, 0.18, dest, 0.06);
        this.tone('triangle', 1620, 890, 0.08, 0.14, dest, 0.12);
        break;

      case 'latch':
        this.burst(0.055, 1850 * pitchJitter, 0.24, dest, 'bandpass', 0, 1.9);
        this.tone('square', 460 * pitchJitter, 240, 0.055, 0.14, dest);
        break;

      case 'switch':
      case 'flashlight':
        this.burst(0.03, 2850, 0.20, dest, 'highpass');
        this.tone('square', 920, 520, 0.028, 0.14, dest);
        break;

      case 'hammer':
        this.burst(0.075, 1650 * pitchJitter, 0.42, dest, 'bandpass', 0, 1.3);
        this.tone('triangle', 265 * pitchJitter, 88, 0.10, 0.34, dest);
        this.tone('sine', 1420 * pitchJitter, 980, 0.06, 0.12, dest, 0.01);
        break;

      case 'pry':
        this.tone('sawtooth', 240, 135, 0.22, 0.20, dest);
        this.burst(0.16, 1150, 0.26, dest, 'bandpass', 0.04, 1.2);
        this.tone('square', 380, 190, 0.08, 0.16, dest, 0.15);
        break;

      case 'wood_hit':
        this.burst(0.11, 520 * pitchJitter, 0.44, dest, 'lowpass', 0, 0.9, true);
        this.tone('triangle', 145 * pitchJitter, 54, 0.12, 0.36, dest);
        break;

      case 'door_locked_hit':
        this.burst(0.16, 410 * pitchJitter, 0.62, dest, 'lowpass', 0, 0.85, true);
        this.tone('triangle', 112 * pitchJitter, 42, 0.17, 0.52, dest);
        this.tone('square', 980 * pitchJitter, 620, 0.05, 0.18, dest, 0.03);
        break;

      case 'wood_break':
        this.burst(0.24, 980 * pitchJitter, 0.58, dest, 'bandpass', 0, 0.85);
        this.burst(0.18, 2100, 0.34, dest, 'bandpass', 0.03, 1.3);
        this.tone('sawtooth', 195, 52, 0.22, 0.42, dest);
        break;

      case 'door_locked_breach':
        this.burst(0.32, 760 * pitchJitter, 0.78, dest, 'bandpass', 0, 0.80, true);
        this.burst(0.24, 2350, 0.48, dest, 'bandpass', 0.02, 1.35);
        this.tone('sawtooth', 165, 38, 0.30, 0.58, dest);
        this.tone('square', 1320, 420, 0.09, 0.26, dest, 0.04);
        break;

      case 'wire':
        this.tone('sawtooth', 780 * pitchJitter, 410, 0.14, 0.22, dest);
        this.tone('square', 1240 * pitchJitter, 620, 0.09, 0.14, dest, 0.03);
        this.burst(0.09, 2600, 0.22, dest, 'highpass', 0.01);
        break;

      case 'trap_arm':
        this.burst(0.07, 1950, 0.28, dest, 'bandpass', 0, 1.8);
        this.tone('square', 340, 620, 0.09, 0.20, dest, 0.04);
        this.burst(0.05, 2700, 0.22, dest, 'highpass', 0.12);
        break;

      case 'trap_snap':
        this.burst(0.14, 2450, 0.68, dest, 'bandpass', 0, 1.4);
        this.tone('sawtooth', 520, 95, 0.16, 0.52, dest);
        this.tone('square', 1180, 360, 0.09, 0.28, dest, 0.01);
        break;

      case 'pickup':
        this.burst(0.065, 1450 * pitchJitter, 0.22, dest, 'bandpass', 0, 1.2);
        this.tone('triangle', 360 * pitchJitter, 540, 0.065, 0.16, dest, 0.02);
        break;

      case 'drop':
        this.burst(0.08, 620 * pitchJitter, 0.22, dest, 'lowpass', 0, 0.9, true);
        this.tone('triangle', 155, 68, 0.08, 0.18, dest);
        break;

      case 'rummage':
      case 'container':
        this.burst(0.08, 1750, 0.26, dest, 'bandpass', 0, 1.5);
        this.tone('sawtooth', 220, 155, 0.14, 0.16, dest, 0.03);
        this.burst(0.14, 920, 0.22, dest, 'bandpass', 0.12, 1.0);
        break;

      case 'equip':
        this.burst(0.05, 1350 * pitchJitter, 0.14, dest, 'bandpass', 0, 1.3);
        this.tone('triangle', 260, 340, 0.045, 0.09, dest, 0.01);
        break;

      case 'consume':
        if (detail === 'drink') {
          this.tone('sine', 240, 360, 0.11, 0.18, dest, 0.0);
          this.tone('sine', 230, 350, 0.11, 0.18, dest, 0.16);
        } else if (detail === 'bandage') {
          this.burst(0.18, 1650, 0.22, dest, 'bandpass', 0, 1.1);
          this.burst(0.15, 1450, 0.18, dest, 'bandpass', 0.20, 1.1);
        } else {
          this.tone('sine', 300, 460, 0.14, 0.18, dest);
          this.burst(0.08, 1200, 0.14, dest, 'bandpass', 0.05);
        }
        break;

      // === ZUMBIS, EVENTOS DINÂMICOS E AMBIENTE ===
      case 'groan': {
        const isBrute = detail === 'BRUTE';
        const isRunner = detail === 'RUNNER';
        const base = isBrute ? 68 : isRunner ? 148 : 96 + Math.random() * 28;
        this.tone('sawtooth', base, base * 0.72, isBrute ? 0.62 : 0.46, 0.22, dest);
        this.tone('triangle', base * 1.5, base * 1.08, 0.42, 0.12, dest, 0.03);
        this.burst(0.32, base * 3.2, 0.11, dest, 'bandpass', 0.02, 1.4, true);
        break;
      }

      case 'zombie_attack': {
        const isBrute = detail === 'BRUTE';
        this.burst(0.16, isBrute ? 520 : 980, 0.38, dest, 'bandpass', 0, 1.0);
        this.tone('sawtooth', isBrute ? 95 : 175 * pitchJitter, isBrute ? 45 : 78, 0.22, 0.32, dest);
        break;
      }

      case 'brute_step':
        this.burst(0.14, 240, 0.42, dest, 'lowpass', 0, 0.8, true);
        this.tone('sine', 74, 28, 0.18, 0.42, dest);
        break;

      case 'acid_spit':
        this.burst(0.18, 1950 * pitchJitter, 0.36, dest, 'bandpass', 0, 1.4);
        this.tone('sawtooth', 420, 185, 0.16, 0.24, dest);
        break;

      case 'acid_hit':
        this.burst(0.28, 2850, 0.34, dest, 'bandpass', 0, 1.2);
        this.tone('sine', 640, 290, 0.20, 0.16, dest);
        break;

      case 'scream':
        this.tone('sawtooth', 520, 1280, 0.48, 0.46, dest);
        this.tone('square', 760, 1520, 0.44, 0.24, dest, 0.03);
        this.burst(0.50, 2200, 0.34, dest, 'bandpass', 0, 1.2);
        break;

      case 'hurt':
        this.burst(0.14, 720, 0.42, dest, 'lowpass', 0, 0.8);
        this.tone('sawtooth', 165, 62, 0.18, 0.36, dest);
        break;

      case 'molotov':
        this.burst(0.20, 3200, 0.48, dest, 'highpass', 0, 0.9);
        this.burst(0.62, 540, 0.56, dest, 'lowpass', 0.04, 0.7, true);
        this.tone('sawtooth', 145, 58, 0.42, 0.34, dest, 0.03);
        break;

      case 'explosion':
        this.burst(0.68, 320, 0.96, dest, 'lowpass', 0, 0.65, true);
        this.burst(0.38, 1450, 0.62, dest, 'bandpass', 0.02, 0.8);
        this.tone('sawtooth', 96, 24, 0.62, 0.78, dest);
        this.tone('sine', 58, 20, 0.68, 0.64, dest);
        break;

      case 'thunder':
        this.burst(0.22, 1650, 0.44, ambDest, 'bandpass', 0, 0.9);
        this.burst(1.45, 195, 0.68, ambDest, 'lowpass', 0.08, 0.6, true);
        this.tone('sawtooth', 68, 24, 1.25, 0.42, ambDest, 0.08);
        break;

      case 'generator':
        this.burst(0.12, 1200, 0.28, dest, 'bandpass', 0, 1.3);
        this.tone('sawtooth', 58, 118, 0.24, 0.32, dest, 0.06);
        this.tone('sawtooth', 118, 86, 0.34, 0.26, dest, 0.28);
        break;

      case 'radio':
        this.burst(0.22, 2300, 0.24, dest, 'bandpass', 0, 1.8);
        this.tone('sine', 1040, 1040, 0.075, 0.16, dest, 0.05);
        this.tone('sine', 1320, 1320, 0.085, 0.16, dest, 0.15);
        break;

      case 'nightvision':
        this.burst(0.04, 2400, 0.18, dest, 'highpass');
        this.tone('sine', detail ? 420 : 1850, detail ? 2150 : 380, 0.30, 0.16, dest, 0.02);
        break;

      case 'wave_horn':
        this.tone('sawtooth', 82.4, 77.8, 1.25, 0.26, ambDest);
        this.tone('triangle', 123.5, 116.5, 1.20, 0.18, ambDest, 0.04);
        this.burst(0.95, 240, 0.18, ambDest, 'lowpass', 0.05, 0.9, true);
        break;

      case 'dawn_chime':
        this.tone('triangle', 293.66, 293.66, 0.85, 0.18, ambDest, 0.0);
        this.tone('triangle', 369.99, 369.99, 0.85, 0.16, ambDest, 0.12);
        this.tone('triangle', 440.0, 440.0, 1.05, 0.18, ambDest, 0.24);
        this.tone('sine', 587.33, 587.33, 1.25, 0.15, ambDest, 0.38);
        break;

      case 'levelup':
        this.tone('triangle', 440, 554, 0.14, 0.22, dest, 0);
        this.tone('triangle', 554, 659, 0.16, 0.22, dest, 0.11);
        this.tone('triangle', 659, 880, 0.28, 0.24, dest, 0.22);
        break;

      case 'heartbeat':
        this.tone('sine', 64, 36, 0.11, 0.32, dest, 0.0);
        this.tone('sine', 56, 32, 0.13, 0.24, dest, 0.19);
        break;

      // === CAMADAS ORGÂNICAS DA FLORESTA E CABANA ===
      case 'insect':
      case 'cricket': {
        const f = 3950 + Math.random() * 550;
        for (let c = 0; c < 3; c++) {
          this.tone('sine', f, f * 0.97, 0.042, 0.055, ambDest, c * 0.065);
        }
        break;
      }

      case 'bird': {
        const f0 = 1550 + Math.random() * 650;
        this.tone('sine', f0, f0 * 1.28, 0.085, 0.075, ambDest, 0);
        this.tone('sine', f0 * 1.22, f0 * 0.94, 0.11, 0.07, ambDest, 0.11);
        break;
      }

      case 'owl':
        this.tone('sine', 415, 385, 0.26, 0.11, ambDest, 0.0);
        this.tone('sine', 385, 325, 0.44, 0.12, ambDest, 0.38);
        break;

      case 'twig_snap':
        this.burst(0.045, 2350 * pitchJitter, 0.18, ambDest, 'bandpass', 0, 1.8);
        this.tone('square', 680, 210, 0.04, 0.11, ambDest);
        break;

      case 'distant_howl':
        this.tone('triangle', 220, 330, 0.55, 0.085, ambDest, 0);
        this.tone('sine', 330, 205, 0.85, 0.085, ambDest, 0.50);
        break;

      case 'cabin_creak': {
        const cf = 135 + Math.random() * 75;
        this.tone('sawtooth', cf, cf * 0.76, 0.34, 0.065, ambDest, 0);
        this.tone('sine', cf * 1.9, cf * 1.45, 0.28, 0.045, ambDest, 0.04);
        break;
      }

      case 'fire_pop':
        this.burst(0.032, 2200 + Math.random() * 1100, 0.11, ambDest, 'bandpass', 0, 1.9);
        break;

      case 'page_turn':
        this.burst(0.11, 2100, 0.22, dest, 'bandpass', 0, 1.4);
        this.burst(0.08, 3200, 0.16, dest, 'highpass', 0.06, 1.1);
        break;

      case 'platinum':
        this.tone('triangle', 523.25, 523.25, 0.18, 0.26, dest, 0.0);
        this.tone('triangle', 659.25, 659.25, 0.18, 0.26, dest, 0.14);
        this.tone('triangle', 783.99, 783.99, 0.20, 0.28, dest, 0.28);
        this.tone('sine', 1046.5, 1046.5, 0.58, 0.34, dest, 0.42);
        this.tone('triangle', 1318.5, 1046.5, 0.45, 0.18, dest, 0.56);
        break;

      case 'low_ammo_ping':
        this.tone('sine', 1420, 1840, 0.09, 0.16, dest);
        this.tone('triangle', 2160, 1680, 0.07, 0.10, dest, 0.02);
        break;

      case 'well_water':
        this.tone('sawtooth', 260, 185, 0.24, 0.14, dest);
        this.burst(0.28, 1250, 0.30, dest, 'bandpass', 0.14, 1.1);
        this.burst(0.22, 680, 0.24, dest, 'lowpass', 0.22, 0.8, true);
        this.tone('sine', 420, 660, 0.14, 0.15, dest, 0.24);
        break;

      case 'second_wind':
        this.tone('sine', 68, 44, 0.22, 0.36, dest);
        this.burst(0.20, 920, 0.22, dest, 'bandpass', 0.03, 1.1);
        this.tone('triangle', 320, 520, 0.16, 0.18, dest, 0.06);
        break;

      case 'tornado_siren':
        this.tone('sawtooth', 290, 560, 1.35, 0.26, ambDest);
        this.tone('triangle', 293, 566, 1.35, 0.22, ambDest, 0.02);
        this.tone('sawtooth', 560, 340, 1.15, 0.22, ambDest, 1.36);
        this.burst(0.95, 160, 0.44, ambDest, 'lowpass', 0.15, 0.7, true);
        break;

      case 'tornado_debris_hit':
        this.burst(0.16, 620 * pitchJitter, 0.48, dest, 'lowpass', 0, 0.85, true);
        this.burst(0.12, 1850 * pitchJitter, 0.32, dest, 'bandpass', 0.02, 1.2);
        this.tone('sawtooth', 165, 48, 0.16, 0.38, dest);
        break;

      case 'ui':
      default:
        this.tone('sine', 640, 440, 0.04, 0.14, dest);
        break;
    }
  }

  // Suporta TANTO chamada posicional (dt, camera, zombies, isNight, hpRatio, isStorm, context)
  // QUANTO chamada com objeto extra (dt, camera, zombies, isNight, { playerHealth, isStorm, ... })
  update(dt, camera, zombies, isNight, arg5 = null, arg6 = false, arg7 = null) {
    if (!this.ensureLiveContext()) return;
    if (!this.ctx || !this.playing || !camera) return;

    let hpRatio = 1.0;
    let isStorm = false;
    let isBloodMoon = false;
    let locationTag = 'FOREST';
    let generatorRunning = false;
    let staminaRatio = 1.0;
    let tornado = null;

    if (arg5 && typeof arg5 === 'object') {
      const rawHp = arg5.playerHealth ?? arg5.hpRatio ?? 1.0;
      hpRatio = rawHp > 1.5 ? rawHp / 100 : rawHp;
      isStorm = Boolean(arg5.isStorm);
      isBloodMoon = Boolean(arg5.isBloodMoon);
      locationTag = arg5.locationTag || 'FOREST';
      generatorRunning = Boolean(arg5.generatorRunning);
      staminaRatio = arg5.staminaRatio ?? 1.0;
      tornado = arg5.tornado || null;
    } else {
      if (typeof arg5 === 'number' && Number.isFinite(arg5)) {
        hpRatio = arg5 > 1.5 ? arg5 / 100 : arg5;
      }
      isStorm = Boolean(arg6);
      if (arg7 && typeof arg7 === 'object') {
        isBloodMoon = Boolean(arg7.isBloodMoon);
        locationTag = arg7.locationTag || 'FOREST';
        generatorRunning = Boolean(arg7.generatorRunning);
        staminaRatio = arg7.staminaRatio ?? 1.0;
        tornado = arg7.tornado || null;
      }
    }

    const pos = camera.position;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const l = this.ctx.listener;

    if (l.positionX) {
      l.positionX.value = pos.x;
      l.positionY.value = pos.y;
      l.positionZ.value = pos.z;
      if (l.forwardX) {
        l.forwardX.value = fwd.x;
        l.forwardY.value = fwd.y;
        l.forwardZ.value = fwd.z;
      }
      if (l.upX) {
        l.upX.value = up.x;
        l.upY.value = up.y;
        l.upZ.value = up.z;
      }
    } else if (l.setPosition) {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }

    const indoors = locationTag !== 'FOREST';
    const inBasement = locationTag === 'BASEMENT';
    const now = this.ctx.currentTime;

    let closestZombieDist = Infinity;
    let closestZombie = null;
    if (Array.isArray(zombies)) {
      for (const z of zombies) {
        if (!z || z.hp <= 0) continue;
        const d = z.position.distanceTo(pos);
        if (d < closestZombieDist) {
          closestZombieDist = d;
          closestZombie = z;
        }
      }
    }

    // Atualiza as 5 camadas contínuas de ambiência
    if (this.ambient) {
      const a = this.ambient;

      const baseWind = inBasement ? 0.06 : indoors ? 0.11 : isNight ? 0.24 : 0.19;
      const hasWindSample = this.sampleBuffers.has('loop_wind_forest');
      const windTarget = isStorm ? (indoors ? 0.24 : 0.42) : hasWindSample ? baseWind * 1.15 : baseWind;
      const windFreq = hasWindSample
        ? inBasement ? 340 : indoors ? 720 : isStorm ? 3600 : 2800
        : inBasement ? 180 : indoors ? 260 : isStorm ? 560 : isNight ? 360 : 420;
      a.wind.gain.gain.setTargetAtTime(windTarget, now, 0.35);
      a.wind.filter.frequency.setTargetAtTime(windFreq, now, 0.35);

      const hasRainSample = this.sampleBuffers.has('loop_heavy_rain');
      const canopyTarget = isStorm
        ? inBasement
          ? 0.06
          : indoors
            ? 0.20
            : 0.38
        : inBasement
          ? 0.008
          : indoors
            ? 0.022
            : 0.058;
      const canopyFreq = hasRainSample
        ? inBasement ? 420 : indoors ? 1020 : 3600
        : isStorm ? (indoors ? 950 : 1750) : 1350;
      a.canopy.gain.gain.setTargetAtTime(canopyTarget, now, 0.35);
      a.canopy.filter.frequency.setTargetAtTime(canopyFreq, now, 0.35);

      const hasDroneSample = Boolean(a.droneSampleSrc);
      const dangerProx = closestZombieDist < 15 ? (1 - closestZombieDist / 15) * 0.09 : 0;
      const droneTarget =
        (isNight ? 0.14 : 0.045) + (isBloodMoon ? 0.08 : 0) + dangerProx;
      a.droneGain.gain.setTargetAtTime(droneTarget, now, 0.45);
      a.droneFilter.frequency.setTargetAtTime(
        hasDroneSample
          ? isBloodMoon ? 1250 : isNight ? 880 : 520
          : isBloodMoon ? 215 : isNight ? 165 : 120,
        now,
        0.45
      );

      // Lareira mais viva à noite, abafada fora da cabana
      const fireTarget = inBasement ? 0.06 : indoors ? (isNight ? 0.30 : 0.22) : 0.08;
      a.fire.gain.gain.setTargetAtTime(fireTarget, now, 0.3);

      // Gerador diesel 3D
      a.genGain.gain.setTargetAtTime(generatorRunning ? 0.34 : 0.0001, now, 0.18);

      // Tornado Supercélula 3D (ronco nas nuvens em formação -> rugido colossal ao tocar o solo!)
      if (a.tornadoPanner && a.tornadoNoise && a.tornadoHowl && a.tornadoSubGain) {
        if (tornado && tornado.willSpawn && (tornado.phase === 'FORMING' || tornado.phase === 'TOUCHDOWN')) {
          const isTouch = tornado.phase === 'TOUCHDOWN';
          const py = isTouch ? 4.5 : 34.0;
          if (a.tornadoPanner.positionX) {
            a.tornadoPanner.positionX.value = tornado.x || 0;
            a.tornadoPanner.positionY.value = py;
            a.tornadoPanner.positionZ.value = tornado.z || 0;
          } else if (a.tornadoPanner.setPosition) {
            a.tornadoPanner.setPosition(tornado.x || 0, py, tornado.z || 0);
          }
          const shelterMuffle = inBasement ? 0.36 : indoors ? 0.68 : 1.0;
          const formFactor = clamp(((tornado.formation || 0) - 0.35) / 0.65, 0, 1);
          const rumbleVol = (isTouch ? 0.72 : formFactor * 0.22) * shelterMuffle;
          const howlVol = (isTouch ? 0.46 : formFactor * 0.10) * shelterMuffle;
          const subVol = (isTouch ? 0.54 : formFactor * 0.12) * shelterMuffle;
          a.tornadoNoise.gain.gain.setTargetAtTime(Math.max(0.0001, rumbleVol), now, 0.25);
          a.tornadoHowl.gain.gain.setTargetAtTime(Math.max(0.0001, howlVol), now, 0.25);
          a.tornadoSubGain.gain.setTargetAtTime(Math.max(0.0001, subVol), now, 0.25);
        } else {
          a.tornadoNoise.gain.gain.setTargetAtTime(0.0001, now, 0.35);
          a.tornadoHowl.gain.gain.setTargetAtTime(0.0001, now, 0.35);
          a.tornadoSubGain.gain.setTargetAtTime(0.0001, now, 0.35);
        }
      }
    }

    // Estalos orgânicos de lenha queimando perto da lareira
    this.firePopTimer -= dt;
    if (this.firePopTimer <= 0) {
      this.firePopTimer = 0.35 + Math.random() * 1.15;
      const distFire = Math.hypot(pos.x - -4.72, pos.y - 0.68, pos.z - 3.68);
      if (distFire < 14) {
        this.sound('fire_pop', new THREE.Vector3(-4.95, 0.55, 3.68));
      }
    }

    // Batimento cardíaco visceral em vida baixa (< 45%)
    if (hpRatio < 0.45) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        const urgency = clamp((0.45 - hpRatio) / 0.45, 0, 1);
        this.heartTimer = 0.44 + (1 - urgency) * 0.46;
        this.sound('heartbeat');
      }
    }

    // Respiração ofegante quando fôlego está baixo (< 26%)
    if (staminaRatio < 0.26) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = 1.15 + staminaRatio * 1.8;
        this.sound('breath');
      }
    }

    // Gemidos 3D dos infectados próximos
    this.groanTimer -= dt;
    if (this.groanTimer <= 0 && closestZombie && closestZombieDist < 32) {
      this.groanTimer = 1.35 + Math.random() * 2.2;
      this.sound('groan', closestZombie.position, closestZombie.classKey);
    }

    // Grilos noturnos espacializados ao redor da mata
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0) {
      this.cricketTimer = isNight ? 1.1 + Math.random() * 2.2 : 4.2 + Math.random() * 5.0;
      if (!isStorm && !inBasement) {
        const ang = Math.random() * Math.PI * 2;
        const r = 9 + Math.random() * 14;
        const cPos = new THREE.Vector3(pos.x + Math.cos(ang) * r, Math.max(0, pos.y), pos.z + Math.sin(ang) * r);
        this.sound(isNight ? 'cricket' : 'insect', cPos);
      }
    }

    // Vida selvagem diurna (pássaros na copa das árvores)
    if (!isNight && !isStorm) {
      this.wildlifeTimer -= dt;
      if (this.wildlifeTimer <= 0) {
        this.wildlifeTimer = 2.8 + Math.random() * 4.8;
        if (!inBasement) {
          const ang = Math.random() * Math.PI * 2;
          const r = 10 + Math.random() * 18;
          this.sound('bird', new THREE.Vector3(pos.x + Math.cos(ang) * r, 5.5, pos.z + Math.sin(ang) * r));
        }
      }
    }

    // Sons noturnos de tensão na floresta (corujas, galhos estalando e uivos distantes)
    if (isNight) {
      this.nightFoleyTimer -= dt;
      if (this.nightFoleyTimer <= 0) {
        this.nightFoleyTimer = 5.2 + Math.random() * 7.5;
        const ang = Math.random() * Math.PI * 2;
        const r = 13 + Math.random() * 20;
        const fPos = new THREE.Vector3(pos.x + Math.cos(ang) * r, 1.8, pos.z + Math.sin(ang) * r);
        const roll = Math.random();
        if (roll < 0.42 && !isStorm) this.sound('owl', fPos);
        else if (roll < 0.78) this.sound('twig_snap', fPos);
        else this.sound('distant_howl', fPos);
      }
    }

    // Rangidos atmosféricos de madeira velha quando dentro da cabana/sótão/porão
    if (indoors) {
      this.creakTimer -= dt;
      if (this.creakTimer <= 0) {
        this.creakTimer = 4.6 + Math.random() * 6.8;
        const cx = clamp(pos.x + (Math.random() - 0.5) * 6, -5.6, 5.6);
        const cz = clamp(pos.z + (Math.random() - 0.5) * 6, -4.6, 4.6);
        this.sound('cabin_creak', new THREE.Vector3(cx, pos.y + 1.4, cz));
      }
    }
  }
}
