const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { installRooms } = require('./server/rooms');
const { buildIceServers, turnConfigured } = require('./server/ice');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.disable('x-powered-by');
app.set('etag', false);

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.path.startsWith('/assets/audio/')) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  } else {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }
  next();
});

app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three')));
app.get('/vendor/cannon-es.js', (_req, res) => res.sendFile(path.join(__dirname, 'node_modules/cannon-es/dist/cannon-es.js')));

app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: false,
    lastModified: false,
    maxAge: 0
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    stage: 6,
    version: '1.6.2',
    features: [
      'crash-resilient-main-loop-with-frame-watchdog-and-webgl-context-restore',
      'audio-context-revival-when-android-closes-the-webaudio-graph',
      'coop-chat-mobile-safe-open-close-with-floating-x-button',
      'webrtc-connection-watchdog-reoffers-ice-restarts-and-batched-candidates',
      'coop-voice-answerer-negotiated-transceiver-and-mic-reattach-fix',
      'server-ice-endpoint-with-optional-turn-static-or-hmac-credentials',
      'webrtc-3d-spatial-proximity-voice-chat-distance-rolloff-and-wall-muffling',
      'mobile-active-touch-reconciler-and-modal-input-self-recovery',
      'menu-and-lobby-1st-person-viewmodel-cleanup',
      'mobile-2-thumb-ergonomic-hud-virtual-analog-customizer-and-fullscreen',
      'zero-echo-multiplayer-door-sync-and-constant-light-shader-prewarm',
      'hunting-rifle-mil-dot-optical-scope-variable-zoom-and-hold-breath',
      'native-ptbr-radio-142-8-and-dra-helena-voices-with-silent-bodycam-operator',
      '83-real-audio-assets-ambient-loops-3d-sfx-and-ptbr-voices',
      'rare-match-seeded-sky-forming-supercell-and-f4-tornado-climax',
      'heavy-headshot-skull-shatter-zero-floating-eyes-fix',
      'wind-slanted-downpour-and-weather-stealth-muffling',
      'old-well-hydration-fireplace-warmth-and-adrenaline-second-wind-shove',
      'smooth-velocity-knockback-zero-teleport-ragdolls',
      'articulated-ps2-3d-models-for-sargento-elias-and-coop-squad',
      '6-piece-torn-page-story-puzzle-and-radio-142-8-dossier-ending',
      'platinum-trophy-100pct-completionist-and-platinum-ghost-skin',
      'unique-per-item-1st-person-animations',
      '7-sculpted-anatomical-zombie-classes-and-window-climb',
      'localized-limb-damage-live-amputation-and-crawler-collapse',
      'socket-locked-cone-twist-ragdoll-physics',
      'light-and-charged-heavy-melee-attacks',
      'barbed-wire-barricades-and-quick-barricade-key-b',
      'survivor-npc-sargento-elias-trade-and-night-overwatch',
      'diesel-generator-military-radio-and-supply-drops',
      'dynamic-storm-blood-moon-and-blackout-events',
      'diegetic-bodycam-fisheye-ir-nightvision-and-ps2-loading',
      'full-8p-coop-lobby-settings-revive-ff-scoreboard-and-host-migration'
    ],
    mode: 'v1.4.1-native-ptbr-voices-silent-player',
    uptime: Math.round(process.uptime())
  });
});

app.get('/api/ice', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({
    ok: true,
    iceServers: buildIceServers(),
    turnConfigured: turnConfigured()
  });
});

installRooms(io);

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'), {
    etag: false,
    lastModified: false,
    cacheControl: false
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[BODYCAM-PS2 v1.6.2] Servidor iniciado sem cache em http://${HOST}:${PORT}`);
});
