const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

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

app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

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
    stage: 3,
    version: '0.3.0',
    features: [
      'unique-per-item-1st-person-animations',
      '7-procedural-zombie-classes',
      'sensory-ai-and-2d-astar-pathfinding',
      'firearms-melee-and-placeable-traps',
      'night-waves-and-12m-forest-horde',
      'bleeding-death-and-configurable-gore'
    ],
    mode: 'stage-3-solo-ready',
    uptime: Math.round(process.uptime())
  });
});

io.on('connection', (socket) => {
  socket.emit('server:stage_info', {
    stage: 3,
    version: '0.3.0',
    message: 'Servidor ativo (v0.3.0 - Etapa 3). Sincronizacao multiplayer de salas sera ativada na Etapa 5.'
  });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'), {
    etag: false,
    lastModified: false,
    cacheControl: false
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[BODYCAM-PS2 v0.3.0] Servidor iniciado sem cache em http://${HOST}:${PORT}`);
});
