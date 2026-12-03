/**
 * 3D procedural noise terrain shaded with razor-sharp glowing elevation contour lines at
 * regular vertical intervals using screen-space fwidth anti-aliasing and seamless radial fog.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 20; // terrain patch width and depth in world units
const GRID_SEGMENTS = 150; // mesh subdivisions along each axis (45k triangles)
const TERRAIN_HEIGHT = 3.1; // vertical elevation scale of ridges and basins
const CONTOUR_STEP = 0.24; // height interval between minor elevation contours
const MAJOR_EVERY = 4.0; // every Nth contour renders as a thicker amber index line
const DRIFT_SPEED = 0.42; // terrain scroll velocity along the survey heading
const SCAN_SPEED = 0.95; // vertical elevation scanner sweep frequency
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const scanOut = document.querySelector('[data-scan]');
const driftOut = document.querySelector('[data-drift]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070c0e');

const camera = new THREE.PerspectiveCamera(
  42,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  80
);
camera.position.set(-5.8, 6.2, 9.4);
camera.lookAt(0.4, 0.35, -0.4);

const terrainUniforms = {
  uTime: { value: 0 },
  uHeight: { value: TERRAIN_HEIGHT },
  uContourStep: { value: CONTOUR_STEP },
  uMajorEvery: { value: MAJOR_EVERY },
  uDriftSpeed: { value: DRIFT_SPEED },
  uScanSpeed: { value: SCAN_SPEED },
  uBgColor: { value: new THREE.Color('#070c0e') },
};

const terrainGeom = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE, GRID_SEGMENTS, GRID_SEGMENTS);
terrainGeom.rotateX(-Math.PI / 2);

const terrainMaterial = new THREE.ShaderMaterial({
  uniforms: terrainUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uHeight;
    uniform float uDriftSpeed;

    varying float vElevation;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying vec2 vWorldXZ;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float evalHeight(vec2 xz) {
      vec2 q = xz * 0.24 + vec2(uTime * uDriftSpeed * 0.38, -uTime * uDriftSpeed);
      float sum = 0.0;
      float amp = 0.56;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);

      for (int i = 0; i < 4; i++) {
        float n = vnoise(q);
        // Blend smooth hills with crisp ridged alpine crests.
        float ridge = 1.0 - abs(n * 2.0 - 1.0);
        sum += mix(n, ridge * ridge, 0.58) * amp;
        q = rot * q * 2.05 + vec2(1.7, 9.2);
        amp *= 0.48;
      }

      // Frame a slight central massif so peaks read cleanly inside the viewport.
      float radial = exp(-dot(xz, xz) * 0.011);
      return (sum * 1.15 - 0.34) * uHeight * (0.62 + 0.55 * radial);
    }

    void main() {
      vec3 pos = position;
      float h = evalHeight(pos.xz);
      pos.y = h;

      // Finite-difference surface normal for crisp cartographic hillshading.
      float eps = 0.14;
      float hx = evalHeight(pos.xz + vec2(eps, 0.0));
      float hz = evalHeight(pos.xz + vec2(0.0, eps));
      vec3 tangentX = vec3(eps, hx - h, 0.0);
      vec3 tangentZ = vec3(0.0, hz - h, eps);
      vNormalDir = normalize(cross(tangentZ, tangentX));

      vElevation = h;
      vWorldXZ = pos.xz;
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uContourStep;
    uniform float uMajorEvery;
    uniform float uScanSpeed;
    uniform vec3 uBgColor;

    varying float vElevation;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying vec2 vWorldXZ;

    // Derivative-antialiased repeating line mask along scalar coordinate v.
    float contourLine(float v, float widthPx) {
      float f = abs(fract(v - 0.5) - 0.5);
      float df = max(fwidth(v), 0.0005);
      return 1.0 - smoothstep(df * (widthPx - 0.65), df * (widthPx + 0.65), f);
    }

    void main() {
      vec3 N = normalize(vNormalDir);
      vec3 lightDir = normalize(vec3(0.6, 0.78, 0.36));
      float hill = clamp(dot(N, lightDir) * 0.5 + 0.5, 0.0, 1.0);

      // Subtle elevation-graded dark cartographic relief fill.
      float elevNorm = clamp((vElevation + 0.4) / 2.6, 0.0, 1.0);
      vec3 valleyCol = vec3(0.032, 0.062, 0.072);
      vec3 slopeCol = vec3(0.068, 0.125, 0.140);
      vec3 peakCol = vec3(0.115, 0.185, 0.195);
      vec3 relief = mix(valleyCol, mix(slopeCol, peakCol, elevNorm), hill);

      // Faint cartographic coordinate grid etched across the slopes.
      float gx = contourLine(vWorldXZ.x * 0.5, 0.85);
      float gz = contourLine(vWorldXZ.y * 0.5, 0.85);
      float grid = max(gx, gz) * 0.16;

      // Crisp minor and major glowing elevation contour lines.
      float minor = contourLine(vElevation / uContourStep, 1.25);
      float major = contourLine(vElevation / (uContourStep * uMajorEvery), 2.05);

      // Active altitude scanner ribbon gliding smoothly up and down the terrain peaks.
      float scanH = 0.25 + 1.55 * (0.5 + 0.5 * sin(uTime * uScanSpeed));
      float scanDist = abs(vElevation - scanH);
      float scanBand = exp(-scanDist * scanDist * 26.0);
      float scanEdge = exp(-scanDist * 18.0);

      vec3 minorCol = mix(vec3(0.12, 0.72, 0.62), vec3(0.28, 0.96, 0.78), elevNorm);
      vec3 majorCol = vec3(1.0, 0.84, 0.48);

      vec3 col = relief + vec3(0.12, 0.34, 0.32) * grid;
      col = mix(col, minorCol * (0.72 + 0.55 * hill), minor * 0.84);
      col = mix(col, majorCol * 1.12, major * 0.96);

      // Luminous bloom boost where the elevation scanner sweeps across contour ridges.
      col += vec3(1.0, 0.84, 0.46) * scanBand * (0.28 + 0.95 * max(minor, major));
      col += vec3(0.26, 0.95, 0.80) * scanEdge * 0.16;

      // Seamless radial distance fade directly into exact background color (zero horizon seam).
      float edgeDist = length(vWorldXZ) / 9.8;
      float fade = smoothstep(0.62, 1.0, edgeDist);
      col = mix(col, uBgColor, fade);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const terrainMesh = new THREE.Mesh(terrainGeom, terrainMaterial);
terrainMesh.position.set(0.35, -0.55, 0);
scene.add(terrainMesh);

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.05;
  smY += (ptrY - smY) * 0.05;

  terrainUniforms.uTime.value = elapsed;

  const orbit = -0.52 + Math.sin(elapsed * 0.24) * 0.26 + smX * 0.22;
  const dist = 11.4;
  camera.position.set(
    Math.sin(orbit) * dist,
    5.85 + Math.cos(elapsed * 0.32) * 0.35 - smY * 0.8,
    Math.cos(orbit) * dist
  );
  camera.lookAt(0.45, 0.15, -0.35);

  const scanH = 0.25 + 1.55 * (0.5 + 0.5 * Math.sin(elapsed * SCAN_SPEED));
  const meters = Math.round(980 + scanH * 620);
  scanOut.textContent = `${meters.toLocaleString('en-US')} m`;
  driftOut.textContent = `${(elapsed * DRIFT_SPEED * 1.4).toFixed(1).padStart(4, '0')} km`;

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
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
