import * as THREE from 'three';
import { ZOMBIE_CLASSES } from './zombies.js?v=1.6.2';
import { SKINS } from './progression.js?v=1.6.2';
import { ITEMS, createItemMesh3D } from './items.js?v=1.6.2';
import { ProximityVoiceManager } from './voice.js?v=1.6.2';

// Co-op completo replicado via servidor (v1.1.0):
// Sala ate 8 jogadores, configuracoes de lobby do host, migracao automatica de host, reviver aliados, fogo amigo, placar [Tab] com ping,
// armas 3D nas maos dos aliados + tracers/sons 3D, itens descartados no chao, armadilhas sincronizadas, suprimentos aereos, luzes, gerador, radio, NPC, barricadas, portas e janelas.
export class NetworkManager {
  constructor(game) {
    this.game = game;
    this.socket = null;
    this.room = null;
    this.id = null;
    this.token = null;
    this.active = false;
    this.lastWorld = null;
    this.peers = new Map();
    this.sendTimer = 0;
    this.objectTimer = 0;
    this.pingTimer = 0;
    this.lastRtt = 0;
    this.objects = new Map();
    this.objectRevs = new Map();
    this.pendingObjectAcks = new Set();
    this.pendingWindows = new Map();
    this.pendingClaims = new Set();
    this.peerLightPool = [];
    this._tmpLightPos = new THREE.Vector3();

    const ids = [
      'modal',
      'name',
      'code',
      'password',
      'create',
      'join',
      'status',
      'lobby',
      'room-code',
      'players',
      'ready',
      'start',
      'enter',
      'chat-log',
      'chat-input',
      'chat-send',
      'back',
      'close',
      'hud',
      'hud-log',
      'chat-open',
      'host-settings',
      'diff',
      'ff',
      'gore'
    ];
    this.el = Object.fromEntries(
      ids.map((id) => [id, document.getElementById(id === 'modal' ? 'multiplayer-modal' : `mp-${id}`)])
    );

    this.el.create.onclick = () => this.join('room:create');
    this.el.join.onclick = () => this.join('room:join');
    this.el.ready.onclick = () => {
      const me = this.room?.players.find((p) => p.id === this.id);
      this.socket?.emit('room:ready', !me?.ready);
    };
    this.el.start.onclick = () =>
      this.socket?.emit('room:start', {}, (res) => {
        if (!res.ok) this.status(res.error);
      });
    this.el.enter.onclick = () => {
      if (this.room?.phase === 'playing') this.game.startNetworkGame();
    };
    if (this.el.close) {
      this.el.close.onclick = () => this.closeChat();
    }
    this.el.back.onclick = () => {
      if (this.active) this.closeChat();
      else {
        this.leave();
        this.game.ui.showMainMenu();
      }
    };
    this.el['chat-send'].onclick = () => this.sendChat();
    this.el['chat-input'].addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this.sendChat();
      }
    });
    this.el['chat-open'].onclick = () => this.openChat();

    if (this.el.diff) this.el.diff.onchange = () => this.pushHostSettings();
    if (this.el.ff) this.el.ff.onchange = () => this.pushHostSettings();
    if (this.el.gore) this.el.gore.onchange = () => this.pushHostSettings();

    this.voice = new ProximityVoiceManager(this);

    window.addEventListener('keydown', (e) => {
      if (
        this.active &&
        this.game.state === 'PLAYING' &&
        e.code === 'Enter' &&
        this.el.modal.classList.contains('hidden')
      ) {
        e.preventDefault();
        this.openChat();
      }
    });
  }

  get isHost() {
    return !!this.room && this.room.hostId === this.id;
  }

  get connected() {
    return !!this.socket?.connected;
  }

  get roomSettings() {
    return this.room?.settings || { difficulty: 'SURVIVOR', friendlyFire: false, gore: true };
  }

  pushHostSettings() {
    if (!this.isHost || !this.socket || this.room?.phase !== 'lobby') return;
    this.socket.emit('room:settings', {
      difficulty: this.el.diff ? this.el.diff.value : 'SURVIVOR',
      friendlyFire: Boolean(this.el.ff?.checked),
      gore: this.el.gore ? Boolean(this.el.gore.checked) : true
    });
  }

  status(text) {
    this.el.status.textContent = text || '';
  }

  open() {
    if (!this.active) {
      this.game.player?.clearViewmodelState?.();
    }
    this.game.ui.hideAllModals();
    this.el.modal.classList.remove('hidden');
    // O "X" flutuante so aparece no chat aberto DURANTE a partida (no lobby existe VOLTAR).
    this.el.close?.classList.toggle('hidden', !this.active);
    this.status(this.room ? '' : 'Crie uma sala ou entre com o código de um amigo.');
    this.render();
    this.voice?.renderVoiceUI?.();
  }

  openChat() {
    if (!this.active || this.game.player.isDead) return;
    this.game.mobile?.resetAllTouches?.();
    this.game.modalOverlayOpen = true;
    this.game.wasLockedDuringPlay = false;
    this.game.player.keys?.clear?.();
    this.game.player.enabled = false;
    this.game.player.unlockPointer?.();
    this.open();
    // No celular NAO focar o campo automaticamente: o teclado sobe, encolhe a viewport
    // e o jogador pode ficar preso sem conseguir fechar o chat nem voltar a andar.
    if (!this.game.mobile?.isActive) this.el['chat-input'].focus();
  }

  closeChat() {
    this.el.modal.classList.add('hidden');
    this.el.close?.classList.add('hidden');
    this.game.modalOverlayOpen = false;
    if (this.game.player) this.game.player.inventoryOpen = false;
    this.game.mobile?.resetAllTouches?.();
    if (this.game.state === 'PLAYING') {
      this.game.ui.showGameplayHUD?.();
      if (!this.game.player.isDead) {
        this.game.player.enabled = true;
        if (!this.game.mobile?.isActive) this.game.player.requestLock?.();
      }
    }
  }

  applySnapshot(snap) {
    if (!snap || !this.active) return;
    if (snap.world && !this.isHost) {
      this.lastWorld = snap.world;
      this.applyWorld(snap.world);
    }
    for (const d of snap.drops || []) this.receiveDrop(d);
    for (const tr of snap.traps || []) this.receiveTrap({ op: 'place', trap: tr });
    for (const ad of snap.airdrops || []) this.receiveAirdrop(ad, true);
    for (const id of snap.claims || []) this.removeClaim(id);
    for (const obj of snap.objects || []) this.applyObject(obj);
    for (const pl of snap.positions || []) this.receivePlayer(pl);
  }

  ensureSocket() {
    if (this.socket) return true;
    if (typeof window.io !== 'function') {
      this.status('Servidor indisponível. Inicie o jogo pelo servidor Node.js.');
      return false;
    }
    const socket = (this.socket = window.io({ reconnection: true, timeout: 8000 }));

    socket.on('connect', () => {
      if (this.token && this.room) {
        socket.emit('room:rejoin', { code: this.room.code, token: this.token }, (r) => {
          if (!r?.ok) {
            this.status('Reconexão expirada.');
            this.endSession();
            return;
          }
          this.room = r.room;
          this.applySnapshot(r);
          this.voice?.syncRoomPeers?.();
          this.render();
        });
      }
    });

    socket.on('connect_error', () => this.status('Falha ao conectar ao servidor.'));
    socket.on('disconnect', () => {
      if (this.room) {
        this.status('Conexão perdida; tentando reconectar por 30 segundos.');
        if (this.active) this.game.ui.showToast('Conexão perdida. Tentando reconectar...', 4500);
      }
    });

    socket.on('room:update', (room) => {
      this.room = room;
      if (this.active && room.settings && this.game.settings) {
        this.game.settings.difficulty = room.settings.difficulty || this.game.settings.difficulty;
        this.game.settings.gore = room.settings.gore !== false;
        this.game.applyRuntimeSettings?.();
      }
      this.voice?.syncRoomPeers?.();
      this.render();
      this.removeMissingPeers();
    });

    socket.on('voice:signal', (msg) => {
      this.voice?.handleSignal?.(msg);
    });

    socket.on('voice:state', (st) => {
      this.voice?.handleRemoteVoiceState?.(st);
      if (!this.active && this.room) this.render();
    });

    socket.on('room:host_migrated', (info) => {
      if (this.room && info?.hostId) {
        this.room.hostId = info.hostId;
      }
      if (this.active) {
        if (info?.hostId === this.id) {
          if (this.game.zombies) this.game.zombies.remoteDamageHandler = null;
          if (this.game.combat) this.game.combat.isRemoteClient = false;
          if (this.game.environment) this.game.environment.isRemoteClient = false;
        }
        this.game.ui.showToast(`Novo anfitrião da partida: ${info.name}`, 4000);
      }
    });

    socket.on('room:closed', (message) => {
      this.status(message);
      this.endSession();
      this.game.ui.showToast(message, 4500);
    });

    socket.on('room:chat', (msg) => this.appendChat(`${msg.name}: ${msg.text}`));
    socket.on('room:vote', (vote) =>
      this.game.ui.showToast(`Votação para anoitecer: ${vote.count}/${vote.needed}`, 2500)
    );

    socket.on('game:skip', () => {
      if (this.active) this.game.environment.skipToNight();
      this.game.ui.showToast('Votação concluída: anoiteceu.', 3000);
    });

    socket.on('game:start', (room) => {
      this.room = room;
      if (room?.settings && this.game.settings) {
        this.game.settings.difficulty = room.settings.difficulty || 'SURVIVOR';
        this.game.settings.gore = room.settings.gore !== false;
      }
      this.render();
      this.status('Partida iniciada. Clique em ENTRAR NO JOGO para assumir o controle.');
    });

    socket.on('game:move', (state) => this.receivePlayer(state));
    socket.on('game:world', (world) => {
      this.lastWorld = world;
      if (this.active && !this.isHost) this.applyWorld(world);
    });

    socket.on('game:death', (data) => {
      if (!this.active || this.isHost) return;
      const z = this.game.zombies?.zombies.find((item) => item.id === data.id);
      if (z) {
        z.rig.root.updateMatrixWorld(true);
        const kd = new THREE.Vector3(
          Number.isFinite(data.kx) ? data.kx : 0,
          0,
          Number.isFinite(data.kz) ? data.kz : 1
        );
        if (kd.lengthSq() < 0.001) kd.set(0, 0, 1);
        else kd.normalize();
        this.game.zombies.killZombie(z, {
          hitZone: data.zone,
          isHeadshot: data.zone === 'head',
          canSever: data.axe,
          knockForce: 0.36,
          knockDir: kd
        });
      }
    });

    socket.on('game:claimed', (id) => this.removeClaim(id));
    socket.on('game:object', (obj) => this.applyObject(obj));
    socket.on('game:drop', (drop) => this.receiveDrop(drop));
    socket.on('game:trap', (ev) => this.receiveTrap(ev));
    socket.on('game:airdrop', (ad) => this.receiveAirdrop(ad, false));

    socket.on('game:attack', (hit) => {
      if (this.active && this.game.state === 'PLAYING') {
        if (hit.source === 'friendly_fire' && hit.attacker) {
          this.game.ui.showToast(`⚠ Fogo amigo de ${hit.attacker}!`, 2200);
        }
        this.game.player.takeDamage(hit.damage, {
          source: hit.source,
          bleedChance: hit.source === 'friendly_fire' ? 0.05 : 0.2
        });
      }
    });

    socket.on('game:revived', (info) => {
      if (!this.active || !this.game.player) return;
      const wasDeadModal = this.game.state === 'DEAD';
      this.game.player.reviveFromDowned(0.5);
      this.game.player.inventoryOpen = false;
      this.game.modalOverlayOpen = false;
      this.game.mobile?.resetAllTouches?.();
      if (wasDeadModal) {
        this.game.deathModalScheduled = false;
        this.game.state = 'PLAYING';
        this.game.player.enabled = true;
        this.game.audio?.setPlaying?.(true);
        this.game.ui.showGameplayHUD();
      }
      this.game.audio?.sound?.('levelup');
      this.game.ui.showToast(`✚ Você foi reanimado por ${info?.by || 'Aliado'}!`, 3600);
    });

    socket.on('game:fx', (fx) => this.receiveFx(fx));

    socket.on('game:hit', (hit) => {
      if (!this.active || !this.isHost || !this.game.zombies) return;
      const z = this.game.zombies.zombies.find((item) => item.id === hit.id);
      if (!z) return;
      z.lastRemoteHitBy = hit.fromId || null;
      const kd =
        Number.isFinite(hit.kx) && Number.isFinite(hit.kz) && Math.hypot(hit.kx, hit.kz) > 0.01
          ? new THREE.Vector3(hit.kx, 0, hit.kz).normalize()
          : null;
      this.game.combat.woundNearestPart(
        z,
        z.position.clone().add(new THREE.Vector3(0, 1, 1)),
        [hit.zone],
        hit.axe ? 'cut' : 'bullet'
      );
      const res = this.game.zombies.damageZombie(hit.id, hit.amount, {
        hitZone: hit.zone,
        canSever: hit.axe,
        allowLiveSever: true,
        knockDir: kd,
        knockForce: 0.36
      });
      if (res?.killed && hit.fromId) {
        this.socket.emit('game:death', {
          id: hit.id,
          zone: hit.zone,
          axe: !!hit.axe,
          kx: kd ? kd.x : 0,
          kz: kd ? kd.z : 1,
          killerId: hit.fromId
        });
      }
    });

    return true;
  }

  receiveFx(fx) {
    if (!this.active || !fx) return;
    const pos = new THREE.Vector3(fx.x || 0, fx.y || 0, fx.z || 0);
    const endOrVel = new THREE.Vector3(fx.vx || 0, fx.vy || 0, fx.vz || 0);

    if (fx.kind === 'gunshot') {
      const peer = fx.fromId ? this.peers.get(fx.fromId) : null;
      if (peer) peer.muzzleTimer = 0.065;
      const wId = fx.weaponId || fx.trapType || 'pistol_9mm';
      const snd =
        wId === 'shotgun_12g'
          ? 'shotgun'
          : wId === 'hunting_rifle'
            ? 'rifle'
            : wId === 'smg_9mm'
              ? 'smg'
              : 'gunshot';
      this.game.audio?.sound?.(snd, pos);
      if (this.game.combat) {
        this.game.combat.spawnBulletTracer?.(pos, endOrVel);
        this.game.combat.spawnHitImpactFX?.(endOrVel, false, false);
      }
      return;
    }

    if (fx.kind === 'melee') {
      const peer = fx.fromId ? this.peers.get(fx.fromId) : null;
      if (peer) peer.swingTimer = 0.28;
      this.game.audio?.sound?.('melee', pos);
      return;
    }

    if (fx.kind === 'shove') {
      const peer = fx.fromId ? this.peers.get(fx.fromId) : null;
      if (peer) peer.swingTimer = 0.24;
      this.game.audio?.sound?.('shove', pos);
      return;
    }

    if (fx.kind === 'npc_shot') {
      const npc = this.game.cabin?.survivorNpc;
      if (npc) npc.muzzleTimer = 0.09;
      this.game.audio?.sound?.('rifle', pos);
      if (this.game.combat) {
        this.game.combat.spawnBulletTracer?.(pos, endOrVel);
        this.game.combat.spawnHitImpactFX?.(endOrVel, true, true);
      }
      return;
    }

    if (fx.kind === 'spit') {
      this.game.zombies?.spawnAcidSpit?.(pos, endOrVel, fx.dmg || 14, true);
      return;
    }

    if (fx.kind === 'barricade_hit') {
      this.game.loot?.spawnWoodSplinters?.(pos, fx.destroyed ? 14 : 4);
      const sfxName = fx.lockedDoor
        ? fx.destroyed
          ? 'door_locked_breach'
          : 'door_locked_hit'
        : fx.destroyed
          ? 'wood_break'
          : 'wood_hit';
      this.game.audio?.sound?.(sfxName, pos);
      return;
    }

    if (fx.kind === 'trap' && fx.trapType && this.game.combat) {
      this.game.combat.spawnTrapEntity(fx.trapType, pos);
      return;
    }

    if (fx.kind === 'story_clear') {
      this.game.audio?.sound?.('dawn_chime');
      this.game.progression?.completeStory?.();
      this.game.ui?.showWaveBanner?.('📡 DOSSIÊ ECLIPSE TRANSMITIDO PELO ESQUADRÃO!', 5200);
      return;
    }

    if ((fx.kind === 'molotov' || fx.kind === 'grenade') && this.game.combat?.spawnRemoteThrowable) {
      this.game.audio?.sound?.('shove', pos);
      this.game.combat.spawnRemoteThrowable(
        fx.kind === 'molotov' ? 'molotov' : 'frag_grenade',
        pos,
        endOrVel
      );
    }
  }

  receiveDrop(drop) {
    if (!this.active || !this.game.loot || !drop?.uid || !ITEMS[drop.itemId]) return;
    this.game.loot.spawnPickup({
      uid: drop.uid,
      itemId: drop.itemId,
      count: drop.count,
      durability: drop.durability,
      loadedAmmo: drop.loadedAmmo,
      x: drop.x,
      y: drop.y,
      z: drop.z,
      rotY: drop.rotY ?? 0
    });
  }

  sendDrop(spec, cb = null) {
    if (!this.active || !this.connected || !spec) {
      if (cb) cb(false, null);
      return;
    }
    this.socket.emit('game:drop', spec, (res) => {
      if (res?.ok && res.drop) {
        this.receiveDrop(res.drop);
        if (cb) cb(true, res.drop);
      } else if (cb) {
        cb(false, null);
      }
    });
  }

  receiveTrap(ev) {
    if (!this.active || !this.game.combat || !ev) return;
    if (ev.op === 'place' && ev.trap) {
      const t = ev.trap;
      this.game.combat.spawnTrapEntity(t.trapType, new THREE.Vector3(t.x, t.y, t.z), {
        id: t.id,
        armed: t.armed,
        durability: t.durability
      });
      return;
    }
    const existing = this.game.combat.placedTraps.find((tr) => tr.uid === ev.id);
    if (!existing) return;

    if (ev.op === 'state') {
      if (typeof ev.armed === 'boolean') {
        this.game.combat.setBearTrapArmed(existing, ev.armed);
      }
      if (Number.isFinite(ev.durability)) existing.durability = ev.durability;
      if (ev.snapped) {
        this.game.audio?.sound?.('trap_snap', existing.position);
        this.game.combat.spawnHitImpactFX?.(
          existing.position.clone().add(new THREE.Vector3(0, 0.32, 0)),
          true,
          true
        );
      }
    } else if (ev.op === 'remove') {
      if (ev.broken) this.game.audio?.sound?.('wood_break', existing.position);
      this.game.combat.removeTrapEntity(existing);
    }
  }

  sendTrapAction(op, payload, cb = null) {
    if (!this.active || !this.connected) {
      if (cb) cb(false);
      return;
    }
    const wirePayload = {
      op,
      id: payload?.id,
      trapType: payload?.trapType,
      x: payload?.x,
      y: payload?.y,
      z: payload?.z,
      armed: payload?.armed,
      snapped: payload?.snapped,
      broken: payload?.broken,
      durability: payload?.durability
    };
    this.socket.emit('game:trap', wirePayload, (res) => {
      if (op === 'place' && res?.ok && res.trap && payload?.localTrap) {
        payload.localTrap.uid = res.trap.id;
      }
      if (cb) cb(Boolean(res?.ok), res);
    });
  }

  receiveAirdrop(ad, silent = false) {
    if (!this.active || !this.game.loot || !ad?.id) return;
    const drop = this.game.loot.spawnSupplyDrop(ad.x, ad.z, null, {
      id: ad.id,
      items: ad.items,
      landed: Boolean(ad.landed)
    });
    if (drop && !silent) {
      this.game.audio?.sound?.('radio');
      const dir = this.game.getCardinalFromOrigin?.(drop.x, drop.z) || 'NORTE';
      this.game.ui?.showWaveBanner?.(`📦 SUPRIMENTO AÉREO LANÇADO AO ${dir}!`, 5200);
      this.game.ui?.showToast?.(
        `Sinalizador vermelho avistado ao ${dir} (${Math.round(Math.hypot(drop.x, drop.z))}m)!`,
        4500
      );
    }
  }

  sendAirdrop(localDrop) {
    if (!this.active || !this.connected || !localDrop) return;
    this.socket.emit(
      'game:airdrop',
      {
        x: localDrop.x,
        z: localDrop.z,
        items: localDrop.itemsSnapshot || []
      },
      (res) => {
        if (res?.ok && res.airdrop?.id) {
          const oldId = localDrop.id;
          const newId = res.airdrop.id;
          localDrop.id = newId;
          const cnt = this.game.loot?.containers.find((c) => c.id === oldId);
          if (cnt) cnt.id = newId;
        }
      }
    );
  }

  join(event) {
    if (!this.ensureSocket() || this.room) return;
    this.status('Conectando...');
    const selectedSkin = this.game.progression?.data?.selectedSkin || 'DEFAULT';
    this.socket.timeout(10000).emit(
      event,
      {
        name: this.el.name.value,
        code: this.el.code.value,
        password: this.el.password.value,
        skin: selectedSkin,
        difficulty: this.el.diff?.value || this.game.settings?.difficulty || 'SURVIVOR',
        friendlyFire: Boolean(this.el.ff?.checked),
        gore: this.el.gore ? Boolean(this.el.gore.checked) : this.game.settings?.gore !== false
      },
      (err, result) => {
        if (err || !result?.ok) {
          this.status(result?.error || 'Servidor não respondeu.');
          return;
        }
        this.room = result.room;
        this.id = result.id;
        this.token = result.token;
        this.el.password.value = '';
        this.status('Sala conectada.');
        this.voice?.syncRoomPeers?.();
        this.render();
      }
    );
  }

  render() {
    const room = this.room;
    this.el.lobby.classList.toggle('hidden', !room);
    this.el.create.disabled = this.el.join.disabled = !!room;
    this.voice?.renderVoiceUI?.();
    if (!room) return;

    const cfg = room.settings || { difficulty: 'SURVIVOR', friendlyFire: false, gore: true };
    const ffTag = cfg.friendlyFire ? 'FF: ON' : 'FF: OFF';
    this.el['room-code'].textContent = `CÓDIGO: ${room.code} · ${room.players.length}/8 · ${cfg.difficulty} · ${ffTag}`;

    if (this.el['host-settings']) {
      this.el['host-settings'].classList.toggle('hidden', room.phase !== 'lobby');
      if (this.el.diff) {
        this.el.diff.value = cfg.difficulty || 'SURVIVOR';
        this.el.diff.disabled = !this.isHost;
      }
      if (this.el.ff) {
        this.el.ff.checked = !!cfg.friendlyFire;
        this.el.ff.disabled = !this.isHost;
      }
      if (this.el.gore) {
        this.el.gore.checked = cfg.gore !== false;
        this.el.gore.disabled = !this.isHost;
      }
    }

    this.el.players.replaceChildren();
    for (const p of room.players) {
      const li = document.createElement('li');
      const skinLabel = SKINS[p.skin]?.namePt || 'Padrão';
      const stateStr = p.connected ? (p.ready ? 'PRONTO' : 'AGUARDANDO') : 'RECONECTANDO';
      const isTalking = this.voice?.isPeerSpeaking?.(p.id) || Boolean(p.voiceSpeaking);
      const isMuted = this.voice ? this.voice.isPeerMuted(p.id) : p.voiceMuted !== false;
      const micBadge = isTalking ? '🔊 ' : isMuted ? '🔇 ' : '🎙 ';
      if (isTalking) li.classList.add('speaking');
      li.textContent = `${micBadge}${p.name}${p.id === room.hostId ? ' [HOST]' : ''} (${skinLabel}) — ${stateStr}`;
      this.el.players.appendChild(li);
    }

    const me = room.players.find((p) => p.id === this.id);
    this.el.ready.textContent = me?.ready ? 'CANCELAR PRONTO' : 'MARCAR PRONTO';
    this.el.ready.classList.toggle('hidden', room.phase !== 'lobby');
    this.el.start.classList.toggle('hidden', room.phase !== 'lobby' || !this.isHost);
    this.el.enter.classList.toggle('hidden', room.phase !== 'playing' || this.active);
    this.el.back.textContent = this.active ? 'VOLTAR AO JOGO' : 'SAIR / VOLTAR';
  }

  appendChat(text) {
    for (const panel of [this.el['chat-log'], this.el['hud-log']]) {
      const line = document.createElement('div');
      line.textContent = text;
      panel.appendChild(line);
      while (panel.children.length > 30) panel.firstChild.remove();
      panel.scrollTop = panel.scrollHeight;
    }
  }

  sendChat() {
    const text = this.el['chat-input'].value.trim();
    if (text && this.room) this.socket.emit('room:chat', text);
    this.el['chat-input'].value = '';
  }

  initSceneLightPool(scene) {
    this.peerLightPool = [];
    if (!scene) return;
    // Pool fixo de 2 PointLights permanentes (visible=true, intensity=0) para lanternas/disparos de aliados Co-op:
    // evita adicionar/remover luzes quando aliados entram/saem da sala (zero recompilacao de shaders GLSL!)
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xfff0d2, 0, 13, 1.6);
      pl.position.set(0, -999, 0);
      pl.visible = true;
      scene.add(pl);
      this.peerLightPool.push(pl);
    }
  }

  attachScene() {
    this.peers.clear();
    this.objects.clear();
    this.objectRevs.clear();
    this.pendingObjectAcks.clear();
    this.pendingWindows.clear();
    this.el.hud.classList.remove('hidden');
    if (this.room?.settings && this.game.settings) {
      this.game.settings.difficulty = this.room.settings.difficulty || 'SURVIVOR';
      this.game.settings.gore = this.room.settings.gore !== false;
      this.game.applyDifficultyToSession?.();
      this.game.applyRuntimeSettings?.();
    }
    this.render();
    this.seedObjectSignatures();
    this.socket.emit('game:sync', {}, (res) => {
      if (!res?.ok || !this.active) return;
      this.applySnapshot(res);
    });
  }

  leave() {
    if (this.socket && this.room) this.socket.emit('room:leave');
    this.voice?.leaveRoom?.();
    for (const peer of this.peers.values()) this.disposePeer(peer);
    this.active = false;
    this.room = null;
    this.id = null;
    this.token = null;
    this.lastWorld = null;
    this.peers.clear();
    this.el.hud.classList.add('hidden');
    if (this.game?.state !== 'PLAYING') {
      this.game?.player?.clearViewmodelState?.();
    }
    this.render();
  }

  endSession() {
    const wasActive = this.active;
    this.leave();
    if (wasActive) this.game.quitToMenu();
    else this.open();
  }

  disposePeer(peer) {
    this.game.scene.remove(peer.root);
    const materials = new Set();
    peer.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) materials.add(obj.material);
    });
    for (const material of materials) material.dispose();
  }

  removeMissingPeers() {
    if (!this.active || !this.room) return;
    const ids = new Set(this.room.players.filter((p) => p.connected).map((p) => p.id));
    for (const [id, peer] of this.peers) {
      if (!ids.has(id)) {
        this.disposePeer(peer);
        this.peers.delete(id);
      }
    }
  }

  createPeerAvatarRig(peerId, skinDef) {
    const root = new THREE.Group();
    const bodyRig = new THREE.Group();
    root.add(bodyRig);

    const tex = this.game.textures;
    const clothMat = new THREE.MeshStandardMaterial({
      map: tex?.fabricDirty || null,
      color: skinDef.peerClothHex || skinDef.sleeveHex,
      roughness: 0.86,
      flatShading: true
    });
    const vestMat = new THREE.MeshStandardMaterial({
      map: tex?.fabricDirty || null,
      color: skinDef.vestHex || 0x262d28,
      roughness: 0.84,
      flatShading: true
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: tex?.fabricDirty || null,
      color: 0x283038,
      roughness: 0.9,
      flatShading: true
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: skinDef.gloveHex,
      roughness: 0.8,
      flatShading: true
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: skinDef.cuffHex || 0x222824,
      roughness: 0.72,
      flatShading: true
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: skinDef.helmetHex || 0x2e3630,
      roughness: 0.68,
      flatShading: true
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc09678,
      roughness: 0.82,
      flatShading: true
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x191716,
      roughness: 0.78,
      flatShading: true
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x3b4148,
      metalness: 0.55,
      roughness: 0.42,
      flatShading: true
    });
    const nvgLensMat = new THREE.MeshBasicMaterial({ color: 0x52ff8a });
    const recLedMat = new THREE.MeshBasicMaterial({ color: 0xff2b24 });

    // Pelve + cinto tatico com coldre lateral
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.21), pantsMat);
    pelvis.position.set(0, 0.88, 0);
    pelvis.userData.peerId = peerId;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.23), bootMat);
    belt.position.set(0, 0.94, 0);
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.10), bootMat);
    holster.position.set(0.18, 0.82, 0.02);
    bodyRig.add(pelvis, belt, holster);

    // Tronco articulado: jaqueta tatica, colete balistico, porta-carregadores, mochila, radio e BODYCAM AXON no peito!
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.96, 0);
    bodyRig.add(torsoPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.22), clothMat);
    torso.position.set(0, 0.23, 0);
    torso.userData.peerId = peerId;

    const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.33, 0.25), vestMat);
    plateCarrier.position.set(0, 0.22, 0);
    plateCarrier.userData.peerId = peerId;

    for (const mx of [-0.095, 0, 0.095]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.042), cuffMat);
      pouch.position.set(mx, 0.14, -0.142);
      torsoPivot.add(pouch);
    }

    // Camera Peitoral AXON BC-03 com lente + LED REC vermelho piscante!
    const bodycamHousing = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.056, 0.036), metalMat);
    bodycamHousing.position.set(0.055, 0.30, -0.142);
    const bodycamLens = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 8), bootMat);
    bodycamLens.rotation.x = Math.PI * 0.5;
    bodycamLens.position.set(0.055, 0.30, -0.162);
    const recLed = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), recLedMat);
    recLed.position.set(0.080, 0.316, -0.162);

    // Lanterna tatica fisica no ombro esquerdo
    const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.09, 7), metalMat);
    torchBody.rotation.x = Math.PI * 0.5;
    torchBody.position.set(-0.11, 0.33, -0.138);

    // Mochila tatica de sobrevivencia nas costas + rolo termico + antena de radio
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), vestMat);
    backpack.position.set(0, 0.23, 0.175);
    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), cuffMat);
    packPocket.position.set(0, 0.17, 0.255);
    const tarpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 7), cuffMat);
    tarpRoll.rotation.z = Math.PI * 0.5;
    tarpRoll.position.set(0, 0.42, 0.165);
    const whipAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.26, 5), metalMat);
    whipAntenna.position.set(-0.12, 0.50, 0.14);

    torsoPivot.add(
      torso,
      plateCarrier,
      bodycamHousing,
      bodycamLens,
      recLed,
      torchBody,
      backpack,
      packPocket,
      tarpRoll,
      whipAntenna
    );

    // Cabeca articulada: pescoco, balaclava/rosto, capacete tatico FAST e oculos de visao noturna/tatico
    const head = new THREE.Group();
    head.position.set(0, 0.48, 0);
    torsoPivot.add(head);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.09, 7), vestMat);
    neck.position.set(0, 0.02, 0);
    const headSkull = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.20, 0.20), skinMat);
    headSkull.position.set(0, 0.13, 0);
    headSkull.userData.peerId = peerId;
    const balaclavaMask = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.11, 0.206), vestMat);
    balaclavaMask.position.set(0, 0.085, -0.002);
    balaclavaMask.userData.peerId = peerId;
    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.128, 8, 6), helmetMat);
    helmetShell.scale.set(1.02, 0.76, 1.08);
    helmetShell.position.set(0, 0.185, 0.008);
    helmetShell.userData.peerId = peerId;
    const helmetBrim = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.028, 0.08), cuffMat);
    helmetBrim.position.set(0, 0.175, -0.095);
    const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.052, 0.045), bootMat);
    goggleFrame.position.set(0, 0.142, -0.098);
    const lensL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 7), nvgLensMat);
    lensL.rotation.x = Math.PI * 0.5;
    lensL.position.set(-0.045, 0.142, -0.118);
    const lensR = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 7), nvgLensMat);
    lensR.rotation.x = Math.PI * 0.5;
    lensR.position.set(0.045, 0.142, -0.118);

    head.add(neck, headSkull, balaclavaMask, helmetShell, helmetBrim, goggleFrame, lensL, lensR);

    // Pernas articuladas em 2 segmentos (coxa -> joelho -> canela + bota tatica)
    const makeLeg = (sideSign) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(sideSign * 0.105, 0.84, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.40, 0.13), pantsMat);
      thigh.position.set(0, -0.19, 0);
      thigh.userData.peerId = peerId;
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.08, 0.045), cuffMat);
      kneePad.position.set(0, -0.37, -0.055);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.39, 0);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.115), pantsMat);
      shin.position.set(0, -0.18, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.11, 0.21), bootMat);
      boot.position.set(0, -0.395, -0.035);
      kneePivot.add(shin, boot);

      hipPivot.add(thigh, kneePad, kneePivot);
      bodyRig.add(hipPivot);
      return { hipPivot, kneePivot, thigh };
    };
    const leftLegRig = makeLeg(-1);
    const rightLegRig = makeLeg(1);

    // Bracos articulados em 2 segmentos (ombro -> cotovelo -> antebraco + luva + weaponMount)
    const makeArm = (sideSign) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(sideSign * 0.235, 0.40, 0);
      const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.09, 0.12), cuffMat);
      shoulderPad.position.set(0, -0.02, 0);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.27, 0.10), clothMat);
      upperArm.position.set(0, -0.14, 0);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.27, 0);
      const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.25, 0.088), clothMat);
      foreArm.position.set(0, -0.12, 0);
      const wristCuff = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.045, 0.094), cuffMat);
      wristCuff.position.set(0, -0.23, 0);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.085, 0.095), gloveMat);
      hand.position.set(0, -0.28, -0.01);
      elbowPivot.add(foreArm, wristCuff, hand);

      shoulderPivot.add(shoulderPad, upperArm, elbowPivot);
      torsoPivot.add(shoulderPivot);
      return { shoulderPivot, elbowPivot };
    };
    const leftArmRig = makeArm(-1);
    const rightArmRig = makeArm(1);

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0, -0.28, -0.06);
    // Quando o braco+cotovelo apontam p/ frente (-Z), rotaciona -PI/2 em X para alinhar o cano (-Z do item) com a frente do aliado!
    weaponMount.rotation.x = -Math.PI * 0.5;
    rightArmRig.elbowPivot.add(weaponMount);

    // Marcadores leves de posicao (sem instanciar PointLights por jogador — usa pool fixo initSceneLightPool!)
    const peerLightAnchor = new THREE.Object3D();
    peerLightAnchor.position.set(-0.11, 0.33, -0.22);
    torsoPivot.add(peerLightAnchor);

    const muzzleLightAnchor = new THREE.Object3D();
    muzzleLightAnchor.position.set(0, -0.32, -0.38);
    rightArmRig.elbowPivot.add(muzzleLightAnchor);

    // Anel holografico tatico sutil acima do capacete quando o aliado fala no Chat de Voz 3D!
    const voiceBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x3ef29c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const voiceBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.085, 0.125, 16),
      voiceBeaconMat
    );
    voiceBeacon.rotation.x = Math.PI * 0.5;
    voiceBeacon.position.set(0, 0.27, 0);
    voiceBeacon.visible = false;
    head.add(voiceBeacon);

    const hitMeshes = [torso, plateCarrier, headSkull, balaclavaMask, helmetShell, pelvis, leftLegRig.thigh, rightLegRig.thigh];

    return {
      root,
      bodyRig,
      torsoPivot,
      head,
      leftLeg: leftLegRig.hipPivot,
      rightLeg: rightLegRig.hipPivot,
      leftKnee: leftLegRig.kneePivot,
      rightKnee: rightLegRig.kneePivot,
      leftArm: leftArmRig.shoulderPivot,
      rightArm: rightArmRig.shoulderPivot,
      leftElbow: leftArmRig.elbowPivot,
      rightElbow: rightArmRig.elbowPivot,
      weaponMount,
      peerLightAnchor,
      muzzleLightAnchor,
      voiceBeacon,
      voiceBeaconMat,
      recLedMat,
      clothMat,
      vestMat,
      gloveMat,
      cuffMat,
      helmetMat,
      hitMeshes
    };
  }

  receivePlayer(data) {
    if (!this.active || !data || data.id === this.id || !this.room?.players.some((p) => p.id === data.id)) {
      return;
    }
    let peer = this.peers.get(data.id);
    const skinDef = SKINS[data.skin] || SKINS.DEFAULT;

    if (!peer) {
      const rig = this.createPeerAvatarRig(data.id, skinDef);
      this.game.scene.add(rig.root);
      rig.root.position.set(data.x, data.y, data.z);
      peer = {
        id: data.id,
        name: data.name || 'Aliado',
        skinId: data.skin || 'DEFAULT',
        heldItemId: null,
        ...rig,
        muzzleTimer: 0,
        swingTimer: 0,
        animTime: 0,
        crouchBlend: 0,
        position: new THREE.Vector3(data.x, data.y, data.z),
        targetPos: new THREE.Vector3(data.x, data.y, data.z),
        targetYaw: data.yaw || 0,
        yaw: data.yaw || 0,
        pitch: 0,
        isMoving: false,
        isSprinting: false,
        currentHeight: 1.7,
        isDead: false,
        isDowned: false,
        interactable: null,
        takeDamage: (damage, opts) =>
          this.socket.emit('game:attack', { target: data.id, damage, source: opts?.source || 'zombie' })
      };
      peer.interactable = {
        type: 'peer_downed',
        peerId: data.id,
        peer,
        meshes: rig.hitMeshes
      };
      this.peers.set(data.id, peer);
    }

    if (data.skin && data.skin !== peer.skinId && SKINS[data.skin]) {
      const sd = SKINS[data.skin];
      peer.skinId = data.skin;
      peer.clothMat.color.setHex(sd.peerClothHex || sd.sleeveHex);
      peer.gloveMat.color.setHex(sd.gloveHex);
      if (peer.cuffMat && sd.cuffHex) peer.cuffMat.color.setHex(sd.cuffHex);
      if (peer.vestMat && sd.vestHex) peer.vestMat.color.setHex(sd.vestHex);
      if (peer.helmetMat && sd.helmetHex) peer.helmetMat.color.setHex(sd.helmetHex);
    }

    const nextItem = data.item && ITEMS[data.item] ? data.item : null;
    if (nextItem !== peer.heldItemId && this.game.textures) {
      peer.heldItemId = nextItem;
      while (peer.weaponMount.children.length > 0) {
        peer.weaponMount.remove(peer.weaponMount.children[0]);
      }
      if (nextItem) {
        const wMesh = createItemMesh3D(nextItem, this.game.textures);
        wMesh.scale.setScalar(0.88);
        peer.weaponMount.add(wMesh);
      }
    }

    peer.name = data.name || peer.name;
    peer.targetPos.set(data.x, data.y, data.z);
    if (peer.position.distanceTo(peer.targetPos) > 4.5) {
      peer.position.copy(peer.targetPos);
    }
    peer.targetYaw = data.yaw;
    peer.pitch = Number.isFinite(data.pitch) ? data.pitch : 0;
    peer.isMoving = Boolean(data.moving);
    peer.isSprinting = Boolean(data.sprinting);

    peer.root.visible = true;
    peer.isDead = Boolean(data.dead);
    peer.isDowned = Boolean(data.downed);
    peer.isBleeding = Boolean(data.bleeding);
    peer.flashlightOn = Boolean(data.flashlight && !data.dead);
    peer.isCrouching = Boolean(data.crouching);
    peer.currentHeight = data.crouching || data.downed ? 1.05 : 1.7;

    // Atualiza pose base imediatamente (e suaviza articulacoes em 60 FPS no animatePeers)
    peer.position.lerp(peer.targetPos, 0.65);
    peer.root.position.copy(peer.position);
    peer.yaw = data.yaw;
    peer.root.rotation.set(0, peer.yaw, 0);
  }

  getAlivePeerCount() {
    if (!this.active) return 0;
    let count = 0;
    for (const peer of this.peers.values()) {
      if (!peer.isDead && !peer.isDowned) count++;
    }
    return count;
  }

  getDownedInteractables() {
    if (!this.active) return [];
    const list = [];
    for (const peer of this.peers.values()) {
      if (peer.isDowned || peer.isDead) list.push(peer.interactable);
    }
    return list;
  }

  sendRevive(peerId) {
    if (!this.connected || !peerId) return;
    this.socket.emit('game:revive', { target: peerId }, (res) => {
      if (res?.ok) {
        const peer = this.peers.get(peerId);
        if (peer) {
          peer.isDowned = false;
          peer.isDead = false;
        }
        this.game.progression?.addXP(30);
        this.game.audio?.sound?.('levelup');
        this.game.ui.showToast(`✚ Aliado reanimado! (+30 XP)`, 2800);
      }
    });
  }

  checkFriendlyFire(raycaster, maxDist, rawDamage) {
    if (!this.active || !this.connected || !this.room?.settings?.friendlyFire) return;
    const meshes = [];
    for (const peer of this.peers.values()) {
      if (!peer.isDead) meshes.push(...peer.hitMeshes);
    }
    if (meshes.length === 0) return;
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0 && hits[0].distance <= maxDist) {
      const targetId = hits[0].object.userData.peerId;
      if (targetId) {
        const ffDmg = Math.max(4, Math.min(45, Math.round(rawDamage * 0.35)));
        this.socket.emit('game:ff', { target: targetId, damage: ffDmg });
      }
    }
  }

  sendFx(kind, pos, vel = null, extraTag = '', extraFlags = null) {
    if (!this.active || !this.connected || !pos) return;
    this.socket.emit('game:fx', {
      kind,
      trapType: extraTag || '',
      weaponId: extraTag || '',
      destroyed: Boolean(extraFlags?.destroyed),
      dmg: extraFlags?.dmg || 0,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      vx: vel ? vel.x : 0,
      vy: vel ? vel.y : 0,
      vz: vel ? vel.z : 0
    });
  }

  getScoreboardRows() {
    if (!this.room?.players) {
      const p = this.game.player;
      return [
        {
          name: 'OPERADOR (SOLO)',
          isHost: true,
          isSelf: true,
          kills: this.game.zombies?.totalKills || 0,
          deaths: p?.isDead ? 1 : 0,
          revives: 0,
          status: p?.isDead ? 'MORTO' : 'ATIVO',
          ping: 0
        }
      ];
    }
    return this.room.players.map((pl) => {
      let status = 'ATIVO';
      if (!pl.connected) status = 'OFFLINE';
      else if (pl.dead) status = 'MORTO';
      else if (pl.downed) status = 'ABATIDO';
      return {
        name: pl.name,
        isHost: pl.id === this.room.hostId,
        isSelf: pl.id === this.id,
        kills:
          pl.id === this.id && this.isHost
            ? Math.max(pl.kills || 0, this.game.zombies?.totalKills || 0)
            : pl.kills || 0,
        deaths: pl.deaths || 0,
        revives: pl.revives || 0,
        status,
        ping: pl.id === this.id ? this.lastRtt || pl.ping || 1 : pl.ping || 0
      };
    });
  }

  animatePeers(dt) {
    const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
    for (const peer of this.peers.values()) {
      peer.position.lerp(peer.targetPos, Math.min(1, dt * 13));
      peer.root.position.copy(peer.position);

      let yawDiff = peer.targetYaw - (peer.yaw || 0);
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      peer.yaw = (peer.yaw || 0) + yawDiff * Math.min(1, dt * 14);
      peer.root.rotation.set(0, peer.yaw, 0);

      // LED REC vermelho piscando no peito da Bodycam AXON do aliado!
      if (peer.recLedMat) {
        const blink = !peer.isDead && Math.sin(nowSec * 5.2 + peer.animTime * 0.2) > -0.2;
        peer.recLedMat.color.setHex(blink ? 0xff2b24 : 0x450907);
      }

      // Indicador 3D de voz por proximidade acima do capacete do aliado
      if (peer.voiceBeacon) {
        const showVoice = Boolean(peer.isSpeaking && !peer.isDead);
        peer.voiceBeacon.visible = showVoice;
        if (showVoice) {
          const pulse = 1 + Math.sin(nowSec * 14.0) * 0.18;
          peer.voiceBeacon.scale.setScalar(pulse);
          if (peer.voiceBeaconMat) {
            peer.voiceBeaconMat.opacity = Math.max(0.28, Math.min(0.95, (peer.voiceGain ?? 0.85) * 0.95));
          }
        }
      }

      if (peer.muzzleTimer > 0) {
        peer.muzzleTimer = Math.max(0, peer.muzzleTimer - dt);
      }
      if (peer.swingTimer > 0) {
        peer.swingTimer = Math.max(0, peer.swingTimer - dt);
      }

      // Pose abatido / morto realista (frente do personagem = -Z: rotacao +X leva coxa/braco p/ frente -Z, -X dobra joelho p/ tras +Z)
      if (peer.isDead) {
        peer.bodyRig.position.set(0, -0.72, 0);
        peer.bodyRig.rotation.set(-Math.PI * 0.48, 0, 0.22);
        peer.torsoPivot.rotation.set(-0.12, 0, 0);
        peer.leftLeg.rotation.set(0.18, 0, -0.1);
        peer.rightLeg.rotation.set(-0.12, 0, 0.14);
        peer.leftKnee.rotation.x = -0.35;
        peer.rightKnee.rotation.x = -0.22;
        continue;
      }

      if (peer.isDowned) {
        const groan = Math.sin(nowSec * 2.4) * 0.05;
        peer.bodyRig.position.set(0, -0.50, 0);
        peer.bodyRig.rotation.set(0, 0, 0);
        peer.torsoPivot.rotation.set(-0.42 - groan, 0.12, -0.16);
        peer.head.rotation.set(-0.28 - groan, 0, 0);
        peer.leftLeg.rotation.set(1.08, 0, -0.15);
        peer.leftKnee.rotation.x = -1.45;
        peer.rightLeg.rotation.set(0.65, 0, 0.22);
        peer.rightKnee.rotation.x = -1.15;
        peer.leftArm.rotation.set(0.62, -0.32, 0.22);
        peer.leftElbow.rotation.x = 1.05;
        peer.rightArm.rotation.set(0.48, 0.22, -0.15);
        peer.rightElbow.rotation.x = 0.85;
        continue;
      }

      peer.bodyRig.rotation.set(0, 0, 0);

      // Agachamento anatomico real: quadris baixam, coxas sobem p/ frente (+X), joelhos dobram p/ tras (-X), tronco inclina p/ frente (-X)!
      const targetCrouch = peer.isCrouching ? 1 : 0;
      peer.crouchBlend = (peer.crouchBlend || 0) + (targetCrouch - (peer.crouchBlend || 0)) * Math.min(1, dt * 11);
      const cb = peer.crouchBlend;

      let stride = 0;
      if (peer.isMoving) {
        peer.animTime += dt * (peer.isSprinting ? 12.2 : 8.2);
        stride = Math.sin(peer.animTime) * (peer.isSprinting ? 0.62 : 0.44) * (1 - cb * 0.35);
      } else {
        peer.animTime += dt * 1.8;
      }

      const bob = peer.isMoving ? Math.abs(Math.cos(peer.animTime)) * 0.035 : Math.sin(peer.animTime) * 0.008;
      peer.bodyRig.position.set(0, -cb * 0.34 + bob, 0);

      // Pernas e joelhos articulados (joelho dobra exclusivamente para tras: rotacao X negativa!)
      peer.leftLeg.rotation.set(stride + cb * 0.78, 0, 0);
      peer.rightLeg.rotation.set(-stride + cb * 0.78, 0, 0);
      peer.leftKnee.rotation.x = -Math.max(0, -stride) * 0.85 - cb * 1.38;
      peer.rightKnee.rotation.x = -Math.max(0, stride) * 0.85 - cb * 1.38;

      // Inclinacao do tronco e cabeca seguindo o pitch vertical do aliado
      const aimPitch = Math.max(-0.85, Math.min(0.85, peer.pitch || 0));
      const swingPhase = peer.swingTimer > 0 ? Math.sin((peer.swingTimer / 0.28) * Math.PI) : 0;
      peer.torsoPivot.rotation.set(
        -cb * 0.22 - (peer.isSprinting ? 0.12 : 0.03) + aimPitch * 0.22 - swingPhase * 0.16,
        -stride * 0.12 + swingPhase * 0.34,
        0
      );
      peer.head.rotation.set(aimPitch * 0.55 + cb * 0.14, 0, 0);

      // Postura de empunhadura frontal (-Z): rotacao +X em rightArm/leftArm e +X nos cotovelos estende os bracos PARA A FRENTE do peito!
      const itemDef = peer.heldItemId ? ITEMS[peer.heldItemId] : null;
      const twoHanded =
        peer.heldItemId === 'shotgun_12g' ||
        peer.heldItemId === 'hunting_rifle' ||
        peer.heldItemId === 'smg_9mm' ||
        peer.heldItemId === 'fire_axe' ||
        peer.heldItemId === 'baseball_bat';
      const isGun = itemDef?.type === 'ranged';
      const recoilKick = peer.muzzleTimer > 0 ? (peer.muzzleTimer / 0.065) * 0.16 : 0;

      if (isGun) {
        peer.rightArm.rotation.set(0.76 + aimPitch * 0.65 - recoilKick, 0.16, 0);
        peer.rightElbow.rotation.x = 0.78 + recoilKick * 0.45;
        if (twoHanded) {
          peer.leftArm.rotation.set(0.82 + aimPitch * 0.65 - recoilKick, -0.46, -0.10);
          peer.leftElbow.rotation.x = 0.86;
        } else {
          peer.leftArm.rotation.set(0.55 + aimPitch * 0.45, -0.34, -0.08);
          peer.leftElbow.rotation.x = 0.72;
        }
      } else if (peer.heldItemId) {
        peer.rightArm.rotation.set(0.52 + swingPhase * 1.15 + aimPitch * 0.35, 0.12 - swingPhase * 0.28, -0.08);
        peer.rightElbow.rotation.x = 0.68 - swingPhase * 0.38;
        if (twoHanded) {
          peer.leftArm.rotation.set(0.56 + swingPhase * 0.95, -0.40, 0.08);
          peer.leftElbow.rotation.x = 0.72;
        } else {
          peer.leftArm.rotation.set(-stride * 0.50 + 0.12, 0, 0.05);
          peer.leftElbow.rotation.x = 0.32;
        }
      } else {
        peer.rightArm.rotation.set(stride * 0.50 + swingPhase * 1.0, 0, -0.05);
        peer.rightElbow.rotation.x = 0.28 + swingPhase * 0.35;
        peer.leftArm.rotation.set(-stride * 0.50, 0, 0.05);
        peer.leftElbow.rotation.x = 0.28;
      }
    }

    // Atualiza o pool fixo de 2 PointLights para os aliados mais proximos com lanterna/disparo ativo (zero recompilacao GLSL)
    if (this.peerLightPool.length > 0) {
      let slotIdx = 0;
      for (const peer of this.peers.values()) {
        if (slotIdx >= this.peerLightPool.length) break;
        if (peer.isDead) continue;
        if (peer.muzzleTimer > 0 && peer.muzzleLightAnchor) {
          const pl = this.peerLightPool[slotIdx++];
          peer.muzzleLightAnchor.getWorldPosition(this._tmpLightPos);
          pl.position.copy(this._tmpLightPos);
          pl.color.setHex(0xffb84d);
          pl.distance = 10;
          pl.intensity = 3.2;
        } else if (peer.flashlightOn && peer.peerLightAnchor) {
          const pl = this.peerLightPool[slotIdx++];
          peer.peerLightAnchor.getWorldPosition(this._tmpLightPos);
          pl.position.copy(this._tmpLightPos);
          pl.color.setHex(0xfff0d2);
          pl.distance = 13;
          pl.intensity = 1.85;
        }
      }
      for (let i = slotIdx; i < this.peerLightPool.length; i++) {
        this.peerLightPool[i].intensity = 0;
      }
    }
  }

  update(dt) {
    if (this.room) {
      this.voice?.update?.(dt);
    }
    if (!this.active || !this.connected) return;
    this.sendTimer -= dt;
    this.objectTimer -= dt;
    this.pingTimer -= dt;

    if (this.game.player) {
      this.game.player.coopAlivePeers = this.getAlivePeerCount();
    }

    this.animatePeers(dt);

    if (this.pingTimer <= 0) {
      this.pingTimer = 2.5;
      const nowFn = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const t0 = nowFn();
      this.socket.emit('room:ping', { t0, lastRtt: this.lastRtt }, () => {
        this.lastRtt = Math.max(1, Math.round(nowFn() - t0));
      });
    }

    if (this.sendTimer <= 0) {
      this.sendTimer = 0.1;
      const p = this.game.player;
      const skinId = this.game.progression?.data?.selectedSkin || 'DEFAULT';
      this.socket.emit('game:move', {
        x: p.position.x,
        y: p.position.y,
        z: p.position.z,
        yaw: p.yaw,
        pitch: p.pitch || 0,
        item: p.equippedItemId || null,
        moving: Boolean(p.isMoving),
        sprinting: Boolean(p.isSprinting),
        skin: skinId,
        kills: this.game.zombies?.totalKills || 0,
        dead: p.isDead,
        downed: p.isDowned,
        crouching: p.isCrouching,
        bleeding: p.isBleeding,
        flashlight: p.flashlightOn
      });

      if (this.isHost) {
        this.socket.emit('game:world', {
          phase: this.game.environment.phase,
          elapsed: this.game.environment.phaseElapsed,
          day: this.game.environment.dayNumber,
          nightsCompleted: this.game.environment.nightsCompleted || 0,
          totalSurvived: this.game.environment.totalSurvivedSeconds || 0,
          wave: this.game.zombies.waveNumber,
          event: this.game.environment.activeEvent || null,
          eventTimer: this.game.environment.eventTimer || 0,
          tornado: this.game.environment.getTornadoSyncState?.() || null,
          zombies: this.game.zombies.zombies.map((z) => ({
            id: z.id,
            cls: z.classKey,
            x: z.position.x,
            y: z.position.y,
            z: z.position.z,
            yaw: z.yaw,
            hp: z.hp,
            maxHp: z.maxHp,
            state: z.state,
            fc: z.forcedCrawler ? 1 : 0,
            sv: z.severedLive,
            ld: z.legDamage
          }))
        });
      }
    }

    if (this.objectTimer <= 0) {
      this.objectTimer = 0.38;
      // Somente o Host varre mudancas passivas da simulacao (zumbis forcando portas/barricadas, queima de diesel, cooldown de radio).
      // Clientes convidados enviam apenas no ato explicito de interagir via syncObjectsNow() — eliminando ping-pong entre clientes!
      if (this.isHost) {
        this.sendObjects();
      }
    }

    if (!this.isHost && this.game.zombies) {
      this.game.zombies.updateSpitProjectiles?.(dt, this.game.player, []);
      for (const z of this.game.zombies.zombies) {
        if (z.netTargetPos) {
          z.position.lerp(z.netTargetPos, Math.min(1, dt * 13.5));
        }
        if (Number.isFinite(z.netTargetYaw)) {
          let yd = z.netTargetYaw - z.yaw;
          while (yd > Math.PI) yd -= Math.PI * 2;
          while (yd < -Math.PI) yd += Math.PI * 2;
          z.yaw += yd * Math.min(1, dt * 14);
          z.rig.root.rotation.y = z.yaw;
        }
        this.game.zombies.animateZombieRig(
          z,
          dt,
          z.state === 'CHASE' || z.state === 'INVESTIGATE' ? z.cfg.speed * 0.65 : 0,
          z.position.distanceTo(this.game.player.position)
        );
      }
    }
  }

  applyWorld(world) {
    if (!this.game.zombies || !Array.isArray(world.zombies)) return;
    const env = this.game.environment;
    const prevPhase = env.phase;
    const prevWave = this.game.zombies.waveNumber || 0;

    env.phase = world.phase;
    env.phaseElapsed = Math.max(0, world.elapsed);
    env.dayNumber = world.day || 1;
    if (Number.isFinite(world.nightsCompleted)) env.nightsCompleted = world.nightsCompleted;
    if (Number.isFinite(world.totalSurvived)) env.totalSurvivedSeconds = world.totalSurvived;
    if (Number.isFinite(world.eventTimer)) env.eventTimer = world.eventTimer;

    if (world.tornado && env.applyTornadoSyncState) {
      const wasTouchdown = env.tornado?.phase === 'TOUCHDOWN';
      env.applyTornadoSyncState(world.tornado);
      if (!wasTouchdown && env.tornado?.phase === 'TOUCHDOWN') {
        this.game.audio?.sound?.('tornado_siren');
        this.game.ui?.showWaveBanner?.('🌪 TORNADO CATEGORIA F4 NO SOLO!', 6400);
      }
    }

    if (world.event !== undefined && env.activeEvent !== world.event) {
      env.activeEvent = world.event;
      this.game.cabin.blackoutActive = world.event === 'BLACKOUT';
      if (world.event === 'STORM') {
        this.game.ui?.showWaveBanner?.('⚡ TEMPESTADE ELÉTRICA NA MATA', 4400);
      } else if (world.event === 'HEAVY_RAIN') {
        this.game.ui?.showWaveBanner?.('🌧 CHUVA TORRENCIAL — PASSOS E VISÃO ABAFADOS', 4400);
      } else if (world.event === 'BLOOD_MOON') {
        this.game.ui?.showWaveBanner?.('🩸 LUA DE SANGUE — INFECTADOS FURIOSOS', 4800);
      } else if (world.event === 'BLACKOUT') {
        this.game.ui?.showWaveBanner?.('⚠ APAGÃO NA CABANA — LIGUE O GERADOR!', 4400);
      } else if (world.event === 'TORNADO') {
        this.game.ui?.showWaveBanner?.('🌪 TORNADO CATEGORIA F4 — ABRIGUE-SE NA CABANA OU PORÃO!', 6000);
      }
    }

    if ((world.wave || 0) > prevWave) {
      this.game.zombies.waveNumber = world.wave;
      this.game.audio?.sound?.('wave_horn');
      this.game.ui?.showWaveBanner?.(`${this.game.ui.t('notifyWaveIncoming')} — ONDA ${world.wave}`, 4600);
    } else {
      this.game.zombies.waveNumber = world.wave || 0;
    }

    if (prevPhase === 'NIGHT' && world.phase === 'DAY') {
      this.game.audio?.sound?.('dawn_chime');
    }

    const ids = new Set();
    for (const data of world.zombies) {
      if (
        !ZOMBIE_CLASSES[data.cls] ||
        !Number.isSafeInteger(data.id) ||
        ![data.x, data.y, data.z, data.yaw, data.hp].every(Number.isFinite)
      ) {
        continue;
      }
      ids.add(data.id);
      let z = this.game.zombies.zombies.find((item) => item.id === data.id);
      const freshlySpawned = !z;
      if (!z) {
        z = this.game.zombies.spawnZombie(data.cls, new THREE.Vector3(data.x, data.y, data.z), {
          networkId: data.id
        });
      }
      if (!z) continue;
      if (!z.netTargetPos) z.netTargetPos = new THREE.Vector3(data.x, data.y, data.z);
      else z.netTargetPos.set(data.x, data.y, data.z);
      z.netTargetYaw = data.yaw;

      if (freshlySpawned || z.position.distanceTo(z.netTargetPos) > 3.8) {
        z.position.set(data.x, data.y, data.z);
        z.yaw = data.yaw;
        z.rig.root.rotation.y = data.yaw;
      }
      z.hp = data.hp;
      if (Number.isFinite(data.maxHp)) z.maxHp = data.maxHp;
      z.state = data.state;
      if (data.fc) z.forcedCrawler = true;
      if (data.ld && typeof data.ld === 'object') {
        if (Number.isFinite(data.ld.leftLeg)) z.legDamage.leftLeg = data.ld.leftLeg;
        if (Number.isFinite(data.ld.rightLeg)) z.legDamage.rightLeg = data.ld.rightLeg;
      }
      if (data.sv && typeof data.sv === 'object') {
        for (const k of ['leftLeg', 'rightLeg', 'leftArm', 'rightArm']) {
          if (data.sv[k] && !z.severedLive[k]) this.game.zombies.severLiveLimb(z, k);
        }
      }
    }

    for (const z of [...this.game.zombies.zombies]) {
      if (!ids.has(z.id)) {
        this.game.zombies.killZombie(z, { isHeadshot: false, knockDir: new THREE.Vector3(0, 0, 1) });
      }
    }
  }

  sendHit(id, amount, opts = {}) {
    if (this.connected) {
      this.socket.emit('game:hit', {
        id,
        amount,
        zone: opts.hitZone || 'body',
        axe: !!opts.canSever,
        kx: opts.knockDir ? opts.knockDir.x : 0,
        kz: opts.knockDir ? opts.knockDir.z : 0
      });
    }
  }

  claim(id, callback) {
    if (!this.connected || this.pendingClaims.has(id)) return callback(false);
    this.pendingClaims.add(id);
    this.socket.timeout(5000).emit('game:claim', { id }, (err, res) => {
      this.pendingClaims.delete(id);
      callback(!err && !!res?.ok);
    });
  }

  removeClaim(id) {
    if (!this.active || !this.game.loot) return;
    if (id.startsWith('loot_')) {
      const pickup = this.game.loot.pickups.find((p) => p.uid === id);
      if (pickup) this.game.loot.removePickup(pickup);
    } else if (id.startsWith('container_')) {
      const container = this.game.loot.containers.find((c) => c.id === id.slice(10));
      if (container) this.game.loot.openContainer(container);
    }
  }

  syncObjectsNow() {
    if (!this.active || !this.connected) return;
    this.sendObjects(true);
  }

  buildLocalObjectPayload(type, index) {
    const cabin = this.game.cabin;
    if (!cabin) return null;
    if (type === 'door' || type === 'window' || type === 'barricade' || type === 'lamp') {
      const list =
        type === 'door'
          ? cabin.doors
          : type === 'window'
            ? cabin.windows
            : type === 'barricade'
              ? cabin.barricades
              : cabin.lamps;
      const o = list?.[index];
      if (!o) return null;
      return {
        type,
        index,
        open: !!o.isOpen,
        locked: !!o.isLocked,
        lockHp: type === 'door' ? Math.round(o.lockHp ?? 650) : 0,
        on: type === 'lamp' ? !!o.isOn : false,
        wired: type === 'barricade' ? !!o.hasBarbedWire : false,
        hp: type === 'barricade' ? o.planks.map((p) => Math.round(p.hp)) : []
      };
    }
    if (type === 'generator' && cabin.generator) {
      return {
        type: 'generator',
        index: 0,
        running: !!cabin.generator.isRunning,
        fuel: Math.round(cabin.generator.fuel || 0)
      };
    }
    if (type === 'radio' && cabin.radio) {
      return {
        type: 'radio',
        index: 0,
        cooldown: Math.ceil(cabin.radio.cooldown || 0),
        dropsCalled: cabin.radio.dropsCalled || 0
      };
    }
    if (type === 'npc' && cabin.survivorNpc) {
      return {
        type: 'npc',
        index: 0,
        lastGiftDay: cabin.survivorNpc.lastGiftDay || 0,
        tradesDone: cabin.survivorNpc.tradesDone || 0,
        bookSpawned: Boolean(cabin.survivorNpc.bookSpawned)
      };
    }
    return null;
  }

  seedObjectSignatures() {
    const cabin = this.game.cabin;
    if (!cabin) return;
    for (const [type, list] of [
      ['door', cabin.doors],
      ['window', cabin.windows],
      ['barricade', cabin.barricades],
      ['lamp', cabin.lamps]
    ]) {
      (list || []).forEach((_o, index) => {
        const p = this.buildLocalObjectPayload(type, index);
        if (p) this.objects.set(`${type}:${index}`, JSON.stringify(p));
      });
    }
    for (const singletonType of ['generator', 'radio', 'npc']) {
      const p = this.buildLocalObjectPayload(singletonType, 0);
      if (p) this.objects.set(`${singletonType}:0`, JSON.stringify(p));
    }
  }

  emitCanonicalObjectIfChanged(type, index, isExplicitPlayerAction = false) {
    if (type === 'window' && this.pendingWindows.has(index)) return;
    const payload = this.buildLocalObjectPayload(type, index);
    if (!payload) return;
    const key = `${type}:${index}`;
    const str = JSON.stringify(payload);
    if (this.objects.has(key) && this.objects.get(key) !== str) {
      this.objects.set(key, str);
      if (isExplicitPlayerAction) {
        this.pendingObjectAcks.add(key);
      }
      this.socket.emit('game:object', payload, (res) => {
        this.pendingObjectAcks.delete(key);
        if (res?.ok && Number.isFinite(res.rev)) {
          const prevRev = this.objectRevs.get(key) || 0;
          if (res.rev > prevRev) this.objectRevs.set(key, res.rev);
        }
      });
    } else if (!this.objects.has(key)) {
      this.objects.set(key, str);
    }
  }

  sendObjects(isExplicitPlayerAction = false) {
    const cabin = this.game.cabin;
    if (!cabin) return;

    for (const [type, list] of [
      ['door', cabin.doors],
      ['window', cabin.windows],
      ['barricade', cabin.barricades],
      ['lamp', cabin.lamps]
    ]) {
      (list || []).forEach((_o, index) => {
        this.emitCanonicalObjectIfChanged(type, index, isExplicitPlayerAction);
      });
    }

    if (cabin.generator) this.emitCanonicalObjectIfChanged('generator', 0, isExplicitPlayerAction);
    if (cabin.radio) this.emitCanonicalObjectIfChanged('radio', 0, isExplicitPlayerAction);
    if (cabin.survivorNpc) this.emitCanonicalObjectIfChanged('npc', 0, isExplicitPlayerAction);
  }

  applyObject(data) {
    if (!this.active || !this.game.cabin || !data) return;
    const cabin = this.game.cabin;
    const key = `${data.type}:${data.index}`;

    // Ignora pacotes obsoletos fora de ordem ou anteriores a uma acao local ainda aguardando ACK do servidor
    if (Number.isFinite(data.rev)) {
      const knownRev = this.objectRevs.get(key) || 0;
      if (data.rev <= knownRev) return;
      if (this.pendingObjectAcks.has(key)) return;
      this.objectRevs.set(key, data.rev);
    }

    if (data.type === 'generator' && cabin.generator) {
      const wasRunning = cabin.generator.isRunning;
      cabin.generator.isRunning = !!data.running;
      cabin.generator.fuel = Number.isFinite(data.fuel) ? data.fuel : cabin.generator.fuel;
      if (!wasRunning && cabin.generator.isRunning) {
        this.game.audio?.sound?.('generator', cabin.generator.worldPos);
      }
      const canon = this.buildLocalObjectPayload('generator', 0);
      if (canon) this.objects.set('generator:0', JSON.stringify(canon));
      return;
    }

    if (data.type === 'radio' && cabin.radio) {
      if (Number.isFinite(data.cooldown)) cabin.radio.cooldown = data.cooldown;
      if (Number.isFinite(data.dropsCalled)) cabin.radio.dropsCalled = data.dropsCalled;
      const canon = this.buildLocalObjectPayload('radio', 0);
      if (canon) this.objects.set('radio:0', JSON.stringify(canon));
      return;
    }

    if (data.type === 'npc' && cabin.survivorNpc) {
      if (Number.isFinite(data.lastGiftDay)) cabin.survivorNpc.lastGiftDay = data.lastGiftDay;
      if (Number.isFinite(data.tradesDone)) cabin.survivorNpc.tradesDone = data.tradesDone;
      if (data.bookSpawned && !cabin.eliasBookObj) {
        cabin.spawnEliasTornBook?.();
        this.game.ui?.showToast?.(
          '📖 Sargento Elias deixou um Caderno de Páginas Rasgadas ao lado dele no sótão!',
          4200
        );
      }
      const canon = this.buildLocalObjectPayload('npc', 0);
      if (canon) this.objects.set('npc:0', JSON.stringify(canon));
      return;
    }

    if (data.type === 'lamp') {
      const lamp = cabin.lamps?.[data.index];
      if (!lamp) return;
      if (lamp.isOn !== Boolean(data.on)) {
        lamp.isOn = Boolean(data.on);
        if (lamp.rocker) lamp.rocker.rotation.x = lamp.isOn ? -0.25 : 0.25;
        this.game.audio?.sound?.('switch', lamp.switchPosVec || null);
      }
      const canon = this.buildLocalObjectPayload('lamp', data.index);
      if (canon) this.objects.set(`lamp:${data.index}`, JSON.stringify(canon));
      return;
    }

    const list =
      data.type === 'door' ? cabin.doors : data.type === 'window' ? cabin.windows : cabin.barricades;
    const o = list?.[data.index];
    if (!o) return;
    if (data.type === 'door') {
      if (o.isOpen !== data.open) {
        this.game.audio?.sound?.('door', new THREE.Vector3(o.hingeX, 1.0, o.hingeZ));
      }
      o.isOpen = !!data.open;
      o.isLocked = !!data.locked;
      if (Number.isFinite(data.lockHp) && data.lockHp > 0) {
        o.lockHp = data.lockHp;
      }
      o.targetAngle = o.isOpen ? o.openAngle : o.closedAngle;
      o.bolt.position.x = o.isLocked ? o.width - 0.05 : o.width - 0.2;
      cabin.updateDoorCollider(o);
    } else if (data.type === 'window') {
      const prevOpen = o.isOpen;
      if (cabin.setWindowOpen(o, data.open).action === 'barricaded_blocked') {
        this.pendingWindows.set(data.index, data);
        return;
      }
      if (prevOpen !== o.isOpen) {
        this.game.audio?.sound?.('window', new THREE.Vector3(o.x, o.y, o.z));
      }
      this.pendingWindows.delete(data.index);
    } else {
      o.planks = (data.hp || []).map((hp) => ({ hp, maxHp: 100 }));
      o.hasBarbedWire = Boolean(data.wired && o.planks.length > 0);
      cabin.syncBarricadeVisuals(o);
      for (const pending of [...this.pendingWindows.values()]) this.applyObject(pending);
    }
    const canon = this.buildLocalObjectPayload(data.type, data.index);
    if (canon) this.objects.set(key, JSON.stringify(canon));
  }
}
