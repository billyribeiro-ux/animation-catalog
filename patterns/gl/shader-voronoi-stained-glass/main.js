/**
 * Animated Voronoi cells shaded as beveled leaded stained-glass panes.
 *
 * Computes exact Voronoi edge distance (F2 - F1) for dark lead cames and inner glass bevels,
 * assigns each cell a jewel-toned cathedral palette, and sweeps a warm light shaft across it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELL_DENSITY = 6.2; // number of stained-glass panes across the vertical axis
const DRIFT_SPEED = 0.42; // speed at which Voronoi seeds orbit their cells
const LEAD_WIDTH = 0.045; // thickness of the dark lead came borders
const BEVEL_WIDTH = 0.16; // width of the luminous beveled glass rim
const PIXEL_RATIO = 1.0; // cap for software WebGL
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uDensity: { value: CELL_DENSITY },
  uSpeed: { value: DRIFT_SPEED },
  uLeadWidth: { value: LEAD_WIDTH },
  uBevelWidth: { value: BEVEL_WIDTH },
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
  uniform float uDensity;
  uniform float uSpeed;
  uniform float uLeadWidth;
  uniform float uBevelWidth;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Jewel-tone cathedral glass palette
  vec3 glassColor(float id) {
    vec3 c0 = vec3(0.10, 0.32, 0.78); // cobalt
    vec3 c1 = vec3(0.84, 0.19, 0.24); // ruby
    vec3 c2 = vec3(0.92, 0.62, 0.14); // amber
    vec3 c3 = vec3(0.11, 0.56, 0.44); // emerald
    vec3 c4 = vec3(0.46, 0.18, 0.66); // amethyst
    float s = fract(id) * 5.0;
    if (s < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, s));
    if (s < 2.0) return mix(c1, c2, smoothstep(1.0, 2.0, s));
    if (s < 3.0) return mix(c2, c3, smoothstep(2.0, 3.0, s));
    if (s < 4.0) return mix(c3, c4, smoothstep(3.0, 4.0, s));
    return mix(c4, c0, smoothstep(4.0, 5.0, s));
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 uv = vUv * aspect * uDensity;
    vec2 n = floor(uv);
    vec2 f = fract(uv);

    float t = uTime * uSpeed;
    vec2 mg, mr;
    float md = 8.0;

    // First pass: find closest cell center
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.42 * sin(t + 6.283185 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
        }
      }
    }

    // Second pass: exact perpendicular distance to Voronoi borders
    float edgeDist = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        o = 0.5 + 0.42 * sin(t + 6.283185 * o);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.0001) {
          float d = dot(0.5 * (mr + r), normalize(r - mr));
          edgeDist = min(edgeDist, d);
        }
      }
    }

    vec2 cellId = n + mg;
    float h = hash21(cellId);
    vec3 base = glassColor(h + 0.06 * sin(t * 0.4 + h * 6.28));

    // Subtle internal hand-blown glass ripple texture
    float ripple = 0.92 + 0.08 * sin(uv.x * 7.0 + uv.y * 5.0 + h * 18.0);
    base *= ripple;

    // Beveled edge highlight & inner darkening
    float bevel = smoothstep(uLeadWidth, uLeadWidth + uBevelWidth, edgeDist);
    float rimLight = smoothstep(uLeadWidth + uBevelWidth, uLeadWidth, edgeDist) * smoothstep(uLeadWidth * 0.6, uLeadWidth * 1.4, edgeDist);

    // Sweeping cathedral sunbeam
    vec2 beamDir = normalize(vec2(cos(0.6 + sin(uTime * 0.35) * 0.25), sin(0.6 + sin(uTime * 0.35) * 0.25)));
    float beamPos = dot(vUv - 0.5, beamDir) - sin(uTime * 0.55) * 0.38;
    float sun = exp(-beamPos * beamPos * 9.0);

    vec3 paneCol = base * (0.72 + 0.48 * bevel) * (0.85 + 0.65 * sun);
    paneCol += vec3(1.0, 0.92, 0.78) * rimLight * (0.28 + 0.45 * sun);

    // Dark metallic lead came border
    float leadMask = smoothstep(uLeadWidth * 0.85, uLeadWidth * 1.25, edgeDist);
    vec3 leadCol = vec3(0.05, 0.045, 0.06) + vec3(0.08, 0.075, 0.09) * smoothstep(uLeadWidth, 0.0, edgeDist) * 0.5;
    vec3 col = mix(leadCol, paneCol, leadMask);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(mesh);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function renderFrame(now) {
  const t = (now - start) * 0.001;
  uniforms.uTime.value = t;
  if (angleEl) {
    const deg = 34.0 + Math.sin(t * 0.35) * 14.0;
    angleEl.textContent = `${deg.toFixed(1)}°`;
  }
  renderer.render(scene, camera);
}

renderFrame(start);
renderer.setAnimationLoop(renderFrame);
