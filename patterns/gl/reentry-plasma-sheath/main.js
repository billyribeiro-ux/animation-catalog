/**
 * Re-entry plasma sheath, on a clocked loop.
 *
 * A capsule crosses the frame edge of the atmosphere: cold soak lit by the limb, a
 * violet-orange plasma sheath building over the heat shield with ion trails streaming
 * aft, then the glow dying into a dark free fall with a cooling ember on the shield.
 * Every stage is a pure function of the loop clock, so the three captures always land
 * in three different states and slow frames never distort the burn.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12.4; // seconds of the whole re-entry cycle
const RAMP_START = 2.6; // seconds when the sheath begins to build
const RAMP_TIME = 0.7; // seconds of ramp-up
const FULL_END = 6.3; // seconds when peak heating ends
const DECAY_TIME = 0.7; // seconds for the glow to die
const FADE_START = 11.2; // seconds when the loop fades out to restart
const TRAIL_COUNT = 2600; // ion trail particles
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

const tempEl = document.querySelector('[data-temp]');
const velEl = document.querySelector('[data-vel]');
const phaseEl = document.querySelector('[data-phase]');
const fadeEl = document.querySelector('[data-fade]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
document.querySelector('.stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0d18');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 0.35, 6.2);
camera.lookAt(0.3, 0.25, 0);

scene.add(new THREE.HemisphereLight(0x2a3550, 0x0c0f18, 0.7));
const rim = new THREE.DirectionalLight(0x7f9fff, 1.15); // cold limb light on the shield
rim.position.set(-6, -3, 5);
scene.add(rim);
const underGlow = new THREE.PointLight(0x6a5fff, 12, 30, 2); // violet fill from the limb
underGlow.position.set(0, -4, -6);
scene.add(underGlow);
const burnLight = new THREE.PointLight(0xff8a3c, 0, 9, 2); // shock-front glow, keyed to the burn
burnLight.position.set(0.32, -1.5, 0.4);
scene.add(burnLight);

// Stars, kept behind everything.
{
  const count = 1500;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 85;
    pos[i * 3 + 1] = -15 + Math.random() * 85;
    pos[i * 3 + 2] = -25 - Math.random() * 65;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xc9d4ff, transparent: true, opacity: 0.8, depthWrite: false })
  );
  stars.renderOrder = -3;
  scene.add(stars);
}

// The atmospheric limb: a glowing arc across the lower frame with haze below it.
const limb = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 7),
  new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float px = vUv.x - 0.5;
        float edge = 0.68 - px * px * 0.22;
        float d = edge - vUv.y;
        float band = exp(-max(d, 0.0) * 8.0) * smoothstep(-0.008, 0.004, d);
        float line = exp(-(d * d) * 600.0);
        float haze = smoothstep(0.0, 0.35, d) * 0.5 * exp(-max(d, 0.0) * 3.0);
        float flick = 0.94 + 0.06 * sin(uTime * 2.1 + px * 9.0);
        vec3 col = mix(vec3(0.08, 0.14, 0.36), vec3(0.42, 0.25, 0.95), band);
        col += vec3(0.75, 0.84, 1.0) * line * 0.85;
        col += vec3(0.30, 0.22, 0.60) * haze;
        float a = clamp((band * 0.9 + line * 0.9 + haze) * flick, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  })
);
limb.position.set(0, -5.6, -30);
limb.renderOrder = -2;
scene.add(limb);

// The capsule: blunt heat shield forward, foil aft dome, tilted into the flight path.
const capsule = new THREE.Group();
capsule.position.set(0.9, -0.45, 0);
capsule.rotation.z = -0.5;
capsule.scale.setScalar(1.15);
scene.add(capsule);

const shieldMat = new THREE.MeshStandardMaterial({
  color: 0x4a3628,
  roughness: 0.9,
  metalness: 0.05,
  emissive: 0xff6a1e,
  emissiveIntensity: 0,
});
const shieldBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.98, 0.62, 40), shieldMat);
capsule.add(shieldBody);
const domeMat = new THREE.MeshStandardMaterial({ color: 0xb9c4cf, roughness: 0.32, metalness: 0.85 });
const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), domeMat);
dome.position.y = 0.31;
capsule.add(dome);
const band = new THREE.Mesh(
  new THREE.TorusGeometry(0.965, 0.045, 10, 40).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6, metalness: 0.4 })
);
band.position.y = -0.26;
capsule.add(band);

// Plasma sheath: a fresnel-and-streak shell hugging the shield, brightest at stagnation.
const sheathMat = new THREE.ShaderMaterial({
  uniforms: { uBurn: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vL;
    void main() {
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = normalize(-mv.xyz);
      vL = normalize(position);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform float uBurn;
    uniform float uTime;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vL;
    void main() {
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
      float band = 0.5 + 0.5 * sin(vL.y * 9.0 - uTime * 7.0 + vL.x * 5.0 + sin(vL.z * 8.0 + uTime * 4.0) * 0.9);
      float fine = 0.5 + 0.5 * sin(vL.y * 17.0 - uTime * 12.0 + vL.x * 8.0 + 1.7);
      float st = pow(clamp(-vL.y, 0.0, 1.0), 3.0);
      vec3 col = mix(vec3(0.44, 0.22, 1.0), vec3(1.0, 0.52, 0.16), smoothstep(0.15, 0.85, band));
      col = mix(col, vec3(1.0, 0.93, 0.82), st * 0.6);
      float a = uBurn * (0.2 + fres * 0.55 + band * 0.28 + fine * 0.1 + st * 0.5);
      gl_FragColor = vec4(col * a, a);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const sheath = new THREE.Mesh(new THREE.SphereGeometry(1.0, 48, 32), sheathMat);
sheath.scale.set(1.0, 1.3, 1.0);
sheath.position.y = -0.5;
capsule.add(sheath);

// Ion wake: a glowing cone streaming aft, streaks flowing away from the capsule.
const wakeMat = new THREE.ShaderMaterial({
  uniforms: { uBurn: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vL;
    void main() {
      vL = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uBurn;
    uniform float uTime;
    varying vec3 vL;
    void main() {
      float h = (vL.y + 1.0) / 2.0;
      float streak = 0.5 + 0.5 * sin(vL.y * 14.0 - uTime * 22.0 + sin(vL.x * 9.0 + uTime * 5.0) * 1.2);
      float a = uBurn * pow(1.0 - clamp(h, 0.0, 1.0), 1.5) * (0.22 + 0.5 * streak) * smoothstep(0.0, 0.12, h);
      vec3 col = mix(vec3(1.0, 0.6, 0.25), vec3(0.45, 0.25, 0.95), clamp(h * 1.4, 0.0, 1.0));
      gl_FragColor = vec4(col * a, a);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const wake = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.0, 36, 1, true), wakeMat);
wake.position.y = 1.45;
capsule.add(wake);

// Ion trail particles: spawn data baked once, positions computed in the vertex shader.
const trailGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(TRAIL_COUNT * 3);
  const jit = new Float32Array(TRAIL_COUNT * 3);
  const misc = new Float32Array(TRAIL_COUNT * 3);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.45;
    pos[i * 3] = 1.07 + Math.cos(a) * r * 0.6;
    pos[i * 3 + 1] = -0.14 + Math.sin(a) * r;
    pos[i * 3 + 2] = Math.cos(a) * r * 0.6;
    jit[i * 3] = (Math.random() * 2 - 1) * 0.3;
    jit[i * 3 + 1] = (Math.random() * 2 - 1) * 0.24;
    jit[i * 3 + 2] = (Math.random() * 2 - 1) * 0.3;
    misc[i * 3] = Math.random() * 1.4; // phase
    misc[i * 3 + 1] = 0.9 + Math.random() * 0.6; // life
    misc[i * 3 + 2] = 0.04 + Math.random() * 0.05; // world size
  }
  trailGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  trailGeo.setAttribute('aJit', new THREE.BufferAttribute(jit, 3));
  trailGeo.setAttribute('aMisc', new THREE.BufferAttribute(misc, 3));
}
const trailMat = new THREE.ShaderMaterial({
  uniforms: {
    uBurn: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 600 },
    uFlow: { value: 2.6 },
    uAft: { value: new THREE.Vector2(0.479, 0.878) },
  },
  vertexShader: `
    attribute vec3 aJit;
    attribute vec3 aMisc;
    uniform float uTime;
    uniform float uPx;
    uniform float uFlow;
    uniform vec2 uAft;
    varying float vA;
    varying float vMix;
    void main() {
      float age = mod(uTime - aMisc.x, aMisc.y);
      vec3 p = position + vec3(uAft, 0.0) * (age * uFlow) + aJit * (age * 0.6);
      vA = smoothstep(0.0, 0.06, age) * (1.0 - age / aMisc.y);
      vMix = clamp(age / 0.5, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = aMisc.z * (uPx / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform float uBurn;
    varying float vA;
    varying float vMix;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.14, d) * vA * uBurn * 0.85;
      if (a < 0.004) discard;
      vec3 col = mix(vec3(1.0, 0.78, 0.5), vec3(0.55, 0.35, 0.95), vMix);
      gl_FragColor = vec4(col, a);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const trails = new THREE.Points(trailGeo, trailMat);
trails.frustumCulled = false; // bounding sphere is computed from the baked spawn cloud
scene.add(trails);

function burnAt(t) {
  if (t < RAMP_START) return 0;
  if (t < RAMP_START + RAMP_TIME) return smooth((t - RAMP_START) / RAMP_TIME);
  if (t < FULL_END) return 1;
  if (t < FULL_END + DECAY_TIME) return 1 - smooth((t - FULL_END) / DECAY_TIME);
  return 0;
}
const emberAt = (t) => (t < FULL_END + 0.3 ? 0 : 0.55 * Math.exp(-(t - FULL_END - 0.3) / 2.2) + 0.07);

let lastPhase = '';
function updateChip(t, burn, ember) {
  const temp = `${Math.round(30 + burn * 1390 + ember * 400)}°C`;
  const vel = `${(7.82 - 0.95 * clamp01(t / 9.6)).toFixed(2)} km/s`;
  const phase = t < RAMP_START ? 'cold soak' : t < FULL_END + DECAY_TIME ? 'full burn' : 'free fall';
  tempEl.textContent = temp;
  velEl.textContent = vel;
  if (phase !== lastPhase) {
    phaseEl.textContent = phase;
    lastPhase = phase;
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const t = now % LOOP;
  const raw = burnAt(t);
  const flicker = raw > 0 ? 0.88 + 0.12 * (Math.sin(t * 31) * 0.5 + Math.sin(t * 17.3) * 0.5) : 0;
  const burn = raw * flicker;
  const ember = emberAt(t);

  capsule.position.set(
    0.9 + burn * 0.03 * Math.sin(t * 41) + 0.02 * Math.sin(now * 0.4),
    -0.45 + burn * 0.03 * Math.sin(t * 53 + 1.7) + 0.02 * Math.sin(now * 0.31 + 2.0),
    0
  );
  capsule.rotation.z = -0.5 + 0.18 * Math.sin(t * 0.35 + 1.0);
  capsule.rotation.y = 0.35 * Math.sin(t * 0.5);
  capsule.rotation.x = 0.08 * Math.sin(t * 0.27);

  // Dolly in for the cold soak and the descent so the capsule holds the frame;
  // pull back at peak heating to fit the whole sheath and wake.
  camera.position.set(0, 0.35, 4.7 + 1.5 * smooth(burn));
  // The descent tips the capsule low, so the cold stages aim a little under it to keep it whole.
  camera.lookAt(0.3, 0.25 - 0.12 * (1 - smooth(burn)), 0);

  shieldMat.emissiveIntensity = burn * 2.6 + ember * 1.1;
  sheathMat.uniforms.uBurn.value = burn;
  sheathMat.uniforms.uTime.value = t;
  wakeMat.uniforms.uBurn.value = burn;
  wakeMat.uniforms.uTime.value = t;
  trailMat.uniforms.uBurn.value = burn;
  trailMat.uniforms.uTime.value = t;
  burnLight.intensity = burn * 80 + ember * 10;
  limb.material.uniforms.uTime.value = now;

  updateChip(t, burn, ember);
  fadeEl.style.opacity = String(smooth((t - FADE_START) / 0.7));
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  trailMat.uniforms.uPx.value =
    renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
});
trailMat.uniforms.uPx.value =
  renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
