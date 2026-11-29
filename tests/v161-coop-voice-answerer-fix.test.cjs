const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { buildIceServers, turnConfigured } = require('../server/ice');

const REPO = path.join(__dirname, '..');
const JS_DIR = path.join(REPO, 'public', 'js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const until = async (condition, label, timeoutMs = 4000) => {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Timeout waiting for: ${label}`);
    await new Promise((r) => setTimeout(r, 25));
  }
};

function createAnswererMockPC() {
  return class MockRTCPeerConnection {
    constructor(config) {
      this.config = config;
      this.signalingState = 'stable';
      this.connectionState = 'connected';
      this.localDescription = null;
      this.remoteDescription = null;
      this.transceivers = [];
      this.iceAdded = [];
      this.replacedTracks = [];
      this.onicecandidate = null;
      this.ontrack = null;
      this.onconnectionstatechange = null;
    }
    makeTransceiver(mid, direction, track = null) {
      const tx = {
        mid,
        direction,
        currentDirection: mid === null ? null : direction,
        stopped: false,
        sender: {
          track,
          replaceTrack: async (tr) => {
            tx.sender.track = tr;
            this.replacedTracks.push(tr);
          }
        },
        receiver: { track: { kind: 'audio', id: `remote-${mid || 'pending'}` } },
        stop() {
          tx.stopped = true;
        }
      };
      return tx;
    }
    addTransceiver(kindOrTrack, opts = {}) {
      const track = kindOrTrack && kindOrTrack.kind === 'audio' ? kindOrTrack : null;
      const tx = this.makeTransceiver(null, opts.direction || 'sendrecv', track);
      this.transceivers.push(tx);
      return tx;
    }
    getTransceivers() {
      return this.transceivers;
    }
    setConfiguration(config) {
      this.config = config;
    }
    async createOffer() {
      const tx = this.transceivers.find((t) => !t.stopped && t.mid === null) || this.transceivers[0];
      const sending = Boolean(
        tx && tx.sender.track && (tx.direction === 'sendrecv' || tx.direction === 'sendonly')
      );
      return {
        type: 'offer',
        sdp:
          'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
          `a=${sending ? 'sendrecv' : 'recvonly'}` +
          (sending ? `\r\na=msid:stream ${tx.sender.track.id}` : '')
      };
    }
    async createAnswer() {
      const tx = this.transceivers.find((t) => t.mid === '0') || this.transceivers[0];
      const sending = Boolean(tx && tx.sender.track && tx.direction === 'sendrecv');
      return {
        type: 'answer',
        sdp:
          'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
          `a=${sending ? 'sendrecv' : 'recvonly'}` +
          (sending ? `\r\na=msid:stream ${tx.sender.track.id}` : '')
      };
    }
    async setLocalDescription(desc) {
      this.localDescription = desc;
      if (desc.type === 'offer') {
        this.signalingState = 'have-local-offer';
        const tx = this.transceivers.find((t) => t.mid === null);
        if (tx) tx.mid = '0';
      } else if (desc.type === 'answer') {
        this.signalingState = 'stable';
      }
      if (this.onicecandidate) {
        setTimeout(() => {
          this.onicecandidate?.({
            candidate: {
              candidate: 'candidate:1 1 UDP 2122252543 127.0.0.1 54321 typ host',
              sdpMid: '0',
              sdpMLineIndex: 0
            }
          });
        }, 5);
      }
    }
    async setRemoteDescription(desc) {
      this.remoteDescription = desc;
      if (desc.type === 'offer') {
        // Comportamento real do Chrome: o m-line remoto vira um NOVO transceiver
        // com mid valido e direcao recvonly; ele NUNCA adota um transceiver sem mid.
        this.transceivers.push(this.makeTransceiver('0', 'recvonly'));
        this.signalingState = 'have-remote-offer';
        setTimeout(() => {
          this.ontrack?.({ streams: [{ id: 'remote-voice-stream' }] });
        }, 5);
        return;
      }
      if (desc.type === 'answer') {
        this.signalingState = 'stable';
        const tx = this.transceivers.find((t) => t.mid === '0');
        if (tx) {
          const theirs =
            (String(desc.sdp || '').match(/a=(sendrecv|sendonly|recvonly|inactive)/) || [])[1] ||
            'recvonly';
          const ours = tx.direction;
          const sending =
            (ours === 'sendrecv' || ours === 'sendonly') &&
            (theirs === 'sendrecv' || theirs === 'recvonly');
          const receiving =
            (ours === 'sendrecv' || ours === 'recvonly') &&
            (theirs === 'sendrecv' || theirs === 'sendonly');
          tx.currentDirection = sending
            ? receiving
              ? 'sendrecv'
              : 'sendonly'
            : receiving
              ? 'recvonly'
              : 'inactive';
        }
      }
    }
    async addIceCandidate(c) {
      this.iceAdded.push(c);
    }
    close() {
      this.connectionState = 'closed';
    }
  };
}

async function loadVoiceManager({ id = 'aaaaaaaaaaaa', signals = [] } = {}) {
  const MockPC = createAnswererMockPC();

  const fakeWindow = {
    location: { origin: '' },
    addEventListener() {},
    removeEventListener() {},
    RTCPeerConnection: MockPC,
    MediaStream: undefined,
    Audio: undefined,
    AudioContext: undefined
  };
  const fakeDocument = {
    visibilityState: 'visible',
    addEventListener() {},
    getElementById: () => null,
    createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} } })
  };

  const context = vm.createContext({
    window: fakeWindow,
    document: fakeDocument,
    navigator: {},
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Map,
    Set,
    JSON,
    Promise,
    Float32Array,
    Uint8Array,
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout
  });

  const cache = new Map();
  const stubThree = new vm.SyntheticModule([], function () {}, { context });
  await stubThree.link(() => {});
  await stubThree.evaluate();
  const stubCannon = new vm.SyntheticModule([], function () {}, { context });
  await stubCannon.link(() => {});
  await stubCannon.evaluate();
  async function loadMod(relPath) {
    const cleanRel = relPath.split('?')[0];
    const abs = path.resolve(JS_DIR, cleanRel);
    if (cache.has(abs)) return cache.get(abs);
    const code = fs.readFileSync(abs, 'utf8');
    const mod = new vm.SourceTextModule(code, { context, identifier: abs });
    cache.set(abs, mod);
    if (mod.status === 'unlinked') {
      await mod.link(async (spec) => {
        if (spec === 'three') return stubThree;
        if (spec === 'cannon-es') return stubCannon;
        const resolved = path.resolve(path.dirname(abs), spec.split('?')[0]);
        return loadMod(path.relative(JS_DIR, resolved));
      });
    }
    if (mod.status === 'linked') await mod.evaluate();
    return mod;
  }

  const voiceMod = (await loadMod('voice.js')).namespace;
  const emitted = [];
  const network = {
    game: null,
    id,
    active: false,
    room: { code: 'TEST01', players: [{ id, name: 'Eu', connected: true }] },
    peers: new Map(),
    socket: {
      emit: (event, payload) => {
        emitted.push({ event, payload });
        if (signals) signals.push({ event, payload });
      }
    }
  };
  const game = {
    settings: { voiceMode: 'open', voiceVolume: 1, language: 'pt' },
    state: 'MENU',
    audio: {}
  };
  network.game = game;
  const voice = new voiceMod.ProximityVoiceManager(network);
  return { voice, voiceMod, game, network, MockPC, emitted };
}

function attachLocalMic(voice, trackId = 'mic-local-01') {
  const track = {
    id: trackId,
    kind: 'audio',
    enabled: true,
    readyState: 'live',
    muted: false,
    onended: null,
    stop() {
      this.readyState = 'ended';
    }
  };
  voice.localStream = {
    getAudioTracks: () => [track],
    getTracks: () => [track]
  };
  voice.micEnabled = true;
  voice.micPermission = 'granted';
  voice.isMuted = false;
  return track;
}

const REMOTE_OFFER_SDP =
  'v=0\r\n' +
  'o=- 1 1 IN IP4 127.0.0.1\r\n' +
  's=-\r\n' +
  't=0 0\r\n' +
  'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
  'c=IN IP4 0.0.0.0\r\n' +
  'a=sendrecv\r\n';

test('v1.6.1: o lado que responde a oferta anexa o microfone ao transceiver NEGOCIADO (mid), nao a um transceiver orfao', async () => {
  const { voice } = await loadVoiceManager({ id: 'aaaaaaaaaaaa' });
  const micTrack = attachLocalMic(voice);

  // 1. Antes da oferta nao ha transceiver nenhum (o antigo criava um "vazio" que virava orfao)
  const link = voice.createPeerLink('bbbbbbbbbbbb');
  assert.ok(link, 'link deve ser criado');
  assert.equal(link.pc.getTransceivers().length, 0, 'nenhum transceiver deve existir antes da oferta');

  // 2. Oferta do outro lado chega: o Chrome cria um transceiver mid=0 recvonly
  await voice.handleSignal({ fromId: 'bbbbbbbbbbbb', type: 'offer', sdp: { type: 'offer', sdp: REMOTE_OFFER_SDP } });

  const txs = link.pc.getTransceivers();
  assert.equal(txs.length, 1, 'apenas o transceiver negociado deve existir');
  const negotiated = txs.find((t) => t.mid === '0');
  assert.ok(negotiated, 'transceiver negociado com mid deve existir');
  assert.equal(negotiated.direction, 'sendrecv', 'direcao local precisa virar sendrecv');
  assert.equal(negotiated.sender.track, micTrack, 'faixa local deve ir para o sender NEGOCIADO');
  assert.equal(link.sender, negotiated.sender, 'link.sender deve apontar para o transceiver negociado');
  assert.equal(
    txs.filter((t) => t.mid === null && !t.stopped).length,
    0,
    'nenhum transceiver orfao (mid null) pode sobrar'
  );

  // 3. A resposta deve declarar sendrecv + msid para o outro lado comecar a receber
  const answerSdp = link.pc.localDescription?.sdp || '';
  assert.match(answerSdp, /a=sendrecv/, 'resposta deve ser sendrecv quando ha microfone');
  assert.match(answerSdp, /a=msid:/, 'resposta deve carregar o msid do microfone');
  assert.equal(link.pc.signalingState, 'stable');

  voice.disposePeerLink('bbbbbbbbbbbb');
});

test('v1.6.1: microfone ligado DEPOIS da conexao dispara renegociacao (respondedor tinha respondido recvonly)', async () => {
  const { voice, emitted } = await loadVoiceManager({ id: 'aaaaaaaaaaaa' });

  // Sem microfone na hora da oferta: resposta coerente = recvonly
  const link = voice.createPeerLink('bbbbbbbbbbbb');
  await voice.handleSignal({ fromId: 'bbbbbbbbbbbb', type: 'offer', sdp: { type: 'offer', sdp: REMOTE_OFFER_SDP } });
  const negotiated = link.pc.getTransceivers().find((t) => t.mid === '0');
  assert.ok(negotiated);
  assert.equal(
    negotiated.direction,
    'sendrecv',
    'a direcao declarada ja deve estar pronta para enviar quando o microfone chegar'
  );
  assert.equal(negotiated.sender.track, null);
  assert.match(link.pc.localDescription.sdp || '', /a=recvonly/);
  assert.equal(link.pc.signalingState, 'stable');

  // Agora o jogador liga o microfone no meio da partida
  const micTrack = attachLocalMic(voice, 'mic-depois-da-conexao');
  await voice.attachTrackToPeerLink('bbbbbbbbbbbb', link, micTrack);
  assert.equal(negotiated.sender.track, micTrack, 'faixa deve ser anexada ao transceiver negociado');
  assert.equal(link.sender, negotiated.sender);
  assert.equal(
    negotiated.currentDirection,
    'recvonly',
    'sem renegociacao a direcao negociada continua recvonly (troca sozinha nao basta)'
  );

  // A renegociacao e agendada e a oferta sai com sendrecv + msid
  const offers = emitted.filter(
    (e) => e.event === 'voice:signal' && e.payload.type === 'offer' && e.payload.targetId === 'bbbbbbbbbbbb'
  );
  assert.equal(offers.length, 0, 'nenhuma oferta imediata: a renegociacao e agendada');
  await until(
    () =>
      emitted.some(
        (e) =>
          e.event === 'voice:signal' &&
          e.payload.type === 'offer' &&
          e.payload.targetId === 'bbbbbbbbbbbb' &&
          /a=sendrecv/.test(e.payload.sdp?.sdp || '')
      ),
    'renegociacao com sendrecv apos ligar o microfone',
    6000
  );

  voice.disposePeerLink('bbbbbbbbbbbb');
});

test('v1.6.1: o lado ofertante cria exatamente um transceiver com a faixa (sem duplicar m-line)', async () => {
  const { voice, emitted } = await loadVoiceManager({ id: 'aaaaaaaaaaaa' });
  const micTrack = attachLocalMic(voice);

  const link = voice.createPeerLink('bbbbbbbbbbbb');
  const ok = await voice.initiateOffer('bbbbbbbbbbbb', link);
  assert.equal(ok, true, 'oferta deve ser criada');

  const txs = link.pc.getTransceivers();
  assert.equal(txs.length, 1, 'apenas um transceiver de audio');
  assert.equal(txs[0].mid, '0', 'transceiver deve ter mid apos setLocalDescription');
  assert.equal(txs[0].sender.track, micTrack, 'faixa local deve estar no transceiver');
  const offerSdp = link.pc.localDescription?.sdp || '';
  assert.match(offerSdp, /a=sendrecv/);
  assert.match(offerSdp, /a=msid:/);

  const offers = emitted.filter((e) => e.payload?.type === 'offer');
  assert.equal(offers.length, 1, 'uma unica oferta deve ser enviada');

  voice.disposePeerLink('bbbbbbbbbbbb');
});

test('v1.6.1: falha de conexao reinicia o ICE com a configuracao atual (STUN/TURN) sem ofertas duplicadas', async () => {
  const { voice } = await loadVoiceManager({ id: 'aaaaaaaaaaaa' });
  attachLocalMic(voice);
  const link = voice.createPeerLink('bbbbbbbbbbbb');
  await voice.initiateOffer('bbbbbbbbbbbb', link);

  link.pc.connectionState = 'failed';
  link.pc.onconnectionstatechange();
  await until(() => link.makingOffer === false && link.pc.signalingState !== 'stable', 'ice restart em andamento', 3000);

  // Um segundo evento no mesmo segundo nao deve gerar outra tentativa imediata
  const before = link.lastIceRestartAt;
  link.pc.connectionState = 'failed';
  link.pc.onconnectionstatechange();
  assert.equal(link.lastIceRestartAt, before, 'restart repetido deve ser limitado a 1x a cada 10s');

  voice.disposePeerLink('bbbbbbbbbbbb');
});

test('v1.6.1: /api/ice gera STUN sempre e credenciais TURN (estaticas ou HMAC temporarias)', () => {
  const stun = buildIceServers({});
  assert.equal(stun.length, 1, 'sem TURN configurado, apenas STUN');
  assert.ok(stun[0].urls.some((u) => u.includes('stun.l.google.com')));
  assert.equal(turnConfigured({}), false);

  const envStatic = {
    TURN_URLS: 'turn:turn.example.com:3478,turns:turn.example.com:5349',
    TURN_USERNAME: 'noite',
    TURN_CREDENTIAL: 'segredo'
  };
  const staticIce = buildIceServers(envStatic);
  assert.equal(staticIce.length, 2, 'STUN + TURN');
  assert.deepEqual(staticIce[1].urls, ['turn:turn.example.com:3478', 'turns:turn.example.com:5349']);
  assert.equal(staticIce[1].username, 'noite');
  assert.equal(staticIce[1].credential, 'segredo');
  assert.equal(turnConfigured(envStatic), true);

  const now = 1767139200000; // 2026-01-01
  const envHmac = { TURN_URLS: 'turn:turn.example.com:3478', TURN_SECRET: 'super-secreto' };
  const hmacIce = buildIceServers(envHmac, now);
  assert.equal(hmacIce.length, 2);
  assert.equal(hmacIce[1].username, `${Math.floor(now / 1000) + 86400}:noite-na-mata`);
  assert.ok(hmacIce[1].credential.length > 8, 'credential HMAC-SHA1 deve ser gerada');
  assert.notEqual(hmacIce[1].credential, 'super-secreto');

  // URL sem credenciais validas nao pode entrar na lista (evita PC quebrado no cliente)
  const incomplete = buildIceServers({ TURN_URLS: 'turn:turn.example.com:3478' });
  assert.equal(incomplete.length, 1, 'TURN sem credencial nao pode ser publicado');
  assert.equal(
    turnConfigured({ TURN_URLS: 'turn:turn.example.com:3478' }),
    false,
    'turnConfigured so deve ser true quando ha credencial utilizavel'
  );
});
