/**
 * Glacier calving. A ten second loop, a pure function of the cycle clock: the ice face groans
 * and shivers, a serac pivots past its balance point with an ease-in tip, hits the sea, and
 * the impact drives a ballistic spray burst, a rising plume, an expanding foam ring in the
 * water shader and a wave that rocks each floating berg as it arrives.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 10.0; // seconds for a full calm-groan-topple-splash cycle
const TIP_START = 2.4; // when the serac starts to tip
const IMPACT = 3.6; // when the tower hits the water
const RING_SPEED = 8.0; // world units per second the foam ring expands
const RING_MAX = 30; // radius where the foam ring stops growing
const SPLASH_COUNT = 3000;
const SPLASH_LIFE = 2.3; // seconds a spray particle flies
// ----------------------------------------------------------------------------------------------

const ss = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

const stage = document.querySelector('[data-stage]');
const stateEl = document.querySelector('[data-state]');
const timerEl = document.querySelector('[data-timer]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xedf2f5, 60, 220);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
const CAM_X = -4;
const CAM_Y = 4.2;
camera.position.set(CAM_X, CAM_Y, 27);
camera.lookAt(9, 8.5, -16);

const IMPACT_POS = new THREE.Vector3(10.5, 0.4, -17);

// Sky: pale cold gradient with a high diffuse sun.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(300, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSunDir: { value: new THREE.Vector3(0.4, 0.75, -0.5).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uSunDir;
      void main() {
        float up = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(vec3(0.93, 0.95, 0.96), vec3(0.60, 0.74, 0.83), smoothstep(0.0, 0.7, up));
        float s = max(dot(normalize(vDir), uSunDir), 0.0);
        c += vec3(1.0, 0.98, 0.92) * pow(s, 3.0) * 0.35;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xdff0f6, 0x6e8b96, 0.85));
const sunLight = new THREE.DirectionalLight(0xffffff, 1.35);
sunLight.position.set(20, 30, 10);
scene.add(sunLight);

// The sea: displaced plane with sparkle bands, an expanding foam ring and distance fade.
const seaUniforms = {
  uTime: { value: 0 },
  uRingR: { value: 0 },
  uRingA: { value: 0 },
  uImpact: { value: IMPACT_POS },
  uFog: { value: new THREE.Color(0xedf2f5) },
  uCam: { value: camera.position },
};
const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320, 96, 96).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      uniform float uTime;
      void main() {
        vec3 pos = position;
        pos.y += sin(pos.x * 0.30 + uTime * 1.0) * 0.13
               + sin(pos.z * 0.42 - uTime * 0.8) * 0.09
               + sin((pos.x + pos.z) * 0.16 + uTime * 0.5) * 0.11;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      uniform float uTime;
      uniform float uRingR;
      uniform float uRingA;
      uniform vec3 uImpact;
      uniform vec3 uFog;
      uniform vec3 uCam;
      void main() {
        float dist = distance(vWorld.xz, uCam.xz);
        vec3 c = mix(vec3(0.055, 0.212, 0.245), vec3(0.36, 0.55, 0.58), smoothstep(8.0, 110.0, dist));
      float sp = sin(vWorld.x * 0.9 + sin(vWorld.z * 0.7 + uTime * 0.4) * 1.4 + uTime * 1.2)
               * sin(vWorld.z * 0.75 - uTime * 0.8);
      c += vec3(0.10, 0.14, 0.14) * smoothstep(0.78, 0.98, sp) * smoothstep(6.0, 30.0, dist);
        float d = distance(vWorld.xz, uImpact.xz);
        float wob = sin(d * 0.9 - uTime * 4.0) * 0.5 + 0.5;
        float ring = (1.0 - smoothstep(0.0, 2.4, abs(d - uRingR))) * uRingA;
        c = mix(c, vec3(0.90, 0.95, 0.96), clamp(ring * (0.45 + 0.55 * wob), 0.0, 1.0));
        c = mix(c, uFog, smoothstep(40.0, 150.0, dist));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sea);

// Jittered ice geometry helper.
const jitter = (geo, amount) => {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453;
    const b = Math.sin(i * 78.233) * 12345.6789;
    const r1 = a - Math.floor(a);
    const r2 = b - Math.floor(b);
    pos.setXYZ(i, pos.getX(i) + (r1 - 0.5) * amount, pos.getY(i) + (r2 - 0.5) * amount, pos.getZ(i) + (r1 * r2 - 0.5) * amount);
  }
  geo.computeVertexNormals();
  return geo;
};

const iceMat = new THREE.MeshStandardMaterial({ color: 0xd4e7ef, roughness: 0.5, flatShading: true });
const bergMat = new THREE.MeshStandardMaterial({ color: 0xc7dde6, roughness: 0.65, flatShading: true });

// The glacier wall on the right of frame.
const wall = new THREE.Mesh(jitter(new THREE.BoxGeometry(34, 26, 16, 12, 14, 9), 0.55), iceMat);
wall.position.set(20, 8, -26);
scene.add(wall);

// A distant ice ridge on the left for balance.
const ridge = new THREE.Mesh(jitter(new THREE.BoxGeometry(24, 9, 9, 8, 6, 5), 0.5), iceMat);
ridge.position.set(-30, 4.5, -78);
scene.add(ridge);

// The serac: a tall ice tower on a pivot at its base edge, so it tips and sinks.
const towerGeo = new THREE.BoxGeometry(4.4, 17, 4.4, 3, 11, 3);
jitter(towerGeo, 0.5);
towerGeo.translate(0, 8.5, 0);
const towerPivot = new THREE.Group();
towerPivot.position.set(10.5, 0, -17.2);
towerPivot.add(new THREE.Mesh(towerGeo, iceMat));
scene.add(towerPivot);
const seracNeighbour = new THREE.Mesh(jitter(new THREE.BoxGeometry(3.4, 11, 3.4, 2, 7, 2), 0.4), iceMat);
seracNeighbour.position.set(15, 5.5, -17.8);
scene.add(seracNeighbour);

// Floating bergs that bob, then rock when the calving wave arrives.
const bergs = [];
[
  [-4, -11, 1.4], [-11, -15, 1.9], [2, -8, 1.0], [-17, -8, 1.6], [5, -13, 1.2], [-1, -18, 0.8],
].forEach(([x, z, s], i) => {
  const mesh = new THREE.Mesh(jitter(new THREE.DodecahedronGeometry(s, 0), 0.18 * s), bergMat);
  mesh.scale.set(1, 0.55, 1);
  const rec = {
    mesh,
    x,
    z,
    y: -0.25 * s,
    w: 0.7 + (i % 3) * 0.23,
    p: i * 1.7,
  };
  mesh.position.set(x, rec.y, z);
  scene.add(mesh);
  bergs.push(rec);
});

// Impact plume: a soft white column that grows and collapses right after the hit.
const plumeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uA: { value: 0 } },
  vertexShader: /* glsl */ `
    varying float vY;
    void main() {
      vY = position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vY;
    uniform float uA;
    void main() {
      float shade = 0.55 + 0.45 * (1.0 - smoothstep(0.0, 1.0, vY));
      gl_FragColor = vec4(vec3(0.93, 0.97, 0.98), uA * shade);
    }
  `,
});
const plume = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), plumeMat);
plume.visible = false;
plume.renderOrder = 3;
scene.add(plume);

// Spray: ballistic burst released at the impact, reused every cycle.
const splashGeo = new THREE.BufferGeometry();
splashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPLASH_COUNT * 3), 3));
{
  const dir = new Float32Array(SPLASH_COUNT * 3);
  const speed = new Float32Array(SPLASH_COUNT);
  const seed = new Float32Array(SPLASH_COUNT);
  for (let i = 0; i < SPLASH_COUNT; i++) {
    const y = 0.3 + Math.random() * 0.7;
    const th = Math.random() * Math.PI * 2;
    const hr = Math.sqrt(Math.max(0, 1 - y * y));
    dir[i * 3] = Math.cos(th) * hr;
    dir[i * 3 + 1] = y;
    dir[i * 3 + 2] = Math.sin(th) * hr;
    speed[i] = 3 + Math.random() * 8;
    seed[i] = Math.random();
  }
  splashGeo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  splashGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  splashGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
}
const splashMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTau: { value: -1 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aDir;
    attribute float aSpeed;
    attribute float aSeed;
    uniform float uTau;
    uniform float uPixelRatio;
    varying float vA;
    void main() {
      float tau = uTau;
      vec3 pos = vec3(10.5, 0.4, -17.0);
      pos += vec3(aDir.x, 0.0, aDir.z) * (aSpeed * 0.75 * tau);
      pos.y += (aSpeed * (0.5 + 0.5 * aDir.y)) * tau - 0.5 * 13.0 * tau * tau;
      float alive = step(0.0, tau) * step(tau, 2.3) * step(0.05, pos.y);
      float fadeIn = smoothstep(0.0, 0.06, tau);
      float fadeOut = 1.0 - smoothstep(1.6, 2.3, tau);
      vA = alive * fadeIn * fadeOut;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = (1.6 + aSeed * 2.6) * uPixelRatio * (150.0 / max(1.0, -mv.z)) * step(0.001, vA);
      gl_Position = projectionMatrix * mv;
      if (vA <= 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.1, d) * vA * 0.9;
      gl_FragColor = vec4(vec3(0.93, 0.97, 0.98), a);
    }
  `,
});
const splash = new THREE.Points(splashGeo, splashMat);
splash.frustumCulled = false;
splash.renderOrder = 3;
scene.add(splash);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const t = now / 1000;
  const ct = t % CYCLE;
  const tau = ct - IMPACT;

  // Groan: the whole face shivers harder as the serac approaches its balance point.
  const amp = ss((ct - 1.2) / 1.0) * (1 - ss((ct - TIP_START) / 0.25));
  wall.position.x = 20 + Math.sin(t * 38) * 0.05 * amp;
  wall.rotation.z = Math.sin(t * 33) * 0.003 * amp;
  seracNeighbour.rotation.z = Math.sin(t * 26) * 0.01 * amp;

  // Tip with an ease-in (slow creep, then goes), then sink below the sea.
  if (ct < TIP_START) {
    towerPivot.rotation.x = 0;
    towerPivot.position.y = 0;
  } else if (ct < IMPACT) {
    const k = (ct - TIP_START) / (IMPACT - TIP_START);
    towerPivot.rotation.x = 1.92 * k * k;
    towerPivot.position.y = 0;
  } else {
    const k2 = ct - IMPACT;
    towerPivot.rotation.x = 1.92 + Math.min(0.45, k2 * 0.9);
    towerPivot.position.y = -Math.min(10, k2 * 5.5);
  }
  towerPivot.rotation.z = Math.sin(t * 29) * 0.02 * amp;

  // Foam ring and spray are driven by time-since-impact.
  const ringA = tau > 0 ? Math.max(0, 1 - tau / 3.6) * Math.min(1, tau / 0.12) : 0;
  seaUniforms.uRingR.value = Math.min(RING_MAX, 2 + Math.max(0, tau) * RING_SPEED);
  seaUniforms.uRingA.value = ringA;
  splashMat.uniforms.uTau.value = tau;
  seaUniforms.uTime.value = t;

  // Plume: rises fast, holds, collapses.
  if (tau > 0 && tau < 2.2) {
    const e = ss(tau / 0.4) * (1 - ss((tau - 1.1) / 1.1));
    plume.visible = e > 0.01;
    const hgt = Math.max(0.1, e * 9.5);
    plume.scale.set(2.6 + e * 1.4, hgt, 2.6 + e * 1.4);
    plume.position.set(10.5, hgt / 2 - 0.4, -17);
    plumeMat.uniforms.uA.value = e * 0.8;
  } else {
    plume.visible = false;
  }

  // Bergs bob idly; the calving wave rocks and pushes each one when the ring arrives.
  for (const berg of bergs) {
    const bob = Math.sin(t * berg.w + berg.p) * 0.1;
    const dx = berg.x - 10.5;
    const dz = berg.z + 17;
    const dist = Math.hypot(dx, dz);
    const tb = tau - dist / RING_SPEED;
    let push = 0;
    if (tb > 0 && tb < 3) push = Math.exp(-tb * 1.05) * Math.sin(tb * 6.0) * (1.5 / (1 + dist * 0.06));
    berg.mesh.position.set(
      berg.x + (dx / (dist || 1)) * push,
      berg.y + bob + Math.abs(push) * 0.5,
      berg.z + (dz / (dist || 1)) * push
    );
    berg.mesh.rotation.z = Math.sin(t * berg.w + berg.p) * 0.08 + push * 0.25;
    berg.mesh.rotation.x = Math.cos(t * berg.w * 0.9 + berg.p) * 0.06;
  }

  // Tiny camera rumble while the face groans.
  camera.position.y = CAM_Y + Math.sin(t * 43) * 0.05 * amp;
  camera.position.x = CAM_X + Math.sin(t * 37) * 0.04 * amp;
  camera.lookAt(9, 8.5, -16);

  if (stateEl) {
    stateEl.textContent =
      ct < 1.4 ? 'stable' : ct < TIP_START ? 'groaning' : ct < IMPACT ? 'toppling' : tau < 2 ? 'impact' : 'swell settling';
  }
  if (timerEl) timerEl.textContent = `T+${ct.toFixed(1)} s`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
