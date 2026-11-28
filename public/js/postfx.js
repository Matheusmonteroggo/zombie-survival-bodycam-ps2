import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Um passe leve, aplicado antes da conversao de cores do renderer.
const BodycamShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, damage: { value: 0 } },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float damage;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r2 = dot(p, p);
      vec2 uv = 0.5 + p * (1.0 + 0.045 * r2) * 0.5;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { gl_FragColor = vec4(0.,0.,0.,1.); return; }
      float shift = 0.0012 * r2 + damage * 0.0015;
      vec3 color;
      color.r = texture2D(tDiffuse, uv + vec2(shift, 0.)).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - vec2(shift, 0.)).b;
      float grain = hash(floor(gl_FragCoord.xy) + floor(time * 16.0)) - 0.5;
      color += grain * (0.025 + damage * 0.02);
      color *= 1.0 - 0.22 * smoothstep(0.25, 1.45, r2);
      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }`
};

export class BodycamPostFX {
  constructor(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(1);
    this.composer.addPass(new RenderPass(scene, camera));
    this.effect = new ShaderPass(BodycamShader);
    this.composer.addPass(this.effect);
    this.composer.addPass(new OutputPass());
  }
  setSize(width, height) { this.composer.setSize(width, height); }
  render(dt, damage = 0) {
    this.effect.uniforms.time.value += dt;
    this.effect.uniforms.damage.value = damage;
    this.composer.render(dt);
  }
  dispose() {
    this.composer.passes.forEach(pass => { if (pass.dispose) pass.dispose(); });
    this.composer.dispose();
  }
}
