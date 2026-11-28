import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Pipeline optico BODYCAM AXON / MiniDV PS2 em passe unico (mantem 3 passes no EffectComposer):
// - Lente grande-angular fisheye esferica + mascara de carcaca optica nos cantos
// - Aberracao cromatica radial + dispersao dinamica em tiros/dano/trovao
// - Scanlines CMOS entrelaçadas + grao digital + compressao/glitch horizontal VHS/MPEG
// - Halacao (pseudo-bloom) nas altas luzes + auto-exposicao suave no escuro
// - Modo Visao Noturna Infravermelha (IR [N]) com fosforo verde e iluminacao noturna
// - Grading atmosferico para Lua de Sangue e Tempestade
const BodycamShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    damage: { value: 0 },
    glitch: { value: 0 },
    recoil: { value: 0 },
    nightVision: { value: 0 },
    autoExposure: { value: 1.0 },
    bloodMoon: { value: 0 },
    lowHealth: { value: 0 },
    scopeMode: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float damage;
    uniform float glitch;
    uniform float recoil;
    uniform float nightVision;
    uniform float autoExposure;
    uniform float bloodMoon;
    uniform float lowHealth;
    uniform float scopeMode;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      // Pulso cardiaco sutil quando com pouca vida
      float heartPulse = lowHealth * (0.014 * max(0.0, sin(time * 8.5)));
      vec2 p = (vUv * 2.0 - 1.0) * (1.0 - heartPulse);

      // Correcao leve de aspecto para curvatura esferica natural de action-cam / bodycam
      vec2 pa = vec2(p.x * 1.06, p.y);
      float r2 = dot(pa, pa);
      float r4 = r2 * r2;

      // Distorcao de barril grande-angular (achata suavemente para lente optica retilinea na luneta do rifle)
      float k1 = (0.092 + recoil * 0.035) * (1.0 - scopeMode * 0.85);
      float k2 = 0.028 * (1.0 - scopeMode * 0.85);
      float lensScale = mix(0.482, 0.498, scopeMode);
      vec2 uv = 0.5 + p * (1.0 + k1 * r2 + k2 * r4) * lensScale;

      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      // Glitch horizontal digital / perda de tracking em impacto, disparo pesado ou apagao
      float glitchAmt = clamp(glitch + damage * 0.65, 0.0, 1.2);
      float bandY = floor(uv.y * 42.0);
      float bandSeed = hash(vec2(bandY, floor(time * 22.0)));
      float tearMask = step(0.965 - glitchAmt * 0.16, bandSeed) * step(0.02, glitchAmt + 0.025);
      float tearShift = (hash(vec2(bandY * 3.1, floor(time * 30.0))) - 0.5) * (0.018 * glitchAmt + 0.002);
      uv.x = clamp(uv.x + tearMask * tearShift, 0.001, 0.999);

      // Quantizacao leve de macrobloco nas faixas de glitch (compressao MPEG anos 2000)
      vec2 sampleUv = uv;
      if (tearMask > 0.5 && glitchAmt > 0.18) {
        sampleUv = floor(uv * vec2(160.0, 90.0)) / vec2(160.0, 90.0);
      }

      // Aberracao cromatica radial nas bordas da lente + choque balistico
      float ca = 0.0016 + 0.0036 * r2 + damage * 0.0045 + recoil * 0.0032 + tearMask * 0.004;
      vec2 caDir = p * ca;

      vec3 col;
      col.r = texture2D(tDiffuse, clamp(sampleUv + caDir, 0.001, 0.999)).r;
      col.g = texture2D(tDiffuse, sampleUv).g;
      col.b = texture2D(tDiffuse, clamp(sampleUv - caDir, 0.001, 0.999)).b;

      // Halacao / Pseudo-Bloom de sensor CMOS para lanternas, claroes, chamas e olhos brilhantes
      vec2 blurOff = vec2(0.0032, 0.0052);
      vec3 glow =
        texture2D(tDiffuse, clamp(sampleUv + vec2(blurOff.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(tDiffuse, clamp(sampleUv - vec2(blurOff.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(tDiffuse, clamp(sampleUv + vec2(0.0, blurOff.y), 0.001, 0.999)).rgb +
        texture2D(tDiffuse, clamp(sampleUv - vec2(0.0, blurOff.y), 0.001, 0.999)).rgb;
      glow *= 0.25;
      float glowLuma = dot(glow, vec3(0.299, 0.587, 0.114));
      col += max(vec3(0.0), glow - 0.52) * (0.34 + glowLuma * 0.18);

      // Auto-exposicao do sensor digital em ambientes escuros
      col *= autoExposure;

      // Modo Visao Noturna Infravermelha (IR) [N]
      if (nightVision > 0.01) {
        float luma = dot(col, vec3(0.28, 0.60, 0.12));
        float boosted = pow(clamp(luma * 2.45 + 0.045, 0.0, 1.35), 0.82);
        vec3 irColor = vec3(boosted * 0.18, boosted * 1.05, boosted * 0.34);
        // Estouro esbranquicado nos pontos super iluminados do IR
        irColor += vec3(0.55, 0.72, 0.58) * smoothstep(0.82, 1.25, boosted);
        col = mix(col, irColor, nightVision);
      }

      // Atmosfera sutil de Lua de Sangue
      if (bloodMoon > 0.01 && nightVision < 0.5) {
        col = mix(col, col * vec3(1.18, 0.84, 0.82) + vec3(0.025, 0.0, 0.0), bloodMoon * 0.55);
      }

      // Dessaturacao fria sutil de camera policial / VHS PS2 + vermelho pulsante em vida critica
      float baseLuma = dot(col, vec3(0.299, 0.587, 0.114));
      if (nightVision < 0.5) {
        col = mix(vec3(baseLuma), col, 0.86 - lowHealth * 0.28);
        col.r += (damage * 0.16 + lowHealth * 0.08) * smoothstep(0.25, 1.35, r2);
      }

      // Scanlines finas de sensor / monitor PS2
      float scan = sin(gl_FragCoord.y * 2.15 + time * 4.0) * 0.5 + 0.5;
      col *= 1.0 - (0.048 + nightVision * 0.045) * scan;

      // Grao dinamico de ISO alto (mais forte no escuro / IR / dano)
      float grain = hash(floor(gl_FragCoord.xy) + vec2(floor(time * 24.0), floor(time * 13.0))) - 0.5;
      float grainAmp = 0.024 + damage * 0.032 + nightVision * 0.034 + glitchAmt * 0.022;
      col += grain * grainAmp;

      // Sujeira/umidade optica muito sutil na borda da lente
      float speck = hash(floor(vUv * vec2(96.0, 54.0)));
      if (speck > 0.992 && r2 > 0.75) {
        col += vec3(0.035, 0.038, 0.032) * smoothstep(0.75, 1.4, r2);
      }

      // Vinheta optica profunda + cantos arredondados da carcaca fisica da BODYCAM
      float vignette = 1.0 - (0.34 + nightVision * 0.16) * smoothstep(0.22, 1.62, r2);
      vec2 cornerDist = abs(p);
      float housing = 1.0 - smoothstep(1.66, 1.92, pow(cornerDist.x, 4.0) + pow(cornerDist.y, 4.0));
      col *= vignette * housing;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
};

export class BodycamPostFX {
  constructor(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(1);
    this.composer.addPass(new RenderPass(scene, camera));
    this.effect = new ShaderPass(BodycamShader);
    this.composer.addPass(this.effect);
    this.composer.addPass(new OutputPass());

    this.glitchBurst = 0;
    this.recoilKick = 0;
    this.exposureSmooth = 1.0;
  }

  setSize(width, height) {
    this.composer.setSize(width, height);
  }

  triggerGlitch(amount = 0.65) {
    this.glitchBurst = Math.min(1.2, Math.max(this.glitchBurst, amount));
  }

  triggerRecoil(amount = 0.45) {
    this.recoilKick = Math.min(1.0, Math.max(this.recoilKick, amount));
  }

  render(dt, damage = 0, extra = null) {
    const u = this.effect.uniforms;
    u.time.value += dt;
    u.damage.value = damage;

    this.glitchBurst = Math.max(0, this.glitchBurst - dt * 2.8);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 6.5);

    const targetExp = extra && typeof extra.targetExposure === 'number' ? extra.targetExposure : 1.0;
    this.exposureSmooth += (targetExp - this.exposureSmooth) * Math.min(1, dt * 2.4);

    u.glitch.value = this.glitchBurst + (extra?.ambientGlitch || 0);
    u.recoil.value = this.recoilKick;
    u.nightVision.value = extra?.nightVision ? 1.0 : 0.0;
    u.autoExposure.value = this.exposureSmooth * (1.0 + (extra?.scopeMode || 0) * 0.16);
    u.bloodMoon.value = extra?.bloodMoon ? 1.0 : 0.0;
    u.lowHealth.value = extra?.lowHealth || 0.0;
    u.scopeMode.value = extra?.scopeMode || 0.0;

    this.composer.render(dt);
  }

  dispose() {
    this.composer.passes.forEach((pass) => {
      if (pass.dispose) pass.dispose();
    });
    this.composer.dispose();
  }
}
