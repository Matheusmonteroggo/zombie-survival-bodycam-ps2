const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('BODYCAM composer creates, resizes, updates uniforms and disposes', async () => {
  const THREE = await import('three');
  const ctx = vm.createContext({});
  const modules = new Map();
  const module = new vm.SourceTextModule(fs.readFileSync('public/js/postfx.js', 'utf8'), { context: ctx });
  await module.link(async specifier => {
    if (!modules.has(specifier)) {
      const namespace = await import(specifier);
      modules.set(specifier, new vm.SyntheticModule(Object.keys(namespace), function () {
        for (const key of Object.keys(namespace)) this.setExport(key, namespace[key]);
      }, { context: ctx }));
    }
    return modules.get(specifier);
  });
  await module.evaluate();
  const renderer = { getPixelRatio: () => 1, getSize: vector => vector.set(640, 360) };
  const fx = new module.namespace.BodycamPostFX(renderer, new THREE.Scene(), new THREE.PerspectiveCamera());
  assert.equal(fx.composer.passes.length, 3);
  fx.setSize(320, 180);
  assert.equal(fx.composer.renderTarget1.width, 320);
  assert.equal(fx.composer.renderTarget1.height, 180);
  let renderDt;
  fx.composer.render = dt => { renderDt = dt; };
  fx.render(0.1, 0.4);
  assert.equal(renderDt, 0.1);
  assert.equal(fx.effect.uniforms.damage.value, 0.4);
  fx.dispose();
});
