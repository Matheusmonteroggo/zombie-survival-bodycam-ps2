const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('v1.6.2: o loop principal nunca pode morrer por uma excecao (congelamento no mobile)', () => {
  const src = read('public/js/main.js');

  // O frame real roda em updateFrame; loop() isola qualquer erro e SEMPRE agenda o proximo.
  assert.match(src, /updateFrame\(now\)\s*\{/, 'o corpo do frame deve estar em updateFrame(now)');
  assert.match(src, /this\.updateFrame\(now\);/, 'loop() deve chamar updateFrame(now)');
  assert.match(src, /recordRuntimeError\('loop', err\)/, 'erro de frame deve ser registrado');
  assert.match(src, /this\.emergencyRender\(\)/, 'frame com erro deve desenhar a cena de emergencia');
  assert.match(src, /__consecutiveLoopErrors/, 'falhas seguidas devem ser contadas');
  assert.match(src, /this\.player\.update\(1 \/ 60, \[\], this\.cabin\?\.occluders \|\| \[\]\)/, 'o jogador deve continuar andando/olhando em modo de emergencia');
  assert.match(src, /finally\s*\{\s*this\.armLoop\(\);\s*\}/, 'o proximo frame deve ser agendado no finally');
  assert.match(src, /armLoop\(\)\s*\{/, 'deve existir um unico ponto de agendamento (armLoop)');

  // Nao pode existir agendamento cru espalhado (era o que permitia dois loops ou nenhum).
  const rawRaf = src.match(/requestAnimationFrame\(\(t\) => this\.loop\(t\)\)/g) || [];
  assert.equal(rawRaf.length, 0, 'o loop so pode ser agendado por armLoop()');

  // Diagnostico e recuperacao.
  assert.match(src, /startFrameWatchdog\(\)/, 'watchdog de frames ausente');
  assert.match(src, /frame-stall/, 'watchdog deve registrar frame parado');
  assert.match(src, /webglcontextlost/, 'perda de contexto WebGL deve ser tratada');
  assert.match(src, /webglcontextrestored/, 'restauracao de contexto WebGL deve ser tratada');
  assert.match(src, /unhandledrejection/, 'promises rejeitadas devem ser registradas');
  assert.match(src, /__loopErrors/, 'erros devem ficar expostos em __game.__loopErrors');
});

test('v1.6.2: chat co-op no mobile nao prende o jogador (sem autofocus + X sempre visivel)', () => {
  const net = read('public/js/network.js');
  const html = read('public/index.html');
  const css = read('public/style.css');

  assert.match(
    net,
    /if \(!this\.game\.mobile\?\.isActive\) this\.el\['chat-input'\]\.focus\(\)/,
    'o teclado do celular nao pode abrir sozinho ao abrir o radio'
  );
  assert.match(
    net,
    /if \(!this\.game\.mobile\?\.isActive\) this\.game\.player\.requestLock/,
    'pointer lock nao deve ser pedido no mobile ao fechar o chat'
  );
  assert.match(net, /this\.el\.close\.onclick = \(\) => this\.closeChat\(\)/, 'botao X deve fechar o chat');
  assert.match(net, /this\.el\.close\?\.classList\.toggle\('hidden', !this\.active\)/, 'X so aparece durante a partida');
  assert.match(html, /id="mp-close"/, 'o X flutuante precisa existir no DOM');
  assert.match(css, /\.modal-close-fab\s*\{/, 'o X flutuante precisa de estilo fixo/visivel');
});

test('v1.6.2: recuperacao automatica da voz (ICE em lote, oferta reenviada e watchdog)', () => {
  const voice = read('public/js/voice.js');
  const rooms = read('server/rooms.js');

  // Envio em lote pelo cliente e aceitacao pelo relay.
  assert.match(voice, /iceOutQueue/, 'cliente deve agrupar candidatos ICE');
  assert.match(voice, /candidates: batch/, 'cliente deve enviar lote de candidatos');
  assert.match(rooms, /Array\.isArray\(data\.candidates\)/, 'servidor deve aceitar lote de candidatos');
  assert.match(rooms, /allowBurst\(p, 'voiceSig', 240, 2000\)/, 'limite do relay deve comportar salas cheias');

  // Recebimento em lote e compatibilidade com cliente antigo.
  assert.match(voice, /Array\.isArray\(msg\.candidates\)/, 'cliente deve aplicar lote recebido');
  assert.match(voice, /msg\.candidate && typeof msg\.candidate === 'object'/, 'cliente deve aceitar candidato unico legado');

  // Watchdog de conexao e reenvio de oferta.
  assert.match(voice, /runConnectionWatchdog\(nowMs\)/, 'watchdog deve rodar no update');
  assert.match(voice, /const nowWall = Date\.now\(\);/, 'watchdog deve comparar ofertas com o MESMO relogio (Date.now)');
  assert.match(voice, /offer-resent/, 'oferta perdida deve ser reenviada');
  assert.match(voice, /out-stalled/, 'faixa de saida muda deve ser detectada');
  assert.match(voice, /in-stalled/, 'faixa de entrada muda deve ser detectada');
  assert.match(voice, /samplePeerHealth\(peerId, link, nowMs\)/, 'estatisticas por peer devem ser amostradas');
  assert.match(voice, /scheduleIceRestart\(peerId, link, true\)/, 'watchdog deve forcar ICE restart quando necessario');
  assert.match(voice, /typeof link\.pc\.getStats !== 'function'/, 'WebViews sem getStats nao podem quebrar o update');
});

test('v1.6.2: AudioContext fechado pelo Android nao derruba mais o frame', () => {
  const audio = read('public/js/audio.js');
  assert.match(audio, /ensureLiveContext\(\)\s*\{/, 'deve existir recuperacao do AudioContext');
  assert.match(audio, /state === 'closed'/, 'contexto fechado deve ser detectado');
  assert.match(audio, /lastContextReviveAt/, 'recriacao do contexto deve ter rate-limit');
  assert.match(audio, /this\.ensureLiveContext\(\)\) return;/, 'sound/update/playVoice devem abortar sem contexto vivo');
});
