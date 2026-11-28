const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { installRooms } = require('./server/rooms');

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
    stage: 5,
    version: '0.6.0',
    features: [
      'unique-per-item-1st-person-animations',
      '7-procedural-zombie-classes',
      'sensory-ai-and-2d-astar-pathfinding',
      'firearms-melee-and-placeable-traps',
      'night-waves-and-12m-forest-horde',
      'bleeding-death-and-configurable-gore',
      'procedural-audio-and-bodycam-postprocessing',
      'cooperative-rooms-and-host-simulation'
    ],
    mode: 'stage-5-coop' ,
    uptime: Math.round(process.uptime())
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
  console.log(`[BODYCAM-PS2 v0.6.0] Servidor iniciado sem cache em http://${HOST}:${PORT}`);
});
