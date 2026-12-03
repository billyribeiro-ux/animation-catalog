/**
 * Gradient mesh follow.
 *
 * A fullscreen Three.js fragment shader blends five ambient aurora colour lobes with smooth
 * trigonometric domain warping. The brightest luminous lobe tracks the pointer with exponential
 * damping, pulling adjacent chromatic ribbons toward the cursor.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 5.5; // exponential damping rate for the luminous pointer lobe
const WARP_STRENGTH = 0.24; // strength of ambient aurora fold warping
const DRIFT_SPEED = 0.26; // speed of background lobe drift
const LOBE_RADIUS = 0.34; // spread of the pointer-driven solar highlight lobe
const REST_POS = [0.78, 0.74]; // resting UV position (bottom-left origin) before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wrap = document.querySelector('[data-gl]');
const coordsEl = document.querySelector('[data-coords]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(stage.clientWidth, stage.clientHeight);
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(stage.clientWidth, stage.clientHeight) },
  uPointer: { value: new THREE.Vector2(REST_POS[0], REST_POS[1]) },
  uWarp: { value: WARP_STRENGTH },
  uLobeRadius: { value: LOBE_RADIUS },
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
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uPointer;
    uniform float uWarp;
    uniform float uLobeRadius;

    float hashGrain(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float gaussianLobe(vec2 p, vec2 center, vec2 spread) {
      vec2 d = (p - center) / spread;
      return exp(-dot(d, d));
    }

    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 uv = vUv;
      vec2 p = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);
      vec2 ptr = vec2((uPointer.x - 0.5) * aspect + 0.5, uPointer.y);

      // Gentle aurora silk warp influenced by pointer proximity.
      vec2 toPtr = p - ptr;
      float ptrDist = length(toPtr);
      float pull = exp(-ptrDist * ptrDist * 2.4) * 0.14;
      vec2 q = p - toPtr * pull;
      q.x += sin(q.y * 3.8 + uTime * 0.9) * uWarp * 0.42;
      q.y += cos(q.x * 3.1 - uTime * 0.7) * uWarp * 0.36;

      // Ambient aurora base lobes
      vec2 c1 = vec2(0.18 + sin(uTime * 0.5) * 0.08, 0.25 + cos(uTime * 0.4) * 0.07);
      vec2 c2 = vec2(0.84 + cos(uTime * 0.45) * 0.07, 0.22 + sin(uTime * 0.55) * 0.08);
      vec2 c3 = vec2(0.24 + cos(uTime * 0.35) * 0.09, 0.82 + sin(uTime * 0.42) * 0.06);
      vec2 c4 = mix(vec2(0.62, 0.65), ptr, 0.45);

      float w1 = gaussianLobe(q, c1, vec2(0.58, 0.44));
      float w2 = gaussianLobe(q, c2, vec2(0.54, 0.46));
      float w3 = gaussianLobe(q, c3, vec2(0.52, 0.42));
      float w4 = gaussianLobe(q, c4, vec2(0.46, 0.38));

      // Brightest luminous lobe pinned tightly to the smoothed pointer position.
      float wCore = gaussianLobe(p, ptr, vec2(uLobeRadius * 0.72, uLobeRadius * 0.62));
      float wHalo = gaussianLobe(q, ptr, vec2(uLobeRadius * 1.45, uLobeRadius * 1.18));

      vec3 deepBase = vec3(0.022, 0.025, 0.068);
      vec3 cobalt   = vec3(0.05, 0.24, 0.76);
      vec3 violet   = vec3(0.52, 0.11, 0.72);
      vec3 teal     = vec3(0.04, 0.62, 0.74);
      vec3 crimson  = vec3(0.95, 0.22, 0.44);
      vec3 amber    = vec3(1.00, 0.66, 0.22);
      vec3 coreGold = vec3(1.00, 0.91, 0.72);

      vec3 col = deepBase;
      col += cobalt  * w1 * 0.68;
      col += violet  * w2 * 0.72;
      col += teal    * w3 * 0.56;
      col += crimson * w4 * 0.62;
      col += mix(crimson, amber, 0.58) * wHalo * 0.78;
      col += coreGold * wCore * 0.82;

      // Sculpted aurora silk fold highlight
      float ribbon = smoothstep(0.42, 0.94, sin(q.x * 5.6 + q.y * 3.0 - uTime) * 0.5 + 0.5);
      col += vec3(0.18, 0.68, 0.92) * ribbon * (0.12 + 0.24 * wHalo);

      // Contrast curve + edge vignette + subtle dithering grain
      float vig = smoothstep(1.42, 0.24, length((uv - 0.5) * vec2(aspect * 0.88, 1.0)));
      col *= mix(0.54, 1.0, vig);
      col = 1.0 - exp(-col * 1.12);
      col = pow(max(col, 0.0), vec3(1.08));
      col += (hashGrain(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.02;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const target = new THREE.Vector2(REST_POS[0], REST_POS[1]);
const current = new THREE.Vector2(REST_POS[0], REST_POS[1]);

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
  target.set(nx, ny);
});

stage.addEventListener('pointerleave', () => {
  target.set(REST_POS[0], REST_POS[1]);
});

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(stage);

// Render one synchronous frame immediately so the first capture is never blank.
renderer.render(scene, camera);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW_SPEED * dt);
  current.lerp(target, k);
  uniforms.uPointer.value.copy(current);
  uniforms.uTime.value = (now / 1000) * DRIFT_SPEED;
  coordsEl.textContent = `${current.x.toFixed(2)} , ${(1 - current.y).toFixed(2)}`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
