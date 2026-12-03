/**
 * Real-time GLSL Julia set fractal smoothly orbiting its complex parameter c along the
 * Mandelbrot main cardioid boundary, colored with smooth escape-time gradients, orbit-trap
 * interior filaments, and cycling iridescent cosine palettes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.68; // radians per second along the cardioid boundary arc
const PALETTE_SPEED = 0.34; // iridescent hue cycling rate
const ZOOM = 1.48; // half-height of the complex plane window
const CENTER_SHIFT_X = -0.26; // shifts the focal fractal gently right of the left editorial copy
const MAX_ITER = 96; // escape iterations (balanced for crisp spirals under software WebGL)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const seedOut = document.querySelector('[data-seed]');
const magOut = document.querySelector('[data-mag]');
const iterOut = document.querySelector('[data-iter]');
iterOut.textContent = String(MAX_ITER);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Cap DPR at 1 for full-screen fractal shader to stay smooth under software WebGL.
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uSeed: { value: new THREE.Vector2(-0.4, 0.58) },
  uTime: { value: 0 },
  uZoom: { value: ZOOM },
  uShift: { value: CENTER_SHIFT_X },
  uPaletteSpeed: { value: PALETTE_SPEED },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uResolution;
    uniform vec2 uSeed;
    uniform float uTime;
    uniform float uZoom;
    uniform float uShift;
    uniform float uPaletteSpeed;

    const float TWO_PI = 6.28318530718;

    vec3 iridescence(float t) {
      vec3 a = vec3(0.48, 0.50, 0.56);
      vec3 b = vec3(0.52, 0.48, 0.44);
      vec3 c = vec3(1.00, 1.00, 1.00);
      vec3 d = vec3(0.02, 0.24, 0.52);
      return a + b * cos(TWO_PI * (c * t + d));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
      uv.x += uShift;

      // Subtle slow rotation of the complex frame adds fluid kinetic grace.
      float rot = uTime * 0.14;
      float cr = cos(rot);
      float sr = sin(rot);
      vec2 z = mat2(cr, -sr, sr, cr) * (uv * uZoom * 2.0);
      vec2 dz = vec2(1.0, 0.0);

      float trapOrigin = 1e6;
      float trapRing = 1e6;
      float escaped = 0.0;
      float smoothIter = 0.0;

      for (int i = 0; i < ${MAX_ITER}; i++) {
        // Track derivative for crisp distance-estimated filament glow.
        dz = 2.0 * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x);
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + uSeed;

        float r2 = dot(z, z);
        float r = sqrt(r2);
        trapOrigin = min(trapOrigin, r);
        trapRing = min(trapRing, abs(r - 0.72));

        if (r2 > 256.0) {
          smoothIter = float(i) + 1.0 - log2(log2(r2) * 0.5);
          escaped = 1.0;
          break;
        }
      }

      vec3 col = vec3(0.02, 0.024, 0.045);

      if (escaped > 0.5) {
        float norm = smoothIter / float(${MAX_ITER});
        float wave = log(smoothIter + 1.0) * 0.42 + uTime * uPaletteSpeed;
        vec3 pal = iridescence(wave);

        // Distance estimate accentuates razor-sharp glowing spiral ridges.
        float rz = length(z);
        float de = 0.5 * rz * log(rz) / max(length(dz), 1e-5);
        float edgeGlow = exp(-de * 44.0);
        float fineRidge = pow(clamp(1.0 - de * 18.0, 0.0, 1.0), 3.0);

        float shade = smoothstep(0.0, 0.35, norm);
        col = mix(vec3(0.02, 0.028, 0.06), pal * (0.55 + 0.75 * shade), 0.86);
        col += iridescence(wave + 0.22) * edgeGlow * 0.92;
        col += vec3(0.95, 0.98, 1.0) * fineRidge * 0.36;
      } else {
        // Interior orbit-trap filigree turns the filled Julia basin into translucent jewel glass.
        float silk = exp(-trapRing * 7.5);
        float core = exp(-trapOrigin * 3.8);
        vec3 innerPal = iridescence(trapOrigin * 0.85 - uTime * uPaletteSpeed * 0.7 + 0.35);
        col = vec3(0.024, 0.028, 0.058);
        col += innerPal * silk * 0.72;
        col += vec3(0.65, 0.88, 1.0) * core * 0.48;
      }

      // Soft outer vignette so the composition feels framed.
      vec2 screen = gl_FragCoord.xy / uResolution - 0.5;
      col *= 1.0 - dot(screen, screen) * 0.52;
      col = col / (1.0 + col * 0.22);

      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.92)), 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let pointerOffsetX = 0;
let pointerOffsetY = 0;
window.addEventListener('pointermove', (e) => {
  pointerOffsetX = (e.clientX / window.innerWidth - 0.5) * 0.08;
  pointerOffsetY = (e.clientY / window.innerHeight - 0.5) * 0.08;
});

const startTime = performance.now();
let smoothPtrX = 0;
let smoothPtrY = 0;

function computeSeed(elapsed) {
  // Glide smoothly across the richest filament arc of the Mandelbrot main cardioid rim.
  const theta = 1.95 + Math.sin(elapsed * ORBIT_SPEED) * 1.12;
  const cx = 0.5 * Math.cos(theta) - 0.25 * Math.cos(2.0 * theta);
  const cy = 0.5 * Math.sin(theta) - 0.25 * Math.sin(2.0 * theta);
  // Small radial breathing nudge keeps the fractal swirling between lush spirals and dendrites.
  const radial = 0.032 + 0.022 * Math.cos(elapsed * ORBIT_SPEED * 1.6);
  const nx = Math.cos(theta);
  const ny = Math.sin(theta);
  return [cx + nx * radial + smoothPtrX, cy + ny * radial + smoothPtrY];
}

function renderAt(elapsed) {
  smoothPtrX += (pointerOffsetX - smoothPtrX) * 0.06;
  smoothPtrY += (pointerOffsetY - smoothPtrY) * 0.06;

  const [cx, cy] = computeSeed(elapsed);
  uniforms.uSeed.value.set(cx, cy);
  uniforms.uTime.value = elapsed;

  const sign = cy >= 0 ? '+' : '-';
  seedOut.textContent = `${cx.toFixed(3)} ${sign} ${Math.abs(cy).toFixed(3)}i`;
  magOut.textContent = Math.hypot(cx, cy).toFixed(3);

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
