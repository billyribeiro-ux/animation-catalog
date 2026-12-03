/**
 * Pulsar with sweeping lighthouse beams and a bow-shock shell. Two opposed additive cones
 * spin on a tilted axis; their soft profile is a fragment-shader falloff across the cone's
 * circumference and length. A fresnel ellipsoid offset along the star's drift direction
 * shimmers as the bow shock, the core flares whenever a beam swings through the camera
 * direction, and a twinkling point starfield fills the dark.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_RATE = 1.15; // radians per second of the beam sweep
const TILT = [0.45, 0.18]; // beam axis tilt, x and z
const BEAM_LENGTH = 12;
const BEAM_ALPHA = 0.75;
const SHELL_RADIUS = 1.5; // bow-shock ellipsoid stretch along drift
const STAR_COUNT = 5200;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const flashEl = document.querySelector('[data-flash]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060e');
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(2.5, 1.2, 9);
camera.lookAt(0, 0, 0);

// --- Star field -------------------------------------------------------------------------------
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const starGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(STAR_COUNT * 3);
  const tw = new Float32Array(STAR_COUNT * 2);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 70 + random() * 90;
    const th = Math.acos(2 * random() - 1);
    const ph = random() * Math.PI * 2;
    pos[i * 3 + 0] = r * Math.sin(th) * Math.cos(ph);
    pos[i * 3 + 1] = r * Math.cos(th);
    pos[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
    tw[i * 2 + 0] = random() * Math.PI * 2;
    tw[i * 2 + 1] = 0.4 + random() * 2.2;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aTw', new THREE.BufferAttribute(tw, 2));
}
const starUniforms = { uTime: { value: 0 }, uPointScale: { value: 1 } };
const stars = new THREE.Points(
  starGeo,
  new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec2 aTw;
      uniform float uTime;
      uniform float uPointScale;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vA = 0.55 + 0.45 * sin(uTime * aTw.y + aTw.x);
        gl_PointSize = (0.5 + fract(aTw.x) * 1.1) * uPointScale * 0.55 / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.05, length(c));
        gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * m * vA, m * vA);
      }
    `,
  })
);
stars.frustumCulled = false;
scene.add(stars);

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// --- Core -------------------------------------------------------------------------------------
const core = new THREE.Mesh(
  new THREE.SphereGeometry(0.34, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xeef3ff })
);
scene.add(core);
const coreGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(210, 228, 255, 0.95)', 'rgba(90, 110, 255, 0)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
coreGlow.scale.setScalar(2.6);
scene.add(coreGlow);

// --- Beams ------------------------------------------------------------------------------------
const beamUniforms = { uTime: { value: 0 }, uAlpha: { value: BEAM_ALPHA } };
function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vCuv;
      varying float vY;
      void main() {
        vCuv = uv;
        vY = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vCuv;
      varying float vY;
      void main() {
        float d = abs(vCuv.x - 0.5) * 2.0;
        float edge = pow(max(0.0, 1.0 - d), 1.7);
        float len = clamp(-vY / ${BEAM_LENGTH.toFixed(1)}, 0.0, 1.0);
        float fall = pow(1.0 - len, 1.2) * smoothstep(0.0, 0.08, len);
        float streak = 0.82 + 0.18 * sin(vCuv.x * 50.0 + uTime * 4.0);
        vec3 col = mix(vec3(0.85, 0.92, 1.0), vec3(0.55, 0.45, 1.0), len);
        gl_FragColor = vec4(col, edge * fall * streak * uAlpha);
      }
    `,
  });
}
const tilt = new THREE.Group();
tilt.rotation.set(TILT[0], 0, TILT[1]);
scene.add(tilt);
const spin = new THREE.Group();
tilt.add(spin);

function makeBeam(radius, alphaScale) {
  const g = new THREE.ConeGeometry(radius, BEAM_LENGTH, 24, 1, true);
  g.translate(0, -BEAM_LENGTH / 2, 0); // apex at the origin, opens down -y
  const down = new THREE.Mesh(g, beamMaterial());
  spin.add(down);
  const up = new THREE.Mesh(g, beamMaterial());
  up.rotation.x = Math.PI;
  spin.add(up);
  return [down, up];
}
const narrow = makeBeam(0.5, 1);
const wide = makeBeam(1.3, 1);

// --- Bow shock shell --------------------------------------------------------------------------
const shellUniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
const shell = new THREE.Mesh(
  new THREE.SphereGeometry(1, 40, 24),
  new THREE.ShaderMaterial({
    uniforms: shellUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vN;
      varying vec3 vW;
      varying vec2 vUv;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlash;
      varying vec3 vN;
      varying vec3 vW;
      varying vec2 vUv;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.0);
        float bands = 0.72 + 0.28 * sin(vUv.x * 40.0 - uTime * 2.5);
        vec3 col = mix(vec3(0.3, 0.75, 0.95), vec3(0.75, 0.5, 1.0), vUv.y);
        gl_FragColor = vec4(col, fres * bands * (0.38 + 0.35 * uFlash));
      }
    `,
  })
);
shell.scale.set(SHELL_RADIUS, 0.9, 0.95);
shell.position.x = 0.55;
scene.add(shell);

// Faint nebula backdrop.
const nebula = new THREE.Mesh(
  new THREE.SphereGeometry(180, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float band = smoothstep(0.1, 0.5, d.y) * 0.06;
        vec3 col = vec3(0.09, 0.07, 0.2) * band;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
nebula.renderOrder = -2;
scene.add(nebula);

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  starUniforms.uPointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();

const beamDirW = new THREE.Vector3();
const toCam = new THREE.Vector3();
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  starUniforms.uTime.value = t;
  beamUniforms.uTime.value = t;
  shellUniforms.uTime.value = t;
  spin.rotation.y = t * SPIN_RATE;
  core.rotation.y = t * SPIN_RATE * 3;

  // Flare when a beam sweeps through the camera direction.
  narrow[0].getWorldDirection(beamDirW).negate(); // +y axis of the beam group
  toCam.copy(camera.position).normalize();
  const flash = Math.pow(Math.max(beamDirW.dot(toCam), 0), 50);
  shellUniforms.uFlash.value = flash;
  coreGlow.scale.setScalar(2.4 + flash * 3.2);
  beamUniforms.uAlpha.value = BEAM_ALPHA + flash * 0.5;

  phaseEl.textContent = `${String(Math.floor(((t * SPIN_RATE * 180) / Math.PI) % 360)).padStart(3, '0')}°`;
  flashEl.textContent = flash > 0.12 ? '▲ DETECTED' : '—';

  camera.position.x = 2.5 + Math.sin(t * 0.07) * 0.6;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
