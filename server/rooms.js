'use strict';
const crypto = require('crypto');

// Salas e claims sao mantidos no servidor. A simulacao de zumbis e delegada ao host.
function installRooms(io) {
  const rooms = new Map();
  const clean = (s, max) => String(s || '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, max);
  const code = () => { let v; do { v = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase(); } while (rooms.has(v)); return v; };
  const token = () => crypto.randomBytes(24).toString('hex');
  const ack = (cb, data) => { if (typeof cb === 'function') cb(data); };
  const get = s => { const room = rooms.get(s.data.roomCode); const p = room && room.players.get(s.data.playerId); return p && p.socket === s ? { room, p } : {}; };
  const publicRoom = room => ({ code: room.code, hostId: room.hostId, phase: room.phase, seed: room.seed,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, ready: p.ready, connected: !!p.socket })) });
  const broadcast = room => io.to(room.code).emit('room:update', publicRoom(room));
  function leave(socket, permanent = false) {
    const { room, p } = get(socket); if (!p) return;
    room.votes.delete(p.id);
    socket.leave(room.code); p.socket = null; delete socket.data.roomCode; delete socket.data.playerId;
    const remove = () => {
      if (p.socket || !room.players.has(p.id)) return;
      room.players.delete(p.id);
      if (p.id === room.hostId) {
        io.to(room.code).emit('room:closed', 'O anfitrião saiu da sala.');
        for (const member of room.players.values()) if (member.socket) { member.socket.leave(room.code); delete member.socket.data.roomCode; delete member.socket.data.playerId; }
        rooms.delete(room.code);
      } else if (!room.players.size) rooms.delete(room.code);
      else broadcast(room);
    };
    if (permanent) remove(); else { p.expiry = setTimeout(remove, 30000); p.expiry.unref?.(); broadcast(room); }
  }
  function enter(socket, room, name) {
    const id = crypto.randomBytes(8).toString('hex');
    const p = { id, name: clean(name, 20) || 'Sobrevivente', ready: false, socket, token: token(), last: {} };
    room.players.set(id, p); socket.data.roomCode = room.code; socket.data.playerId = id; socket.join(room.code);
    return p;
  }
  function allowed(p, key, interval) { const t = Date.now(); if (t - (p.last[key] || 0) < interval) return false; p.last[key] = t; return true; }
  function allowBurst(p, key, limit, interval) { const now = Date.now(); const recent = (p.last[key] || []).filter(t => now - t < interval); if (recent.length >= limit) { p.last[key] = recent; return false; } recent.push(now); p.last[key] = recent; return true; }
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  io.on('connection', socket => {
    socket.on('room:create', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      if (get(socket).p) return ack(cb, { ok: false, error: 'Saia da sala atual primeiro.' });
      const c = code(), password = clean(data.password, 32);
      const room = { code: c, password, players: new Map(), hostId: null, phase: 'lobby', seed: crypto.randomBytes(8).toString('hex'), claims: new Set(), objects: new Map(), votes: new Set(), world: null };
      rooms.set(c, room); const p = enter(socket, room, data.name); room.hostId = p.id;
      ack(cb, { ok: true, room: publicRoom(room), id: p.id, token: p.token }); broadcast(room);
    });
    socket.on('room:join', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      if (get(socket).p) return ack(cb, { ok: false, error: 'Saia da sala atual primeiro.' });
      const room = rooms.get(clean(data.code, 6).toUpperCase());
      if (!room || room.password !== clean(data.password, 32)) return ack(cb, { ok: false, error: 'Código ou senha inválidos.' });
      if (room.phase !== 'lobby') return ack(cb, { ok: false, error: 'A partida já começou.' });
      if (room.players.size >= 8) return ack(cb, { ok: false, error: 'Sala cheia (máximo de 8).' });
      const p = enter(socket, room, data.name); ack(cb, { ok: true, room: publicRoom(room), id: p.id, token: p.token }); broadcast(room);
    });
    socket.on('room:rejoin', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      const room = rooms.get(clean(data.code, 6).toUpperCase());
      const p = room && [...room.players.values()].find(item => item.token === data.token && !item.socket);
      if (!p || get(socket).p) return ack(cb, { ok: false, error: 'Sessão expirada.' });
      clearTimeout(p.expiry); p.socket = socket; socket.data.roomCode = room.code; socket.data.playerId = p.id; socket.join(room.code);
      ack(cb, { ok: true, room: publicRoom(room), id: p.id, token: p.token, world: room.world, claims: [...room.claims], objects: [...room.objects.values()] }); broadcast(room);
    });
    socket.on('room:leave', () => leave(socket, true));
    socket.on('room:ready', (ready, cb) => { const { room, p } = get(socket); if (!p || room.phase !== 'lobby') return ack(cb, { ok: false }); p.ready = !!ready; broadcast(room); ack(cb, { ok: true }); });
    socket.on('room:start', (_data, cb) => {
      const { room, p } = get(socket); if (!p || room.hostId !== p.id || room.phase !== 'lobby') return ack(cb, { ok: false, error: 'Somente o anfitrião pode iniciar.' });
      if ([...room.players.values()].some(x => !x.ready || !x.socket)) return ack(cb, { ok: false, error: 'Todos precisam estar conectados e prontos.' });
      room.phase = 'playing'; room.votes.clear(); ack(cb, { ok: true }); io.to(room.code).emit('game:start', publicRoom(room)); broadcast(room);
    });
    socket.on('room:chat', text => { const { room, p } = get(socket); const msg = clean(text, 200); if (p && msg && allowed(p, 'chat', 350)) io.to(room.code).emit('room:chat', { name: p.name, text: msg }); });
    socket.on('room:skip', () => { const { room, p } = get(socket); if (!p || room.phase !== 'playing') return; room.votes.add(p.id);
      const connected = [...room.players.values()].filter(x => x.socket && !x.dead);
      if (connected.length && connected.every(x => room.votes.has(x.id))) { room.votes.clear(); io.to(room.code).emit('game:skip'); }
      else io.to(room.code).emit('room:vote', { count: room.votes.size, needed: connected.length });
    });
    socket.on('game:sync', (_data, cb) => { const { room, p } = get(socket); if (!p || room.phase !== 'playing') return ack(cb, { ok: false }); ack(cb, { ok: true, world: room.world, claims: [...room.claims], objects: [...room.objects.values()], positions: [...room.players.values()].map(p => p.position).filter(Boolean) }); });
    socket.on('game:move', state => { const { room, p } = get(socket); if (!p || room.phase !== 'playing' || !allowed(p, 'move', 40) || !state || ![state.x,state.y,state.z,state.yaw].every(finite) || Math.abs(state.x)>100 || Math.abs(state.z)>100 || Math.abs(state.y)>20) return;
      p.dead = !!state.dead;
      const safe = { id: p.id, name: p.name, x: state.x, y: state.y, z: state.z, yaw: state.yaw, dead: p.dead, crouching: !!state.crouching, bleeding: !!state.bleeding, flashlight: !!state.flashlight };
      p.position = safe; socket.to(room.code).emit('game:move', safe);
    });
    socket.on('game:world', world => { const { room, p } = get(socket); if (!p || p.id !== room.hostId || room.phase !== 'playing' || !allowed(p,'world',70) || !world || !Array.isArray(world.zombies) || world.zombies.length > 70 || !['DAY','NIGHT'].includes(world.phase) || !finite(world.elapsed)) return;
      if (JSON.stringify(world).length > 40000) return; room.world = world; socket.to(room.code).emit('game:world', world);
    });
    socket.on('game:hit', hit => { const { room, p } = get(socket); if (!p || room.phase !== 'playing' || p.id === room.hostId || !allowBurst(p,'hitBurst',20,1000) || !hit || !Number.isSafeInteger(hit.id) || !finite(hit.amount) || hit.amount <= 0 || hit.amount > 150 || !['head','body','leftArm','rightArm','leftLeg','rightLeg'].includes(hit.zone)) return;
      const host = room.players.get(room.hostId); if (host?.socket) host.socket.emit('game:hit', { id: hit.id, amount: hit.amount, zone: hit.zone, axe: !!hit.axe });
    });
    socket.on('game:death', data => { const { room, p } = get(socket); if (!p || p.id !== room.hostId || room.phase !== 'playing' || !data || !Number.isSafeInteger(data.id) || !['head','body','leftArm','rightArm','leftLeg','rightLeg'].includes(data.zone)) return; socket.to(room.code).emit('game:death', { id:data.id, zone:data.zone, axe:!!data.axe }); });
    socket.on('game:attack', hit => { const { room, p } = get(socket); if (!p || p.id !== room.hostId || room.phase !== 'playing' || !hit || !finite(hit.damage) || hit.damage < 0 || hit.damage > 40) return; const target = room.players.get(hit.target); if (target?.socket) target.socket.emit('game:attack', { damage: hit.damage, source: clean(hit.source, 20) }); });
    socket.on('game:claim', (data, cb) => { const { room, p } = get(socket); const id = clean(data?.id, 64); if (!p || room.phase !== 'playing' || !/^(loot|container)_[-\w]+$/.test(id) || room.claims.has(id)) return ack(cb, { ok: false }); room.claims.add(id); ack(cb, { ok: true }); socket.to(room.code).emit('game:claimed', id); });
    socket.on('game:object', data => { const { room, p } = get(socket); if (!p || room.phase !== 'playing' || !allowBurst(p,'objects',40,1000) || !data || !['door','window','barricade'].includes(data.type) || !Number.isInteger(data.index) || data.index < 0 || data.index > 30) return;
      const safe = { type: data.type, index: data.index, open: !!data.open, locked: !!data.locked, hp: Array.isArray(data.hp) ? data.hp.slice(0,5).map(v => Math.max(0,Math.min(100,Number(v)||0))) : [] }; room.objects.set(`${safe.type}:${safe.index}`, safe); socket.to(room.code).emit('game:object', safe);
    });
    socket.on('disconnect', () => leave(socket));
  });
  return rooms;
}
module.exports = { installRooms };
