import * as THREE from 'three';
import { ZOMBIE_CLASSES } from './zombies.js';

// Coop inicial: servidor mantem sala/claims; host simula IA. Nao e anti-cheat autoritativo.
export class NetworkManager {
  constructor(game) {
    this.game = game; this.socket = null; this.room = null; this.id = null; this.token = null;
    this.active = false; this.lastWorld = null; this.peers = new Map(); this.sendTimer = 0; this.objectTimer = 0; this.objects = new Map(); this.pendingWindows = new Map(); this.pendingClaims = new Set();
    this.el = Object.fromEntries(['modal','name','code','password','create','join','status','lobby','room-code','players','ready','start','enter','chat-log','chat-input','chat-send','back','hud','hud-log','chat-open'].map(id => [id, document.getElementById(id === 'modal' ? 'multiplayer-modal' : `mp-${id}`)]));
    this.el.create.onclick = () => this.join('room:create');
    this.el.join.onclick = () => this.join('room:join');
    this.el.ready.onclick = () => { const me = this.room?.players.find(p => p.id === this.id); this.socket?.emit('room:ready', !me?.ready); };
    this.el.start.onclick = () => this.socket?.emit('room:start', {}, res => { if (!res.ok) this.status(res.error); });
    this.el.enter.onclick = () => { if (this.room?.phase === 'playing') this.game.startNetworkGame(); };
    this.el.back.onclick = () => { if (this.active) this.closeChat(); else { this.leave(); this.game.ui.showMainMenu(); } };
    this.el['chat-send'].onclick = () => this.sendChat();
    this.el['chat-input'].addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); this.sendChat(); } });
    this.el['chat-open'].onclick = () => this.openChat();
    window.addEventListener('keydown', e => { if (this.active && this.game.state === 'PLAYING' && e.code === 'Enter' && this.el.modal.classList.contains('hidden')) { e.preventDefault(); this.openChat(); } });
  }
  get isHost() { return !!this.room && this.room.hostId === this.id; }
  get connected() { return !!this.socket?.connected; }
  status(text) { this.el.status.textContent = text || ''; }
  open() { this.game.ui.hideAllModals(); this.el.modal.classList.remove('hidden'); this.status(this.room ? '' : 'Crie uma sala ou entre com o código de um amigo.'); }
  openChat() { if (!this.active || this.game.player.isDead) return; this.game.wasLockedDuringPlay = false; this.game.player.keys.clear(); this.game.player.enabled = false; this.game.player.unlockPointer(); this.open(); this.el['chat-input'].focus(); }
  closeChat() { this.el.modal.classList.add('hidden'); if (this.game.state === 'PLAYING' && !this.game.player.isDead) { this.game.player.enabled = true; this.game.player.requestLock(); } }
  ensureSocket() {
    if (this.socket) return true;
    if (typeof window.io !== 'function') { this.status('Servidor indisponível. Inicie o jogo pelo servidor Node.js.'); return false; }
    const socket = this.socket = window.io({ reconnection: true, timeout: 8000 });
    socket.on('connect', () => { if (this.token && this.room) socket.emit('room:rejoin', { code: this.room.code, token: this.token }, r => { if (!r.ok) { this.status('Reconexão expirada.'); this.endSession(); return; } this.room = r.room; if (r.world) this.lastWorld = r.world; for (const id of r.claims || []) this.removeClaim(id); for (const obj of r.objects || []) this.applyObject(obj); this.render(); }); });
    socket.on('connect_error', () => this.status('Falha ao conectar ao servidor.'));
    socket.on('disconnect', () => { if (this.room) { this.status('Conexão perdida; tentando reconectar por 30 segundos.'); if (this.active) this.game.ui.showToast('Conexão perdida. Tentando reconectar...', 4500); } });
    socket.on('room:update', room => { this.room = room; this.render(); this.removeMissingPeers(); });
    socket.on('room:closed', message => { this.status(message); this.endSession(); this.game.ui.showToast(message, 4500); });
    socket.on('room:chat', msg => this.appendChat(`${msg.name}: ${msg.text}`));
    socket.on('room:vote', vote => this.game.ui.showToast(`Votação para anoitecer: ${vote.count}/${vote.needed}`, 2500));
    socket.on('game:skip', () => { if (this.active) this.game.environment.skipToNight(); this.game.ui.showToast('Votação concluída: anoiteceu.', 3000); });
    socket.on('game:start', room => { this.room = room; this.render(); this.status('Partida iniciada. Clique em ENTRAR NO JOGO para assumir o controle.'); });
    socket.on('game:move', state => this.receivePlayer(state));
    socket.on('game:world', world => { this.lastWorld = world; if (this.active && !this.isHost) this.applyWorld(world); });
    socket.on('game:death', data => { if (!this.active || this.isHost) return; const z = this.game.zombies.zombies.find(z => z.id === data.id); if (z) this.game.zombies.killZombie(z, { hitZone: data.zone, isHeadshot: data.zone === 'head', canSever: data.axe, knockDir: new THREE.Vector3(0, 0, 1) }); });
    socket.on('game:claimed', id => this.removeClaim(id));
    socket.on('game:object', obj => this.applyObject(obj));
    socket.on('game:attack', hit => { if (this.active && this.game.state === 'PLAYING') this.game.player.takeDamage(hit.damage, { source: hit.source, bleedChance: 0.2 }); });
    socket.on('game:hit', hit => { if (!this.active || !this.isHost) return; const z = this.game.zombies.zombies.find(z => z.id === hit.id); if (!z) return; this.game.combat.woundNearestPart(z, z.position.clone().add(new THREE.Vector3(0, 1, 1)), [hit.zone], hit.axe ? 'cut' : 'bullet'); this.game.zombies.damageZombie(hit.id, hit.amount, { hitZone: hit.zone, canSever: hit.axe, allowLiveSever: true }); });
    return true;
  }
  join(event) {
    if (!this.ensureSocket() || this.room) return;
    this.status('Conectando...');
    this.socket.timeout(10000).emit(event, { name: this.el.name.value, code: this.el.code.value, password: this.el.password.value }, (err, result) => {
      if (err || !result?.ok) { this.status(result?.error || 'Servidor não respondeu.'); return; }
      this.room = result.room; this.id = result.id; this.token = result.token; this.el.password.value = ''; this.status('Sala conectada.'); this.render();
    });
  }
  render() {
    const room = this.room;
    this.el.lobby.classList.toggle('hidden', !room);
    this.el.create.disabled = this.el.join.disabled = !!room;
    if (!room) return;
    this.el['room-code'].textContent = `CÓDIGO: ${room.code} · ${room.players.length}/8`;
    this.el.players.replaceChildren();
    for (const p of room.players) { const li = document.createElement('li'); li.textContent = `${p.name}${p.id === room.hostId ? ' [HOST]' : ''} — ${p.connected ? (p.ready ? 'PRONTO' : 'AGUARDANDO') : 'RECONECTANDO'}`; this.el.players.appendChild(li); }
    const me = room.players.find(p => p.id === this.id);
    this.el.ready.textContent = me?.ready ? 'CANCELAR PRONTO' : 'MARCAR PRONTO';
    this.el.ready.classList.toggle('hidden', room.phase !== 'lobby');
    this.el.start.classList.toggle('hidden', room.phase !== 'lobby' || !this.isHost);
    this.el.enter.classList.toggle('hidden', room.phase !== 'playing' || this.active);
    this.el.back.textContent = this.active ? 'VOLTAR AO JOGO' : 'SAIR / VOLTAR';
  }
  appendChat(text) { for (const panel of [this.el['chat-log'], this.el['hud-log']]) { const line = document.createElement('div'); line.textContent = text; panel.appendChild(line); while (panel.children.length > 30) panel.firstChild.remove(); panel.scrollTop = panel.scrollHeight; } }
  sendChat() { const text = this.el['chat-input'].value.trim(); if (text && this.room) this.socket.emit('room:chat', text); this.el['chat-input'].value = ''; }
  attachScene() {
    this.peers.clear(); this.objects.clear(); this.pendingWindows.clear(); this.el.hud.classList.remove('hidden'); this.render();
    this.sendObjects();
    this.socket.emit('game:sync', {}, res => {
      if (!res?.ok || !this.active) return;
      if (res.world && !this.isHost) { this.lastWorld = res.world; this.applyWorld(res.world); }
      for (const id of res.claims) this.removeClaim(id);
      for (const object of res.objects) this.applyObject(object);
      for (const player of res.positions) this.receivePlayer(player);
    });
  }
  leave() { if (this.socket && this.room) this.socket.emit('room:leave'); for (const peer of this.peers.values()) this.disposePeer(peer); this.active = false; this.room = null; this.id = null; this.token = null; this.lastWorld = null; this.peers.clear(); this.el.hud.classList.add('hidden'); this.render(); }
  endSession() { const wasActive = this.active; this.leave(); if (wasActive) this.game.quitToMenu(); else this.open(); }
  disposePeer(peer) {
    this.game.scene.remove(peer.root);
    const materials = new Set();
    peer.root.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); if (obj.material) materials.add(obj.material); });
    for (const material of materials) material.dispose();
  }
  removeMissingPeers() { if (!this.active || !this.room) return; const ids = new Set(this.room.players.filter(p => p.connected).map(p => p.id)); for (const [id, peer] of this.peers) if (!ids.has(id)) { this.disposePeer(peer); this.peers.delete(id); } }
  receivePlayer(data) {
    if (!this.active || data.id === this.id || !this.room?.players.some(p => p.id === data.id)) return;
    let peer = this.peers.get(data.id);
    if (!peer) {
      const root = new THREE.Group();
      const cloth = new THREE.MeshStandardMaterial({ color: 0x51645b, flatShading: true });
      const skin = new THREE.MeshStandardMaterial({ color: 0xa38f79, flatShading: true });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(.22,.17,.55,7), cloth); torso.position.y = 1.13; root.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.14,8,6), skin); head.position.y = 1.6; root.add(head);
      for (const x of [-.12,.12]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08,.065,.85,6), cloth); leg.position.set(x,.45,0); root.add(leg); const arm = new THREE.Mesh(new THREE.CylinderGeometry(.055,.045,.6,6), cloth); arm.position.set(x * 2.3,1.12,0); root.add(arm); }
      this.game.scene.add(root); peer = { root, position: new THREE.Vector3(), currentHeight: 1.7, isDead: false, takeDamage: (damage, opts) => this.socket.emit('game:attack', { target: data.id, damage, source: opts.source }) }; this.peers.set(data.id, peer);
    }
    peer.position.set(data.x,data.y,data.z); peer.root.position.copy(peer.position); peer.root.rotation.y = data.yaw; peer.root.visible = !data.dead;
    peer.isDead = data.dead; peer.isBleeding = data.bleeding; peer.flashlightOn = data.flashlight; peer.isCrouching = data.crouching; peer.currentHeight = data.crouching ? 1.05 : 1.7; peer.root.scale.y = data.crouching ? .65 : 1;
  }
  update(dt) {
    if (!this.active || !this.connected) return;
    this.sendTimer -= dt; this.objectTimer -= dt;
    if (this.sendTimer <= 0) {
      this.sendTimer = .12; const p = this.game.player;
      this.socket.emit('game:move', { x:p.position.x, y:p.position.y, z:p.position.z, yaw:p.yaw, dead:p.isDead, crouching:p.isCrouching, bleeding:p.isBleeding, flashlight:p.flashlightOn });
      if (this.isHost) this.socket.emit('game:world', { phase:this.game.environment.phase, elapsed:this.game.environment.phaseElapsed, day:this.game.environment.dayNumber, wave:this.game.zombies.waveNumber,
        zombies:this.game.zombies.zombies.map(z => ({ id:z.id, cls:z.classKey, x:z.position.x, y:z.position.y, z:z.position.z, yaw:z.yaw, hp:z.hp, state:z.state, fc:z.forcedCrawler ? 1 : 0, sv:z.severedLive })) });
    }
    if (this.objectTimer <= 0) { this.objectTimer = .5; this.sendObjects(); }
    if (!this.isHost) for (const z of this.game.zombies.zombies) this.game.zombies.animateZombieRig(z, dt, z.state === 'CHASE' ? z.cfg.speed * .6 : 0, z.position.distanceTo(this.game.player.position));
  }
  applyWorld(world) {
    if (!this.game.zombies || !Array.isArray(world.zombies)) return;
    const env = this.game.environment; env.phase = world.phase; env.phaseElapsed = Math.max(0, world.elapsed); env.dayNumber = world.day || 1;
    this.game.zombies.waveNumber = world.wave || 0;
    const ids = new Set();
    for (const data of world.zombies) {
      if (!ZOMBIE_CLASSES[data.cls] || !Number.isSafeInteger(data.id) || ![data.x,data.y,data.z,data.yaw,data.hp].every(Number.isFinite)) continue;
      ids.add(data.id); let z = this.game.zombies.zombies.find(z => z.id === data.id);
      if (!z) z = this.game.zombies.spawnZombie(data.cls, new THREE.Vector3(data.x,data.y,data.z), { networkId: data.id });
      if (!z) continue;
      z.position.set(data.x,data.y,data.z); z.yaw = data.yaw; z.rig.root.rotation.y = data.yaw; z.hp = data.hp; z.state = data.state;
      if (data.fc) z.forcedCrawler = true;
      if (data.sv && typeof data.sv === 'object') { for (const k of ['leftLeg','rightLeg','leftArm','rightArm']) if (data.sv[k] && !z.severedLive[k]) this.game.zombies.severLiveLimb(z, k); }
    }
    for (const z of [...this.game.zombies.zombies]) if (!ids.has(z.id)) this.game.zombies.killZombie(z, { isHeadshot:false, knockDir:new THREE.Vector3(0,0,1) });
  }
  sendHit(id, amount, opts) { if (this.connected) this.socket.emit('game:hit', { id, amount, zone:opts.hitZone || 'body', axe:!!opts.canSever }); }
  claim(id, callback) { if (!this.connected || this.pendingClaims.has(id)) return callback(false); this.pendingClaims.add(id); this.socket.timeout(5000).emit('game:claim', { id }, (err, res) => { this.pendingClaims.delete(id); callback(!err && !!res?.ok); }); }
  removeClaim(id) { if (!this.active || !this.game.loot) return; if (id.startsWith('loot_')) { const pickup = this.game.loot.pickups.find(p => p.uid === id); if (pickup) this.game.loot.removePickup(pickup); } else if (id.startsWith('container_')) { const container = this.game.loot.containers.find(c => c.id === id.slice(10)); if (container) this.game.loot.openContainer(container); } }
  sendObjects() {
    const cabin = this.game.cabin;
    for (const [type, list] of [['door',cabin.doors],['window',cabin.windows],['barricade',cabin.barricades]]) list.forEach((o,index) => {
      const data = { type,index,open:!!o.isOpen,locked:!!o.isLocked,hp: type === 'barricade' ? o.planks.map(p => p.hp) : [] };
      const key = `${type}:${index}`, str = JSON.stringify(data);
      if (type === 'window' && this.pendingWindows.has(index)) return;
      if (this.objects.has(key) && this.objects.get(key) !== str) this.socket.emit('game:object', data);
      this.objects.set(key,str);
    });
  }
  applyObject(data) {
    if (!this.active || !this.game.cabin) return;
    const cabin = this.game.cabin; const list = data.type === 'door' ? cabin.doors : data.type === 'window' ? cabin.windows : cabin.barricades;
    const o = list?.[data.index]; if (!o) return;
    if (data.type === 'door') { o.isOpen = data.open; o.isLocked = data.locked; o.targetAngle = o.isOpen ? o.openAngle : o.closedAngle; o.bolt.position.x = o.isLocked ? o.width - .05 : o.width - .2; }
    else if (data.type === 'window') {
      if (cabin.setWindowOpen(o, data.open).action === 'barricaded_blocked') { this.pendingWindows.set(data.index, data); return; }
      this.pendingWindows.delete(data.index);
    } else {
      o.planks = data.hp.map(hp => ({ hp, maxHp: 100 })); cabin.syncBarricadeVisuals(o);
      for (const pending of [...this.pendingWindows.values()]) this.applyObject(pending);
    }
    this.objects.set(`${data.type}:${data.index}`, JSON.stringify(data));
  }
}
