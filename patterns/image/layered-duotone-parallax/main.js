/**
 * Layered duotone parallax.
 *
 * Splits a photograph into multiplying cyan and magenta risograph plates in a WebGL fragment
 * shader. The two plates drift apart along an orbital trajectory and glide smoothly back into
 * registration on a continuous wall-clock loop, with pointer parallax offset when hovered.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_PERIOD = 3.8; // seconds for one full split-and-register cycle
const MAX_SHIFT = 0.044; // peak UV separation between cyan and magenta plates
const GRAIN_AMOUNT = 0.035; // subtle paper texture grain
const WARMUP = 0.15; // initial clock offset in seconds
const IMAGE_SRC = '/assets/abstract-08.jpg';
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const driftEl = document.querySelector('[data-drift]');
const regStateEl = document.querySelector('[data-reg-state]');
const regC = document.querySelector('[data-reg-c]');
const regM = document.querySelector('[data-reg-m]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
plate.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uOffset: { value: new THREE.Vector2(0, 0) },
  uGrain: { value: GRAIN_AMOUNT },
};

const material = new THREE.ShaderMaterial({
  uniforms,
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
    uniform vec2 uResolution;
    uniform vec2 uImageSize;
    uniform vec2 uOffset;
    uniform float uGrain;
    varying vec2 vUv;

    vec2 fitCover(vec2 uv, vec2 res, vec2 imgSize) {
      float viewRatio = res.x / max(res.y, 1.0);
      float imgRatio = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = viewRatio > imgRatio
        ? vec2(1.0, imgRatio / viewRatio)
        : vec2(viewRatio / imgRatio, 1.0);
      return (uv - 0.5) * scale + 0.5;
    }

    float paperNoise(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) - 0.5;
    }

    void main() {
      vec2 baseUv = fitCover(vUv, uResolution, uImageSize);
      vec2 uvCyan = clamp(baseUv + uOffset, 0.001, 0.999);
      vec2 uvMagenta = clamp(baseUv - uOffset, 0.001, 0.999);

      vec3 texC = texture2D(uMap, uvCyan).rgb;
      vec3 texM = texture2D(uMap, uvMagenta).rgb;

      // Subtractive CMY-style ink density for each plate.
      float lumaC = dot(texC, vec3(0.52, 0.34, 0.14));
      float lumaM = dot(texM, vec3(0.22, 0.58, 0.20));
      float inkC = smoothstep(0.06, 0.94, 1.0 - lumaC);
      float inkM = smoothstep(0.06, 0.94, 1.0 - lumaM);

      vec3 paper = vec3(0.965, 0.948, 0.912);
      vec3 cyanInk = vec3(0.02, 0.67, 0.82);
      vec3 magentaInk = vec3(0.90, 0.11, 0.43);

      // Multiply both ink passes over uncoated cotton paper so overlaps deepen into indigo.
      vec3 passC = mix(paper, cyanInk, inkC * 0.92);
      vec3 passM = mix(paper, magentaInk, inkM * 0.90);
      vec3 printed = (passC * passM) / max(paper, vec3(0.001));

      printed += paperNoise(gl_FragCoord.xy) * uGrain;
      gl_FragColor = vec4(clamp(printed, 0.0, 1.0), 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointer = { active: false, x: 0, y: 0 };
plate.addEventListener('pointerenter', () => {
  pointer.active = true;
});
plate.addEventListener('pointerleave', () => {
  pointer.active = false;
});
plate.addEventListener('pointermove', (event) => {
  const rect = plate.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  pointer.y = -(((event.clientY - rect.top) / rect.height - 0.5) * 2);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) / 1000 + WARMUP;
  const phase = (t / ORBIT_PERIOD) * Math.PI * 2;

  // Envelope smoothly opens from 0 (registered) to 1 (peak split) and returns to 0.
  const envelope = 0.5 - 0.5 * Math.cos(phase);
  const angle = phase * 1.25 + 0.35;
  let ox = Math.cos(angle) * MAX_SHIFT * envelope;
  let oy = Math.sin(angle) * MAX_SHIFT * 0.72 * envelope;

  if (pointer.active) {
    ox += pointer.x * MAX_SHIFT * 0.55;
    oy += pointer.y * MAX_SHIFT * 0.4;
  }

  uniforms.uOffset.value.set(ox, oy);
  renderer.render(scene, camera);

  const mmX = ox * 240;
  const mmY = oy * 240;
  const signX = mmX >= 0 ? '+' : '';
  const signY = mmY >= 0 ? '+' : '';
  driftEl.textContent = `ΔX ${signX}${mmX.toFixed(1)}MM · ΔY ${signY}${mmY.toFixed(1)}MM`;

  const dist = Math.hypot(ox, oy) / MAX_SHIFT;
  regStateEl.textContent =
    dist < 0.14 ? 'REGISTRATION · LOCKED' : dist > 0.65 ? 'PLATES · PEAK ORBIT' : 'PLATES · DRIFTING';

  const px = (ox / MAX_SHIFT) * 9;
  const py = (-oy / MAX_SHIFT) * 9;
  regC.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
  regM.style.transform = `translate(${(-px).toFixed(1)}px, ${(-py).toFixed(1)}px)`;
}

function resize() {
  const w = Math.max(1, plate.clientWidth);
  const h = Math.max(1, plate.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderFrame(performance.now());
}

const loader = new THREE.TextureLoader();
loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  if (tex.image) {
    uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  }
  renderFrame(performance.now());
});

new ResizeObserver(resize).observe(plate);
resize();

function tick(now) {
  renderFrame(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
