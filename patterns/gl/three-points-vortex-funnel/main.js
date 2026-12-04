/**
 * Vortex funnel. The column is one analytic point cloud: every mote's position is a pure
 * function of its random seed and the clock, computed in the vertex shader — a rising
 * cycle, a spiral whose angular speed eases with height, a taper that widens toward the
 * top, then a flattening "cloud cap" where the stream spreads out and dims. A warm dust
 * ring orbits the contact point and a layer of large dark sprites veils the cap.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FUNNEL_COUNT = 13000; // motes in the rising column
const DUST_COUNT = 2200; // motes in the contact-point dust ring
const CAP_COUNT = 800; // large dark cap sprites
const FUNNEL_H = 11; // column height, world units
const RISE_SPEED = 0.12; // cycles per second up the column
const SPIN = 2.4; // rad/s at the foot, easing with height
const R_BASE = 0.7; // column radius at the ground
const R_TOP = 3.6; // column radius where it meets the cap
const CAP_SPREAD = 7.0; // how far the cap stream spreads outward
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const updraftBar = document.querySelector('[data-updraft]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#10141c');
scene.fog = new THREE.FogExp2('#10141c', 0.026);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 4.6, 22);
camera.lookAt(0, 5.2, 0);

let seed = 19;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Rising column: analytic spiral, additive soft sprites.
const funnel = (() => {
  const pos = new Float32Array(FUNNEL_COUNT * 3);
  const rand = new Float32Array(FUNNEL_COUNT * 4);
  for (let i = 0; i < FUNNEL_COUNT; i++) {
    rand[i * 4] = rnd();
    rand[i * 4 + 1] = rnd();
    rand[i * 4 + 2] = rnd();
    rand[i * 4 + 3] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: renderer.getPixelRatio() },
      uProj: { value: 1 },
      uRise: { value: RISE_SPEED },
      uSpin: { value: SPIN },
      uRBase: { value: R_BASE },
      uRTop: { value: R_TOP },
      uCapSpread: { value: CAP_SPREAD },
      uH: { value: FUNNEL_H },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRand;
      uniform float uTime;
      uniform float uPixel;
      uniform float uProj;
      uniform float uRise;
      uniform float uSpin;
      uniform float uRBase;
      uniform float uRTop;
      uniform float uCapSpread;
      uniform float uH;
      varying float vShade;
      varying vec3 vTint;
      void main() {
        float cyc = fract(aRand.x + uTime * uRise);
        float taper = mix(uRBase, uRTop, pow(cyc, 1.15));
        float ang = aRand.y * 6.2831853 + uTime * uSpin * (1.5 - cyc * 0.75);
        float wob = sin(ang * 3.0 + cyc * 9.0) * 0.28;
        float rad = taper + wob + (aRand.z - 0.5) * 0.9 * (0.3 + cyc);
        float cap = smoothstep(0.78, 1.0, cyc);
        rad += cap * (1.5 + aRand.w * uCapSpread);
        float y = cyc * uH + cap * aRand.x * 2.2;
        vec4 mv = modelViewMatrix * vec4(cos(ang) * rad, y, sin(ang) * rad, 1.0);
        float core = 1.0 - smoothstep(0.0, taper + 0.6, rad);
        float pulse = 0.75 + 0.25 * sin(uTime * 2.1);
        vShade = (0.35 + 0.65 * core) * mix(1.0, 0.3, cap) * pulse;
        vTint = mix(vec3(0.62, 0.70, 0.82), vec3(0.40, 0.48, 0.60), fract(aRand.y * 7.3));
        vTint = mix(vTint, vec3(0.72, 0.58, 0.44), smoothstep(0.22, 0.0, cyc));
        gl_PointSize = clamp((0.16 + 0.22 * fract(aRand.z * 5.1)) * uPixel * uProj / max(1.0, -mv.z), 1.0, 20.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vShade;
      varying vec3 vTint;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d) * 4.0;
        float a = exp(-r2 * 4.5) * vShade;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vTint * (0.8 + 0.6 * exp(-r2 * 6.0)), a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
})();

// Warm dust ring at the contact point.
const dust = (() => {
  const pos = new Float32Array(DUST_COUNT * 3);
  const rand = new Float32Array(DUST_COUNT * 4);
  for (let i = 0; i < DUST_COUNT; i++) {
    rand[i * 4] = rnd();
    rand[i * 4 + 1] = rnd();
    rand[i * 4 + 2] = rnd();
    rand[i * 4 + 3] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: renderer.getPixelRatio() },
      uProj: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRand;
      uniform float uTime;
      uniform float uPixel;
      uniform float uProj;
      varying float vShade;
      void main() {
        float ang = aRand.y * 6.2831853 + uTime * (2.2 + aRand.z * 1.6);
        float rad = 1.1 + aRand.z * 4.4 + sin(ang * 2.0 + uTime * 1.4) * 0.35;
        float y = aRand.w * 0.9 * (1.0 - aRand.z * 0.4);
        vec4 mv = modelViewMatrix * vec4(cos(ang) * rad, y, sin(ang) * rad, 1.0);
        vShade = 0.18 + 0.3 * aRand.x;
        gl_PointSize = clamp((0.12 + 0.3 * aRand.x) * uPixel * uProj / max(1.0, -mv.z), 1.0, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vShade;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d) * 4.0;
        float a = exp(-r2 * 4.0) * vShade;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vec3(0.72, 0.56, 0.40), a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
})();

// Cloud cap: large dark normal-blended sprites that veil the top of the column.
const cap = (() => {
  const pos = new Float32Array(CAP_COUNT * 3);
  const rand = new Float32Array(CAP_COUNT * 4);
  for (let i = 0; i < CAP_COUNT; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = 1.5 + rnd() * 12.5;
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = FUNNEL_H + 0.6 + rnd() * 1.8;
    pos[i * 3 + 2] = Math.sin(ang) * rad;
    rand[i * 4] = rnd();
    rand[i * 4 + 1] = rnd();
    rand[i * 4 + 2] = rnd();
    rand[i * 4 + 3] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: renderer.getPixelRatio() },
      uProj: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRand;
      uniform float uTime;
      uniform float uPixel;
      uniform float uProj;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.4 + aRand.x * 12.0) * 0.6;
        p.y += sin(uTime * 0.3 + aRand.y * 9.0) * 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = 0.24 + 0.2 * aRand.z;
        gl_PointSize = clamp((2.2 + aRand.w * 3.2) * uPixel * uProj / max(1.0, -mv.z), 10.0, 260.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d) * 4.0;
        float a = exp(-r2 * 2.2) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.16, 0.19, 0.25), a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return points;
})();
scene.add(funnel, dust, cap);

// Wet flats under the funnel and a dim storm light.
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#131824', roughness: 0.6, metalness: 0.15 })
);
scene.add(ground);
scene.add(new THREE.AmbientLight('#3a4656', 1.1));
const stormLight = new THREE.DirectionalLight('#9fb4d8', 0.55);
stormLight.position.set(6, 14, 4);
scene.add(stormLight);

const projectScale = () =>
  (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
const applyProj = () => {
  const proj = projectScale();
  funnel.material.uniforms.uProj.value = proj;
  dust.material.uniforms.uProj.value = proj;
  cap.material.uniforms.uProj.value = proj;
};
applyProj();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  funnel.material.uniforms.uTime.value = t;
  dust.material.uniforms.uTime.value = t;
  cap.material.uniforms.uTime.value = t;
  camera.position.x = Math.sin(t * 0.07) * 1.2;
  camera.lookAt(0, 5.2, 0);
  updraftBar.textContent = (8.2 + 0.6 * Math.sin(t * 0.9)).toFixed(1);
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyProj();
  funnel.material.uniforms.uPixel.value = renderer.getPixelRatio();
  dust.material.uniforms.uPixel.value = renderer.getPixelRatio();
  cap.material.uniforms.uPixel.value = renderer.getPixelRatio();
});
