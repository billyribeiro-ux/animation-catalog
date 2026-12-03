/**
 * WebGL glitch post-processing pulse.
 *
 * Renders the artwork plane through a Three.js EffectComposer (RenderPass + custom ShaderPass)
 * that pulses rhythmic digital interference: a vertically sweeping tear band, stepped horizontal
 * block slices, RGB channel desync, and crisp broadcast scanlines driven by wall-clock time.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_PERIOD = 2.6; // seconds per rhythmic glitch surge cycle
const SWEEP_PERIOD = 3.4; // seconds for the horizontal tear band to traverse the screen
const BLOCK_ROWS = 26.0; // vertical slice density for digital block displacement
const MAX_TEAR = 0.085; // horizontal UV shear amplitude during peak glitch bursts
const RGB_SHIFT = 0.036; // chromatic channel separation during peak pulse
const STEP_HZ = 12.0; // quantized step frequency for stepped digital jitter
const SCANLINE_ALPHA = 0.14; // intensity of subtle raster scanlines
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sourceImg = document.querySelector('[data-source]');
const gainEl = document.querySelector('[data-gain]');
const barEls = [...document.querySelectorAll('[data-bars] i')];

// Cap post-processing pixel ratio at 1 for crisp, fast software WebGL rendering.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const texture = new THREE.Texture(sourceImg);
texture.minFilter = THREE.LinearFilter;
texture.magFilter = THREE.LinearFilter;
texture.generateMipmaps = false;

const planeUniforms = {
  uMap: { value: texture },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
};

const planeMaterial = new THREE.ShaderMaterial({
  uniforms: planeUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D uMap;
    uniform vec2 uRes;
    uniform vec2 uImageSize;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float screenAspect = res.x / max(res.y, 1.0);
      float imgAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (screenAspect > imgAspect) {
        scale.y = imgAspect / screenAspect;
      } else {
        scale.x = screenAspect / imgAspect;
      }
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      gl_FragColor = texture2D(uMap, coverUv(vUv, uRes, uImageSize));
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), planeMaterial));

const GlitchPulseShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uPulse: { value: 0.25 },
    uBandY: { value: 0.78 },
    uRows: { value: BLOCK_ROWS },
    uMaxTear: { value: MAX_TEAR },
    uRgbShift: { value: RGB_SHIFT },
    uStepHz: { value: STEP_HZ },
    uScanline: { value: SCANLINE_ALPHA },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uPulse;
    uniform float uBandY;
    uniform float uRows;
    uniform float uMaxTear;
    uniform float uRgbShift;
    uniform float uStepHz;
    uniform float uScanline;

    varying vec2 vUv;

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    float hash21(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      float stepClock = floor(uTime * uStepHz);

      // Sweeping horizontal interference band moves continuously down the frame.
      float bandDist = abs(vUv.y - uBandY);
      float bandMask = smoothstep(0.14, 0.0, bandDist);

      // Quantized horizontal row slices and blocky digital patches.
      float rowId = floor(vUv.y * uRows);
      float rowNoise = hash11(rowId * 17.3 + stepClock * 3.17);
      float sliceTrigger = step(mix(0.86, 0.38, uPulse), rowNoise);
      float sliceDir = (hash11(rowId * 43.1 + stepClock * 7.9) - 0.5) * 2.0;

      vec2 blockCell = floor(vUv * vec2(14.0, 10.0));
      float blockNoise = hash21(blockCell + stepClock * 0.71);
      float blockTrigger = step(mix(0.95, 0.72, uPulse), blockNoise);

      float tear = (sliceTrigger * sliceDir * uPulse + bandMask * sin(vUv.y * 95.0 + uTime * 28.0) * 0.65)
                 * uMaxTear;
      tear += blockTrigger * (blockNoise - 0.8) * 0.16 * uPulse;

      vec2 uv = vec2(fract(vUv.x + tear), vUv.y);

      // Chromatic RGB desync scales with both the global pulse and the sweeping tear bar.
      float split = (uPulse * 0.85 + bandMask * 0.95 + sliceTrigger * 0.45) * uRgbShift;
      float r = texture2D(tDiffuse, vec2(clamp(uv.x + split, 0.001, 0.999), uv.y)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, vec2(clamp(uv.x - split, 0.001, 0.999), uv.y)).b;
      vec3 col = vec3(r, g, b);

      // Digital quantization accent inside popped blocks and bright sync flashes along the tear bar.
      if (blockTrigger > 0.5) {
        col = mix(col, col.gbr + vec3(0.08, -0.02, 0.12), 0.55 * uPulse);
      }
      float syncBar = smoothstep(0.018, 0.0, bandDist) * (0.35 + 0.65 * uPulse);
      col += vec3(0.95, 0.22, 0.36) * syncBar * 0.45;

      // Subtle CRT scanline texture and static grain inside the glitch band.
      float scan = sin(vUv.y * 420.0) * 0.5 + 0.5;
      col *= 1.0 - uScanline * scan * (0.4 + 0.6 * uPulse);
      float staticNoise = (hash21(vUv * 480.0 + stepClock) - 0.5) * 0.18 * (bandMask + uPulse * 0.5);
      col += vec3(staticNoise);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const glitchPass = new ShaderPass(GlitchPulseShader);
composer.addPass(glitchPass);

function evaluatePulse(seconds) {
  const phase = ((seconds + 0.15) % PULSE_PERIOD) / PULSE_PERIOD;
  // Asymmetric rhythmic surge: quiet baseline -> broad 0.95s high-energy pulse -> crisp echo.
  const mainBurst = Math.exp(-(((phase - 0.52) / 0.19) ** 2));
  const afterShock = Math.exp(-(((phase - 0.82) / 0.09) ** 2)) * 0.45;
  const pulse = Math.min(1, 0.18 + 0.82 * Math.max(mainBurst, afterShock));
  const bandY = 1.0 - ((seconds * 0.9 + 0.25) % SWEEP_PERIOD) / SWEEP_PERIOD;
  return { pulse, bandY };
}

function renderAt(seconds) {
  const { pulse, bandY } = evaluatePulse(seconds);
  glitchPass.uniforms.uTime.value = seconds;
  glitchPass.uniforms.uPulse.value = pulse;
  glitchPass.uniforms.uBandY.value = bandY;

  gainEl.textContent = pulse.toFixed(2);
  barEls.forEach((bar, i) => {
    const wave = 0.2 + 0.8 * Math.abs(Math.sin(seconds * 5.2 + i * 0.85)) * pulse;
    bar.style.transform = `scaleY(${Math.min(1, wave).toFixed(3)})`;
  });

  composer.render();
}

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  planeUniforms.uRes.value.set(w, h);
  renderAt((performance.now() - startTime) / 1000);
}

const startTime = performance.now();

function onImageReady() {
  if (!sourceImg.complete || sourceImg.naturalWidth === 0) return;
  planeUniforms.uImageSize.value.set(sourceImg.naturalWidth, sourceImg.naturalHeight);
  texture.needsUpdate = true;
  renderAt((performance.now() - startTime) / 1000);
}

if (sourceImg.complete && sourceImg.naturalWidth > 0) {
  onImageReady();
} else {
  sourceImg.addEventListener('load', onImageReady, { once: true });
}

window.addEventListener('resize', resize);
resize();

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
