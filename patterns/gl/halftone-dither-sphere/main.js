/**
 * Halftone dither sphere: a lit 3D sphere and orbiting satellite shaded with screen-space
 * 8x8 ordered Bayer dithering and crisp duotone ink contrast over warm editorial paper.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DITHER_SCALE = 3.0; // pixel size of each ordered Bayer dither cell
const LIGHT_SPEED = 1.15; // angular velocity of the orbiting studio key light
const INK_COLOR = '#101b36'; // dark duotone ink color
const PAPER_COLOR = '#f4efe4'; // light duotone paper color
const DISPLACE_AMP = 0.085; // subtle sculptural surface wave relief on the sphere
const SPHERE_OFFSET_X = 1.18; // horizontal placement balancing left editorial column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const azimuthEl = document.querySelector('[data-azimuth]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.35, 7.6);
camera.lookAt(0, 0, 0);

const sharedUniforms = {
  uTime: { value: 0 },
  uLightDir: { value: new THREE.Vector3(0.7, 0.55, 0.45).normalize() },
  uInk: { value: new THREE.Color(INK_COLOR) },
  uPaper: { value: new THREE.Color(PAPER_COLOR) },
  uDitherScale: { value: DITHER_SCALE * Math.min(window.devicePixelRatio || 1, 1.25) },
  uDisplace: { value: DISPLACE_AMP },
};

const ditherShader = {
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uDisplace;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    void main() {
      vec3 pos = position;
      vec3 nrm = normal;

      // Subtle animated sculptural flutes so shading contours evolve cleanly
      float ripple = sin(pos.y * 5.2 + uTime * 1.6) * cos(pos.x * 4.4 - uTime * 1.1);
      pos += nrm * ripple * uDisplace;

      // Approximate perturbed normal from analytical derivative of the flute wave
      vec3 dPos = vec3(
        -sin(pos.x * 4.4 - uTime * 1.1) * sin(pos.y * 5.2 + uTime * 1.6) * 4.4,
         cos(pos.y * 5.2 + uTime * 1.6) * cos(pos.x * 4.4 - uTime * 1.1) * 5.2,
         0.0
      ) * uDisplace * 0.32;
      vec3 perturbed = normalize(nrm - dPos);

      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * perturbed);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uLightDir;
    uniform vec3 uInk;
    uniform vec3 uPaper;
    uniform float uDitherScale;

    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    // 4x4 recursive Bayer index helper returning [0, 15]
    float bayer4(vec2 p) {
      vec2 p2 = mod(floor(p), 4.0);
      vec2 hi = floor(p2 * 0.5);
      vec2 lo = mod(p2, 2.0);
      float coarse = hi.y * 2.0 + mod(hi.x + hi.y, 2.0);
      float fine = lo.y * 2.0 + mod(lo.x + lo.y, 2.0);
      return fine * 4.0 + coarse;
    }

    // 8x8 ordered Bayer threshold in [0, 1)
    float bayer8(vec2 fragCoord) {
      vec2 cell = floor(fragCoord / uDitherScale);
      vec2 sub = mod(cell, 2.0);
      float base = bayer4(floor(cell * 0.5));
      float fine = sub.y * 2.0 + mod(sub.x + sub.y, 2.0);
      return (fine * 16.0 + base + 0.5) / 64.0;
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(uLightDir);
      vec3 H = normalize(L + V);

      // High-contrast studio lighting: key diffuse, crisp specular lobe, and subtle bounce rim
      float ndotl = dot(N, L);
      float diffuse = clamp(ndotl * 0.62 + 0.38, 0.0, 1.0);
      float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.65;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.24;

      // Silhouette contour outline in solid ink for Swiss print clarity
      float outline = smoothstep(0.18, 0.28, max(dot(N, V), 0.0));

      float lumaVal = clamp(diffuse * 0.86 + spec + rim - 0.08, 0.0, 1.0);
      // Slight contrast S-curve to accentuate midtone Bayer patterns
      lumaVal = smoothstep(0.06, 0.94, lumaVal);

      float threshold = bayer8(gl_FragCoord.xy);
      float litBit = step(threshold, lumaVal) * outline;

      vec3 finalCol = mix(uInk, uPaper, litBit);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
};

const heroGroup = new THREE.Group();
scene.add(heroGroup);

const sphereMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  vertexShader: ditherShader.vertexShader,
  fragmentShader: ditherShader.fragmentShader,
});

const heroSphere = new THREE.Mesh(new THREE.SphereGeometry(1.72, 72, 72), sphereMat);
heroGroup.add(heroSphere);

// Clean orbiting satellite sphere sharing the same screen-space Bayer dither shader
const satUniforms = {
  ...sharedUniforms,
  uDisplace: { value: 0.0 },
};
const satMat = new THREE.ShaderMaterial({
  uniforms: satUniforms,
  vertexShader: ditherShader.vertexShader,
  fragmentShader: ditherShader.fragmentShader,
});
const satellite = new THREE.Mesh(new THREE.SphereGeometry(0.36, 36, 36), satMat);
heroGroup.add(satellite);

// Thin ink orbital ring accentuating the 3D print geometry
const orbitRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.38, 0.016, 12, 120),
  new THREE.MeshBasicMaterial({ color: INK_COLOR })
);
orbitRing.rotation.x = Math.PI * 0.38;
orbitRing.rotation.y = -0.24;
heroGroup.add(orbitRing);

function updateLayout() {
  const wide = window.innerWidth >= 860;
  heroGroup.position.set(wide ? SPHERE_OFFSET_X : 0, wide ? 0 : -0.35, 0);
  heroGroup.scale.setScalar(wide ? 1.0 : 0.78);
}
updateLayout();

window.addEventListener('resize', () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  sharedUniforms.uDitherScale.value = DITHER_SCALE * dpr;
  updateLayout();
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 0.5;
  sharedUniforms.uTime.value = t;

  // Orbit the key light so the Bayer shadow terminator sweeps unmistakably across the sphere
  const az = t * LIGHT_SPEED + 0.75;
  sharedUniforms.uLightDir.value.set(Math.cos(az) * 0.88, 0.42 + Math.sin(t * 0.7) * 0.24, Math.sin(az) * 0.88).normalize();

  // Move satellite along the inclined orbital ring
  const satAngle = t * 0.95 + 0.6;
  const localPos = new THREE.Vector3(Math.cos(satAngle) * 2.38, Math.sin(satAngle) * 2.38, 0);
  localPos.applyEuler(orbitRing.rotation);
  satellite.position.copy(localPos);

  heroSphere.rotation.y = t * 0.35;

  const deg = Math.round(((az * 180) / Math.PI) % 360);
  azimuthEl.textContent = `LIGHT AZIMUTH ${String((deg + 360) % 360).padStart(3, '0')}°`;

  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
