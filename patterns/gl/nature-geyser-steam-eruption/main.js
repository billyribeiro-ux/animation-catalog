/**
 * Geyser cycle. One nine second loop is a pure function of the clock: the pool dome bulges
 * and trembles, a shader column plus a cloud of ballistic spray particles detonate upward,
 * and a tower of soft steam sprites rises and drifts downwind. Because every element reads
 * its state from the cycle time, the loop can restart or seek without any bookkeeping.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 9.0; // seconds for a full recharge-eruption-steam cycle
const BULGE_END = 2.6; // when the pool finishes bulging
const ERUPT_START = 2.6; // when the water column starts
const ERUPT_END = 6.2; // when the column has fully collapsed
const STEAM_START = 3.0; // first steam launches
const COLUMN_HEIGHT = 13.0; // world height of the water column at full jet
const WIND = 1.5; // downwind drift of the steam tower
const GRAVITY = 7.5; // stylised gravity for the spray
const WATER_PARTICLES = 11000;
const STEAM_PARTICLES = 4200;
const STEAM_ALPHA = 0.19; // opacity of one steam puff
// ----------------------------------------------------------------------------------------------

const ss = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const timerEl = document.querySelector('[data-timer]');
const jetEl = document.querySelector('[data-jet]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffd494, 0.010);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 3.4, 21);

const sunDir = new THREE.Vector3(0.25, 0.16, -1).normalize();

// Sky: golden-hour gradient with a low sun behind the geyser, so the steam backlights.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(300, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSunDir: { value: sunDir } },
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
        vec3 c = mix(vec3(1.00, 0.83, 0.58), vec3(0.55, 0.68, 0.80), smoothstep(0.0, 0.55, up));
        c = mix(c, vec3(0.31, 0.45, 0.60), smoothstep(0.45, 1.0, up));
        float s = max(dot(normalize(vDir), uSunDir), 0.0);
        c += vec3(1.0, 0.78, 0.45) * (pow(s, 5.0) * 0.5 + pow(s, 60.0) * 0.9);
        float band = sin(vDir.y * 40.0 + sin(vDir.x * 3.0 + vDir.z * 2.0) * 2.0);
        c *= 1.0 - 0.05 * smoothstep(0.4, 1.0, band) * smoothstep(0.05, 0.3, up);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xd8e6ee, 0xcaa27a, 0.5));
const sun = new THREE.DirectionalLight(0xffd2a0, 1.6);
sun.position.set(6, 9, -28);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xfff2dd, 0.35);
fill.position.set(8, 6, 24);
scene.add(fill);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(160, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xb9a687, roughness: 1 })
);
scene.add(ground);

// Rocky sinter mound with a plateau at the vent.
const jitter = (geo, amount) => {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453;
    const b = Math.sin(i * 78.233) * 12345.6789;
    const c = Math.sin(i * 43.123) * 9876.5432;
    const r1 = a - Math.floor(a);
    const r2 = b - Math.floor(b);
    const r3 = c - Math.floor(c);
    pos.setXYZ(
      i,
      pos.getX(i) + (r1 - 0.5) * amount,
      pos.getY(i) + (r2 - 0.5) * amount * 0.6,
      pos.getZ(i) + (r3 - 0.5) * amount
    );
  }
  geo.computeVertexNormals();
  return geo;
};
const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.95, flatShading: true });
const mound = new THREE.Mesh(jitter(new THREE.ConeGeometry(7, 2.8, 44, 6), 0.5), rockMat);
mound.position.y = 1.4;
scene.add(mound);
const plateau = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 0.8, 30), rockMat);
plateau.position.y = 2.4;
scene.add(plateau);
const rim = new THREE.Mesh(
  new THREE.TorusGeometry(2.9, 0.34, 10, 44).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x6f6659, roughness: 1, flatShading: true })
);
rim.position.y = 2.85;
scene.add(rim);

// The pool: a squashable dome of rippling water on the plateau.
const poolMat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
    varying float vR;
    void main() {
      vR = length(position.xz) / 2.6;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vR;
    uniform float uTime;
    void main() {
      float rip = sin(vR * 26.0 - uTime * 3.4) * 0.5 + 0.5;
      float rip2 = sin(vR * 9.0 + uTime * 1.1) * 0.5 + 0.5;
      vec3 col = mix(vec3(0.07, 0.30, 0.34), vec3(0.72, 0.92, 0.92), 0.22 + 0.30 * rip * (1.0 - vR) + 0.18 * rip2);
      gl_FragColor = vec4(col, smoothstep(1.0, 0.85, vR));
    }
  `,
});
const pool = new THREE.Mesh(new THREE.SphereGeometry(2.6, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), poolMat);
pool.position.y = 2.85;
pool.scale.set(1, 0.3, 1);
scene.add(pool);

// The column: an open cylinder whose noise-scrolling shader is gated by the jet strength.
const columnMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uJet: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uJet;
    float hashr(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hashr(i), hashr(i + vec2(1.0, 0.0)), u.x), mix(hashr(i + vec2(0.0, 1.0)), hashr(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    void main() {
      float ang = vUv.x * 6.28318;
      float n = vnoise(vec2(cos(ang) * 1.6 + 4.0, vUv.y * 2.6 - uTime * 2.4));
      n = 0.65 * n + 0.35 * vnoise(vec2(sin(ang) * 2.8 + 9.0, vUv.y * 5.5 - uTime * 4.6));
      float body = smoothstep(0.18, 0.58, n);
      float fade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
      vec3 col = mix(vec3(0.78, 0.90, 0.93), vec3(1.0), body);
      gl_FragColor = vec4(col, body * fade * uJet * 1.2);
    }
  `,
});
const columnGeo = new THREE.CylinderGeometry(2.3, 1.2, 1, 28, 14, true);
columnGeo.translate(0, 0.5, 0);
const column = new THREE.Mesh(columnGeo, columnMat);
column.position.set(0, 2.75, 0);
column.renderOrder = 2;
scene.add(column);

// Spray: ballistic particles launched on a stagger through the eruption window.
function buildParticles(count, build) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  build(geo, count);
  return geo;
}
const waterGeo = buildParticles(WATER_PARTICLES, (geo, count) => {
  const seed = new Float32Array(count);
  const vel = new Float32Array(count * 3);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i] = i / count;
    const angle = Math.random() * Math.PI * 2;
    const radial = 0.2 + Math.random() * Math.random() * 1.6;
    vel[i * 3] = Math.cos(angle) * radial * (0.5 + Math.random());
    vel[i * 3 + 1] = 10 + Math.random() * 7 + Math.random() * 2;
    vel[i * 3 + 2] = Math.sin(angle) * radial * (0.5 + Math.random());
    size[i] = 3 + Math.random() * 4;
  }
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
});
const waterMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uCycleTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    attribute vec3 aVel;
    attribute float aSize;
    uniform float uCycleTime;
    uniform float uPixelRatio;
    varying float vA;
    void main() {
      float launch = 2.55 + aSeed * 3.1;
      float tau = uCycleTime - launch;
      vec3 pos = vec3(0.0, 3.0, 0.0) + aVel * tau;
      pos.y -= 0.5 * 7.5 * tau * tau;
      float alive = step(0.0, tau) * step(pos.y, 3.1) * step(tau, 2.9);
      float fadeIn = smoothstep(0.0, 0.08, tau);
      float fadeOut = 1.0 - smoothstep(2.2, 2.85, tau);
      vA = alive * fadeIn * fadeOut;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = aSize * uPixelRatio * (150.0 / max(1.0, -mv.z)) * step(0.001, vA);
      gl_Position = projectionMatrix * mv;
      if (vA <= 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.12, d) * vA;
      gl_FragColor = vec4(vec3(0.88, 0.95, 0.97), a);
    }
  `,
});
const spray = new THREE.Points(waterGeo, waterMat);
spray.frustumCulled = false;
spray.renderOrder = 3;
scene.add(spray);

// Steam: big soft backlit puffs that rise, billow and drift downwind.
const steamGeo = buildParticles(STEAM_PARTICLES, (geo, count) => {
  const seed = new Float32Array(count);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i] = i / count;
    size[i] = 7 + Math.random() * 9;
  }
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
});
const steamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uCycleTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uWind: { value: WIND },
  },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    attribute float aSize;
    uniform float uCycleTime;
    uniform float uPixelRatio;
    uniform float uWind;
    varying float vA;
    void main() {
      float launch = 3.0 + aSeed * 4.2;
      float tau = uCycleTime - launch;
      float alive = step(0.0, tau) * step(tau, 6.5);
      vec3 pos = vec3(0.0, 3.0, 0.0);
      pos.y += tau * (1.15 + aSeed * 0.85);
      float spread = 0.35 + tau * 0.30;
      pos.x += (aSeed - 0.5) * spread * 2.2
             + sin(tau * (0.5 + aSeed * 0.8) + aSeed * 21.0) * (0.25 + tau * 0.12)
             + uWind * tau * tau * 0.10;
      pos.z += (fract(aSeed * 7.31) - 0.5) * spread * 2.0
             + cos(tau * (0.4 + aSeed * 0.7) + aSeed * 13.0) * (0.2 + tau * 0.10);
      float fadeIn = smoothstep(0.0, 0.45, tau);
      float fadeOut = 1.0 - smoothstep(3.8, 6.5, tau);
      vA = alive * fadeIn * fadeOut;
      float size = aSize * (1.0 + tau * 0.9);
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = size * uPixelRatio * (150.0 / max(1.0, -mv.z)) * step(0.001, vA);
      gl_Position = projectionMatrix * mv;
      if (vA <= 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = pow(smoothstep(0.5, 0.06, d), 1.5) * vA * ${STEAM_ALPHA.toFixed(2)};
      gl_FragColor = vec4(vec3(1.0, 0.94, 0.85), a);
    }
  `,
});
const steam = new THREE.Points(steamGeo, steamMat);
steam.frustumCulled = false;
steam.renderOrder = 4;
scene.add(steam);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const t = now / 1000;
  const ct = t % CYCLE;

  // Recharge: the pool swells, then trembles right before the blow.
  const bulge = ss(ct / BULGE_END) * (1 - ss((ct - ERUPT_START) / 0.5));
  const tremble = bulge * ss((ct - 1.6) / 1.0) * (1 - ss((ct - ERUPT_START) / 0.3));
  mound.position.x = Math.sin(t * 31) * 0.035 * tremble;
  mound.rotation.z = Math.sin(t * 27) * 0.004 * tremble;
  pool.scale.set(1 + bulge * 0.12, 0.32 + bulge, 1 + bulge * 0.12);
  pool.rotation.z = Math.sin(t * 24) * 0.02 * tremble;

  // Jet: rises fast, holds, collapses.
  const rise = ss((ct - ERUPT_START) / 0.45);
  const collapse = 1 - ss((ct - (ERUPT_END - 1.2)) / 1.2);
  const jet = rise * collapse;
  column.visible = jet > 0.02;
  column.scale.y = Math.max(0.001, jet) * COLUMN_HEIGHT;
  columnMat.uniforms.uJet.value = jet;

  poolMat.uniforms.uTime.value = t;
  columnMat.uniforms.uTime.value = t;
  waterMat.uniforms.uCycleTime.value = ct;
  steamMat.uniforms.uCycleTime.value = ct;

  camera.position.x = Math.sin(t * 0.1) * 1.1;
  camera.lookAt(0, 5.2, 0);

  if (phaseEl) {
    phaseEl.textContent =
      ct < BULGE_END ? 'recharge' : ct < ERUPT_END ? 'eruption' : 'steam drift';
  }
  if (timerEl) timerEl.textContent = `T+${ct.toFixed(1)} s`;
  if (jetEl) jetEl.textContent = `${String(Math.round(jet * 100)).padStart(3, '0')}%`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
