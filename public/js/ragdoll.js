import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// Sistema de Ragdoll articulado com limites angulares anatomicos (ConeTwistConstraint),
// trava de encaixe articular (zero separacao acidental de cabeca/bracos/pernas)
// e impulsos localizados na zona exata do disparo/golpe.
export class RagdollSystem {
  constructor(collision) {
    this.collision = collision;
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -11.2, 0),
      allowSleep: true
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 14;
    this.world.defaultContactMaterial.friction = 0.72;
    this.world.defaultContactMaterial.restitution = 0.04;
    this.active = [];
  }

  // Colisores locais evitam duplicar toda a floresta para cada cadaver.
  staticBox(rag, x, y, z, sx, sy, sz, angle = 0, rotY = 0) {
    if (sx <= 0 || sy <= 0 || sz <= 0) return;
    const body = new CANNON.Body({
      mass: 0,
      collisionFilterGroup: 2,
      collisionFilterMask: 1
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(sx / 2, sy / 2, sz / 2)));
    body.position.set(x, y, z);
    if (angle || rotY) body.quaternion.setFromEuler(angle, rotY, 0, 'YXZ');
    this.world.addBody(body);
    rag.statics.push(body);
  }

  addEnvironment(rag, origin) {
    const c = this.collision;
    const near = (x, z) => Math.hypot(x - origin.x, z - origin.z) < 11;

    for (const b of c.boxes || []) {
      if (b.active === false || !near((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2)) continue;
      this.staticBox(
        rag,
        (b.minX + b.maxX) / 2,
        (b.minY + b.maxY) / 2,
        (b.minZ + b.maxZ) / 2,
        b.maxX - b.minX,
        b.maxY - b.minY,
        b.maxZ - b.minZ
      );
    }

    for (const o of c.obbs || []) {
      if (o.active === false || !near(o.cx, o.cz)) continue;
      this.staticBox(
        rag,
        o.cx,
        (o.minY + o.maxY) / 2,
        o.cz,
        o.hx * 2,
        o.maxY - o.minY,
        o.hz * 2,
        0,
        o.rotY || 0
      );
    }

    for (const tree of c.cylinders || []) {
      if (tree.active === false || !near(tree.x, tree.z)) continue;
      this.staticBox(
        rag,
        tree.x,
        (tree.minY + tree.maxY) / 2,
        tree.z,
        tree.r * 1.4,
        tree.maxY - tree.minY,
        tree.r * 1.4
      );
    }

    for (const f of c.floors || []) {
      const addFloor = (x1, x2, z1, z2) =>
        this.staticBox(rag, (x1 + x2) / 2, f.y - 0.06, (z1 + z2) / 2, x2 - x1, 0.12, z2 - z1);
      if (
        !near(
          Math.max(f.minX, Math.min(origin.x, f.maxX)),
          Math.max(f.minZ, Math.min(origin.z, f.maxZ))
        )
      ) {
        continue;
      }
      if (!f.hole) {
        addFloor(f.minX, f.maxX, f.minZ, f.maxZ);
      } else {
        const h = f.hole;
        addFloor(f.minX, h.minX, f.minZ, f.maxZ);
        addFloor(h.maxX, f.maxX, f.minZ, f.maxZ);
        addFloor(h.minX, h.maxX, f.minZ, h.minZ);
        addFloor(h.minX, h.maxX, h.maxZ, f.maxZ);
      }
    }

    for (const r of c.ramps || []) {
      const x = (r.minX + r.maxX) / 2;
      const z = (r.minZ + r.maxZ) / 2;
      if (!near(x, z)) continue;
      const length = r.maxZ - r.minZ;
      const slope = (r.yAtMaxZ - r.yAtMinZ) / length;
      const angle = -Math.atan(slope);
      this.staticBox(
        rag,
        x,
        (r.yAtMinZ + r.yAtMaxZ) / 2 - 0.07,
        z,
        r.maxX - r.minX,
        0.14,
        Math.hypot(length, r.yAtMaxZ - r.yAtMinZ),
        angle
      );
    }

    const bounds = c.cabinBounds;
    const outside =
      !bounds ||
      origin.x < bounds.minX ||
      origin.x > bounds.maxX ||
      origin.z < bounds.minZ ||
      origin.z > bounds.maxZ;

    if (outside || !(c.floors || []).length) {
      const tile = 2;
      const ix = Math.floor(origin.x / tile);
      const iz = Math.floor(origin.z / tile);
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const x = (ix + dx + 0.5) * tile;
          const z = (iz + dz + 0.5) * tile;
          if (bounds && x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) {
            continue;
          }
          const y = c.terrainHeightFn ? c.terrainHeightFn(x, z) : c.getSupportHeight(x, z, origin.y);
          this.staticBox(rag, x, y - 0.1, z, tile, 0.2, tile);
        }
      }
    }
  }

  create(corpse, zombie, impulse, deathInfo = {}) {
    const rig = corpse.rig;
    const brute = zombie.classKey === 'BRUTE';
    const crawler = corpse.crawler;

    const chestH = brute ? 0.62 : 0.54;
    const chestW = brute ? 0.56 : 0.40;
    const chestD = brute ? 0.34 : 0.24;
    const head = brute ? 0.30 : 0.26;
    const arm = brute ? 0.68 : 0.58;
    const thick = brute ? 0.16 : 0.115;
    const leg = 0.88;
    const legW = brute ? 0.19 : 0.14;

    rig.root.updateWorldMatrix(true, true);

    const rag = { nodes: [], joints: new Map(), statics: [], corpse };

    const make = (name, part, offset, half, mass, damping = 0.48) => {
      part.updateWorldMatrix(true, false);
      const pos = part.localToWorld(new THREE.Vector3(...offset));
      const q = part.getWorldQuaternion(new THREE.Quaternion());
      const scale = part.getWorldScale(new THREE.Vector3());

      const body = new CANNON.Body({
        mass,
        linearDamping: 0.28,
        angularDamping: damping,
        allowSleep: true,
        sleepSpeedLimit: 0.16,
        sleepTimeLimit: 1.15,
        collisionFilterGroup: 1,
        collisionFilterMask: 2
      });
      body.addShape(
        new CANNON.Box(
          new CANNON.Vec3(
            Math.max(0.035, half[0] * scale.x),
            Math.max(0.035, half[1] * scale.y),
            Math.max(0.035, half[2] * scale.z)
          )
        )
      );
      body.position.set(pos.x, pos.y, pos.z);
      body.quaternion.set(q.x, q.y, q.z, q.w);
      body.velocity.set(impulse.x * 0.85, Math.max(0, impulse.y || 0), impulse.z * 0.85);
      this.world.addBody(body);

      // Posicao local de encaixe original para garantir ZERO separacao de membros intactos
      const bindLocalPos = part.position.clone();
      let hipInTorso = null;
      if (name === 'leftLeg' || name === 'rightLeg') {
        const worldAnchor = part.getWorldPosition(new THREE.Vector3());
        rig.torsoPivot.updateWorldMatrix(true, false);
        hipInTorso = rig.torsoPivot.worldToLocal(worldAnchor.clone());
      }

      const node = {
        name,
        part,
        body,
        offset: new THREE.Vector3(...offset),
        scale,
        bindLocalPos,
        hipInTorso
      };
      rag.nodes.push(node);
      return node;
    };

    const torso = make(
      'body',
      rig.torsoPivot,
      [0, chestH * 0.42, 0],
      [chestW * 0.42, chestH * 0.45, chestD * 0.52],
      9.5,
      0.52
    );
    const hd = make(
      'head',
      rig.headPivot,
      [0, head * 0.50, 0],
      [head * 0.44, head * 0.50, head * 0.44],
      1.6,
      0.58
    );
    const la = make(
      'leftArm',
      rig.leftArmPivot,
      [0, -arm * 0.24, 0],
      [thick * 0.52, arm * 0.23, thick * 0.50],
      1.6,
      0.52
    );
    const ra = make(
      'rightArm',
      rig.rightArmPivot,
      [0, -arm * 0.24, 0],
      [thick * 0.52, arm * 0.23, thick * 0.50],
      1.6,
      0.52
    );
    const le = make(
      'leftElbow',
      rig.elbows[0],
      [0, -arm * 0.235, 0],
      [thick * 0.44, arm * 0.22, thick * 0.42],
      1.0,
      0.55
    );
    const re = make(
      'rightElbow',
      rig.elbows[1],
      [0, -arm * 0.235, 0],
      [thick * 0.44, arm * 0.22, thick * 0.42],
      1.0,
      0.55
    );
    const ll = make(
      'leftLeg',
      rig.leftLegPivot,
      crawler ? [0, 0, -0.1] : [0, -leg * 0.25, 0],
      crawler ? [0.065, 0.065, 0.13] : [legW * 0.52, leg * 0.24, legW * 0.50],
      3.2,
      0.52
    );
    const rl = make(
      'rightLeg',
      rig.rightLegPivot,
      crawler ? [0, 0, -0.1] : [0, -leg * 0.25, 0],
      crawler ? [0.065, 0.065, 0.13] : [legW * 0.52, leg * 0.24, legW * 0.50],
      3.2,
      0.52
    );

    const joint = (parent, child, opts) => {
      const anchor = child.part.getWorldPosition(new THREE.Vector3());
      const worldPoint = new CANNON.Vec3(anchor.x, anchor.y, anchor.z);
      const a = parent.body.pointToLocalFrame(worldPoint);
      const b = child.body.pointToLocalFrame(worldPoint);

      const axisA = new CANNON.Vec3(...opts.axisA);
      axisA.normalize();
      const axisB = new CANNON.Vec3(...opts.axisB);
      axisB.normalize();

      const constraint = new CANNON.ConeTwistConstraint(parent.body, child.body, {
        pivotA: a,
        pivotB: b,
        axisA,
        axisB,
        angle: opts.angle,
        twistAngle: opts.twistAngle,
        maxForce: 1e6
      });
      constraint.collideConnected = false;
      this.world.addConstraint(constraint);
      rag.joints.set(child.part, { parent, child, constraint, a, b, broken: false });
    };

    // Articulacoes anatomicas com limites humanos reais (impede dobrar joelho/pescoco ao avesso!)
    joint(torso, hd, { axisA: [0, 1, 0.08], axisB: [0, 1, 0], angle: 0.50, twistAngle: 0.38 });
    joint(torso, la, { axisA: [-0.18, -0.58, 0.79], axisB: [0, -1, 0], angle: 1.02, twistAngle: 0.55 });
    joint(torso, ra, { axisA: [0.18, -0.58, 0.79], axisB: [0, -1, 0], angle: 1.02, twistAngle: 0.55 });
    joint(la, le, { axisA: [0, -0.74, 0.67], axisB: [0, -1, 0], angle: 0.68, twistAngle: 0.26 });
    joint(ra, re, { axisA: [0, -0.74, 0.67], axisB: [0, -1, 0], angle: 0.68, twistAngle: 0.26 });

    if (crawler) {
      joint(torso, ll, { axisA: [0, -0.35, -0.93], axisB: [0, 0, -1], angle: 0.45, twistAngle: 0.25 });
      joint(torso, rl, { axisA: [0, -0.35, -0.93], axisB: [0, 0, -1], angle: 0.45, twistAngle: 0.25 });
    } else {
      joint(torso, ll, { axisA: [-0.06, -0.92, 0.38], axisB: [0, -1, 0], angle: 0.74, twistAngle: 0.28 });
      joint(torso, rl, { axisA: [0.06, -0.92, 0.38], axisB: [0, -1, 0], angle: 0.74, twistAngle: 0.28 });

      const lk = make(
        'leftKnee',
        rig.knees[0],
        [0, -leg * 0.235, 0],
        [legW * 0.46, leg * 0.22, legW * 0.56],
        2.1,
        0.55
      );
      const rk = make(
        'rightKnee',
        rig.knees[1],
        [0, -leg * 0.235, 0],
        [legW * 0.46, leg * 0.22, legW * 0.56],
        2.1,
        0.55
      );
      joint(ll, lk, { axisA: [0, -0.80, -0.60], axisB: [0, -1, 0], angle: 0.65, twistAngle: 0.20 });
      joint(rl, rk, { axisA: [0, -0.80, -0.60], axisB: [0, -1, 0], angle: 0.65, twistAngle: 0.20 });

      // Relaxamento natural dos joelhos ao morrer para o corpo nunca travar em pe como manequim
      lk.body.applyImpulse(new CANNON.Vec3(0, 0.25, -0.85), new CANNON.Vec3(0, 0.12, 0));
      rk.body.applyImpulse(new CANNON.Vec3(0, 0.25, -0.85), new CANNON.Vec3(0, 0.12, 0));
    }

    // Impulso localizado realista dependendo de ONDE o tiro/golpe matou o zumbi!
    this.applyLocalizedDeathImpulse(rag, torso, hd, la, ra, ll, rl, impulse, deathInfo, chestH);

    this.addEnvironment(rag, zombie.position);

    // Grupos exclusivos ate 8 ragdolls ativos: membros nao-adjacentes colidem entre si e com o cenario
    const slot = Array.from({ length: 8 }, (_, i) => i).find(
      (i) => !this.active.some((r) => r.slot === i)
    );
    rag.slot = slot ?? 0;
    const dynamicGroup = 1 << (rag.slot * 2);
    const staticGroup = 1 << (rag.slot * 2 + 1);
    for (const n of rag.nodes) {
      n.body.collisionFilterGroup = dynamicGroup;
      n.body.collisionFilterMask = staticGroup | dynamicGroup;
    }
    for (const b of rag.statics) {
      b.collisionFilterGroup = staticGroup;
      b.collisionFilterMask = dynamicGroup;
    }

    this.active.push(rag);
    return rag;
  }

  applyLocalizedDeathImpulse(rag, torso, hd, la, ra, ll, rl, impulse, deathInfo, chestH) {
    const zone = deathInfo.hitZone || 'body';
    const ix = impulse.x || 0;
    const iz = impulse.z || 0;
    const mag = Math.hypot(ix, iz);

    // Pequeno desequilibrio natural mesmo quando morto sem knockback horizontal forte
    const dirX = mag > 0.02 ? ix : Math.sin(rag.corpse.root.rotation.y) * 0.35;
    const dirZ = mag > 0.02 ? iz : Math.cos(rag.corpse.root.rotation.y) * 0.35;

    if (zone === 'head') {
      // Tiro letal na cabeca chicoteia o cranio e o tronco superior para tras sem ejetar o corpo de lugar!
      hd.body.applyImpulse(new CANNON.Vec3(dirX * 3.2, 0.55, dirZ * 3.2), new CANNON.Vec3(0, 0.06, 0));
      torso.body.applyImpulse(
        new CANNON.Vec3(dirX * 4.4, 0.4, dirZ * 4.4),
        new CANNON.Vec3(0, chestH * 0.42, 0)
      );
      torso.body.angularVelocity.set(dirZ * 1.85, (Math.random() - 0.5) * 1.2, -dirX * 1.85);
    } else if (zone === 'leftLeg' || zone === 'rightLeg') {
      // Tiro letal na perna/pe varre aquela perna para tras e faz o tronco capotar para a frente!
      const legNode = zone === 'leftLeg' ? ll : rl;
      legNode.body.applyImpulse(new CANNON.Vec3(dirX * 4.2, 0.85, dirZ * 4.2), new CANNON.Vec3(0, -0.15, 0));
      torso.body.applyImpulse(
        new CANNON.Vec3(-dirX * 1.6, -0.4, -dirZ * 1.6),
        new CANNON.Vec3(0, chestH * 0.35, 0)
      );
      torso.body.angularVelocity.set(-dirZ * 2.0, zone === 'leftLeg' ? 1.0 : -1.0, dirX * 2.0);
    } else if (zone === 'leftArm' || zone === 'rightArm') {
      // Impacto no braco/ombro gira o tronco em torno do eixo vertical
      const armNode = zone === 'leftArm' ? la : ra;
      armNode.body.applyImpulse(new CANNON.Vec3(dirX * 3.0, 0.4, dirZ * 3.0), new CANNON.Vec3(0, -0.1, 0));
      torso.body.applyImpulse(
        new CANNON.Vec3(dirX * 4.2, 0.3, dirZ * 4.2),
        new CANNON.Vec3(zone === 'leftArm' ? -0.16 : 0.16, chestH * 0.35, 0)
      );
      torso.body.angularVelocity.y += (zone === 'leftArm' ? -1 : 1) * 2.6;
    } else {
      // Impacto central no torax/abdomen — tomba naturalmente sobre o proprio eixo
      torso.body.applyImpulse(
        new CANNON.Vec3(dirX * 5.2, 0.35, dirZ * 5.2),
        new CANNON.Vec3(0, chestH * 0.28, 0)
      );
      torso.body.angularVelocity.set(
        dirZ * 1.45,
        (Math.random() - 0.5) * 1.1,
        -dirX * 1.45
      );
    }
  }

  breakJoint(rag, part, direction) {
    const j = rag?.joints.get(part);
    if (!j || j.broken) return;
    this.world.removeConstraint(j.constraint);
    j.broken = true;
    j.child.body.velocity.x += direction.x * 2.4;
    j.child.body.velocity.y += 1.35;
    j.child.body.velocity.z += direction.z * 2.4;
    j.child.body.angularVelocity.set(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );
    j.child.body.wakeUp();
  }

  restoreJoint(rag, part) {
    const j = rag?.joints.get(part);
    if (!j || !j.broken) return;
    const a = j.parent.body.pointToWorldFrame(j.a);
    const b = j.child.body.pointToWorldFrame(j.b);
    const shift = a.vsub(b);
    for (const node of rag.nodes) {
      let current = node.part;
      while (current && current !== part) current = current.parent;
      if (current === part) {
        node.body.position.vadd(shift, node.body.position);
        node.body.velocity.setZero();
        node.body.angularVelocity.setZero();
        node.body.wakeUp();
      }
    }
    this.world.addConstraint(j.constraint);
    j.broken = false;
  }

  step(dt) {
    if (!this.active.length) return;
    this.world.step(1 / 60, Math.min(dt, 0.05), 3);

    const maxBodySpeed = 5.6;
    for (const rag of this.active) {
      for (const n of rag.nodes) {
        const v = n.body.velocity;
        const spd = Math.hypot(v.x, v.y, v.z);
        if (spd > maxBodySpeed) {
          const s = maxBodySpeed / spd;
          v.x *= s;
          v.y *= s;
          v.z *= s;
        }
      }
      const ordered = [...rag.nodes].sort((a, b) => depth(a.part) - depth(b.part));
      for (const node of ordered) {
        const { name, part, body, offset, scale, bindLocalPos, hipInTorso } = node;
        if (!part.parent) continue;

        const q = new THREE.Quaternion(
          body.quaternion.x,
          body.quaternion.y,
          body.quaternion.z,
          body.quaternion.w
        );
        part.parent.updateWorldMatrix(true, false);

        const jointInfo = rag.joints.get(part);
        const isAttached = jointInfo && !jointInfo.broken;

        if (!jointInfo) {
          // Raiz fisica (torsoPivot): recebe posicao + rotacao do corpo rigido principal
          const origin = new THREE.Vector3(body.position.x, body.position.y, body.position.z).sub(
            offset.clone().multiply(scale).applyQuaternion(q)
          );
          part.position.copy(part.parent.worldToLocal(origin));
        } else if (isAttached) {
          // Membro INTACTO: trava 100% no encaixe anatomico! Jamais solta cabeca/braco/perna sem desmembramento!
          if ((name === 'leftLeg' || name === 'rightLeg') && hipInTorso) {
            rag.corpse.rig.torsoPivot.updateWorldMatrix(true, false);
            const worldHip = rag.corpse.rig.torsoPivot.localToWorld(hipInTorso.clone());
            part.position.copy(part.parent.worldToLocal(worldHip));
          } else {
            part.position.copy(bindLocalPos);
          }
        } else {
          // Membro DESMEMBRADO (joint.broken === true): voa e rola fisicamente separado!
          const origin = new THREE.Vector3(body.position.x, body.position.y, body.position.z).sub(
            offset.clone().multiply(scale).applyQuaternion(q)
          );
          part.position.copy(part.parent.worldToLocal(origin));
        }

        const parentQ = part.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
        part.quaternion.copy(parentQ.multiply(q));
        part.updateWorldMatrix(true, false);
      }
    }
  }

  remove(rag) {
    if (!rag) return;
    for (const j of rag.joints.values()) {
      if (!j.broken) this.world.removeConstraint(j.constraint);
    }
    for (const node of rag.nodes) this.world.removeBody(node.body);
    for (const body of rag.statics) this.world.removeBody(body);
    const i = this.active.indexOf(rag);
    if (i >= 0) this.active.splice(i, 1);
  }

  dispose() {
    for (const rag of [...this.active]) this.remove(rag);
  }
}

function depth(object) {
  let n = 0;
  while (object.parent) {
    n++;
    object = object.parent;
  }
  return n;
}
