/**
 * Sparks flying from a point.
 *
 * Every spark is solved analytically in the vertex shader — no simulation state. Each sprite
 * gets a random cone velocity and a staggered clock; position is initial velocity times the
 * drag integral plus a gravity term, and heat (1 - life fraction) drives a white-to-ember
 * colour ramp and the sprite size. Additive blending keeps the fountain luminous.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 9000; // spark sprites
const LIFE = 2.4; // seconds a spark burns at most
const SPEED = 4.2; // initial upward velocity, metres per second
const SPREAD = 0.55; // cone half-width of the initial velocity
const GRAVITY = 4.2; // metres per second squared
const DRAG = 1.15; // exponential drag on the initial velocity
const SIZE = 0.075; // world size of a spark; roughly 3-4 px at 6 m from the camera
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0807');
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 60);

// Ground the fountain: dark floor, an anvil pedestal, warm light where the sparks strike.
const ORIGIN = new THREE.Vector3(0, 1.15, 0);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.92 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const pedestal = new THREE.Mesh(
  new THREE.BoxGeometry(1.1, 0.9, 1.1),
  new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.5, metalness: 0.4 })
);
pedestal.position.set(0, 0.45, 0);
scene.add(pedestal);

scene.add(new THREE.AmbientLight(0x2a1c12, 1.2));
const strike = new THREE.PointLight(0xff8a3d, 26, 12, 2);
strike.position.set(0, 1.4, 0.3);
scene.add(strike);

// The sparks: positions are computed from attributes, so the buffer holds only random seeds.
const positions = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 4);
for (let i = 0; i < COUNT * 4; i++) seeds[i] = Math.random();
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
sparkGeo.setAttribute('aRand', new THREE.BufferAttribute(seeds, 4));

const sparkMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uOrigin: { value: ORIGIN },
    uLife: { value: LIFE },
    uSpeed: { value: SPEED },
    uSpread: { value: SPREAD },
    uGravity: { value: GRAVITY },
    uDrag: { value: DRAG },
    uSize: { value: SIZE },
    uHot: { value: new THREE.Color('#fff4d6') },
    uMid: { value: new THREE.Color('#ff8c2e') },
    uCool: { value: new THREE.Color('#8a1e08') },
  },
  vertexShader: `
    uniform float uTime;
    uniform vec3 uOrigin;
    uniform float uLife;
    uniform float uSpeed;
    uniform float uSpread;
    uniform float uGravity;
    uniform float uDrag;
    uniform float uSize;
    attribute vec4 aRand;
    varying float vHeat;
    varying float vFade;
    void main() {
      float life = uLife * (0.6 + 0.4 * aRand.w);
      float t = mod(uTime + aRand.x * life, life);
      float fr = t / life;
      float ang = aRand.y * 6.2831853;
      float rad = uSpread * sqrt(aRand.z);
      vec3 v0 = vec3(cos(ang) * rad, uSpeed * (0.5 + 0.9 * aRand.w), sin(ang) * rad);
      float keep = (1.0 - exp(-uDrag * t)) / uDrag;
      vec3 p = uOrigin + v0 * keep;
      p.y -= 0.5 * uGravity * t * t;
      vHeat = 1.0 - fr;
      vFade = smoothstep(0.0, 0.05, fr) * (1.0 - fr) * (1.0 - fr);
      vFade *= smoothstep(0.02, 0.35, p.y);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uSize * (0.55 + 0.85 * vHeat) * (280.0 / max(1.0, -mv.z)), 1.0, 9.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uHot;
    uniform vec3 uMid;
    uniform vec3 uCool;
    varying float vHeat;
    varying float vFade;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;
      float fall = smoothstep(0.25, 0.02, r2);
      vec3 col = mix(uCool, uMid, smoothstep(0.0, 0.5, vHeat));
      col = mix(col, uHot, smoothstep(0.5, 0.95, vHeat));
      gl_FragColor = vec4(col, fall * vFade);
      #include <colorspace_fragment>
    }
  `,
});
const sparks = new THREE.Points(sparkGeo, sparkMat);
sparks.frustumCulled = false;
scene.add(sparks);

// A breathing core at the impact point.
function makeGlowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 244, 214, 1)');
  g.addColorStop(0.3, 'rgba(255, 154, 77, 0.45)');
  g.addColorStop(1, 'rgba(255, 154, 77, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
const core = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0xffb169,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
core.position.copy(ORIGIN);
scene.add(core);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  sparkMat.uniforms.uTime.value = t;
  strike.intensity = 24 + Math.sin(t * 7.3) * 5 + Math.sin(t * 13.7) * 3;
  core.material.rotation = 0;
  core.scale.setScalar(1.15 + Math.sin(t * 7.3) * 0.14);
  camera.position.set(Math.sin(t * 0.16) * 0.5, 1.85 + Math.sin(t * 0.23) * 0.06, 6.4);
  camera.lookAt(0, 1.3, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
