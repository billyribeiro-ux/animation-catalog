/**
 * Animated 2D Voronoi cells in GLSL with shifting cell seeds, beveled edge lighting,
 * and rich jewel-tone fills.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SCALE = 5.2; // Voronoi cells across shorter viewport axis
const DRIFT_SPEED = 0.65; // seed motion speed
const LEAD_WIDTH = 0.042; // dark stained-glass seam thickness
const BEVEL_STRENGTH = 0.85; // edge bevel highlight intensity
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uCellScale: { value: CELL_SCALE },
  uLeadWidth: { value: LEAD_WIDTH },
  uBevelStrength: { value: BEVEL_STRENGTH },
};

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uCellScale;
  uniform float uLeadWidth;
  uniform float uBevelStrength;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Jewel-tone stained-glass palette
  vec3 jewelColor(float id) {
    float idx = floor(id * 5.0);
    if (idx < 1.0) return vec3(0.08, 0.42, 0.68); // sapphire
    if (idx < 2.0) return vec3(0.07, 0.54, 0.39); // emerald
    if (idx < 3.0) return vec3(0.76, 0.16, 0.27); // ruby
    if (idx < 4.0) return vec3(0.86, 0.56, 0.14); // amber
    return vec3(0.45, 0.18, 0.62); // amethyst
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    vec2 p = uv * uCellScale;
    vec2 n = floor(p);
    vec2 f = fract(p);

    vec2 bestOffset = vec2(0.0);
    vec2 bestCell = vec2(0.0);
    float minDist = 8.0;

    // Pass 1: find nearest cell center
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 rnd = hash22(n + g);
        vec2 o = 0.5 + 0.42 * sin(uTime + 6.2831853 * rnd);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < minDist) {
          minDist = d;
          bestOffset = r;
          bestCell = n + g;
        }
      }
    }

    // Pass 2: exact distance to closest Voronoi border
    float edgeDist = 8.0;
    vec2 edgeDir = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 rnd = hash22(n + g);
        vec2 o = 0.5 + 0.42 * sin(uTime + 6.2831853 * rnd);
        vec2 r = g + o - f;
        vec2 diff = r - bestOffset;
        if (dot(diff, diff) > 0.0001) {
          vec2 dir = normalize(diff);
          float d = dot(0.5 * (bestOffset + r), dir);
          if (d < edgeDist) {
            edgeDist = d;
            edgeDir = dir;
          }
        }
      }
    }

    vec2 cellSeed = hash22(bestCell);
    vec3 baseCol = jewelColor(cellSeed.x);

    // Subtle internal glass thickness variation + sunlit glow
    float glassGrad = 0.72 + 0.35 * (1.0 - length(bestOffset));
    float ripple = 0.92 + 0.08 * sin(bestOffset.x * 16.0 + bestOffset.y * 12.0 + cellSeed.y * 6.28);
    vec3 glass = baseCol * glassGrad * ripple;

    // Directional bevel highlight near cell borders
    vec2 lightDir = normalize(vec2(-0.65, 0.76));
    float bevelMask = smoothstep(uLeadWidth + 0.13, uLeadWidth, edgeDist);
    float bevelLight = dot(-edgeDir, lightDir);
    glass += vec3(1.0, 0.94, 0.82) * max(bevelLight, 0.0) * bevelMask * uBevelStrength * 0.65;
    glass -= vec3(0.18, 0.14, 0.22) * max(-bevelLight, 0.0) * bevelMask * uBevelStrength * 0.45;

    // Dark leaded came border
    float lead = smoothstep(uLeadWidth, uLeadWidth + 0.014, edgeDist);
    vec3 leadCol = vec3(0.05, 0.05, 0.065);
    vec3 col = mix(leadCol, glass, lead);

    // Subtle global backlighting vignette
    float backlight = 1.08 - 0.36 * dot(uv, uv);
    col *= clamp(backlight, 0.55, 1.15);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

function renderFrame(seconds) {
  uniforms.uTime.value = seconds * DRIFT_SPEED;
  renderer.render(scene, camera);
}

renderFrame(1.4);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.4);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
