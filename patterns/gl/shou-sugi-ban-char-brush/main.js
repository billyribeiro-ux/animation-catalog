/**
 * Shou sugi ban. The board is a noise-displaced plane: a vertex shader grows alligator
 * plates and crack grooves as the flame front passes, then carves the wire-brush relief
 * (soft earlywood scraped away, ridged latewood standing proud). Every displacement and
 * color is a pure function of one eased scroll progress.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 6;          // how fast eased progress chases the raw scroll position
const FLAME_END = 0.46;    // progress where the flame front has crossed the whole board
const CRACKLE_AT = [0.16, 0.6]; // char develops alligator cracks across this window
const BRUSH_AT = [0.6, 0.98];   // the wire brush works the board across this window
const CRACK_DEPTH = 0.07;  // how deep the crackle grooves cut
const PLANK_SEGMENTS = [240, 64];
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const passEl = document.querySelector('[data-pass]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#12100d');
scene.fog = new THREE.Fog('#12100d', 14, 42);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 90);

scene.add(new THREE.HemisphereLight(0x2e2a24, 0x0d0b09, 0.55));
const key = new THREE.DirectionalLight(0xfff0dc, 0.5);
key.position.set(3, 5, 6);
scene.add(key);
const rim = new THREE.DirectionalLight(0x5f6f80, 0.35);
rim.position.set(-4, 6, -5);
scene.add(rim);
const emberLight = new THREE.PointLight(0xff7a2a, 0, 12, 2);
scene.add(emberLight);

// workshop backdrop
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 30),
  new THREE.MeshStandardMaterial({ color: 0x1d1813, roughness: 1 })
);
wall.position.set(0, 8, -6.5);
scene.add(wall);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 40),
  new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// trestles + board back
const trestleMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 });
for (const x of [-3, 3]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.14, 1.9), trestleMat);
  leg.position.set(x, 0.57, 0);
  scene.add(leg);
}
const boardBack = new THREE.Mesh(
  new THREE.BoxGeometry(9, 0.12, 2.2),
  new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.95 })
);
boardBack.position.y = 1.09;
scene.add(boardBack);

// --- the plank --------------------------------------------------------------------------------
const GLSL_NOISE = /* glsl */ `
  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    return 0.58 * vnoise(p) + 0.3 * vnoise(p * 2.7 + 1.3) + 0.12 * vnoise(p * 6.1 + 4.2);
  }
  vec2 cells(vec2 q) {
    vec2 base = floor(q);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 cell = base + vec2(float(x), float(y));
        vec2 spot = cell + 0.5 + (vec2(hash21(cell), hash21(cell + 7.31)) - 0.5) * 0.85;
        float d = length(spot - q);
        if (d < f1) { f2 = f1; f1 = d; }
        else if (d < f2) { f2 = d; }
      }
    }
    return vec2(f1, f2);
  }
  float sstep(float a, float b, float x) {
    float t = min(1.0, max(0.0, (x - a) / (b - a)));
    return t * t * (3.0 - 2.0 * t);
  }
  // charred where u is behind the flame front fp
  float charAt(float u, float fp) {
    return sstep(fp + 0.05, fp - 0.03, u);
  }
  // brushed where u is behind the brush front bx (brush travels right to left)
  float brushedAt(float u, float bx) {
    return sstep(bx - 0.05, bx + 0.03, u);
  }
`;

const plankUniforms = {
  uProgress: { value: 0 },
  uEmber: { value: 1 },
};
const plankMat = new THREE.ShaderMaterial({
  uniforms: plankUniforms,
  vertexShader: /* glsl */ `
    uniform float uProgress;
    varying vec3 vN;
    varying vec2 vUv;
    varying float vLate;
    varying float vChar;
    varying float vBrushed;
    varying float vCrack;
    varying float vCrackAmt;
    varying float vFp;
    ${GLSL_NOISE}

    float height(vec2 p) {
      float u = p.x;
      float v = p.y;
      float fp = mix(0.55, 1.15, sstep(0.0, ${FLAME_END.toFixed(2)}, uProgress));
      float bx = mix(1.15, -0.15, sstep(${BRUSH_AT[0].toFixed(2)}, ${BRUSH_AT[1].toFixed(2)}, uProgress));
      float char = charAt(u, fp);
      float brushed = brushedAt(u, bx);
      float crackAmt = char * sstep(${CRACKLE_AT[0].toFixed(2)}, ${CRACKLE_AT[1].toFixed(2)}, uProgress);

      float wob = fbm(vec2(u * 4.0, v * 2.0)) * 2.2;
      float grain = sin(v * 46.0 + wob * 5.0 + u * 1.5);
      float late = sstep(0.15, 0.85, grain);
      float soft = 1.0 - late;

      vec2 ff = cells(vec2(u * 11.0, v * 30.0));
      float crack = sstep(0.13, 0.02, ff.y - ff.x);
      float dome = 1.0 - sstep(0.0, 0.6, ff.x);

      float h = late * 0.012;
      h += dome * 0.05 * crackAmt;
      h -= crack * ${CRACK_DEPTH.toFixed(3)} * crackAmt;
      h += brushed * (late * 0.055 - soft * 0.045) * crackAmt;
      h += (fbm(p * 60.0) - 0.5) * 0.006;
      return h;
    }

    void main() {
      vUv = uv;
      float fp = mix(0.55, 1.15, sstep(0.0, ${FLAME_END.toFixed(2)}, uProgress));
      float bx = mix(1.15, -0.15, sstep(${BRUSH_AT[0].toFixed(2)}, ${BRUSH_AT[1].toFixed(2)}, uProgress));
      vFp = fp;
      vChar = charAt(uv.x, fp);
      vBrushed = brushedAt(uv.x, bx);
      vCrackAmt = vChar * sstep(${CRACKLE_AT[0].toFixed(2)}, ${CRACKLE_AT[1].toFixed(2)}, uProgress);

      float wob = fbm(vec2(uv.x * 4.0, uv.y * 2.0)) * 2.2;
      float grain = sin(uv.y * 46.0 + wob * 5.0 + uv.x * 1.5);
      vLate = sstep(0.15, 0.85, grain);
      vec2 ff = cells(vec2(uv.x * 11.0, uv.y * 30.0));
      vCrack = sstep(0.13, 0.02, ff.y - ff.x);

      float e = 0.004;
      float h0 = height(uv);
      float hx = height(uv + vec2(e, 0.0));
      float hy = height(uv + vec2(0.0, e));
      vec3 pos = position + vec3(0.0, h0, 0.0);
      // geometry is pre-rotated flat: x spans 9 units over u, z spans 2.2 over -v
      vN = normalize(vec3(-(hx - h0) / e / 9.0, 1.0, (hy - h0) / e / 2.2));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uEmber;
    varying vec3 vN;
    varying vec2 vUv;
    varying float vLate;
    varying float vChar;
    varying float vBrushed;
    varying float vCrack;
    varying float vCrackAmt;
    varying float vFp;
    ${GLSL_NOISE}

    void main() {
      vec3 cedar = mix(vec3(0.5, 0.28, 0.17), vec3(0.7, 0.44, 0.27), vLate);
      vec3 col = mix(cedar, vec3(0.06, 0.055, 0.05), vChar * 0.94);
      col = mix(col, vec3(0.016), vCrack * vCrackAmt * (1.0 - vBrushed * 0.4));
      vec3 silver = vec3(0.5, 0.48, 0.45) * (0.68 + 0.5 * vLate);
      col = mix(col, silver, vBrushed * 0.85);
      col = mix(col, vec3(0.05, 0.045, 0.04), vCrack * vBrushed * 0.35);

      vec3 n = normalize(vN);
      float diff = clamp(dot(n, normalize(vec3(0.4, 0.75, 0.5))), 0.0, 1.0);
      float back = clamp(dot(n, normalize(vec3(-0.6, 0.3, 0.6))), 0.0, 1.0);
      col *= 0.34 + 1.0 * diff + 0.25 * back;

      float ember = sstep(0.0, 0.02, vFp - vUv.x) * exp(-max(0.0, vFp - vUv.x) * 3.5);
      col += vec3(1.0, 0.42, 0.1) * ember * vChar * uEmber * (0.3 + 0.7 * vCrack) * 1.15;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const plankGeo = new THREE.PlaneGeometry(9, 2.2, PLANK_SEGMENTS[0], PLANK_SEGMENTS[1]);
plankGeo.rotateX(-Math.PI / 2);
const plank = new THREE.Mesh(plankGeo, plankMat);
plank.position.y = 1.15;
scene.add(plank);

// --- flame billboards + brush tool -------------------------------------------------------------
const flameUniforms = { uPhase: { value: 0 }, uGain: { value: 0 } };
function flameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform float uGain;
      varying vec2 vUv;
      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        return 0.58 * vnoise(p) + 0.3 * vnoise(p * 2.7 + 1.3) + 0.12 * vnoise(p * 6.1 + 4.2);
      }
      void main() {
        vec2 p = vUv;
        float n = fbm(vec2(p.x * 3.2, p.y * 1.7 - uPhase * 6.0));
        float body = (1.0 - p.y) * (0.5 + 0.95 * n);
        float a = smoothstep(0.28, 0.85, body)
          * smoothstep(0.0, 0.2, p.x) * smoothstep(1.0, 0.8, p.x)
          * smoothstep(0.0, 0.08, p.y);
        vec3 col = mix(vec3(1.0, 0.48, 0.08), vec3(1.0, 0.88, 0.5), body);
        gl_FragColor = vec4(col * a * uGain, 1.0);
      }
    `,
  });
}
const flames = [];
for (let i = 0; i < 2; i++) {
  const mat = flameMaterial();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), mat);
  plane.position.set(0, 1.95, i * 0.5 - 0.25);
  scene.add(plane);
  flames.push(plane);
}

function bristleTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 4) {
    g.fillStyle = x % 8 ? '#22252a' : '#565b63';
    g.fillRect(x, 0, 2, 64);
  }
  return new THREE.CanvasTexture(c);
}
const brush = new THREE.Group();
const brushBlock = new THREE.Mesh(
  new THREE.BoxGeometry(1.0, 0.34, 0.55),
  new THREE.MeshStandardMaterial({ map: bristleTexture(), roughness: 0.7, metalness: 0.5 })
);
brush.add(brushBlock);
const handle = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.16, 0.4),
  new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.7 })
);
handle.position.y = 0.25;
brush.add(handle);
brush.visible = false;
scene.add(brush);

// --- scroll progress ----------------------------------------------------------------------------
const track = document.querySelector('[data-track]');
const state = { target: 0, value: 0 };
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  state.target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function apply(p) {
  plankUniforms.uProgress.value = p;
  const emberWin = 1 - smoothstep(0.5, 0.78, p);
  const flameWin = emberWin * (1 - smoothstep(0.3, 0.42, p));
  plankUniforms.uEmber.value = emberWin;

  const fp = 0.55 + 0.6 * smoothstep(0.0, FLAME_END, p);
  const flameX = (fp - 0.5) * 9;
  flames.forEach((plane, i) => {
    plane.position.x = flameX + i * 0.35 - 0.15;
    plane.visible = flameWin > 0.01;
  });
  flameUniforms.uPhase.value = p * 14;
  flameUniforms.uGain.value = flameWin * (1.15 + 0.35 * Math.sin(p * 120));
  emberLight.position.set(flameX, 2.0, 0.6);
  emberLight.intensity = 240 * emberWin * (1 - smoothstep(0.62, 0.78, p));

  const bx = 1.15 - 1.3 * smoothstep(BRUSH_AT[0], BRUSH_AT[1], p);
  const brushWin = smoothstep(BRUSH_AT[0], BRUSH_AT[0] + 0.05, p) * (1 - smoothstep(0.965, 1.0, p));
  brush.visible = brushWin > 0.01;
  brush.position.set((bx - 0.5) * 9, 1.62 + Math.sin(p * 240) * 0.012, 0.12);
  brush.rotation.z = Math.sin(p * 300) * 0.02;

  camera.position.set(0.4 + Math.sin(p * 1.8) * 0.5, 2.05 - 0.15 * p, 4.0);
  camera.lookAt(0, 1.0, 0);

  const phase = p < 0.46 ? 'SCORCH' : p < 0.6 ? 'CRACKLE' : 'WIRE BRUSH';
  if (phaseEl.textContent !== phase) phaseEl.textContent = phase;
  const pct = String(Math.round(p * 100)).padStart(3, '0') + '%';
  if (passEl.textContent !== pct) passEl.textContent = pct;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.value += (state.target - state.value) * (1 - Math.exp(-SMOOTH * dt));
  if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
  apply(state.value);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
apply(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
