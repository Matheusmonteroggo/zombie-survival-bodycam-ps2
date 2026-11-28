import * as THREE from 'three';

// Audio procedural. O contexto so e criado em um gesto do jogador (politica dos navegadores).
export class GameAudio {
  constructor(settings) {
    this.settings = settings;
    this.context = null;
    this.ambient = null;
    this.voiceTimer = 2;
    this.insectTimer = 1;
    this.playing = false;
    this.direction = new THREE.Vector3();
  }

  async unlock() {
    try {
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        const ctx = this.context;
        this.master = ctx.createGain();
        this.master.connect(ctx.destination);
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buffer;
        const source = ctx.createBufferSource();
        source.buffer = buffer; source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 280;
        this.ambient = ctx.createGain(); this.ambient.gain.value = 0;
        source.connect(filter).connect(this.ambient).connect(this.master);
        source.start();
      }
      if (this.context.state === 'suspended') await this.context.resume();
      this.setVolume();
    } catch (err) {
      // Ausencia de audio nunca impede o jogo de iniciar.
      console.warn('Audio indisponivel:', err);
    }
  }

  setVolume() {
    if (this.master) this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, Number(this.settings.masterVolume) || 0)), this.context.currentTime, 0.04);
  }

  setPlaying(playing) {
    this.playing = playing;
    if (this.ambient) this.ambient.gain.setTargetAtTime(playing ? 0.065 : 0, this.context.currentTime, 0.3);
  }

  // Ruido filtrado e oscilador curto; panner e opcional para eventos no mundo.
  sound(kind, position = null) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.playing) return;
    const recipes = {
      footstep: [0.12, 190, 0.08, 65], gunshot: [0.38, 1200, 0.32, 95],
      melee: [0.13, 450, 0.12, 105], impact: [0.14, 700, 0.13, 80],
      hammer: [0.16, 1100, 0.14, 180], reload: [0.16, 2100, 0.07, 420],
      shotgun: [0.48, 850, 0.40, 65], rifle: [0.26, 1700, 0.26, 125],
      dry: [0.07, 2400, 0.07, 650], flesh: [0.18, 310, 0.16, 80],
      bone: [0.22, 1450, 0.18, 160], door: [0.32, 500, 0.10, 90],
      latch: [0.09, 2000, 0.07, 480], consume: [0.20, 900, 0.06, 160],
      hurt: [0.28, 400, 0.10, 85], zombie: [0.65, 360, 0.07, 95],
      scream: [0.9, 650, 0.13, 220], insect: [0.10, 3500, 0.025, 2500]
    };
    const [duration, cutoff, volume, basePitch] = recipes[kind] || recipes.impact;
    const pitch = basePitch * (0.94 + Math.random() * 0.12);
    const t = ctx.currentTime;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, t);
    envelope.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    if (position && ctx.createPanner) {
      const panner = ctx.createPanner();
      panner.panningModel = 'equalpower'; panner.distanceModel = 'inverse';
      panner.refDistance = 2; panner.maxDistance = 40; panner.rolloffFactor = 1.5;
      if (panner.positionX) {
        panner.positionX.value = position.x; panner.positionY.value = position.y; panner.positionZ.value = position.z;
      } else panner.setPosition(position.x, position.y, position.z);
      envelope.connect(panner).connect(this.master);
    } else envelope.connect(this.master);
    const noise = ctx.createBufferSource(); noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff;
    noise.connect(filter).connect(envelope); noise.start(t); noise.stop(t + duration);
    const osc = ctx.createOscillator(); osc.type = kind === 'zombie' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, pitch * 0.55), t + duration);
    const tone = ctx.createGain(); tone.gain.value = 0.35;
    osc.connect(tone).connect(envelope); osc.start(t); osc.stop(t + duration);
  }

  update(dt, camera, zombies, isNight) {
    if (!this.context || !this.playing) return;
    const listener = this.context.listener;
    const p = camera.position;
    if (listener.positionX) {
      listener.positionX.value = p.x; listener.positionY.value = p.y; listener.positionZ.value = p.z;
      const direction = camera.getWorldDirection(this.direction);
      // O listener usa a orientacao real da camera para o panorama espacial.
      listener.forwardX.value = direction.x; listener.forwardY.value = direction.y; listener.forwardZ.value = direction.z;
    }
    this.voiceTimer -= dt;
    if (this.voiceTimer <= 0) {
      this.voiceTimer = 3 + Math.random() * 4;
      const near = zombies.filter(z => z.position.distanceTo(p) < 25);
      if (near.length) this.sound('zombie', near[Math.floor(Math.random() * near.length)].position.clone().add(new THREE.Vector3(0, 1, 0)));
    }
    this.insectTimer -= dt;
    if (this.insectTimer <= 0) {
      this.insectTimer = isNight ? 2 + Math.random() * 4 : 5 + Math.random() * 7;
      this.sound('insect');
    }
  }
}
