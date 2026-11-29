import { clamp } from './utils.js?v=1.6.2';
import { saveSettings } from './config.js?v=1.6.2';

export const VOICE_PROXIMITY_CONFIG = {
  REF_DISTANCE: 2.6,
  MAX_DISTANCE: 34.0,
  ROLLOFF_EXPONENT: 1.65,
  CLEAR_LOWPASS_HZ: 14500,
  APERTURE_LOWPASS_HZ: 4200,
  FLOOR_LOWPASS_HZ: 2100,
  WALL_LOWPASS_HZ: 1550,
  UNDERGROUND_LOWPASS_HZ: 780,
  DOWNED_MAX_LOWPASS_HZ: 2400,
  VAD_OPEN_THRESHOLD: 0.016,
  VAD_HOLD_MS: 260
};

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
];

// Configuracao inicial segura: STUN publico. O servidor complementa com TURN opcional
// via GET /api/ice (TURN_URLS/TURN_USERNAME/TURN_CREDENTIAL/TURN_SECRET no Render).

function transceiverKind(tx) {
  if (!tx) return null;
  return tx.receiver?.track?.kind || tx.sender?.track?.kind || null;
}

function sdpSummary(sdp) {
  if (!sdp) return null;
  return String(sdp)
    .split(/\r?\nm=/)
    .slice(1)
    .map((part) => {
      const kind = part.split(/\s+/)[0];
      const dir = (part.match(/a=(sendrecv|sendonly|recvonly|inactive)/) || [])[1] || 'none';
      const msid = /a=msid:/.test(part);
      return `${kind}:${dir}${msid ? '+msid' : ''}`;
    });
}

export function computeVoiceDistanceGain(distance, cfg = VOICE_PROXIMITY_CONFIG) {
  const d = Math.max(0, Number(distance) || 0);
  const ref = cfg.REF_DISTANCE;
  const max = cfg.MAX_DISTANCE;
  if (d <= ref) return 1.0;
  if (d >= max) return 0.0;

  // Queda natural da floresta/cabana: curva suave que zera exatamente em MAX_DISTANCE
  const norm = (d - ref) / Math.max(0.001, max - ref);
  const smoothWindow = Math.pow(1 - norm, cfg.ROLLOFF_EXPONENT);
  const inverseTerm = ref / (ref + (d - ref) * 0.55);
  return clamp(smoothWindow * 0.55 + inverseTerm * (1 - norm) * 0.45, 0, 1);
}

function resolveSpaceTag(pos, cabin = null) {
  if (!pos) return 'FOREST';
  if (cabin && typeof cabin.getLocationTag === 'function') {
    return cabin.getLocationTag(pos);
  }
  const x = Number(pos.x) || 0;
  const y = Number(pos.y) || 0;
  const z = Number(pos.z) || 0;
  if (y < -0.9) return 'BASEMENT';
  if (Math.abs(x) <= 6.1 && Math.abs(z) <= 4.9) {
    return y > 2.65 ? 'ATTIC' : 'CABIN';
  }
  return 'FOREST';
}

function hasNearbyOpenAperture(cabin, speakerPos, listenerPos) {
  if (!cabin) return false;
  const midX = ((speakerPos.x || 0) + (listenerPos.x || 0)) * 0.5;
  const midZ = ((speakerPos.z || 0) + (listenerPos.z || 0)) * 0.5;
  if (Array.isArray(cabin.doors)) {
    for (const d of cabin.doors) {
      if (!d?.isOpen) continue;
      const dx = (d.hingeX ?? d.barricade?.worldPos?.x ?? 0) - midX;
      const dz = (d.hingeZ ?? d.barricade?.worldPos?.z ?? 0) - midZ;
      if (Math.hypot(dx, dz) < 5.5) return true;
    }
  }
  if (Array.isArray(cabin.windows)) {
    for (const w of cabin.windows) {
      if (!w?.isOpen) continue;
      const wp = w.barricade?.worldPos;
      if (wp && Math.hypot(wp.x - midX, wp.z - midZ) < 5.2) return true;
    }
  }
  return false;
}

export function computeVoiceOcclusion(listenerPos, speakerPos, cabin = null, cfg = VOICE_PROXIMITY_CONFIG) {
  if (!listenerPos || !speakerPos) {
    return { occlusionType: 'clear', lowpassHz: cfg.CLEAR_LOWPASS_HZ, occlusionGain: 1.0 };
  }
  const lTag = resolveSpaceTag(listenerPos, cabin);
  const sTag = resolveSpaceTag(speakerPos, cabin);

  if (lTag === sTag) {
    return { occlusionType: 'clear', lowpassHz: cfg.CLEAR_LOWPASS_HZ, occlusionGain: 1.0 };
  }

  // Um jogador subterraneo no porao de pedra e outro acima do solo
  if (lTag === 'BASEMENT' || sTag === 'BASEMENT') {
    return {
      occlusionType: 'underground',
      lowpassHz: cfg.UNDERGROUND_LOWPASS_HZ,
      occlusionGain: 0.48
    };
  }

  // Um jogador dentro da cabana/sotao e outro fora na mata
  const lInside = lTag === 'CABIN' || lTag === 'ATTIC';
  const sInside = sTag === 'CABIN' || sTag === 'ATTIC';
  if (lInside !== sInside) {
    if (hasNearbyOpenAperture(cabin, speakerPos, listenerPos)) {
      return {
        occlusionType: 'aperture',
        lowpassHz: cfg.APERTURE_LOWPASS_HZ,
        occlusionGain: 0.86
      };
    }
    return {
      occlusionType: 'wall',
      lowpassHz: cfg.WALL_LOWPASS_HZ,
      occlusionGain: 0.68
    };
  }

  // Ambos dentro da cabana, mas em andares diferentes (Terreo <-> Sotao)
  return {
    occlusionType: 'floor',
    lowpassHz: cfg.FLOOR_LOWPASS_HZ,
    occlusionGain: 0.78
  };
}

export function computeVoiceProximityParams({
  listenerPos,
  listenerYaw = 0,
  speakerPos,
  inLobby = false,
  speakerDead = false,
  speakerDowned = false,
  cabin = null,
  voiceVolume = 1.0
} = {}) {
  const volMult = clamp(Number.isFinite(Number(voiceVolume)) ? Number(voiceVolume) : 1.0, 0, 1.5);

  if (inLobby) {
    return {
      distance: 0,
      distanceGain: 1.0,
      occlusionGain: 1.0,
      finalGain: clamp(0.95 * volMult, 0, 1.5),
      lowpassHz: VOICE_PROXIMITY_CONFIG.CLEAR_LOWPASS_HZ,
      occlusionType: 'lobby',
      pan: 0,
      audible: volMult > 0.001
    };
  }

  if (speakerDead || !listenerPos || !speakerPos) {
    return {
      distance: Infinity,
      distanceGain: 0,
      occlusionGain: 0,
      finalGain: 0,
      lowpassHz: VOICE_PROXIMITY_CONFIG.UNDERGROUND_LOWPASS_HZ,
      occlusionType: 'silent',
      pan: 0,
      audible: false
    };
  }

  const dx = (Number(speakerPos.x) || 0) - (Number(listenerPos.x) || 0);
  const dy = (Number(speakerPos.y) || 0) - (Number(listenerPos.y) || 0);
  const dz = (Number(speakerPos.z) || 0) - (Number(listenerPos.z) || 0);
  const distance = Math.hypot(dx, dy, dz);

  const distanceGain = computeVoiceDistanceGain(distance);
  const occ = computeVoiceOcclusion(listenerPos, speakerPos, cabin);

  let lowpassHz = occ.lowpassHz;
  // Ar e arvores absorvem agudos progressivamente com a distancia
  if (distance > VOICE_PROXIMITY_CONFIG.REF_DISTANCE) {
    const distRatio = clamp(
      (distance - VOICE_PROXIMITY_CONFIG.REF_DISTANCE) /
        (VOICE_PROXIMITY_CONFIG.MAX_DISTANCE - VOICE_PROXIMITY_CONFIG.REF_DISTANCE),
      0,
      1
    );
    const airAbsorptionHz = 14500 - distRatio * 9200;
    lowpassHz = Math.min(lowpassHz, airAbsorptionHz);
  }
  if (speakerDowned) {
    lowpassHz = Math.min(lowpassHz, VOICE_PROXIMITY_CONFIG.DOWNED_MAX_LOWPASS_HZ);
  }

  // Panning estereo direcional (-1 esquerda .. +1 direita) alinhado ao yaw da camera
  const horizDist = Math.hypot(dx, dz);
  let pan = 0;
  if (horizDist > 0.08) {
    // No Three.js forward com yaw eh (-sin(yaw), 0, -cos(yaw)) e right eh (cos(yaw), 0, -sin(yaw))
    const rightX = Math.cos(listenerYaw || 0);
    const rightZ = -Math.sin(listenerYaw || 0);
    const dirX = dx / horizDist;
    const dirZ = dz / horizDist;
    pan = clamp((dirX * rightX + dirZ * rightZ) * clamp(horizDist / 1.8, 0.2, 1.0), -0.96, 0.96);
  }

  const finalGain = clamp(distanceGain * occ.occlusionGain * volMult, 0, 1.5);
  return {
    distance,
    distanceGain,
    occlusionGain: occ.occlusionGain,
    finalGain,
    lowpassHz: Math.round(clamp(lowpassHz, 420, 16000)),
    occlusionType: occ.occlusionType,
    pan,
    audible: finalGain > 0.004
  };
}

export class ProximityVoiceManager {
  constructor(network) {
    this.network = network;
    this.game = network?.game || null;

    this.localStream = null;
    this.micPermission = 'prompt'; // 'prompt' | 'granted' | 'denied' | 'unsupported'
    this.micEnabled = false; // usuario ativou captura de voz
    this.isMuted = true;
    this.pttHeld = false;
    this.localSpeaking = false;
    this.localLevel = 0;
    this.lastVadSpeakTime = 0;
    this.lastStateSentMuted = null;
    this.lastStateSentSpeaking = null;

    this.audioCtx = null;
    this.micSourceNode = null;
    this.micAnalyser = null;
    this.micAnalyserBuf = null;

    // ICE configuravel (STUN + TURN opcional via /api/ice) e diagnostico em tempo real
    this.iceConfig = { iceServers: DEFAULT_ICE_SERVERS.slice() };
    this.iceConfigLoaded = false;
    this.iceConfigPromise = null;
    this.diagnostics = [];
    this.bootTime = Date.now();
    this.routingTimer = 0;

    // peerId -> { pc, transceiver, audioEl, sourceNode, highpass, lowpass, panner, stereoPanner, gainNode, analyser, analyserBuf, stream, muted, speaking, remoteSpeaking, lastProximity, iceQueue, makingOffer }
    this.peerLinks = new Map();
    this.peerVoiceStates = new Map(); // peerId -> { muted, speaking }

    this.el = {};
    this.uiRefreshTimer = 0;
    this.cacheDOM();
    this.bindUI();
    this.bindAudioUnlock();
    this.bindLifecycle();
    this.loadIceConfig();
    this.log('voice-manager-ready');
  }

  log(type, detail = null) {
    const entry = {
      t: Math.round(Date.now() - this.bootTime),
      type,
      detail
    };
    this.diagnostics.push(entry);
    if (this.diagnostics.length > 140) this.diagnostics.shift();
    const w = this.win;
    if (w) {
      w.__voiceLog = this.diagnostics;
      w.__voice = this;
    }
    return entry;
  }

  get win() {
    return typeof window !== 'undefined' ? window : null;
  }

  get doc() {
    return typeof document !== 'undefined' ? document : null;
  }

  get mode() {
    return this.game?.settings?.voiceMode || 'open';
  }

  get voiceVolume() {
    const v = Number(this.game?.settings?.voiceVolume);
    return Number.isFinite(v) ? clamp(v, 0, 1.5) : 1.0;
  }

  cacheDOM() {
    const d = this.doc;
    if (!d) return;
    this.el = {
      lobbyMicBtn: d.getElementById('mp-voice-toggle'),
      lobbyVoiceStatus: d.getElementById('mp-voice-status'),
      hudMicBtn: d.getElementById('mp-hud-voice-btn'),
      hudSpeakersList: d.getElementById('mp-voice-speakers'),
      mobVoiceBtn: d.getElementById('mob-btn-voice')
    };
  }

  bindUI() {
    const w = this.win;
    if (this.el.lobbyMicBtn) {
      this.el.lobbyMicBtn.addEventListener('click', () => {
        this.toggleMicrophone();
      });
    }
    if (this.el.hudMicBtn) {
      this.el.hudMicBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMicrophone();
      });
    }

    if (!w) return;

    w.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (!this.network?.room) return;

      if (e.code === 'KeyM' && !e.repeat) {
        this.toggleMicrophone();
        return;
      }

      if ((e.code === 'CapsLock' || e.code === 'KeyH') && !e.repeat) {
        if (this.mode === 'off') return;
        this.startPushToTalk();
      }
    });

    w.addEventListener('keyup', (e) => {
      if (e.code === 'CapsLock' || e.code === 'KeyH') {
        this.endPushToTalk();
      }
    });

    w.addEventListener('blur', () => {
      if (this.pttHeld) this.endPushToTalk();
    });
  }

  getLocalAudioTrack() {
    const tracks = this.localStream?.getAudioTracks?.() || [];
    return tracks.find((t) => t && t.readyState !== 'ended') || tracks[0] || null;
  }

  /**
   * Mobile WebView/Chrome only allows audio output after a user gesture. The game already
   * unlocks its own AudioContext, but the voice manager can be created before that. These
   * listeners guarantee the graph resumes and that the fallback <audio> element is used
   * while the AudioContext is still suspended (otherwise the player hears nothing at all).
   */
  bindAudioUnlock() {
    const w = this.win;
    if (!w || this.audioUnlockBound) return;
    this.audioUnlockBound = true;
    const unlock = () => {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().then(() => this.syncRemoteOutputRouting()).catch(() => {});
      } else {
        this.syncRemoteOutputRouting();
      }
    };
    for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
      w.addEventListener(ev, unlock, { passive: true });
    }
  }

  bindLifecycle() {
    const d = this.doc;
    if (!d || this.lifecycleBound) return;
    this.lifecycleBound = true;
    d.addEventListener('visibilitychange', () => {
      if (d.visibilityState === 'visible') this.auditLocalCapture('visibility');
    });
  }

  /**
   * Android may end the capture track when the app is backgrounded, when another app takes
   * the mic or when the WebView is recreated. Without this the player stays "unmuted" in the
   * UI but silently transmits nothing forever.
   */
  auditLocalCapture(reason = 'manual') {
    if (!this.micEnabled || this.auditingCapture) return;
    this.auditingCapture = true;
    try {
      const track = this.getLocalAudioTrack();
      if (!track || track.readyState === 'ended') {
        this.log('mic-track-ended', { reason });
        this.localStream = null;
        this.micEnabled = false;
        this.micPermission = 'prompt';
        this.enableMicrophone().catch(() => {});
        return;
      }
      this.syncLocalTrackEnablement();
      for (const [peerId, link] of this.peerLinks.entries()) {
        this.attachTrackToPeerLink(peerId, link, track).catch(() => {});
      }
    } finally {
      this.auditingCapture = false;
    }
  }

  syncRemoteOutputRouting() {
    for (const link of this.peerLinks.values()) {
      this.applyOutputRouting(link);
    }
  }

  /**
   * When the shared AudioContext is running we mute the <audio> element and route the
   * remote voice through the 3D WebAudio graph. If it is suspended (common on the first
   * seconds of Android WebView), the element stays audible so the player is never silent.
   */
  applyOutputRouting(link) {
    if (!link?.audioEl) return;
    const ctx = this.audioCtx;
    const graphLive = Boolean(link.sourceNode && ctx && ctx.state === 'running');
    link.audioEl.muted = graphLive;
    if (!graphLive) {
      const prox = link.lastProximity;
      const gain = link.muted ? 0 : clamp(prox?.finalGain ?? 1, 0, 1);
      link.audioEl.volume = gain;
      if (link.audioEl.paused && typeof link.audioEl.play === 'function') {
        const p = link.audioEl.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    }
  }

  async loadIceConfig() {
    if (this.iceConfigLoaded) return this.iceConfig;
    if (this.iceConfigPromise) return this.iceConfigPromise;
    const w = this.win;
    const origin = w?.location?.origin || '';
    const fetcher = typeof w?.fetch === 'function' ? w.fetch.bind(w) : typeof fetch === 'function' ? fetch : null;
    if (!fetcher || !/^https?:/i.test(origin)) {
      this.iceConfigLoaded = true;
      return this.iceConfig;
    }
    this.iceConfigPromise = (async () => {
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
        const res = await fetcher(`${origin}/api/ice`, {
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const servers = Array.isArray(data?.iceServers)
          ? data.iceServers.filter((s) => s && s.urls)
          : [];
        if (servers.length) {
          this.iceConfig = { iceServers: servers };
          this.log('ice-config', {
            servers: servers.length,
            hasTurn: servers.some((s) => /^turns?:/i.test(String(s.urls)))
          });
        }
      } catch (err) {
        this.log('ice-config-failed', { error: String(err?.message || err) });
      } finally {
        this.iceConfigLoaded = true;
        this.iceConfigPromise = null;
      }
      return this.iceConfig;
    })();
    return this.iceConfigPromise;
  }

  applyIceConfigToPc(link) {
    if (!link?.pc || typeof link.pc.setConfiguration !== 'function') return;
    try {
      link.pc.setConfiguration(this.iceConfig);
    } catch (_err) {
      // Alguns WebViews antigos nao implementam setConfiguration
    }
  }

  ensureAudioContext() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended' && typeof this.audioCtx.resume === 'function') {
        this.audioCtx.resume().then(() => this.syncRemoteOutputRouting()).catch(() => {});
      }
      return this.audioCtx;
    }
    // Reutiliza o AudioContext principal do jogo quando disponivel
    if (this.game?.audio?.ctx) {
      this.audioCtx = this.game.audio.ctx;
      if (this.audioCtx.state === 'suspended' && typeof this.audioCtx.resume === 'function') {
        this.audioCtx.resume().then(() => this.syncRemoteOutputRouting()).catch(() => {});
      }
      return this.audioCtx;
    }
    const w = this.win;
    const AudioCtx = w ? w.AudioContext || w.webkitAudioContext : null;
    if (!AudioCtx) return null;
    try {
      this.audioCtx = new AudioCtx();
      return this.audioCtx;
    } catch (_err) {
      return null;
    }
  }

  isTransmittingAllowed() {
    if (!this.micEnabled || !this.localStream) return false;
    if (this.mode === 'off') return false;
    if (this.game?.state === 'PLAYING' && this.game?.player?.isDead) return false;
    if (this.pttHeld) return true;
    if (this.mode === 'ptt') return false;
    return !this.isMuted;
  }

  syncLocalTrackEnablement() {
    const allow = this.isTransmittingAllowed();
    if (this.localStream) {
      const tracks = this.localStream.getAudioTracks ? this.localStream.getAudioTracks() : [];
      for (const tr of tracks) {
        tr.enabled = Boolean(allow);
      }
    }
    if (!allow) {
      this.localSpeaking = false;
    }
    this.broadcastVoiceStateIfChanged();
    this.renderVoiceUI();
  }

  async enableMicrophone() {
    const w = this.win;
    const nav = w?.navigator;
    if (!nav?.mediaDevices?.getUserMedia) {
      this.micPermission = 'unsupported';
      this.game?.ui?.showToast?.(
        'Microfone indisponível neste navegador (use HTTPS ou localhost). Você ainda ouvirá o esquadrão em 3D!',
        4200
      );
      this.renderVoiceUI();
      return false;
    }

    try {
      this.ensureAudioContext();
      if (!this.localStream) {
        const preferred = {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1
          },
          video: false
        };
        try {
          this.localStream = await nav.mediaDevices.getUserMedia(preferred);
        } catch (err) {
          this.log('gum-preferred-failed', { error: String(err?.name || err) });
          // Alguns Androids antigos rejeitam channelCount/autoGainControl: tenta o mais simples
          this.localStream = await nav.mediaDevices.getUserMedia({ audio: true, video: false });
        }
        this.setupLocalVadAnalyser();
        const track = this.getLocalAudioTrack();
        if (track) {
          track.onended = () => this.auditLocalCapture('track-ended');
        }
      }
      this.micPermission = 'granted';
      this.micEnabled = true;
      this.isMuted = this.mode === 'ptt';
      this.log('mic-enabled', {
        mode: this.mode,
        trackId: this.getLocalAudioTrack()?.id || null,
        links: this.peerLinks.size
      });

      // Conecta a faixa de audio em todas as conexoes WebRTC ativas sem precisar recriar a sala!
      const audioTrack = this.getLocalAudioTrack();
      if (audioTrack) {
        for (const [peerId, link] of this.peerLinks.entries()) {
          await this.attachTrackToPeerLink(peerId, link, audioTrack);
        }
      }

      this.syncLocalTrackEnablement();
      this.syncRoomPeers();
      return true;
    } catch (err) {
      this.micPermission = 'denied';
      this.micEnabled = false;
      this.isMuted = true;
      this.log('mic-denied', { error: String(err?.name || err) });
      this.game?.ui?.showToast?.(
        'Permissão de microfone negada. Modo escuta 3D continua ativo!',
        3800
      );
      this.syncLocalTrackEnablement();
      return false;
    }
  }

  setupLocalVadAnalyser() {
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.localStream || typeof ctx.createMediaStreamSource !== 'function') return;
    try {
      this.micSourceNode = ctx.createMediaStreamSource(this.localStream);
      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micAnalyser.smoothingTimeConstant = 0.65;
      this.micAnalyserBuf = new Float32Array(this.micAnalyser.fftSize);
      this.micSourceNode.connect(this.micAnalyser);
    } catch (_err) {
      this.micAnalyser = null;
    }
  }

  async toggleMicrophone() {
    if (this.mode === 'off' && this.game?.settings) {
      this.game.settings.voiceMode = 'open';
      saveSettings(this.game.settings);
    }

    if (!this.micEnabled || !this.localStream) {
      const ok = await this.enableMicrophone();
      if (ok) {
        this.isMuted = false;
        this.syncLocalTrackEnablement();
        this.game?.ui?.showToast?.(
          this.mode === 'ptt'
            ? '🎙 Microfone pronto! Segure [CapsLock / H] ou o botão 🎙 para falar.'
            : '🎙 Voz 3D por proximidade ATIVADA! ([M] mutar)',
          2800
        );
      }
      return ok;
    }

    if (this.mode === 'ptt') {
      // Em modo PTT, clicar alterna para Voz Aberta ou Mudo rapido
      this.isMuted = !this.isMuted;
      if (!this.isMuted && this.game?.settings) {
        this.game.settings.voiceMode = 'open';
        saveSettings(this.game.settings);
      }
    } else {
      this.isMuted = !this.isMuted;
    }

    this.syncLocalTrackEnablement();
    this.game?.ui?.showToast?.(
      this.isMuted ? '🔇 Microfone mutado ([M] para reativar)' : '🎙 Microfone aberto (Voz 3D ativa)',
      2000
    );
    return !this.isMuted;
  }

  async startPushToTalk() {
    if (!this.network?.room || this.mode === 'off') return;
    this.pttHeld = true;
    if (!this.micEnabled || !this.localStream) {
      await this.enableMicrophone();
    }
    this.syncLocalTrackEnablement();
  }

  endPushToTalk() {
    if (!this.pttHeld) return;
    this.pttHeld = false;
    this.syncLocalTrackEnablement();
  }

  onSettingsChanged() {
    if (this.mode === 'off') {
      this.pttHeld = false;
      this.isMuted = true;
    }
    this.syncLocalTrackEnablement();
    this.renderVoiceUI();
  }

  broadcastVoiceStateIfChanged(force = false) {
    const sock = this.network?.socket;
    if (!sock || !this.network?.room) return;
    const effectiveMuted = !this.isTransmittingAllowed();
    const effectiveSpeaking = !effectiveMuted && Boolean(this.localSpeaking || this.pttHeld);
    if (
      !force &&
      this.lastStateSentMuted === effectiveMuted &&
      this.lastStateSentSpeaking === effectiveSpeaking
    ) {
      return;
    }
    this.lastStateSentMuted = effectiveMuted;
    this.lastStateSentSpeaking = effectiveSpeaking;
    sock.emit('voice:state', {
      muted: effectiveMuted,
      speaking: effectiveSpeaking
    });
  }

  handleRemoteVoiceState(payload) {
    if (!payload || !payload.id || payload.id === this.network?.id) return;
    const state = {
      muted: Boolean(payload.muted),
      speaking: !payload.muted && Boolean(payload.speaking)
    };
    this.peerVoiceStates.set(payload.id, state);
    const link = this.peerLinks.get(payload.id);
    if (link) {
      link.muted = state.muted;
      link.remoteSpeaking = state.speaking;
    }
    const peer = this.network?.peers?.get(payload.id);
    if (peer) {
      peer.voiceMuted = state.muted;
      peer.isSpeaking = state.speaking;
    }
    this.renderVoiceUI();
  }

  isPeerSpeaking(peerId) {
    if (peerId === this.network?.id) {
      return this.isTransmittingAllowed() && (this.localSpeaking || this.pttHeld);
    }
    const link = this.peerLinks.get(peerId);
    if (link && !link.muted && (link.speaking || link.remoteSpeaking)) return true;
    const st = this.peerVoiceStates.get(peerId);
    return Boolean(st && !st.muted && st.speaking);
  }

  isPeerMuted(peerId) {
    if (peerId === this.network?.id) {
      return !this.isTransmittingAllowed();
    }
    const st = this.peerVoiceStates.get(peerId);
    if (st) return Boolean(st.muted);
    const pl = this.network?.room?.players?.find((p) => p.id === peerId);
    if (pl && typeof pl.voiceMuted === 'boolean') return pl.voiceMuted;
    return true;
  }

  syncRoomPeers() {
    const room = this.network?.room;
    const myId = this.network?.id;
    if (!room || !myId) {
      this.closeAllPeers();
      this.renderVoiceUI();
      return;
    }

    const activeIds = new Set(
      (room.players || [])
        .filter((p) => p.connected && p.id && p.id !== myId)
        .map((p) => p.id)
    );

    // Remove conexoes de jogadores que sairam
    for (const peerId of [...this.peerLinks.keys()]) {
      if (!activeIds.has(peerId)) {
        this.disposePeerLink(peerId);
      }
    }

    // Sincroniza estados iniciais da sala e abre links WebRTC
    for (const pl of room.players || []) {
      if (!pl.id || pl.id === myId || !pl.connected) continue;
      if (!this.peerVoiceStates.has(pl.id) && typeof pl.voiceMuted === 'boolean') {
        this.peerVoiceStates.set(pl.id, { muted: pl.voiceMuted, speaking: false });
      }
      if (!this.peerLinks.has(pl.id)) {
        const link = this.createPeerLink(pl.id);
        if (link && myId < pl.id) {
          this.initiateOffer(pl.id, link);
        } else if (link) {
          this.sendSignal(pl.id, { type: 'hello' });
        }
      }
    }

    this.broadcastVoiceStateIfChanged(true);
    this.renderVoiceUI();
  }

  getRTCPeerConnectionCtor() {
    const w = this.win;
    if (!w) return null;
    return w.RTCPeerConnection || w.webkitRTCPeerConnection || null;
  }

  createPeerLink(peerId) {
    const RTCPeer = this.getRTCPeerConnectionCtor();
    if (!RTCPeer) return null;

    let pc;
    try {
      pc = new RTCPeer(this.iceConfig);
    } catch (_err) {
      return null;
    }
    if (!this.iceConfigLoaded) this.loadIceConfig();

    const link = {
      peerId,
      pc,
      transceiver: null,
      sender: null,
      audioEl: null,
      sourceNode: null,
      highpass: null,
      lowpass: null,
      panner: null,
      stereoPanner: null,
      gainNode: null,
      analyser: null,
      analyserBuf: null,
      stream: null,
      remoteTrackId: null,
      muted: this.isPeerMuted(peerId),
      speaking: false,
      remoteSpeaking: false,
      iceQueue: [],
      iceOutQueue: [],
      iceFlushTimer: null,
      makingOffer: false,
      needsRenegotiation: false,
      pendingTrackAttach: false,
      renegotiationTimer: null,
      answerFallbackTimer: null,
      disconnectTimer: null,
      lastIceRestartAt: 0,
      createdAt: Date.now(),
      lastOfferSentAt: 0,
      offerResends: 0,
      lastStatsAt: 0,
      statsPending: false,
      statsSample: null,
      sendStallSince: 0,
      recvStallSince: 0,
      lastRepairAt: 0,
      lastProximity: {
        distance: 0,
        finalGain: 1,
        lowpassHz: VOICE_PROXIMITY_CONFIG.CLEAR_LOWPASS_HZ,
        occlusionType: 'lobby',
        pan: 0,
        audible: true
      }
    };

    // IMPORTANTE: nao adicionamos um transceiver "vazio" aqui. Quando este lado responde
    // uma oferta, o Chrome cria o transceiver negociado com mid e direcao recvonly; a faixa
    // local precisa ser anexada a ESSE transceiver. Um transceiver criado antes da oferta
    // fica orfao (mid=null) e o microfone nunca chega ao outro jogador (bug de voz assimetrica).

    pc.onicecandidate = (ev) => {
      if (ev?.candidate) {
        this.queueIceCandidate(peerId, link, ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate);
      }
    };

    pc.ontrack = (ev) => {
      const track = ev?.track;
      if (!track || track.kind !== 'audio') return;
      if (link.remoteTrackId === track.id && link.sourceNode) return;
      link.remoteTrackId = track.id;
      const stream =
        (ev.streams && ev.streams[0]) ||
        (this.win?.MediaStream ? new this.win.MediaStream([track]) : null);
      this.log('ontrack', {
        peerId,
        trackId: track.id,
        withStream: Boolean(ev.streams && ev.streams.length)
      });
      if (stream) this.setupRemoteSpatialAudio(link, stream);
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      this.log('pc-state', { peerId, state });
      if (state === 'connected') {
        if (link.disconnectTimer) {
          clearTimeout(link.disconnectTimer);
          link.disconnectTimer = null;
        }
        return;
      }
      if (state === 'failed') {
        this.scheduleIceRestart(peerId, link);
        return;
      }
      if (state === 'disconnected' && !link.disconnectTimer) {
        link.disconnectTimer = setTimeout(() => {
          link.disconnectTimer = null;
          const now = link.pc.connectionState;
          if (now === 'disconnected' || now === 'failed') this.scheduleIceRestart(peerId, link);
        }, 4000);
      }
    };

    // Rede de seguranca: se o lado "respondedor" nunca receber a oferta (pacote perdido no
    // relay), ele mesmo assume a negociacao depois de alguns segundos. O perfect negotiation
    // abaixo resolve o glare caso os dois lados ofertem ao mesmo tempo.
    if (this.network?.id && this.network.id > peerId) {
      link.answerFallbackTimer = setTimeout(() => {
        link.answerFallbackTimer = null;
        if (!this.peerLinks.has(peerId)) return;
        if (link.pc.remoteDescription || link.pc.signalingState !== 'stable') return;
        this.log('offer-fallback', { peerId });
        this.initiateOffer(peerId, link).catch(() => {});
      }, 6000);
    }

    this.peerLinks.set(peerId, link);
    if (!this.iceConfigLoaded) {
      this.loadIceConfig()
        .then(() => this.applyIceConfigToPc(link))
        .catch(() => {});
    }
    return link;
  }

  /**
   * Agrupa candidatos ICE em lotes curtos. Em salas cheias (7 peers) o envio individual
   * gera centenas de mensagens por segundo e o relay do servidor descarta o excedente,
   * deixando pares sem candidatos suficientes para conectar.
   */
  queueIceCandidate(peerId, link, candidate) {
    if (!link || !candidate || !candidate.candidate) return;
    link.iceOutQueue.push(candidate);
    if (link.iceOutQueue.length >= 8) {
      this.flushOutgoingIce(peerId, link);
      return;
    }
    if (link.iceFlushTimer) return;
    link.iceFlushTimer = setTimeout(() => {
      link.iceFlushTimer = null;
      this.flushOutgoingIce(peerId, link);
    }, 120);
  }

  flushOutgoingIce(peerId, link) {
    if (!link || !link.iceOutQueue.length) return;
    if (link.iceFlushTimer) {
      clearTimeout(link.iceFlushTimer);
      link.iceFlushTimer = null;
    }
    const batch = link.iceOutQueue.splice(0, link.iceOutQueue.length);
    this.sendSignal(peerId, { type: 'ice', candidates: batch });
  }

  findNegotiatedAudioTransceiver(link) {
    const txs = link?.pc?.getTransceivers?.() || [];
    const audio = txs.filter(
      (tx) =>
        tx &&
        !tx.stopped &&
        tx.mid !== null &&
        tx.mid !== undefined &&
        transceiverKind(tx) === 'audio'
    );
    if (!audio.length) return null;
    const active = audio.find(
      (tx) =>
        tx.currentDirection === 'sendrecv' ||
        tx.currentDirection === 'sendonly' ||
        tx.currentDirection === 'recvonly'
    );
    return active || audio[0];
  }

  async ensureAudioTransceiver(link) {
    if (!link?.pc) return null;
    const existing = this.findNegotiatedAudioTransceiver(link);
    if (existing) {
      try {
        existing.direction = 'sendrecv';
      } catch (_err) {}
      link.transceiver = existing;
      link.sender = existing.sender || null;
      const track = this.getLocalAudioTrack();
      if (track && existing.sender && typeof existing.sender.replaceTrack === 'function') {
        await existing.sender.replaceTrack(track).catch((err) => {
          this.log('replace-track-failed', { peerId: link.peerId, error: String(err?.name || err) });
        });
      }
      return existing;
    }

    const txs = link.pc.getTransceivers?.() || [];
    let tx =
      txs.find(
        (t) =>
          t &&
          !t.stopped &&
          (t.mid === null || t.mid === undefined) &&
          transceiverKind(t) === 'audio'
      ) || null;

    if (!tx && typeof link.pc.addTransceiver === 'function') {
      const track = this.getLocalAudioTrack();
      try {
        tx = track && this.localStream
          ? link.pc.addTransceiver(track, { direction: 'sendrecv', streams: [this.localStream] })
          : link.pc.addTransceiver('audio', { direction: 'sendrecv' });
      } catch (_err) {
        tx = null;
      }
    }
    if (!tx) return null;

    try {
      tx.direction = 'sendrecv';
    } catch (_err) {}
    const track = this.getLocalAudioTrack();
    if (track && tx.sender && typeof tx.sender.replaceTrack === 'function') {
      await tx.sender.replaceTrack(track).catch((err) => {
        this.log('replace-track-failed', { peerId: link.peerId, error: String(err?.name || err) });
      });
    }
    link.transceiver = tx;
    link.sender = tx.sender || null;
    return tx;
  }

  /**
   * Lado que responde: adota o transceiver criado pelo setRemoteDescription (mid valido),
   * aponta o sender local para ele e descarta qualquer transceiver orfao. Sem isso o
   * respondente responde "recvonly" e nunca transmite - exatamente a falha assimetrica
   * observada no co-op (um ouve mas nao fala, outro fala mas nao ouve).
   */
  async adoptNegotiatedAudioTransceiver(link) {
    const txs = link?.pc?.getTransceivers?.() || [];
    const negotiated =
      txs.find(
        (tx) =>
          tx &&
          !tx.stopped &&
          tx.mid !== null &&
          tx.mid !== undefined &&
          transceiverKind(tx) === 'audio'
      ) || null;
    if (!negotiated) return null;

    try {
      negotiated.direction = 'sendrecv';
    } catch (_err) {}

    const track = this.getLocalAudioTrack();
    if (track && negotiated.sender && typeof negotiated.sender.replaceTrack === 'function') {
      await negotiated.sender.replaceTrack(track).catch((err) => {
        this.log('replace-track-failed', { peerId: link.peerId, error: String(err?.name || err) });
      });
    }

    link.transceiver = negotiated;
    link.sender = negotiated.sender || null;

    // Transceivers sem mid nunca foram negociados: encerra para nao virarem um 2o m-line mudo.
    for (const tx of txs) {
      if (tx === negotiated || !tx || tx.stopped) continue;
      if ((tx.mid === null || tx.mid === undefined) && transceiverKind(tx) === 'audio') {
        try {
          tx.stop();
        } catch (_err) {}
      }
    }

    this.log('tx-adopted', {
      peerId: link.peerId,
      mid: negotiated.mid,
      direction: negotiated.direction,
      hasTrack: Boolean(negotiated.sender?.track)
    });
    return negotiated;
  }

  refreshNegotiatedTransceiver(link) {
    const tx = this.findNegotiatedAudioTransceiver(link);
    if (!tx) return null;
    link.transceiver = tx;
    link.sender = tx.sender || null;
    return tx;
  }

  scheduleIceRestart(peerId, link, force = false) {
    if (!link?.pc) return;
    const now = Date.now();
    if (link.lastIceRestartAt && now - link.lastIceRestartAt < 10000) return;
    link.lastIceRestartAt = now;
    const lower = (this.network?.id || '') < peerId;
    const delay = lower ? 0 : 2200;
    this.log('ice-restart', { peerId, delay, force, state: link.pc.connectionState });
    const run = () => {
      if (!this.peerLinks.has(peerId)) return;
      const state = link.pc.connectionState;
      if (state === 'closed') return;
      if (!force && state === 'connected') return;
      this.initiateOffer(peerId, link, true).catch(() => {});
    };
    if (delay === 0) run();
    else setTimeout(run, delay);
  }

  markNeedsRenegotiation(peerId, link) {
    if (!link) return;
    link.needsRenegotiation = true;
    this.scheduleRenegotiation(peerId, link);
  }

  scheduleRenegotiation(peerId, link, delay = 350) {
    if (!link?.needsRenegotiation || link.renegotiationTimer) return;
    link.renegotiationTimer = setTimeout(() => {
      link.renegotiationTimer = null;
      if (!this.peerLinks.has(peerId) || !link.needsRenegotiation) return;
      if (link.pc.signalingState !== 'stable') {
        this.scheduleRenegotiation(peerId, link, 700);
        return;
      }
      link.needsRenegotiation = false;
      this.initiateOffer(peerId, link).catch(() => {});
    }, delay);
  }

  async attachTrackToPeerLink(peerId, link, audioTrack) {
    if (!link?.pc || !audioTrack) return;
    const tx = this.findNegotiatedAudioTransceiver(link);
    if (!tx) {
      // Ainda nao negociado: a proxima oferta ja inclui a faixa via ensureAudioTransceiver.
      link.pendingTrackAttach = true;
      this.log('track-pending', { peerId });
      return;
    }

    try {
      tx.direction = 'sendrecv';
    } catch (_err) {}
    if (tx.sender && typeof tx.sender.replaceTrack === 'function') {
      await tx.sender.replaceTrack(audioTrack).catch((err) => {
        this.log('replace-track-failed', { peerId, error: String(err?.name || err) });
      });
    }
    link.transceiver = tx;
    link.sender = tx.sender || null;
    link.pendingTrackAttach = false;

    const sending = tx.currentDirection === 'sendrecv' || tx.currentDirection === 'sendonly';
    const negotiated = Boolean(link.pc.remoteDescription && link.pc.remoteDescription.type);
    this.log('track-attached', {
      peerId,
      mid: tx.mid,
      currentDirection: tx.currentDirection,
      sending
    });
    // O respondente que respondeu "recvonly" (mic desligado na hora) precisa renegociar
    // para o outro lado passar a receber a faixa. replaceTrack sozinho nao muda a direcao.
    if (negotiated && !sending) this.markNeedsRenegotiation(peerId, link);
  }

  async initiateOffer(peerId, link, iceRestart = false) {
    if (!link?.pc) return false;
    if (link.makingOffer) {
      link.needsRenegotiation = true;
      this.scheduleRenegotiation(peerId, link, 500);
      return false;
    }
    if (link.pc.signalingState !== 'stable') {
      link.needsRenegotiation = true;
      this.scheduleRenegotiation(peerId, link, 700);
      return false;
    }

    link.makingOffer = true;
    try {
      this.applyIceConfigToPc(link);
      await this.ensureAudioTransceiver(link);
      const offer = await link.pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
      if (link.pc.signalingState !== 'stable') {
        link.needsRenegotiation = true;
        this.scheduleRenegotiation(peerId, link, 700);
        return false;
      }
      await link.pc.setLocalDescription(offer);
      this.sendSignal(peerId, {
        type: 'offer',
        sdp: link.pc.localDescription
      });
      link.lastOfferSentAt = Date.now();
      link.lastOfferAttemptAt = Date.now();
      link.needsRenegotiation = false;
      this.log('offer-sent', {
        peerId,
        iceRestart,
        sdp: sdpSummary(link.pc.localDescription?.sdp)
      });
      return true;
    } catch (err) {
      this.log('offer-failed', { peerId, error: String(err?.name || err) });
      return false;
    } finally {
      link.makingOffer = false;
    }
  }

  sendSignal(targetId, payload) {
    const sock = this.network?.socket;
    if (!sock || !this.network?.room || !targetId) return;
    sock.emit('voice:signal', {
      targetId,
      ...payload
    });
  }

  async handleSignal(msg) {
    if (!msg || !msg.fromId || msg.fromId === this.network?.id) return;
    const fromId = msg.fromId;
    let link = this.peerLinks.get(fromId);
    if (!link && msg.type !== 'bye') {
      link = this.createPeerLink(fromId);
    }
    if (!link) return;

    const myId = this.network?.id || '';
    const polite = myId > fromId;

    try {
      if (msg.type === 'hello') {
        if (
          myId < fromId &&
          !link.makingOffer &&
          link.pc.signalingState === 'stable' &&
          !link.pc.localDescription
        ) {
          await this.initiateOffer(fromId, link);
        }
        return;
      }

      if (msg.type === 'bye') {
        this.disposePeerLink(fromId);
        return;
      }

      if (msg.type === 'offer' && msg.sdp) {
        if (link.answerFallbackTimer) {
          clearTimeout(link.answerFallbackTimer);
          link.answerFallbackTimer = null;
        }
        const offerCollision = link.makingOffer || link.pc.signalingState !== 'stable';
        if (offerCollision) {
          if (!polite) {
            this.log('offer-ignored-impolite', { fromId });
            return;
          }
          this.log('offer-rollback-polite', { fromId });
          if (typeof link.pc.setLocalDescription === 'function') {
            await link.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
          }
        }
        await link.pc.setRemoteDescription(msg.sdp);
        const adopted = await this.adoptNegotiatedAudioTransceiver(link);
        await this.flushIceQueue(link);
        const answer = await link.pc.createAnswer();
        await link.pc.setLocalDescription(answer);
        this.sendSignal(fromId, {
          type: 'answer',
          sdp: link.pc.localDescription
        });
        this.log('answer-sent', {
          fromId,
          adopted: Boolean(adopted),
          sdp: sdpSummary(link.pc.localDescription?.sdp)
        });
        if (link.needsRenegotiation) this.scheduleRenegotiation(fromId, link);
        return;
      }

      if (msg.type === 'answer' && msg.sdp) {
        if (link.pc.signalingState === 'have-local-offer') {
          await link.pc.setRemoteDescription(msg.sdp);
          this.refreshNegotiatedTransceiver(link);
          link.offerResends = 0;
          await this.flushIceQueue(link);
          this.log('answer-applied', { fromId, sdp: sdpSummary(msg.sdp?.sdp) });
          if (link.needsRenegotiation) this.scheduleRenegotiation(fromId, link);
        }
        return;
      }

      if (msg.type === 'ice') {
        // Aceita candidato unico (clientes antigos) e lote (1.6.2+). Em salas cheias o
        // lote evita perder candidatos por limite de mensagens do relay.
        const batch = Array.isArray(msg.candidates)
          ? msg.candidates
          : msg.candidate && typeof msg.candidate === 'object'
            ? [msg.candidate]
            : [];
        const ready = Boolean(link.pc.remoteDescription && link.pc.remoteDescription.type);
        for (const cand of batch) {
          if (!cand || typeof cand !== 'object') continue;
          if (ready) {
            await link.pc.addIceCandidate(cand).catch(() => {});
          } else if (link.iceQueue.length < 256) {
            link.iceQueue.push(cand);
          }
        }
      }
    } catch (err) {
      this.log('signal-failed', {
        type: msg.type,
        fromId,
        error: String(err?.name || err),
        message: String(err?.message || '')
      });
    }
  }

  async flushIceQueue(link) {
    if (!link?.pc || !link.iceQueue.length) return;
    const pending = link.iceQueue.splice(0, link.iceQueue.length);
    for (const cand of pending) {
      await link.pc.addIceCandidate(cand).catch(() => {});
    }
  }

  setupRemoteSpatialAudio(link, stream) {
    if (!link || !stream) return;
    link.stream = stream;

    // Ponte HTMLAudioElement: garante audio mesmo se o AudioContext ainda estiver suspenso.
    // applyOutputRouting() decide entre elemento direto e grafo WebAudio 3D em tempo real.
    const w = this.win;
    if (w && typeof w.Audio === 'function' && w.MediaStream && stream instanceof w.MediaStream) {
      try {
        if (!link.audioEl) {
          link.audioEl = new w.Audio();
          link.audioEl.autoplay = true;
          link.audioEl.playsInline = true;
        }
        link.audioEl.srcObject = stream;
        link.audioEl.muted = false;
        const playPromise = link.audioEl.play?.();
        if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
      } catch (_err) {
        // Ignorado em ambientes headless
      }
    }

    const ctx = this.ensureAudioContext();
    if (!ctx || typeof ctx.createMediaStreamSource !== 'function') {
      this.applyOutputRouting(link);
      return;
    }

    try {
      if (link.sourceNode) {
        try {
          link.sourceNode.disconnect();
        } catch (_e) {}
      }

      const source = ctx.createMediaStreamSource(stream);
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 85;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = VOICE_PROXIMITY_CONFIG.CLEAR_LOWPASS_HZ;
      lowpass.Q.value = 0.7;

      const gainNode = ctx.createGain();
      gainNode.gain.value = 0.95;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.6;

      let spatialNode = null;
      if (typeof ctx.createPanner === 'function') {
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'linear';
        panner.refDistance = 10000;
        panner.maxDistance = 20000;
        panner.rolloffFactor = 0; // Atenuacao controlada suavemente por computeVoiceProximityParams!
        panner.coneInnerAngle = 360;
        panner.coneOuterAngle = 360;
        link.panner = panner;
        spatialNode = panner;
      } else if (typeof ctx.createStereoPanner === 'function') {
        const stereo = ctx.createStereoPanner();
        link.stereoPanner = stereo;
        spatialNode = stereo;
      }

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(analyser);

      if (spatialNode) {
        lowpass.connect(spatialNode);
        spatialNode.connect(gainNode);
      } else {
        lowpass.connect(gainNode);
      }

      const dest = this.game?.audio?.master || ctx.destination;
      gainNode.connect(dest);

      link.sourceNode = source;
      link.highpass = highpass;
      link.lowpass = lowpass;
      link.gainNode = gainNode;
      link.analyser = analyser;
      link.analyserBuf = new Float32Array(analyser.fftSize);
      this.applyOutputRouting(link);
    } catch (_err) {
      this.applyOutputRouting(link);
    }
  }

  sampleAnalyserRms(analyser, buf) {
    if (!analyser || !buf || typeof analyser.getFloatTimeDomainData !== 'function') return 0;
    try {
      analyser.getFloatTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        sumSq += buf[i] * buf[i];
      }
      return Math.sqrt(sumSq / buf.length);
    } catch (_err) {
      return 0;
    }
  }

  syncAudioListenerFromCamera() {
    const ctx = this.audioCtx;
    const cam = this.game?.camera;
    if (!ctx?.listener || !cam) return;
    const pos = cam.position;
    const q = cam.quaternion;
    // Vetor forward (0, 0, -1) e up (0, 1, 0) rotacionados pelo quaternion da camera
    const fx = -2 * (q.x * q.z + q.w * q.y);
    const fy = -2 * (q.y * q.z - q.w * q.x);
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const ux = 2 * (q.x * q.y - q.w * q.z);
    const uy = 1 - 2 * (q.x * q.x + q.z * q.z);
    const uz = 2 * (q.y * q.z + q.w * q.x);

    const l = ctx.listener;
    if (l.positionX && l.forwardX && l.upX) {
      l.positionX.value = pos.x;
      l.positionY.value = pos.y;
      l.positionZ.value = pos.z;
      l.forwardX.value = fx;
      l.forwardY.value = fy;
      l.forwardZ.value = fz;
      l.upX.value = ux;
      l.upY.value = uy;
      l.upZ.value = uz;
    } else if (typeof l.setPosition === 'function') {
      l.setPosition(pos.x, pos.y, pos.z);
      if (typeof l.setOrientation === 'function') {
        l.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    }
  }

  /**
   * Rede de seguranca chamada a cada ~2.5s. Cobre os cenarios que deixavam jogadores
   * "mudos" em um dos sentidos: oferta/answer perdidos no relay, ICE que nao sobe,
   * transceiver sem faixa e conexao marcada como conectada mas sem bytes.
   */
  runConnectionWatchdog(nowMs) {
    if (!this.peerLinks.size) return;
    if (nowMs - (this.lastWatchdogAt || 0) < 2500) return;
    this.lastWatchdogAt = nowMs;
    const myId = this.network?.id || '';
    // IMPORTANTE: os carimbos de oferta/ICE usam Date.now() (relogio de parede). O
    // `nowMs` do update e performance.now(), entao as idades sao calculadas aqui com
    // o mesmo relogio — misturar os dois fazia o watchdog nunca disparar.
    const nowWall = Date.now();

    for (const [peerId, link] of this.peerLinks.entries()) {
      if (!link?.pc) continue;
      const pc = link.pc;

      if (pc.connectionState === 'closed') {
        this.disposePeerLink(peerId);
        continue;
      }

      if (!pc.remoteDescription) {
        if (!pc.localDescription && pc.signalingState === 'stable' && myId && myId < peerId) {
          // Lado ofertante deterministico: se o hello/oferta se perdeu, assume sozinho.
          if (nowWall - (link.lastOfferAttemptAt || link.createdAt || 0) > 6000) {
            link.lastOfferAttemptAt = nowWall;
            this.log('offer-watchdog', { peerId });
            this.initiateOffer(peerId, link).catch(() => {});
          }
        } else if (pc.localDescription?.type === 'offer') {
          const age = nowWall - (link.lastOfferSentAt || link.createdAt || 0);
          if (age > 7000 && (link.offerResends || 0) < 3) {
            link.offerResends = (link.offerResends || 0) + 1;
            link.lastOfferSentAt = nowWall;
            this.sendSignal(peerId, { type: 'offer', sdp: pc.localDescription });
            this.log('offer-resent', { peerId, attempt: link.offerResends });
          } else if (age > 15000) {
            this.scheduleIceRestart(peerId, link, true);
          }
        }
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        this.scheduleIceRestart(peerId, link, pc.connectionState === 'failed');
      }

      this.samplePeerHealth(peerId, link, nowMs);
    }
  }

  samplePeerHealth(peerId, link, nowMs) {
    if (link.statsPending || !link.pc) return;
    if (typeof link.pc.getStats !== 'function') return;
    if (nowMs - (link.lastStatsAt || 0) < 6000) return;
    link.lastStatsAt = nowMs;
    link.statsPending = true;
    const sampledAt = nowMs;

    link.pc.getStats()
      .then((stats) => {
        let inBytes = 0;
        let outBytes = 0;
        stats.forEach((r) => {
          if (!r) return;
          if (r.type === 'inbound-rtp' && (r.kind === 'audio' || r.mediaType === 'audio')) {
            inBytes += r.bytesReceived || 0;
          }
          if (r.type === 'outbound-rtp' && (r.kind === 'audio' || r.mediaType === 'audio')) {
            outBytes += r.bytesSent || 0;
          }
        });
        const prev = link.statsSample;
        link.statsSample = { at: sampledAt, inBytes, outBytes };
        if (!prev || sampledAt - prev.at < 4000) return;

        const nowRepair = Date.now();
        const canRepair = nowRepair - (link.lastRepairAt || 0) > 20000;

        const sending = Boolean(
          this.micEnabled && this.isTransmittingAllowed() && this.getLocalAudioTrack()
        );
        if (sending && outBytes <= prev.outBytes) {
          if (!link.sendStallSince) link.sendStallSince = sampledAt;
          if (sampledAt - link.sendStallSince > 9000 && canRepair) {
            link.sendStallSince = 0;
            link.lastRepairAt = nowRepair;
            this.log('out-stalled', { peerId, outBytes, state: link.pc.connectionState });
            this.refreshNegotiatedTransceiver(link);
            this.markNeedsRenegotiation(peerId, link);
            if (link.pc.connectionState !== 'connected') this.scheduleIceRestart(peerId, link, true);
          }
        } else {
          link.sendStallSince = 0;
        }

        const remoteState = this.peerVoiceStates.get(peerId);
        const remoteTalking = Boolean(remoteState && !remoteState.muted && remoteState.speaking);
        if (remoteTalking && inBytes <= prev.inBytes) {
          if (!link.recvStallSince) link.recvStallSince = sampledAt;
          if (sampledAt - link.recvStallSince > 9000 && canRepair) {
            link.recvStallSince = 0;
            link.lastRepairAt = nowRepair;
            this.log('in-stalled', { peerId, inBytes, state: link.pc.connectionState });
            this.scheduleIceRestart(peerId, link, true);
          }
        } else {
          link.recvStallSince = 0;
        }
      })
      .catch(() => {})
      .finally(() => {
        link.statsPending = false;
      });
  }

  update(dt = 0.016) {
    if (!this.network?.room) return;

    const nowMs =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();

    // Auditoria periodica da captura: Android pode encerrar a faixa ao ir para segundo plano.
    if (this.micEnabled && nowMs - (this.lastCaptureAuditMs || 0) > 2500) {
      this.lastCaptureAuditMs = nowMs;
      const liveTrack = this.getLocalAudioTrack();
      if (!liveTrack || liveTrack.readyState === 'ended') this.auditLocalCapture('update');
    }

    // Reavalia a saida (elemento HTML x grafo 3D) e retoma o play() se o SO tiver pausado.
    this.routingTimer += dt;
    if (this.routingTimer >= 0.9) {
      this.routingTimer = 0;
      this.syncRemoteOutputRouting();
    }

    // Watchdog: ofertas perdidas, ICE parado e faixa muda em um dos sentidos.
    this.runConnectionWatchdog(nowMs);

    // 1. Deteccao de atividade de voz local (VAD com histerese anti-picote)
    if (this.isTransmittingAllowed() && this.micAnalyser && this.micAnalyserBuf) {
      const rms = this.sampleAnalyserRms(this.micAnalyser, this.micAnalyserBuf);
      this.localLevel = rms;
      if (rms >= VOICE_PROXIMITY_CONFIG.VAD_OPEN_THRESHOLD) {
        this.lastVadSpeakTime = nowMs;
        this.localSpeaking = true;
      } else if (nowMs - this.lastVadSpeakTime > VOICE_PROXIMITY_CONFIG.VAD_HOLD_MS) {
        this.localSpeaking = false;
      }
      this.broadcastVoiceStateIfChanged();
    } else {
      this.localLevel = 0;
      if (this.localSpeaking) {
        this.localSpeaking = false;
        this.broadcastVoiceStateIfChanged();
      }
    }

    // 2. Atualiza posicao 3D do ouvinte e cada aliado no espaco 3D!
    const inLobby = !this.network.active || this.game?.state !== 'PLAYING';
    if (!inLobby) {
      this.syncAudioListenerFromCamera();
    }

    const listenerPos = this.game?.player?.position || this.game?.camera?.position || null;
    const listenerYaw = this.game?.player?.yaw || 0;
    const cabin = this.game?.cabin || null;
    const nowCtx = this.audioCtx?.currentTime || 0;

    for (const [peerId, link] of this.peerLinks.entries()) {
      const peer = this.network.peers.get(peerId);
      const roomPl = this.network.room?.players?.find((p) => p.id === peerId);

      // Analisa nivel de audio recebido do aliado para animar icone de fala em tempo real
      if (link.analyser && link.analyserBuf) {
        const remoteRms = this.sampleAnalyserRms(link.analyser, link.analyserBuf);
        link.speaking = !link.muted && remoteRms >= 0.012;
      } else {
        link.speaking = Boolean(link.remoteSpeaking && !link.muted);
      }

      const speakerPos = peer?.position
        ? {
            x: peer.position.x,
            y: peer.position.y + (peer.currentHeight || 1.6) * 0.85,
            z: peer.position.z
          }
        : null;

      const prox = computeVoiceProximityParams({
        listenerPos: listenerPos
          ? {
              x: listenerPos.x,
              y: listenerPos.y + (this.game?.player?.currentHeight || 1.6) * 0.85,
              z: listenerPos.z
            }
          : null,
        listenerYaw,
        speakerPos,
        inLobby,
        speakerDead: Boolean(peer?.isDead || roomPl?.dead),
        speakerDowned: Boolean(peer?.isDowned || roomPl?.downed),
        cabin,
        voiceVolume: this.voiceVolume
      });
      link.lastProximity = prox;

      if (peer) {
        peer.isSpeaking = !link.muted && (link.speaking || link.remoteSpeaking) && prox.audible;
        peer.voiceDistance = prox.distance;
        peer.voiceGain = prox.finalGain;
      }

      // Aplica espacializacao 3D + filtro acustico de parede/porao + volume por distancia!
      if (link.panner) {
        const px = inLobby ? (listenerPos?.x || 0) : (speakerPos?.x || 0);
        const py = inLobby ? (listenerPos?.y || 0) : (speakerPos?.y || 0);
        const pz = inLobby ? (listenerPos?.z || 0) : (speakerPos?.z || 0);
        if (link.panner.positionX) {
          link.panner.positionX.value = px;
          link.panner.positionY.value = py;
          link.panner.positionZ.value = pz;
        } else if (typeof link.panner.setPosition === 'function') {
          link.panner.setPosition(px, py, pz);
        }
      } else if (link.stereoPanner?.pan) {
        link.stereoPanner.pan.value = prox.pan;
      }

      if (link.lowpass?.frequency) {
        if (typeof link.lowpass.frequency.setTargetAtTime === 'function' && nowCtx > 0) {
          link.lowpass.frequency.setTargetAtTime(prox.lowpassHz, nowCtx, 0.06);
        } else {
          link.lowpass.frequency.value = prox.lowpassHz;
        }
      }

      const targetGain = link.muted ? 0 : prox.finalGain;
      if (link.gainNode?.gain) {
        if (typeof link.gainNode.gain.setTargetAtTime === 'function' && nowCtx > 0) {
          link.gainNode.gain.setTargetAtTime(targetGain, nowCtx, 0.045);
        } else {
          link.gainNode.gain.value = targetGain;
        }
      } else if (link.audioEl && link.audioEl.muted === false) {
        link.audioEl.volume = clamp(targetGain, 0, 1);
      }
    }

    this.uiRefreshTimer += dt;
    if (this.uiRefreshTimer >= 0.14) {
      this.uiRefreshTimer = 0;
      this.renderVoiceUI();
    }
  }

  renderVoiceUI() {
    if (!this.el.lobbyMicBtn && !this.el.hudMicBtn && !this.el.mobVoiceBtn) {
      this.cacheDOM();
    }
    const isEn = this.game?.settings?.language === 'en';
    const hasRoom = Boolean(this.network?.room);
    const transmitting = this.isTransmittingAllowed();
    const activelyTalking = transmitting && (this.localSpeaking || this.pttHeld);

    // 1. Botao do Lobby Co-op
    if (this.el.lobbyMicBtn) {
      if (!this.micEnabled) {
        this.el.lobbyMicBtn.textContent = isEn ? '🎙 ENABLE 3D VOICE' : '🎙 ATIVAR VOZ 3D';
        this.el.lobbyMicBtn.classList.remove('voice-live', 'voice-talking');
      } else if (transmitting) {
        this.el.lobbyMicBtn.textContent =
          this.mode === 'ptt'
            ? isEn
              ? '🎙 PTT LIVE'
              : '🎙 TRANSMITINDO'
            : isEn
              ? '🎙 MIC ON [M]'
              : '🎙 VOZ ATIVA [M]';
        this.el.lobbyMicBtn.classList.add('voice-live');
        this.el.lobbyMicBtn.classList.toggle('voice-talking', activelyTalking);
      } else {
        this.el.lobbyMicBtn.textContent =
          this.mode === 'ptt'
            ? isEn
              ? '🎙 HOLD [H / CAPS] TO TALK'
              : '🎙 SEGURE [H / CAPS] P/ FALAR'
            : isEn
              ? '🔇 MIC MUTED [M]'
              : '🔇 MIC MUTADO [M]';
        this.el.lobbyMicBtn.classList.remove('voice-live', 'voice-talking');
      }
    }

    if (this.el.lobbyVoiceStatus) {
      if (this.micPermission === 'denied') {
        this.el.lobbyVoiceStatus.textContent = isEn
          ? 'Mic blocked — 3D listening active.'
          : 'Microfone bloqueado — escuta 3D ativa.';
      } else if (this.micEnabled && transmitting) {
        this.el.lobbyVoiceStatus.textContent = isEn
          ? '3D Proximity Voice active (distant allies sound quieter & muffle through walls).'
          : 'Voz 3D por proximidade ativa (aliados distantes ficam mais baixos e paredes abafam).';
      } else {
        this.el.lobbyVoiceStatus.textContent = isEn
          ? 'Activate your mic to talk with nearby allies (0–34m spatial audio).'
          : 'Ative seu microfone para falar com aliados próximos (áudio espacial 0–34m).';
      }
    }

    // 2. Chip no HUD Co-op Desktop
    if (this.el.hudMicBtn) {
      if (!this.micEnabled) {
        this.el.hudMicBtn.textContent = isEn ? '🎙 [M] JOIN VOICE' : '🎙 [M] VOZ 3D';
      } else if (transmitting) {
        this.el.hudMicBtn.textContent = activelyTalking
          ? isEn
            ? '🔊 [M] TALKING'
            : '🔊 [M] FALANDO'
          : isEn
            ? '🎙 [M] VOZ ON'
            : '🎙 [M] VOZ ON';
      } else if (this.mode === 'ptt') {
        this.el.hudMicBtn.textContent = isEn ? '🎙 [H] PUSH-TO-TALK' : '🎙 [H] SEGURE P/ FALAR';
      } else {
        this.el.hudMicBtn.textContent = isEn ? '🔇 [M] MUTED' : '🔇 [M] MUDO';
      }
      this.el.hudMicBtn.classList.toggle('voice-live', transmitting);
      this.el.hudMicBtn.classList.toggle('voice-talking', activelyTalking);
    }

    // 3. Chip no HUD Mobile
    if (this.el.mobVoiceBtn) {
      this.el.mobVoiceBtn.classList.toggle('hidden', !Boolean(this.network?.active));
      this.el.mobVoiceBtn.classList.toggle('active', transmitting);
      this.el.mobVoiceBtn.classList.toggle('voice-talking', activelyTalking);
      if (!this.micEnabled) {
        this.el.mobVoiceBtn.textContent = '🎙 VOZ';
      } else if (transmitting) {
        this.el.mobVoiceBtn.textContent = activelyTalking ? '🔊 VOZ' : '🎙 ON';
      } else if (this.mode === 'ptt') {
        this.el.mobVoiceBtn.textContent = '🎙 PTT';
      } else {
        this.el.mobVoiceBtn.textContent = '🔇';
      }
    }

    // 4. Lista em tempo real de aliados falando com barra de sinal de proximidade!
    if (this.el.hudSpeakersList && hasRoom && this.network?.active) {
      const items = [];
      if (activelyTalking) {
        items.push({
          name: isEn ? 'YOU' : 'VOCÊ',
          distLabel: 'TX',
          pct: 100,
          muffled: false
        });
      }
      for (const [peerId, link] of this.peerLinks.entries()) {
        const speaking = !link.muted && (link.speaking || link.remoteSpeaking);
        const prox = link.lastProximity;
        if (!speaking || !prox || !prox.audible) continue;
        const pl = this.network.room?.players?.find((p) => p.id === peerId);
        const name = pl?.name || this.network.peers.get(peerId)?.name || 'Aliado';
        const distLabel = Number.isFinite(prox.distance) ? `${Math.round(prox.distance)}m` : '';
        const pct = Math.round(clamp(prox.finalGain * 100, 6, 100));
        const muffled = prox.occlusionType === 'wall' || prox.occlusionType === 'underground';
        items.push({ name, distLabel, pct, muffled });
      }

      this.el.hudSpeakersList.innerHTML = '';
      for (const sp of items) {
        const pill = this.doc.createElement('div');
        pill.className = `voice-speaker-pill${sp.muffled ? ' muffled' : ''}`;
        const icon = sp.muffled ? '🧱🔊' : '🔊';
        pill.innerHTML =
          `<span class="vs-name">${icon} ${sp.name.replace(/[<>&"]/g, '')}</span>` +
          `<span class="vs-dist">${sp.distLabel}</span>` +
          `<span class="vs-meter"><span class="vs-meter-fill" style="width:${sp.pct}%"></span></span>`;
        this.el.hudSpeakersList.appendChild(pill);
      }
    } else if (this.el.hudSpeakersList) {
      this.el.hudSpeakersList.innerHTML = '';
    }
  }

  disposePeerLink(peerId) {
    const link = this.peerLinks.get(peerId);
    if (!link) return;
    this.peerLinks.delete(peerId);
    for (const timer of [
      link.renegotiationTimer,
      link.answerFallbackTimer,
      link.disconnectTimer,
      link.iceFlushTimer
    ]) {
      if (timer) clearTimeout(timer);
    }
    try {
      if (link.sourceNode) link.sourceNode.disconnect();
      if (link.gainNode) link.gainNode.disconnect();
    } catch (_e) {}
    try {
      if (link.audioEl) {
        link.audioEl.pause?.();
        link.audioEl.srcObject = null;
      }
    } catch (_e) {}
    try {
      if (link.pc) link.pc.close();
    } catch (_e) {}
    this.log('peer-disposed', { peerId });
  }

  closeAllPeers() {
    for (const peerId of [...this.peerLinks.keys()]) {
      this.disposePeerLink(peerId);
    }
    this.peerVoiceStates.clear();
  }

  leaveRoom() {
    this.pttHeld = false;
    this.localSpeaking = false;
    this.lastStateSentMuted = null;
    this.lastStateSentSpeaking = null;
    this.closeAllPeers();
    if (this.localStream) {
      const tracks = this.localStream.getTracks ? this.localStream.getTracks() : [];
      for (const t of tracks) {
        try {
          t.stop();
        } catch (_e) {}
      }
      this.localStream = null;
    }
    if (this.micSourceNode) {
      try {
        this.micSourceNode.disconnect();
      } catch (_e) {}
      this.micSourceNode = null;
      this.micAnalyser = null;
    }
    this.micEnabled = false;
    this.isMuted = true;
    this.renderVoiceUI();
  }
}
