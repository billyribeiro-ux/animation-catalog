/**
 * Liquid Gold Ripple Sheet.
 *
 * A finely subdivided Three.js plane undulating with multi-frequency directional and radial
 * sine waves. Analytical vertex-shader partial derivatives yield silky liquid normals shaded
 * against a procedural warm studio softbox HDRI with authentic 24K gold Fresnel reflectance.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHEET_WIDTH = 28; // world-space width of the liquid metal sheet
const SHEET_DEPTH = 22; // world-space depth of the liquid metal sheet
const SEGMENTS_X = 148; // horizontal mesh subdivisions (~38k triangles)
const SEGMENTS_Y = 128; // depth mesh subdivisions
const RIPPLE_SPEED = 1.45; // time multiplier for wave propagation
const RIPPLE_HEIGHT = 0.72; // overall vertical amplitude of the molten undulations
const METAL_GLOSS = 110.0; // specular sharpness of overhead studio softbox reflections
const STUDIO_SWEEP = 0.52; // angular drift speed of the warm overhead studio lights
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const freqEl = document.querySelector('[data-freq]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#140d05');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8.2, 10.6);
camera.lookAt(0, -0.4, -1.2);

const uniforms = {
  uTime: { value: 0 },
  uAmp: { value: RIPPLE_HEIGHT },
  uGloss: { value: METAL_GLOSS },
  uStudioAngle: { value: 0 },
  uPointer: { value: new THREE.Vector2(0, 0) },
};

const sheetGeo = new THREE.PlaneGeometry(SHEET_WIDTH, SHEET_DEPTH, SEGMENTS_X, SEGMENTS_Y);
sheetGeo.rotateX(-Math.PI / 2);

const sheetMesh = new THREE.Mesh(
  sheetGeo,
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmp;
      uniform vec2 uPointer;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vElev;

      // Sum 5 directional & radial harmonics + exact partial derivatives for silky liquid normals
      vec3 waveHeightAndGrad(vec2 p, float t) {
        float h = 0.0;
        float dhdx = 0.0;
        float dhdz = 0.0;

        // Harmonic 1: Broad diagonal swell
        vec2 d1 = normalize(vec2(0.76, 0.65));
        float f1 = dot(p, d1) * 0.62 - t * 1.15;
        float a1 = 0.48 * uAmp;
        h += sin(f1) * a1;
        dhdx += cos(f1) * a1 * 0.62 * d1.x;
        dhdz += cos(f1) * a1 * 0.62 * d1.y;

        // Harmonic 2: Counter-propagating cross wave
        vec2 d2 = normalize(vec2(-0.52, 0.85));
        float f2 = dot(p, d2) * 0.94 + t * 0.92;
        float a2 = 0.32 * uAmp;
        h += sin(f2) * a2;
        dhdx += cos(f2) * a2 * 0.94 * d2.x;
        dhdz += cos(f2) * a2 * 0.94 * d2.y;

        // Harmonic 3: Mid-frequency satin fold
        vec2 d3 = normalize(vec2(0.94, -0.34));
        float f3 = dot(p, d3) * 1.48 - t * 1.55;
        float a3 = 0.16 * uAmp;
        h += sin(f3) * a3;
        dhdx += cos(f3) * a3 * 1.48 * d3.x;
        dhdz += cos(f3) * a3 * 1.48 * d3.y;

        // Harmonic 4: Fine shimmering cross-ripple
        vec2 d4 = normalize(vec2(-0.88, -0.47));
        float f4 = dot(p, d4) * 2.35 + t * 2.05;
        float a4 = 0.075 * uAmp;
        h += sin(f4) * a4;
        dhdx += cos(f4) * a4 * 2.35 * d4.x;
        dhdz += cos(f4) * a4 * 2.35 * d4.y;

        // Harmonic 5: Expanding concentric ring ripple centered near pointer/focus
        vec2 center = vec2(uPointer.x * 4.5 + sin(t * 0.45) * 2.2, uPointer.y * 3.5 + cos(t * 0.35) * 1.6);
        vec2 rel = p - center;
        float dist = length(rel) + 0.001;
        float env = exp(-dist * 0.13);
        float f5 = dist * 1.65 - t * 2.6;
        float a5 = 0.22 * uAmp * env;
        h += sin(f5) * a5;
        float dr = cos(f5) * a5 * 1.65 - sin(f5) * a5 * 0.13;
        dhdx += dr * (rel.x / dist);
        dhdz += dr * (rel.y / dist);

        return vec3(h, dhdx, dhdz);
      }

      void main() {
        vec3 pos = position;
        vec3 wg = waveHeightAndGrad(pos.xz, uTime);
        pos.y += wg.x;

        vec3 n = normalize(vec3(-wg.y, 1.0, -wg.z));
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * n);
        vElev = wg.x;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uGloss;
      uniform float uStudioAngle;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vElev;

      // Procedural warm studio environment map with overhead softboxes and burnished rim strips
      vec3 sampleStudioEnv(vec3 R, float ang) {
        // Rotate reflection around Y so studio softboxes glide smoothly over molten ripples
        float c = cos(ang);
        float s = sin(ang);
        vec3 r = vec3(R.x * c - R.z * s, R.y, R.x * s + R.z * c);

        // Deep espresso-bronze dark studio chamber
        vec3 env = mix(vec3(0.055, 0.028, 0.009), vec3(0.22, 0.125, 0.036), smoothstep(-0.3, 0.7, r.y));

        // Main warm champagne overhead softbox
        vec3 box1Dir = normalize(vec3(0.32, 0.86, 0.38));
        float b1 = pow(max(dot(r, box1Dir), 0.0), 14.0);
        float b1Core = smoothstep(0.86, 0.96, dot(r, box1Dir));
        env += vec3(1.0, 0.88, 0.62) * (b1 * 1.6 + b1Core * 2.2);

        // Secondary linear studio strip light across the left horizon
        vec3 stripDir = normalize(vec3(-0.78, 0.44, 0.44));
        float strip = pow(max(dot(r, stripDir), 0.0), 9.0);
        env += vec3(1.0, 0.72, 0.34) * strip * 1.55;

        // Warm copper backlight strip giving bright gold edges along wave ridges
        vec3 rimDir = normalize(vec3(-0.12, 0.36, -0.92));
        float rim = pow(max(dot(r, rimDir), 0.0), 6.0);
        env += vec3(0.95, 0.56, 0.16) * rim * 1.35;

        // Horizontal studio reflection bands for unmistakable liquid-chrome curvature reading
        float bands = smoothstep(0.68, 0.92, sin(r.y * 11.0 + r.x * 3.5));
        env += vec3(0.85, 0.62, 0.24) * bands * 0.45 * smoothstep(-0.1, 0.8, r.y);

        return env;
      }

      void main() {
        vec3 N = normalize(vNormal);
        // Subtle micro-shimmer normal detail for liquid sheen
        float microX = sin(vWorldPos.x * 4.5 + uTime * 2.1) * cos(vWorldPos.z * 3.8 - uTime * 1.7);
        float microZ = cos(vWorldPos.x * 3.9 - uTime * 1.9) * sin(vWorldPos.z * 4.7 + uTime * 2.3);
        N = normalize(N + vec3(microX, 0.0, microZ) * 0.032);

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);
        float NdotV = clamp(dot(N, V), 0.0, 1.0);

        // Conductor Fresnel for 24K gold: F0 = (1.00, 0.78, 0.34)
        vec3 F0 = vec3(1.0, 0.78, 0.33);
        vec3 fresnel = F0 + (vec3(1.0) - F0) * pow(1.0 - NdotV, 5.0);

        vec3 envRefl = sampleStudioEnv(R, uStudioAngle);

        // Sharp specular studio highlights
        vec3 lKey = normalize(vec3(0.35, 0.85, 0.40));
        vec3 lRim = normalize(vec3(-0.65, 0.52, -0.55));
        float spec1 = pow(max(dot(N, normalize(lKey + V)), 0.0), uGloss);
        float spec2 = pow(max(dot(N, normalize(lRim + V)), 0.0), uGloss * 0.55);

        // Rich burnished bronze-gold color modulation between troughs and crests
        vec3 goldTint = mix(vec3(0.76, 0.48, 0.14), vec3(1.0, 0.86, 0.48), smoothstep(-0.65, 0.75, vElev));
        vec3 col = envRefl * fresnel * goldTint * 1.28;
        col += vec3(1.0, 0.96, 0.84) * spec1 * 1.65;
        col += vec3(1.0, 0.76, 0.36) * spec2 * 0.72;

        // Subtle warm dark vignette at far sheet distance to blend cleanly with dark bronze background
        float dist = length(vWorldPos.xz);
        float edgeFade = smoothstep(9.5, 16.5, dist);
        col = mix(col, vec3(0.075, 0.042, 0.014), edgeFade * 0.85);

        // ACES-inspired filmic curve preserving warm gold saturation
        col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.05));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(sheetMesh);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const startTime = performance.now();

function renderAt(now) {
  const elapsed = (now - startTime) * 0.001;
  const t = elapsed * RIPPLE_SPEED + 1.4;
  uniforms.uTime.value = t;
  uniforms.uStudioAngle.value = elapsed * STUDIO_SWEEP;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;
  uniforms.uPointer.value.set(pointer.x, pointer.y);

  camera.position.set(
    Math.sin(elapsed * 0.32) * 1.2 + pointer.x * 1.4,
    8.1 + Math.cos(elapsed * 0.45) * 0.35,
    10.4 + Math.sin(elapsed * 0.25) * 0.5
  );
  camera.lookAt(pointer.x * 0.5, -0.35, -1.1);

  const hz = (4.7 + Math.sin(elapsed * 1.4) * 0.35).toFixed(2);
  freqEl.textContent = `${hz} HZ · 999.9`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
