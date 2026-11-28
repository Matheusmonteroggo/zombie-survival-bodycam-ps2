import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// Rigid bodies + articulacoes no mesmo rig visual. Todos os limites e recursos sao por sessao.
export class RagdollSystem {
  constructor(collision) {
    this.collision = collision;
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0), allowSleep: true });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 10;
    this.world.defaultContactMaterial.friction = 0.65;
    this.world.defaultContactMaterial.restitution = 0.08;
    this.active = [];
  }

  // Colisores locais evitam duplicar toda a floresta para cada cadaver.
  staticBox(rag, x, y, z, sx, sy, sz, angle = 0) {
    if (sx <= 0 || sy <= 0 || sz <= 0) return;
    const body = new CANNON.Body({ mass: 0, collisionFilterGroup: 2, collisionFilterMask: 1 });
    body.addShape(new CANNON.Box(new CANNON.Vec3(sx / 2, sy / 2, sz / 2)));
    body.position.set(x, y, z);
    if (angle) body.quaternion.setFromEuler(angle, 0, 0);
    this.world.addBody(body); rag.statics.push(body);
  }

  addEnvironment(rag, origin) {
    const c = this.collision;
    // Cada ragdoll colide apenas com seu proprio conjunto de superficie local.
    // Apos a criacao, o grupo de colisao individual e atribuido abaixo.
    const near = (x, z) => Math.hypot(x - origin.x, z - origin.z) < 11;
    for (const b of c.boxes || []) {
      if (b.active === false || !near((b.minX+b.maxX)/2, (b.minZ+b.maxZ)/2)) continue;
      this.staticBox(rag, (b.minX+b.maxX)/2, (b.minY+b.maxY)/2, (b.minZ+b.maxZ)/2, b.maxX-b.minX, b.maxY-b.minY, b.maxZ-b.minZ);
    }
    // Troncos do mundo usam cilindros no controlador; aproximamos por caixas na fisica.
    for (const tree of c.cylinders || []) {
      if (tree.active === false || !near(tree.x, tree.z)) continue;
      this.staticBox(rag, tree.x, (tree.minY + tree.maxY) / 2, tree.z,
        tree.r * 1.4, tree.maxY - tree.minY, tree.r * 1.4);
    }
    for (const f of c.floors || []) {
      const addFloor = (x1,x2,z1,z2) => this.staticBox(rag, (x1+x2)/2, f.y-0.06, (z1+z2)/2, x2-x1, 0.12, z2-z1);
      if (!near(Math.max(f.minX, Math.min(origin.x, f.maxX)), Math.max(f.minZ, Math.min(origin.z, f.maxZ)))) continue;
      if (!f.hole) addFloor(f.minX,f.maxX,f.minZ,f.maxZ);
      else { const h=f.hole; addFloor(f.minX,h.minX,f.minZ,f.maxZ); addFloor(h.maxX,f.maxX,f.minZ,f.maxZ); addFloor(h.minX,h.maxX,f.minZ,h.minZ); addFloor(h.minX,h.maxX,h.maxZ,f.maxZ); }
    }
    for (const r of c.ramps || []) {
      const x=(r.minX+r.maxX)/2, z=(r.minZ+r.maxZ)/2;
      if (!near(x,z)) continue;
      const length=r.maxZ-r.minZ, slope=(r.yAtMaxZ-r.yAtMinZ)/length, angle=-Math.atan(slope);
      this.staticBox(rag,x,(r.yAtMinZ+r.yAtMaxZ)/2-0.07,z,r.maxX-r.minX,0.14,Math.hypot(length,r.yAtMaxZ-r.yAtMinZ),angle);
    }
    const bounds = c.cabinBounds;
    const outside = !bounds || origin.x < bounds.minX || origin.x > bounds.maxX || origin.z < bounds.minZ || origin.z > bounds.maxZ;
    if (outside || !(c.floors || []).length) {
      // Amostras de terreno independentes, sem uma plataforma infinita sobre o porao.
      const tile = 2;
      const ix = Math.floor(origin.x / tile), iz = Math.floor(origin.z / tile);
      for (let dx=-3; dx<=3; dx++) for (let dz=-3; dz<=3; dz++) {
        const x=(ix+dx+.5)*tile, z=(iz+dz+.5)*tile;
        if (bounds && x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) continue;
        const y = c.terrainHeightFn ? c.terrainHeightFn(x,z) : c.getSupportHeight(x,z,origin.y);
        this.staticBox(rag,x,y-.1,z,tile,.2,tile);
      }
    }
  }

  create(corpse, zombie, impulse) {
    const rig = corpse.rig, brute = zombie.classKey === 'BRUTE', crawler = corpse.crawler;
    const chestH=brute ? .62 : .54, chestW=brute ? .56 : .40, chestD=brute ? .34 : .24;
    const head=brute ? .30 : .26, arm=brute ? .68 : .58, thick=brute ? .16 : .115, leg=.88, legW=brute ? .19 : .14;
    const rag = { nodes: [], joints: new Map(), statics: [], corpse };
    const make = (name, part, offset, half, mass) => {
      part.updateWorldMatrix(true, false);
      const pos=part.localToWorld(new THREE.Vector3(...offset));
      const q=part.getWorldQuaternion(new THREE.Quaternion());
      const scale=part.getWorldScale(new THREE.Vector3());
      const body = new CANNON.Body({ mass, linearDamping:.25, angularDamping:.45, allowSleep:true, sleepSpeedLimit:.15, sleepTimeLimit:1.5, collisionFilterGroup:1, collisionFilterMask:2 });
      body.addShape(new CANNON.Box(new CANNON.Vec3(half[0]*scale.x,half[1]*scale.y,half[2]*scale.z)));
      body.position.set(pos.x,pos.y,pos.z); body.quaternion.set(q.x,q.y,q.z,q.w);
      body.velocity.set(impulse.x, Math.max(0, impulse.y || 0), impulse.z);
      this.world.addBody(body);
      const node={name,part,body,offset:new THREE.Vector3(...offset),scale}; rag.nodes.push(node); return node;
    };
    const torso=make('body',rig.torsoPivot,[0,chestH*.42,0],[chestW*.43,chestH*.46,chestD*.55],8);
    torso.body.applyImpulse(new CANNON.Vec3(impulse.x * 7, 0, impulse.z * 7), new CANNON.Vec3(0, chestH * .35, 0));
    torso.body.angularVelocity.x += impulse.z * 1.2;
    torso.body.angularVelocity.z -= impulse.x * 1.2;
    const hd=make('head',rig.headPivot,[0,head*.52,0],[head*.48,head*.55,head*.46],1.5);
    const la=make('leftArm',rig.leftArmPivot,[0,-arm*.24,0],[thick*.55,arm*.24,thick*.52],1.7);
    const ra=make('rightArm',rig.rightArmPivot,[0,-arm*.24,0],[thick*.55,arm*.24,thick*.52],1.7);
    const le=make('leftElbow',rig.elbows[0],[0,-arm*.235,0],[thick*.46,arm*.235,thick*.43],1.0);
    const re=make('rightElbow',rig.elbows[1],[0,-arm*.235,0],[thick*.46,arm*.235,thick*.43],1.0);
    const ll=make('leftLeg',rig.leftLegPivot,crawler?[0,0,-.1]:[0,-leg*.25,0],crawler?[.07,.07,.14]:[legW*.55,leg*.25,legW*.52],3);
    const rl=make('rightLeg',rig.rightLegPivot,crawler?[0,0,-.1]:[0,-leg*.25,0],crawler?[.07,.07,.14]:[legW*.55,leg*.25,legW*.52],3);
    const joint = (parent, child) => {
      const anchor = child.part.getWorldPosition(new THREE.Vector3());
      const worldPoint = new CANNON.Vec3(anchor.x,anchor.y,anchor.z);
      const a=parent.body.pointToLocalFrame(worldPoint), b=child.body.pointToLocalFrame(worldPoint);
      const constraint = new CANNON.PointToPointConstraint(parent.body,a,child.body,b,1e6);
      constraint.collideConnected = false;
      this.world.addConstraint(constraint);
      rag.joints.set(child.part,{parent,child,constraint,a,b,broken:false});
    };
    joint(torso,hd); joint(torso,la); joint(torso,ra); joint(la,le); joint(ra,re); joint(torso,ll); joint(torso,rl);
    if (!crawler) {
      const lk=make('leftKnee',rig.knees[0],[0,-leg*.235,0],[legW*.48,leg*.235,legW*.60],2);
      const rk=make('rightKnee',rig.knees[1],[0,-leg*.235,0],[legW*.48,leg*.235,legW*.60],2);
      joint(ll,lk); joint(rl,rk);
    }
    this.addEnvironment(rag, zombie.position);
    // Grupos exclusivos ate 8 ragdolls: cada um colide com seus proprios solidos sem duplicacao cruzada.
    const slot = Array.from({length:8},(_,i)=>i).find(i=>!this.active.some(r=>r.slot===i));
    rag.slot = slot ?? 0;
    const dynamicGroup = 1 << (rag.slot * 2), staticGroup = 1 << (rag.slot * 2 + 1);
    for (const n of rag.nodes) { n.body.collisionFilterGroup=dynamicGroup; n.body.collisionFilterMask=staticGroup; }
    for (const b of rag.statics) { b.collisionFilterGroup=staticGroup; b.collisionFilterMask=dynamicGroup; }
    this.active.push(rag);
    return rag;
  }

  breakJoint(rag, part, direction) {
    const j=rag?.joints.get(part); if (!j || j.broken) return;
    this.world.removeConstraint(j.constraint); j.broken=true;
    j.child.body.velocity.x += direction.x * 1.5; j.child.body.velocity.y += 1; j.child.body.velocity.z += direction.z * 1.5;
    j.child.body.wakeUp();
  }

  restoreJoint(rag, part) {
    const j=rag?.joints.get(part); if (!j || !j.broken) return;
    const a=j.parent.body.pointToWorldFrame(j.a), b=j.child.body.pointToWorldFrame(j.b);
    const shift=a.vsub(b);
    // Reposiciona tambem antebraco/perna inferior, para nao esticar a outra articulacao.
    for (const node of rag.nodes) {
      let current=node.part;
      while (current && current !== part) current=current.parent;
      if (current === part) { node.body.position.vadd(shift,node.body.position); node.body.velocity.setZero(); node.body.angularVelocity.setZero(); node.body.wakeUp(); }
    }
    this.world.addConstraint(j.constraint); j.broken=false;
  }

  step(dt) {
    if (!this.active.length) return;
    this.world.step(1/60, Math.min(dt, .05), 3);
    for (const rag of this.active) {
      // Em ordem de hierarquia: pais antes dos filhos, converte fisica global em transformacao local.
      const ordered = [...rag.nodes].sort((a,b) => depth(a.part)-depth(b.part));
      for (const node of ordered) {
        const {part,body,offset,scale}=node;
        const q=new THREE.Quaternion(body.quaternion.x,body.quaternion.y,body.quaternion.z,body.quaternion.w);
        const origin=new THREE.Vector3(body.position.x,body.position.y,body.position.z).sub(offset.clone().multiply(scale).applyQuaternion(q));
        if (part.parent) {
          part.parent.updateWorldMatrix(true,false);
          part.position.copy(part.parent.worldToLocal(origin));
          const parentQ=part.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
          part.quaternion.copy(parentQ.multiply(q));
        }
        part.updateWorldMatrix(true,false);
      }
    }
  }

  remove(rag) {
    if (!rag) return;
    for (const j of rag.joints.values()) if (!j.broken) this.world.removeConstraint(j.constraint);
    for (const node of rag.nodes) this.world.removeBody(node.body);
    for (const body of rag.statics) this.world.removeBody(body);
    const i=this.active.indexOf(rag); if(i>=0) this.active.splice(i,1);
  }
  dispose() { for (const rag of [...this.active]) this.remove(rag); }
}

function depth(object) { let n=0; while (object.parent) { n++; object=object.parent; } return n; }
