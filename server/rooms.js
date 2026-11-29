'use strict';
const crypto = require('crypto');

const VALID_DIFFICULTIES = new Set(['EXPLORER', 'SURVIVOR', 'NIGHTMARE', 'HARDCORE']);
const VALID_SKINS = new Set(['DEFAULT', 'RANGER', 'SPEC_OPS', 'CRIMSON', 'PLATINUM_GHOST']);
const VALID_OBJECT_TYPES = new Set([
  'door',
  'window',
  'barricade',
  'generator',
  'lamp',
  'radio',
  'npc'
]);
const VALID_FX_KINDS = new Set([
  'trap',
  'molotov',
  'grenade',
  'gunshot',
  'melee',
  'shove',
  'npc_shot',
  'spit',
  'barricade_hit',
  'dawn',
  'story_clear'
]);
const VALID_TRAP_TYPES = new Set(['bear_trap', 'spike_trap']);

// Salas, placar co-op, configuracoes de lobby e estado completo de mundo (portas, janelas, barricadas, luzes, gerador, radio, NPC, itens descartados, armadilhas, suprimentos aereos e claims) sao mantidos e replicados pelo servidor.
function installRooms(io) {
  const rooms = new Map();
  const clean = (s, max) => String(s || '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, max);
  const cleanId = (s, max = 40) =>
    String(s || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, max);

  const code = () => {
    let v;
    do {
      v = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
    } while (rooms.has(v));
    return v;
  };
  const token = () => crypto.randomBytes(24).toString('hex');
  const ack = (cb, data) => {
    if (typeof cb === 'function') cb(data);
  };
  const get = (s) => {
    const room = rooms.get(s.data.roomCode);
    const p = room && room.players.get(s.data.playerId);
    return p && p.socket === s ? { room, p } : {};
  };
  const publicRoom = (room) => ({
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    seed: room.seed,
    settings: { ...room.settings },
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      ready: p.ready,
      connected: !!p.socket,
      skin: p.skin || 'DEFAULT',
      kills: p.kills || 0,
      deaths: p.deaths || 0,
      revives: p.revives || 0,
      downed: !!p.downed,
      dead: !!p.dead,
      ping: p.ping || 0,
      voiceMuted: p.voiceMuted !== false,
      voiceSpeaking: !!p.voiceSpeaking
    }))
  });
  const broadcast = (room) => io.to(room.code).emit('room:update', publicRoom(room));

  const buildRoomSnapshot = (room) => ({
    world: room.world,
    claims: [...room.claims],
    objects: [...room.objects.values()],
    drops: [...room.drops.values()],
    traps: [...room.traps.values()],
    airdrops: [...room.airdrops.values()],
    positions: [...room.players.values()].map((pl) => pl.position).filter(Boolean)
  });

  function leave(socket, permanent = false) {
    const { room, p } = get(socket);
    if (!p) return;
    room.votes.delete(p.id);
    socket.leave(room.code);
    p.socket = null;
    delete socket.data.roomCode;
    delete socket.data.playerId;

    const remove = () => {
      if (p.socket || !room.players.has(p.id)) return;
      room.players.delete(p.id);
      if (p.id === room.hostId) {
        const nextHost = !permanent ? [...room.players.values()].find((m) => m.socket) : null;
        if (nextHost) {
          room.hostId = nextHost.id;
          io.to(room.code).emit('room:host_migrated', { hostId: nextHost.id, name: nextHost.name });
          broadcast(room);
        } else {
          io.to(room.code).emit('room:closed', 'O anfitrião saiu da sala.');
          for (const member of room.players.values()) {
            if (member.socket) {
              member.socket.leave(room.code);
              delete member.socket.data.roomCode;
              delete member.socket.data.playerId;
            }
          }
          rooms.delete(room.code);
        }
      } else if (!room.players.size) {
        rooms.delete(room.code);
      } else {
        broadcast(room);
      }
    };

    if (permanent) {
      remove();
    } else {
      p.expiry = setTimeout(remove, 30000);
      p.expiry.unref?.();
      broadcast(room);
    }
  }

  function enter(socket, room, name, skin) {
    const id = crypto.randomBytes(8).toString('hex');
    const safeSkin = VALID_SKINS.has(skin) ? skin : 'DEFAULT';
    const p = {
      id,
      name: clean(name, 20) || 'Sobrevivente',
      skin: safeSkin,
      ready: false,
      kills: 0,
      deaths: 0,
      revives: 0,
      downed: false,
      dead: false,
      ping: 0,
      voiceMuted: true,
      voiceSpeaking: false,
      socket,
      token: token(),
      last: {}
    };
    room.players.set(id, p);
    socket.data.roomCode = room.code;
    socket.data.playerId = id;
    socket.join(room.code);
    return p;
  }

  function allowed(p, key, interval) {
    const t = Date.now();
    if (t - (p.last[key] || 0) < interval) return false;
    p.last[key] = t;
    return true;
  }

  function allowBurst(p, key, limit, interval) {
    const now = Date.now();
    const recent = (p.last[key] || []).filter((t) => now - t < interval);
    if (recent.length >= limit) {
      p.last[key] = recent;
      return false;
    }
    recent.push(now);
    p.last[key] = recent;
    return true;
  }

  const finite = (n) => typeof n === 'number' && Number.isFinite(n);

  io.on('connection', (socket) => {
    socket.on('room:create', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      if (get(socket).p) return ack(cb, { ok: false, error: 'Saia da sala atual primeiro.' });
      const c = code();
      const password = clean(data.password, 32);
      const room = {
        code: c,
        password,
        players: new Map(),
        hostId: null,
        phase: 'lobby',
        seed: crypto.randomBytes(8).toString('hex'),
        settings: {
          difficulty: VALID_DIFFICULTIES.has(data.difficulty) ? data.difficulty : 'SURVIVOR',
          friendlyFire: !!data.friendlyFire,
          gore: data.gore !== false
        },
        claims: new Set(),
        objects: new Map(),
        drops: new Map(),
        traps: new Map(),
        airdrops: new Map(),
        dropSeq: 0,
        trapSeq: 0,
        airdropSeq: 0,
        votes: new Set(),
        world: null
      };
      rooms.set(c, room);
      const p = enter(socket, room, data.name, data.skin);
      room.hostId = p.id;
      ack(cb, { ok: true, room: publicRoom(room), id: p.id, token: p.token });
      broadcast(room);
    });

    socket.on('room:join', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      if (get(socket).p) return ack(cb, { ok: false, error: 'Saia da sala atual primeiro.' });
      const room = rooms.get(clean(data.code, 6).toUpperCase());
      if (!room || room.password !== clean(data.password, 32)) {
        return ack(cb, { ok: false, error: 'Código ou senha inválidos.' });
      }
      if (room.phase !== 'lobby') return ack(cb, { ok: false, error: 'A partida já começou.' });
      if (room.players.size >= 8) return ack(cb, { ok: false, error: 'Sala cheia (máximo de 8).' });
      const p = enter(socket, room, data.name, data.skin);
      ack(cb, { ok: true, room: publicRoom(room), id: p.id, token: p.token });
      broadcast(room);
    });

    socket.on('room:rejoin', (data = {}, cb) => {
      data = data && typeof data === 'object' ? data : {};
      const room = rooms.get(clean(data.code, 6).toUpperCase());
      const p = room && [...room.players.values()].find((item) => item.token === data.token && !item.socket);
      if (!p || get(socket).p) return ack(cb, { ok: false, error: 'Sessão expirada.' });
      clearTimeout(p.expiry);
      p.socket = socket;
      socket.data.roomCode = room.code;
      socket.data.playerId = p.id;
      socket.join(room.code);
      ack(cb, {
        ok: true,
        room: publicRoom(room),
        id: p.id,
        token: p.token,
        ...buildRoomSnapshot(room)
      });
      broadcast(room);
    });

    socket.on('room:leave', () => leave(socket, true));

    socket.on('room:settings', (cfg = {}, cb) => {
      const { room, p } = get(socket);
      if (!p || room.hostId !== p.id || room.phase !== 'lobby' || !cfg || typeof cfg !== 'object') {
        return ack(cb, { ok: false });
      }
      if (VALID_DIFFICULTIES.has(cfg.difficulty)) room.settings.difficulty = cfg.difficulty;
      if (typeof cfg.friendlyFire === 'boolean') room.settings.friendlyFire = cfg.friendlyFire;
      if (typeof cfg.gore === 'boolean') room.settings.gore = cfg.gore;
      broadcast(room);
      ack(cb, { ok: true, settings: room.settings });
    });

    socket.on('room:skin', (skinId) => {
      const { room, p } = get(socket);
      if (!p || !VALID_SKINS.has(skinId)) return;
      p.skin = skinId;
      broadcast(room);
    });

    socket.on('room:ping', (payload = {}, cb) => {
      const { room, p } = get(socket);
      if (p && finite(payload?.lastRtt)) {
        p.ping = Math.max(0, Math.min(9999, Math.round(payload.lastRtt)));
        if (room && allowed(p, 'pingBroadcast', 2200)) broadcast(room);
      }
      ack(cb, { t0: payload?.t0 || Date.now() });
    });

    socket.on('room:ready', (ready, cb) => {
      const { room, p } = get(socket);
      if (!p || room.phase !== 'lobby') return ack(cb, { ok: false });
      p.ready = !!ready;
      broadcast(room);
      ack(cb, { ok: true });
    });

    socket.on('room:start', (_data, cb) => {
      const { room, p } = get(socket);
      if (!p || room.hostId !== p.id || room.phase !== 'lobby') {
        return ack(cb, { ok: false, error: 'Somente o anfitrião pode iniciar.' });
      }
      if ([...room.players.values()].some((x) => !x.ready || !x.socket)) {
        return ack(cb, { ok: false, error: 'Todos precisam estar conectados e prontos.' });
      }
      room.phase = 'playing';
      room.votes.clear();
      ack(cb, { ok: true });
      io.to(room.code).emit('game:start', publicRoom(room));
      broadcast(room);
    });

    socket.on('room:chat', (text) => {
      const { room, p } = get(socket);
      const msg = clean(text, 200);
      if (p && msg && allowed(p, 'chat', 350)) io.to(room.code).emit('room:chat', { name: p.name, text: msg });
    });

    socket.on('room:skip', () => {
      const { room, p } = get(socket);
      if (!p || room.phase !== 'playing') return;
      room.votes.add(p.id);
      const connected = [...room.players.values()].filter((x) => x.socket && !x.dead);
      if (connected.length && connected.every((x) => room.votes.has(x.id))) {
        room.votes.clear();
        io.to(room.code).emit('game:skip');
      } else {
        io.to(room.code).emit('room:vote', { count: room.votes.size, needed: connected.length });
      }
    });

    socket.on('game:sync', (_data, cb) => {
      const { room, p } = get(socket);
      if (!p || room.phase !== 'playing') return ack(cb, { ok: false });
      ack(cb, {
        ok: true,
        ...buildRoomSnapshot(room)
      });
    });

    socket.on('game:move', (state) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        !allowed(p, 'move', 35) ||
        !state ||
        ![state.x, state.y, state.z, state.yaw].every(finite) ||
        Math.abs(state.x) > 100 ||
        Math.abs(state.z) > 100 ||
        Math.abs(state.y) > 20
      ) {
        return;
      }
      const wasDead = p.dead;
      const wasDowned = p.downed;
      p.dead = !!state.dead;
      p.downed = !!state.downed && !p.dead;
      if (p.dead && !wasDead) p.deaths = (p.deaths || 0) + 1;
      if (finite(state.kills) && state.kills >= 0 && state.kills < 100000) {
        p.kills = Math.round(state.kills);
      }
      if (VALID_SKINS.has(state.skin)) p.skin = state.skin;
      const safe = {
        id: p.id,
        name: p.name,
        skin: p.skin,
        x: state.x,
        y: state.y,
        z: state.z,
        yaw: state.yaw,
        pitch: finite(state.pitch) ? Math.max(-1.55, Math.min(1.55, state.pitch)) : 0,
        item: cleanId(state.item, 28) || null,
        moving: !!state.moving,
        sprinting: !!state.sprinting,
        dead: p.dead,
        downed: p.downed,
        crouching: !!state.crouching,
        bleeding: !!state.bleeding,
        flashlight: !!state.flashlight
      };
      p.position = safe;
      socket.to(room.code).emit('game:move', safe);
      if (wasDead !== p.dead || wasDowned !== p.downed) broadcast(room);
    });

    socket.on('game:revive', (data = {}, cb) => {
      const { room, p } = get(socket);
      if (!p || room.phase !== 'playing' || p.dead || p.downed) return ack(cb, { ok: false });
      const target = room.players.get(clean(data?.target, 32));
      if (!target || !target.socket || target.id === p.id || (!target.downed && !target.dead)) {
        return ack(cb, { ok: false });
      }
      target.downed = false;
      target.dead = false;
      p.revives = (p.revives || 0) + 1;
      target.socket.emit('game:revived', { by: p.name, reviverId: p.id });
      broadcast(room);
      ack(cb, { ok: true });
    });

    socket.on('game:ff', (hit = {}) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        !room.settings.friendlyFire ||
        !allowBurst(p, 'ffBurst', 12, 1000) ||
        !finite(hit.damage) ||
        hit.damage <= 0 ||
        hit.damage > 60
      ) {
        return;
      }
      const target = room.players.get(clean(hit.target, 32));
      if (target?.socket && target.id !== p.id) {
        target.socket.emit('game:attack', {
          damage: hit.damage,
          source: 'friendly_fire',
          attacker: p.name
        });
      }
    });

    // Replicacao de acoes visuais/sonoras em tempo real (tiros + tracers, golpes corpo a corpo, empurroes, arremessaveis, tiro do NPC, acido do Cuspidor e impacto em barricadas)
    socket.on('game:fx', (fx = {}) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        !allowBurst(p, 'fxBurst', 32, 1000) ||
        !fx ||
        !VALID_FX_KINDS.has(fx.kind) ||
        ![fx.x, fx.y, fx.z].every(finite)
      ) {
        return;
      }
      socket.to(room.code).emit('game:fx', {
        fromId: p.id,
        kind: fx.kind,
        trapType: cleanId(fx.trapType, 28),
        weaponId: cleanId(fx.weaponId, 28),
        destroyed: !!fx.destroyed,
        lockedDoor: !!fx.lockedDoor,
        dmg: finite(fx.dmg) ? Math.max(0, Math.min(100, fx.dmg)) : 0,
        x: fx.x,
        y: fx.y,
        z: fx.z,
        vx: finite(fx.vx) ? fx.vx : 0,
        vy: finite(fx.vy) ? fx.vy : 0,
        vz: finite(fx.vz) ? fx.vz : 0
      });
    });

    // Replicacao completa e persistente de itens descartados no mundo ([G], inventario ou sobra de caixotes)
    socket.on('game:drop', (data = {}, cb) => {
      const { room, p } = get(socket);
      const itemId = cleanId(data?.itemId, 28);
      if (
        !p ||
        room.phase !== 'playing' ||
        !allowBurst(p, 'dropBurst', 14, 1000) ||
        !itemId ||
        !finite(data?.count) ||
        data.count < 1 ||
        data.count > 999 ||
        ![data.x, data.y, data.z].every(finite) ||
        Math.abs(data.x) > 105 ||
        Math.abs(data.z) > 105
      ) {
        return ack(cb, { ok: false });
      }
      // Limite de seguranca de memoria da sala
      if (room.drops.size >= 160) {
        const oldestKey = room.drops.keys().next().value;
        if (oldestKey) room.drops.delete(oldestKey);
      }
      const uid = `loot_net_${++room.dropSeq}`;
      const drop = {
        uid,
        itemId,
        count: Math.round(data.count),
        durability: finite(data.durability) ? Math.max(0, Math.min(500, data.durability)) : null,
        loadedAmmo: finite(data.loadedAmmo) ? Math.max(0, Math.min(200, Math.round(data.loadedAmmo))) : null,
        x: data.x,
        y: data.y,
        z: data.z,
        rotY: finite(data.rotY) ? data.rotY : 0
      };
      room.drops.set(uid, drop);
      ack(cb, { ok: true, drop });
      socket.to(room.code).emit('game:drop', drop);
    });

    // Replicacao autoritativa de armadilhas (plantar, disparar/desarmar, rearmar, quebrar e recolher sem duplicacao)
    socket.on('game:trap', (data = {}, cb) => {
      const { room, p } = get(socket);
      if (!p || room.phase !== 'playing' || !allowBurst(p, 'trapBurst', 20, 1000) || !data) {
        return ack(cb, { ok: false });
      }
      const op = cleanId(data.op, 16);
      if (op === 'place') {
        const trapType = cleanId(data.trapType, 24);
        if (
          !VALID_TRAP_TYPES.has(trapType) ||
          ![data.x, data.y, data.z].every(finite) ||
          Math.abs(data.x) > 105 ||
          Math.abs(data.z) > 105
        ) {
          return ack(cb, { ok: false });
        }
        const id = `trap_${++room.trapSeq}`;
        const trap = {
          id,
          trapType,
          x: data.x,
          y: data.y,
          z: data.z,
          armed: true,
          durability: finite(data.durability)
            ? Math.max(1, Math.min(99, Math.round(data.durability)))
            : trapType === 'spike_trap'
              ? 5
              : 99
        };
        room.traps.set(id, trap);
        ack(cb, { ok: true, trap });
        socket.to(room.code).emit('game:trap', { op: 'place', trap });
        return;
      }

      const id = cleanId(data.id, 36);
      const existing = room.traps.get(id);
      if (!existing) return ack(cb, { ok: false });

      if (op === 'state') {
        if (typeof data.armed === 'boolean') existing.armed = data.armed;
        if (finite(data.durability)) {
          existing.durability = Math.max(0, Math.min(99, Math.round(data.durability)));
        }
        const payload = {
          op: 'state',
          id,
          armed: existing.armed,
          snapped: !!data.snapped,
          durability: existing.durability
        };
        ack(cb, { ok: true, trap: existing });
        socket.to(room.code).emit('game:trap', payload);
        return;
      }

      if (op === 'remove' || op === 'pickup') {
        room.traps.delete(id);
        ack(cb, { ok: true });
        socket.to(room.code).emit('game:trap', { op: 'remove', id, broken: !!data.broken });
        return;
      }

      ack(cb, { ok: false });
    });

    // Replicacao de Quedas de Suprimentos Militares (Radio 142.8 MHz ou Evento Dinamico)
    socket.on('game:airdrop', (data = {}, cb) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        !allowBurst(p, 'airdropBurst', 4, 5000) ||
        !data ||
        ![data.x, data.z].every(finite) ||
        Math.abs(data.x) > 105 ||
        Math.abs(data.z) > 105
      ) {
        return ack(cb, { ok: false });
      }
      const id = `airdrop_${++room.airdropSeq}`;
      const items = Array.isArray(data.items)
        ? data.items
            .slice(0, 8)
            .map((it) => ({
              itemId: cleanId(it?.itemId, 28),
              count: Math.max(1, Math.min(99, Math.round(Number(it?.count) || 1)))
            }))
            .filter((it) => it.itemId)
        : [];
      const airdrop = { id, x: data.x, z: data.z, items, landed: false };
      room.airdrops.set(id, airdrop);
      ack(cb, { ok: true, airdrop });
      socket.to(room.code).emit('game:airdrop', airdrop);
    });

    socket.on('game:world', (world) => {
      const { room, p } = get(socket);
      if (
        !p ||
        p.id !== room.hostId ||
        room.phase !== 'playing' ||
        !allowed(p, 'world', 70) ||
        !world ||
        !Array.isArray(world.zombies) ||
        world.zombies.length > 70 ||
        !['DAY', 'NIGHT'].includes(world.phase) ||
        !finite(world.elapsed)
      ) {
        return;
      }
      if (JSON.stringify(world).length > 48000) return;
      room.world = world;
      socket.to(room.code).emit('game:world', world);
    });

    socket.on('game:hit', (hit) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        p.id === room.hostId ||
        !allowBurst(p, 'hitBurst', 24, 1000) ||
        !hit ||
        !Number.isSafeInteger(hit.id) ||
        !finite(hit.amount) ||
        hit.amount <= 0 ||
        hit.amount > 220 ||
        !['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'].includes(hit.zone)
      ) {
        return;
      }
      const host = room.players.get(room.hostId);
      if (host?.socket) {
        host.socket.emit('game:hit', {
          id: hit.id,
          amount: hit.amount,
          zone: hit.zone,
          axe: !!hit.axe,
          kx: finite(hit.kx) ? Math.max(-1, Math.min(1, hit.kx)) : 0,
          kz: finite(hit.kz) ? Math.max(-1, Math.min(1, hit.kz)) : 0,
          fromId: p.id
        });
      }
    });

    socket.on('game:death', (data) => {
      const { room, p } = get(socket);
      if (
        !p ||
        p.id !== room.hostId ||
        room.phase !== 'playing' ||
        !data ||
        !Number.isSafeInteger(data.id) ||
        !['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'].includes(data.zone)
      ) {
        return;
      }
      if (data.killerId && room.players.has(data.killerId)) {
        const killer = room.players.get(data.killerId);
        killer.kills = (killer.kills || 0) + 1;
        broadcast(room);
      }
      socket.to(room.code).emit('game:death', {
        id: data.id,
        zone: data.zone,
        axe: !!data.axe,
        kx: finite(data.kx) ? Math.max(-1, Math.min(1, data.kx)) : 0,
        kz: finite(data.kz) ? Math.max(-1, Math.min(1, data.kz)) : 1
      });
    });

    socket.on('game:attack', (hit) => {
      const { room, p } = get(socket);
      if (
        !p ||
        p.id !== room.hostId ||
        room.phase !== 'playing' ||
        !hit ||
        !finite(hit.damage) ||
        hit.damage < 0 ||
        hit.damage > 50
      ) {
        return;
      }
      const target = room.players.get(hit.target);
      if (target?.socket) {
        target.socket.emit('game:attack', { damage: hit.damage, source: clean(hit.source, 20) });
      }
    });

    socket.on('game:claim', (data, cb) => {
      const { room, p } = get(socket);
      const id = clean(data?.id, 64);
      if (!p || room.phase !== 'playing' || !/^(loot|container)_[-\w]+$/.test(id) || room.claims.has(id)) {
        return ack(cb, { ok: false });
      }
      if (id.startsWith('loot_net_')) {
        if (!room.drops.has(id)) return ack(cb, { ok: false });
        room.drops.delete(id);
      }
      if (id.startsWith('container_airdrop_')) {
        const ad = room.airdrops.get(id.slice(10));
        if (ad) ad.landed = true;
      }
      room.claims.add(id);
      ack(cb, { ok: true });
      socket.to(room.code).emit('game:claimed', id);
    });

    socket.on('game:object', (data, cb) => {
      const { room, p } = get(socket);
      if (
        !p ||
        room.phase !== 'playing' ||
        !allowBurst(p, 'objects', 60, 1000) ||
        !data ||
        !VALID_OBJECT_TYPES.has(data.type) ||
        !Number.isInteger(data.index) ||
        data.index < 0 ||
        data.index > 30
      ) {
        return ack(cb, { ok: false });
      }
      const objKey = `${data.type}:${data.index}`;
      const prev = room.objects.get(objKey);
      const nextRev = (prev?.rev || 0) + 1;
      const safe = {
        type: data.type,
        index: data.index,
        rev: nextRev,
        open: !!data.open,
        locked: !!data.locked,
        lockHp: finite(data.lockHp) ? Math.max(0, Math.min(2000, Math.round(data.lockHp))) : 0,
        wired: !!data.wired,
        on: !!data.on,
        running: !!data.running,
        fuel: finite(data.fuel) ? Math.max(0, Math.min(100, data.fuel)) : 0,
        cooldown: finite(data.cooldown) ? Math.max(0, Math.min(600, data.cooldown)) : 0,
        dropsCalled: finite(data.dropsCalled) ? Math.max(0, Math.min(999, Math.round(data.dropsCalled))) : 0,
        lastGiftDay: finite(data.lastGiftDay) ? Math.max(0, Math.min(999, Math.round(data.lastGiftDay))) : 0,
        tradesDone: finite(data.tradesDone) ? Math.max(0, Math.min(999, Math.round(data.tradesDone))) : 0,
        bookSpawned: !!data.bookSpawned,
        hp: Array.isArray(data.hp)
          ? data.hp.slice(0, 5).map((v) => Math.max(0, Math.min(100, Number(v) || 0)))
          : []
      };
      room.objects.set(objKey, safe);
      ack(cb, { ok: true, rev: nextRev });
      socket.to(room.code).emit('game:object', safe);
    });

    // Sinalizacao WebRTC ponto-a-ponto para Chat de Voz 3D por Proximidade (restrita a membros da mesma sala)
    socket.on('voice:signal', (data = {}, cb) => {
      const { room, p } = get(socket);
      if (!p || !data || typeof data !== 'object' || !allowBurst(p, 'voiceSig', 240, 2000)) {
        return ack(cb, { ok: false });
      }
      const targetId = cleanId(data.targetId, 32);
      const type = cleanId(data.type, 16);
      if (!targetId || targetId === p.id || !['offer', 'answer', 'ice', 'hello', 'bye'].includes(type)) {
        return ack(cb, { ok: false });
      }
      const target = room.players.get(targetId);
      if (!target || !target.socket) {
        return ack(cb, { ok: false });
      }
      const out = { fromId: p.id, type };
      if ((type === 'offer' || type === 'answer') && data.sdp && typeof data.sdp === 'object') {
        const sdpType = cleanId(data.sdp.type, 16);
        const sdpStr = String(data.sdp.sdp || '');
        if (!['offer', 'answer'].includes(sdpType) || sdpStr.length > 24000) {
          return ack(cb, { ok: false });
        }
        out.sdp = { type: sdpType, sdp: sdpStr };
      } else if (type === 'ice') {
        // Aceita tanto um candidato unico (clientes antigos) quanto um lote. O lote evita
        // estourar o limite de mensagens em salas cheias (7 peers x ~15 candidatos) e reduz
        // candidatos perdidos, que deixavam alguns pares sem conexao.
        const raw = Array.isArray(data.candidates)
          ? data.candidates
          : data.candidate && typeof data.candidate === 'object'
            ? [data.candidate]
            : [];
        const batch = [];
        for (const c of raw.slice(0, 64)) {
          if (!c || typeof c !== 'object') continue;
          const candStr = String(c.candidate || '');
          if (!candStr || candStr.length > 2048) continue;
          batch.push({
            candidate: candStr,
            sdpMid: c.sdpMid != null ? String(c.sdpMid).slice(0, 32) : null,
            sdpMLineIndex: Number.isInteger(c.sdpMLineIndex) ? c.sdpMLineIndex : null,
            usernameFragment:
              c.usernameFragment != null ? String(c.usernameFragment).slice(0, 64) : undefined
          });
        }
        if (!batch.length) return ack(cb, { ok: false });
        if (batch.length === 1) out.candidate = batch[0];
        else out.candidates = batch;
      }
      target.socket.emit('voice:signal', out);
      ack(cb, { ok: true });
    });

    socket.on('voice:state', (data = {}) => {
      const { room, p } = get(socket);
      if (!p || !data || typeof data !== 'object' || !allowBurst(p, 'voiceState', 24, 1000)) {
        return;
      }
      p.voiceMuted = Boolean(data.muted);
      p.voiceSpeaking = !p.voiceMuted && Boolean(data.speaking);
      socket.to(room.code).emit('voice:state', {
        id: p.id,
        muted: p.voiceMuted,
        speaking: p.voiceSpeaking
      });
    });

    socket.on('disconnect', () => leave(socket));
  });

  return rooms;
}

module.exports = { installRooms };
