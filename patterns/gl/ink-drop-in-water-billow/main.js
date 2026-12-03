/**
 * Ink billowing in water as a volumetric particle plume. Sixteen thousand points are moved
 * entirely on the GPU: each particle's sink, ring spread and curl-like diffusion are pure
 * functions of the cycle clock and its seed attributes, so the drop falls, the plume folds
 * into a descending vortex ring, unfurls, fades, and the loop restarts with no CPU state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLES = 16000;
const CYCLE = 6.5; // seconds per drop-to-fade loop
const LIFETIME = 5.4; // seconds a particle lives after emission
const IMPACT = new THREE.Vector3(0, 1.7, 0); // where the drop meets the water
const SINK_DEPTH = 3.1; // how far the plume descends
const RING_SPREAD = 1.9; // final radius of the vortex ring
const CURL_STRENGTH = 0.6; // peak diffusion displacement
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const diffEl = document.querySelector('[data-diff]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0f28');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.3, 7.6);
camera.lookAt(0, 0.2, 0);

// --- Water body backdrop ----------------------------------------------------------------------
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 26),
  new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 deep = vec3(0.05, 0.08, 0.22);
        vec3 lit = vec3(0.16, 0.23, 0.48);
        vec3 col = mix(lit, deep, smoothstep(0.15, 0.9, 1.0 - vUv.y));
        float shaft = exp(-pow((vUv.x - 0.42) * 3.2, 2.0)) * pow(vUv.y, 2.0);
        col += vec3(0.16, 0.2, 0.36) * shaft;
        float halo = exp(-pow((vUv.x - 0.42) * 5.5, 2.0)) * exp(-pow((vUv.y - 0.62) * 3.0, 2.0));
        col += vec3(0.1, 0.14, 0.3) * halo;
        float streak = sin(vUv.x * 60.0) * 0.5 + 0.5;
        col += vec3(0.03, 0.04, 0.08) * streak * pow(vUv.y, 3.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.z = -9;
backdrop.renderOrder = -1;
scene.add(backdrop);

// --- The plume --------------------------------------------------------------------------------
const geo = new THREE.BufferGeometry();
{
  const origin = new Float32Array(PARTICLES * 3); // all plumes share the impact point
  const rnd = new Float32Array(PARTICLES * 4);
  const dir = new Float32Array(PARTICLES * 3);
  for (let i = 0; i < PARTICLES; i++) {
    origin[i * 3] = IMPACT.x;
    origin[i * 3 + 1] = IMPACT.y;
    origin[i * 3 + 2] = IMPACT.z;
    rnd[i * 4 + 0] = Math.random();
    rnd[i * 4 + 1] = Math.random();
    rnd[i * 4 + 2] = Math.random();
    rnd[i * 4 + 3] = Math.random();
    const a = Math.random() * Math.PI * 2;
    const tilt = (Math.random() - 0.5) * 0.9;
    dir[i * 3] = Math.cos(a) * Math.cos(tilt);
    dir[i * 3 + 1] = Math.sin(tilt) * 0.3;
    dir[i * 3 + 2] = Math.sin(a) * Math.cos(tilt);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(origin, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
}
const uniforms = {
  uTime: { value: 0 },
  uPointScale: { value: 1 },
};
const plume = new THREE.Points(
  geo,
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 aRnd;
      attribute vec3 aDir;
      uniform float uTime;
      uniform float uPointScale;
      varying float vA;
      varying float vTone;
      const float CYCLE = ${CYCLE.toFixed(2)};
      const float LIFE = ${LIFETIME.toFixed(2)};
      void main() {
        float ct = mod(uTime, CYCLE);
        float e = ct - aRnd.x * 0.85;
        float on = step(0.0, e) * step(e, LIFE);
        float en = clamp(e / LIFE, 0.0, 1.0);
        float sink = ${SINK_DEPTH.toFixed(2)} * (1.0 - exp(-max(e, 0.0) * 0.5)) * (0.72 + aRnd.y * 0.56);
        float ring = ${RING_SPREAD.toFixed(2)} * pow(en, 0.62) * (0.35 + aRnd.z * 0.85);
        float streak = 0.55 + 0.45 * sin(aRnd.w * 43.7);
        vec3 pos = position + vec3(aDir.x * ring * streak, -sink + ring * ring * 0.12, aDir.z * ring * streak);
        vec3 curl = vec3(
          sin(pos.y * 2.3 + uTime * 0.7 + aRnd.w * 6.283),
          sin(pos.x * 1.9 - uTime * 0.55 + aRnd.z * 6.283) * 0.5,
          cos(pos.y * 2.1 + uTime * 0.45 + aRnd.x * 6.283)
        ) * (0.08 + ${CURL_STRENGTH.toFixed(2)} * en);
        pos += curl;
        float fade = smoothstep(0.0, 0.3, e) * (1.0 - smoothstep(0.72, 1.0, en));
        vA = fade * on;
        vTone = aRnd.z;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (0.028 + 0.07 * en) * uPointScale / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vA;
      varying float vTone;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.08, length(c));
        vec3 ink = mix(vec3(0.045, 0.035, 0.11), vec3(0.12, 0.085, 0.19), vTone);
        gl_FragColor = vec4(ink, m * vA * 0.85);
      }
    `,
  })
);
plume.frustumCulled = false;
scene.add(plume);

// --- The falling drop and the impact flash ----------------------------------------------------
const drop = new THREE.Mesh(
  new THREE.SphereGeometry(0.09, 14, 10),
  new THREE.MeshStandardMaterial({ color: 0x14112a, roughness: 0.25, metalness: 0.1 })
);
scene.add(drop);
const flash = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, 'rgba(190, 200, 255, 0.9)');
      gr.addColorStop(1, 'rgba(120, 130, 220, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  })
);
flash.position.set(IMPACT.x, IMPACT.y - 0.1, IMPACT.z);
flash.scale.setScalar(1.6);
scene.add(flash);

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uPointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  const ct = t % CYCLE;
  if (ct < 0.55) {
    const f = ct / 0.55;
    drop.visible = true;
    drop.position.set(IMPACT.x, IMPACT.y + 4.8 * (1 - f) * (1 - f), IMPACT.z);
  } else {
    drop.visible = false;
  }
  flash.material.opacity = ct > 0.5 ? Math.max(0, 0.55 * (1 - (ct - 0.5) / 0.7)) : 0;
  diffEl.textContent = `${String(Math.floor(Math.min(1, ct / LIFETIME) * 100)).padStart(3, '0')}%`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
