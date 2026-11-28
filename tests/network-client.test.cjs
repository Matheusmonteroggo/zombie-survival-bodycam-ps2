const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const http = require('node:http');
const { JSDOM } = require('jsdom');
const { Server } = require('socket.io');
const { io: client } = require('socket.io-client');
const { installRooms } = require('../server/rooms');

const until = async (condition, label) => {
  const deadline = Date.now() + 3000;
  while (!condition()) { if (Date.now() > deadline) throw new Error(`Timeout: ${label}`); await new Promise(r => setTimeout(r, 10)); }
};

test('browser network controller joins a room and replicates real zombie hits', async t => {
  const THREE = await import('three');
  const httpServer = http.createServer(); const io = new Server(httpServer); installRooms(io);
  await new Promise(r => httpServer.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
  const nets = [];
  t.after(async () => { for (const n of nets) { n.socket?.close(); n.dom.window.close(); } await new Promise(r => io.close(r)); });
  async function makeClient() {
    const dom = new JSDOM(fs.readFileSync('public/index.html', 'utf8'), { url });
    dom.window.HTMLCanvasElement.prototype.getContext = () => ({ createImageData: (w,h) => ({ data: new Uint8Array(w*h*4) }), putImageData() {} });
    dom.window.io = () => client(url, { forceNew: true, reconnection: false });
    const ctx = vm.createContext({ window: dom.window, document: dom.window.document, console, Math, Uint8Array, Float32Array, Int32Array });
    const modules = new Map();
    const threeModule = new vm.SyntheticModule(Object.keys(THREE), function () { for (const k of Object.keys(THREE)) this.setExport(k, THREE[k]); }, { context: ctx });
    const getModule = filename => { if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename,'utf8'), { context:ctx, identifier:filename })); return modules.get(filename); };
    const entry = getModule(path.resolve('public/js/network.js'));
    await entry.link((specifier, parent) => specifier === 'three' ? threeModule : getModule(path.resolve(path.dirname(parent.identifier), specifier.split('?')[0])));
    await entry.evaluate();
    const Z = getModule(path.resolve('public/js/zombies.js')).namespace.ZombieManager;
    const scene = new THREE.Scene();
    const collision = { boxes:[], getSupportHeight:()=>0, resolveHorizontal(){} };
    const cabin = { doors:[], windows:[], barricades:[], getCabinEntryPoints:()=>[], getDistanceFromCabin:()=>0, syncBarricadeVisuals(){}, setWindowOpen(){} };
    const environment = { phase:'NIGHT', phaseElapsed:1, dayNumber:1, skipToNight(){ this.phase='NIGHT'; } };
    const zombies = new Z(scene, collision, cabin, environment, { fabricDirty:null }, { gore:true });
    const player = { position:new THREE.Vector3(), yaw:0, isDead:false, isCrouching:false, isBleeding:false, flashlightOn:false, currentHeight:1.7, takeDamage(){} };
    const game = { scene, cabin, environment, zombies, player, state:'PLAYING',
      loot: { pickups:[], containers:[], removePickup(){}, openContainer(){} },
      combat: { woundNearestPart(){} },
      ui: { hideAllModals(){}, showToast(){}, showMainMenu(){} }, quitToMenu(){} };
    const net = new entry.namespace.NetworkManager(game); net.dom = dom; nets.push(net);
    return { net, game };
  }
  const host = await makeClient(), guest = await makeClient();
  host.net.join('room:create'); await until(() => host.net.room, 'host create');
  guest.net.el.code.value = host.net.room.code; guest.net.join('room:join'); await until(() => guest.net.room && host.net.room.players.length === 2, 'guest join');
  host.net.el.ready.click(); guest.net.el.ready.click();
  await until(() => host.net.room.players.every(p => p.ready), 'ready');
  host.net.el.start.click(); await until(() => host.net.room.phase === 'playing' && guest.net.room.phase === 'playing', 'game start');
  host.net.active = guest.net.active = true;
  guest.game.zombies.remoteDamageHandler = (id, amount, opts) => guest.net.sendHit(id, amount, opts);
  let killed = false;
  host.game.zombies.onZombieKilled = (z, info) => { killed = true; host.net.socket.emit('game:death', { id:z.id, zone:info.hitZone, axe:info.canSever }); };
  const z = host.game.zombies.spawnZombie('WALKER', new THREE.Vector3(0,0,4));
  host.net.update(.2);
  await until(() => guest.game.zombies.zombies.length === 1, 'zombie snapshot');
  assert.equal(guest.game.zombies.zombies[0].id, z.id);
  guest.game.zombies.damageZombie(z.id, 90, { hitZone:'leftLeg', canSever:true });
  await until(() => killed, 'host damage');
  await until(() => guest.game.zombies.zombies.length === 0, 'death event');
});
