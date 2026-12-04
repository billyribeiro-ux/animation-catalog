/**
 * Layered Worley cellular noise forming shimmering swimming-pool caustics.
 *
 * Two counter-drifting Worley fields compute cellular ridge distances (F2 - F1) with subtle
 * RGB chromatic dispersion and a refracted submerged pool-tile grid beneath the water.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SCALE = 5.4; // density of the primary Worley caustic cells
const FLOW_SPEED = 0.55; // speed of the counter-drifting caustic layers
const DISPERSION = 0.016; // RGB chromatic offset along caustic ridges
const TILE_SCALE = 11.0; // submerged ceramic pool tile grid frequency
const PIXEL_RATIO = 1.0; // cap for crisp software WebGL performance
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uCellScale: { value: CELL_SCALE },
  uFlowSpeed: { value: FLOW_SPEED },
  uDispersion: { value: DISPERSION },
  uTileScale: { value: TILE_SCALE },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uCellScale;
  uniform float uFlowSpeed;
  uniform float uDispersion;
  uniform float uTileScale;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Returns vec2(F1, F2) cellular distances for animated Worley noise.
  vec2 worley(vec2 p, float t) {
    vec2 n = floor(p);
    vec2 f = fract(p);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.44 * sin(t * 1.15 + 6.283185 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < f1) {
          f2 = f1;
          f1 = d;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    return vec2(sqrt(f1), sqrt(f2));
  }

  float causticLayer(vec2 uv, float t) {
    vec2 w1 = worley(uv * uCellScale + vec2(t * 0.24, -t * 0.18), t);
    vec2 w2 = worley(uv * (uCellScale * 1.65) + vec2(-t * 0.31, t * 0.22) + 3.7, t * 1.25);
    float ridge1 = smoothstep(0.22, 0.0, w1.y - w1.x);
    float ridge2 = smoothstep(0.24, 0.0, w2.y - w2.x);
    float web1 = pow(clamp(1.0 - w1.x, 0.0, 1.0), 3.0);
    return ridge1 * 0.65 + ridge2 * 0.55 + web1 * 0.25;
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 p = vUv * aspect;
    float t = uTime * uFlowSpeed;

    // Gentle surface wave distortion + subtle pointer ripple
    vec2 ptr = uPointer * aspect;
    float ptrDist = length(p - ptr);
    vec2 ripple = normalize(p - ptr + 0.0001) * sin(ptrDist * 18.0 - uTime * 3.5) * exp(-ptrDist * 3.5) * 0.015;

    vec2 warp = vec2(
      sin(p.y * 4.2 + t * 1.3) * 0.035 + cos(p.x * 3.1 - t * 0.9) * 0.025,
      cos(p.x * 4.6 - t * 1.1) * 0.035 + sin(p.y * 3.5 + t * 1.0) * 0.025
    ) + ripple;

    vec2 uv = p + warp;

    // Chromatic dispersion across RGB caustic samples
    vec2 disp = vec2(uDispersion, uDispersion * 0.6);
    float cR = causticLayer(uv + disp, t);
    float cG = causticLayer(uv, t);
    float cB = causticLayer(uv - disp, t);
    vec3 caustics = vec3(cR, cG, cB);

    // Refracted submerged pool tiles
    vec2 tileUv = (p + warp * 1.45) * uTileScale;
    vec2 tileFrac = fract(tileUv);
    float grout = smoothstep(0.035, 0.06, tileFrac.x) * smoothstep(0.035, 0.06, 1.0 - tileFrac.x)
                * smoothstep(0.035, 0.06, tileFrac.y) * smoothstep(0.035, 0.06, 1.0 - tileFrac.y);
    vec2 tileId = floor(tileUv);
    float tileVar = fract(sin(dot(tileId, vec2(12.9898, 78.233))) * 43758.5453);

    vec3 deepWater = vec3(0.02, 0.21, 0.34);
    vec3 shallowWater = vec3(0.06, 0.56, 0.68);
    float depthGrad = smoothstep(0.0, 1.0, vUv.y * 0.75 + vUv.x * 0.35);
    vec3 baseWater = mix(deepWater, shallowWater, depthGrad);

    vec3 tileCol = baseWater * (0.88 + 0.16 * tileVar);
    vec3 groutCol = baseWater * 0.58;
    vec3 col = mix(groutCol, tileCol, grout);

    // Add shimmering caustics with warm sunlit highlights
    vec3 causticTint = vec3(0.68, 0.96, 1.0) * caustics * 0.95;
    float hotSpot = smoothstep(0.65, 1.35, cG);
    col += causticTint + vec3(0.42, 0.52, 0.45) * hotSpot * 0.55;

    // Soft underwater depth vignette
    float vig = 1.0 - 0.32 * dot(vUv - 0.5, vUv - 0.5);
    col *= vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(mesh);

window.addEventListener('pointermove', (e) => {
  uniforms.uPointer.value.set(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function renderFrame(now) {
  const t = (now - start) * 0.001;
  uniforms.uTime.value = t;
  if (phaseEl) phaseEl.textContent = `${(t * FLOW_SPEED * 2.0).toFixed(2).padStart(5, '0')} rad`;
  renderer.render(scene, camera);
}

// Synchronous first frame so software WebGL never captures a blank canvas
renderFrame(start);
renderer.setAnimationLoop(renderFrame);
