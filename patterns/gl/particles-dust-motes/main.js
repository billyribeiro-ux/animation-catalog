/**
 * Dust motes drifting in a light beam.
 *
 * The beam is a slanted open cylinder with an additive shader that fades at its silhouette,
 * along its length, and through slow moving bands. The motes are GPU sprites: each drifts on
 * two layered sine currents, falls at its own rate and wraps, and its brightness is computed
 * per vertex from the distance to the beam's axis line — lit inside the shaft, nearly
 * invisible outside it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 12000; // dust motes
const BEAM_RADIUS = 1.5; // metres at the wide end of the shaft
const BEAM_LEN = 7; // metres of shaft
const FALL_MIN = 0.02; // slowest fall, metres per second
const FALL_MAX = 0.05; // fastest fall
const SIZE = 0.052; // world size of a mote; roughly 2-3 px at 5 m from the camera
const SWAY = 0.25; // camera sway amplitude, metres
// ---------------------------------------------------------------------------------------------

const BEAM_A = new THREE.Vector3(-4.3, 3.5, -1.4);
const BEAM_DIR = new THREE.Vector3(1.5, -1.05, 0.5).normalize();

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120e0a');
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 60);

// The room: floor and two dim walls, barely lifted by a warm hemisphere.
const floorMat = new THREE.MeshStandardMaterial({ color: 0x191411, roughness: 1 });
const wallMat = new THREE.MeshStandardMaterial({ color: 0x110d0a, roughness: 1 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 26), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -1;
scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(34, 10), wallMat);
backWall.position.set(0, 5, -5.2);
scene.add(backWall);
const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), wallMat);
sideWall.rotation.y = Math.PI / 2;
sideWall.position.set(-5.5, 5, -1);
scene.add(sideWall);

scene.add(new THREE.HemisphereLight(0x33281c, 0x0c0906, 0.8));
const shaft = new THREE.DirectionalLight(0xffd9a4, 0.45);
shaft.position.set(-4, 6, 1);
scene.add(shaft);

function makeRadialTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.4, 'rgba(255, 255, 255, 0.28)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
const radial = makeRadialTexture();

// The shaft of light.
const beamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#ffd9a4') },
    uIntensity: { value: 0.3 },
    uBeamA: { value: BEAM_A },
    uBeamDir: { value: BEAM_DIR },
    uBeamLen: { value: BEAM_LEN },
  },
  vertexShader: `
    varying vec3 vWorld;
    varying vec3 vNormalW;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uTime;
    uniform vec3 uBeamA;
    uniform vec3 uBeamDir;
    uniform float uBeamLen;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    void main() {
      vec3 v = normalize(cameraPosition - vWorld);
      float facing = abs(dot(normalize(vNormalW), v));
      float body = pow(facing, 1.7);
      float s = dot(vWorld - uBeamA, uBeamDir);
      float ends = smoothstep(0.3, 1.6, s) * (1.0 - smoothstep(uBeamLen - 1.3, uBeamLen, s));
      float bands = 0.8 + 0.2 * sin(s * 2.6 - uTime * 0.55 + sin(s * 1.3 - uTime * 0.21) * 1.2);
      gl_FragColor = vec4(uColor * (body * ends * bands * uIntensity), 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const beamGeo = new THREE.CylinderGeometry(0.55, BEAM_RADIUS, BEAM_LEN, 24, 1, true);
const beam = new THREE.Mesh(beamGeo, beamMat);
beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), BEAM_DIR);
beam.position.copy(BEAM_A).addScaledVector(BEAM_DIR, BEAM_LEN / 2);
scene.add(beam);

// Glow at the window and a pool where the shaft lands.
const glowMat = new THREE.MeshBasicMaterial({
  map: radial,
  color: 0xffd9a4,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2), glowMat);
windowGlow.position.copy(BEAM_A).addScaledVector(BEAM_DIR, -0.18);
windowGlow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), BEAM_DIR.clone().negate());
scene.add(windowGlow);

const impact = BEAM_A.clone().addScaledVector(BEAM_DIR, -BEAM_A.y / BEAM_DIR.y);
const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
pool.rotation.x = -Math.PI / 2;
pool.position.set(impact.x, 0.02, impact.z);
pool.scale.setScalar(3.4);
pool.material = glowMat.clone();
pool.material.opacity = 0.4;
scene.add(pool);

// The motes.
const positions = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 3);
for (let i = 0; i < COUNT; i++) {
  positions[i * 3] = -4.5 + Math.random() * 9;
  positions[i * 3 + 1] = Math.random() * 4.2;
  positions[i * 3 + 2] = -4 + Math.random() * 6.5;
  seeds[i * 3] = Math.random();
  seeds[i * 3 + 1] = Math.random();
  seeds[i * 3 + 2] = Math.random();
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
moteGeo.setAttribute('aRand', new THREE.BufferAttribute(seeds, 3));

const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uSize: { value: SIZE },
    uBeamA: { value: BEAM_A },
    uBeamDir: { value: BEAM_DIR },
    uBeamRadius: { value: BEAM_RADIUS },
    uBeamLen: { value: BEAM_LEN },
    uDim: { value: new THREE.Color('#4d4034') },
    uLit: { value: new THREE.Color('#ffdca4') },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uSize;
    uniform vec3 uBeamA;
    uniform vec3 uBeamDir;
    uniform float uBeamRadius;
    uniform float uBeamLen;
    attribute vec3 aRand;
    varying float vGlow;
    varying float vTwinkle;
    void main() {
      vec3 p = position;
      float t = uTime;
      p.x += sin(t * 0.10 + aRand.x * 6.2831853) * 0.5 + sin(t * 0.041 + aRand.y * 6.2831853) * 0.28;
      p.z += cos(t * 0.083 + aRand.y * 6.2831853) * 0.3;
      p.y = mod(p.y - t * (0.02 + aRand.z * 0.03) * 1.0, 4.2);
      vec3 rel = p - uBeamA;
      float s = dot(rel, uBeamDir);
      vec3 closest = uBeamA + uBeamDir * s;
      float dist = distance(p, closest);
      float along = smoothstep(0.4, 1.8, s) * (1.0 - smoothstep(uBeamLen - 1.4, uBeamLen, s));
      vGlow = (1.0 - smoothstep(uBeamRadius * 0.3, uBeamRadius, dist)) * along;
      vTwinkle = 0.55 + 0.45 * sin(t * (0.35 + aRand.y * 0.5) + aRand.x * 6.2831853);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uSize * (0.6 + 0.8 * aRand.z) * (240.0 / max(1.0, -mv.z)), 1.0, 6.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uDim;
    uniform vec3 uLit;
    varying float vGlow;
    varying float vTwinkle;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;
      float fall = smoothstep(0.25, 0.03, r2);
      vec3 col = mix(uDim, uLit, vGlow);
      float a = fall * (0.05 + (0.12 + 0.75 * vGlow) * vTwinkle);
      gl_FragColor = vec4(col, a);
      #include <colorspace_fragment>
    }
  `,
});
const motes = new THREE.Points(moteGeo, moteMat);
motes.frustumCulled = false;
scene.add(motes);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  moteMat.uniforms.uTime.value = t;
  beamMat.uniforms.uTime.value = t;
  camera.position.set(0.8 + Math.sin(t * 0.1) * SWAY, 2.0 + Math.sin(t * 0.13) * 0.08, 5.4);
  camera.lookAt(-1.2, 1.5, -1.2);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
