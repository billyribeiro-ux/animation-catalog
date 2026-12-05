/**
 * Whale breach on click. The whale is a primitive-built humpback driven by a gsap timeline:
 * it launches from below the surface, pitches flat at the apex while rolling through a twist,
 * then nose-dives back under. Click time drives the water too — two ballistic spray bursts
 * fire at the exit and the crash, and the sea shader expands a foam ring from each.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BREACH_LENGTH = 2.3; // seconds from launch to fully submerged again
const EXIT_T = 0.32; // seconds after click when the whale crosses the surface
const CRASH_T = 1.32; // seconds after click when it slams back down
const SPLASH_GRAVITY = 11.0; // stylised gravity for the spray bursts
const RING_SPEED = 7.5; // world units per second the foam rings expand
const WHALE_SCALE = 2.0;
const SPLASH_COUNT = 2600;
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 5, 24);

const sunDir = new THREE.Vector3(-0.45, 0.3, -0.83).normalize();

// Late-afternoon sky with a warm low sun behind the swell.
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
        vec3 c = mix(vec3(1.00, 0.85, 0.66), vec3(0.50, 0.70, 0.80), smoothstep(0.0, 0.65, up));
        float s = max(dot(normalize(vDir), uSunDir), 0.0);
        c += vec3(1.0, 0.80, 0.50) * (pow(s, 4.0) * 0.45 + pow(s, 50.0) * 0.9);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xffe7c4, 0x274a4e, 0.6));
const sunLight = new THREE.DirectionalLight(0xffe3bd, 1.4);
sunLight.position.set(-30, 22, -20);
scene.add(sunLight);

// Sea: displaced swell, sparkle bands, two expanding foam rings, warm distance fade.
const P1 = new THREE.Vector3(1.8, 0.3, -18.5);
const P2 = new THREE.Vector3(-1.4, 0.4, -17.0);
const seaUniforms = {
  uTime: { value: 0 },
  uRingR1: { value: 0 },
  uRingA1: { value: 0 },
  uRingR2: { value: 0 },
  uRingA2: { value: 0 },
  uP1: { value: P1 },
  uP2: { value: P2 },
  uFog: { value: new THREE.Color(0xf6d7a8) },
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
        pos.y += sin(pos.x * 0.22 + uTime * 0.9) * 0.16
               + sin(pos.z * 0.31 - uTime * 0.7) * 0.11
               + sin((pos.x - pos.z) * 0.12 + uTime * 0.45) * 0.13;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      uniform float uTime;
      uniform float uRingR1;
      uniform float uRingA1;
      uniform float uRingR2;
      uniform float uRingA2;
      uniform vec3 uP1;
      uniform vec3 uP2;
      uniform vec3 uFog;
      uniform vec3 uCam;
      float ringAt(vec2 w, vec3 p, float r, float a, float t) {
        float d = distance(w, p.xz);
        float wob = sin(d * 1.1 - t * 5.0) * 0.5 + 0.5;
        float band = 1.0 - smoothstep(0.0, 1.8, abs(d - r));
        return clamp(band * a * (0.5 + 0.5 * wob), 0.0, 1.0);
      }
      void main() {
        float dist = distance(vWorld.xz, uCam.xz);
        vec3 c = mix(vec3(0.055, 0.29, 0.32), vec3(0.36, 0.58, 0.58), smoothstep(8.0, 110.0, dist));
        c = mix(c, vec3(0.85, 0.70, 0.50), smoothstep(60.0, 150.0, dist) * 0.45);
        float sp = sin(vWorld.x * 0.9 + sin(vWorld.z * 0.7 + uTime * 0.4) * 1.4 + uTime * 1.2)
                 * sin(vWorld.z * 0.75 - uTime * 0.8);
        c += vec3(0.12, 0.15, 0.14) * smoothstep(0.78, 0.98, sp) * smoothstep(6.0, 30.0, dist);
        float foam = max(ringAt(vWorld.xz, uP1, uRingR1, uRingA1, uTime), ringAt(vWorld.xz, uP2, uRingR2, uRingA2, uTime));
        c = mix(c, vec3(0.91, 0.95, 0.94), foam);
        c = mix(c, uFog, smoothstep(50.0, 160.0, dist));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sea);

// The whale: body, belly, tail stock, flukes and the humpback's long pectorals.
const whale = new THREE.Group();
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x33454e, roughness: 0.62 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xc2cbca, roughness: 0.7 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x3d5058, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), bodyMat);
  body.scale.set(1.5, 1.25, 5.0);
  whale.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), bellyMat);
  belly.scale.set(1.32, 0.92, 4.2);
  belly.position.y = -0.55;
  whale.add(belly);

  const stock = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.4, 12), bodyMat);
  stock.geometry.rotateX(-Math.PI / 2);
  stock.position.z = -6.4;
  whale.add(stock);

  const flukeGeo = new THREE.SphereGeometry(1, 16, 10);
  [-1, 1].forEach((side) => {
    const fluke = new THREE.Mesh(flukeGeo, bodyMat);
    fluke.scale.set(2.1, 0.15, 0.95);
    fluke.position.set(side * 1.15, 0.1, -8.6);
    fluke.rotation.y = side * 0.5;
    fluke.rotation.z = -side * 0.3;
    whale.add(fluke);

    const fin = new THREE.Mesh(flukeGeo, finMat);
    fin.scale.set(0.5, 0.14, 2.7);
    fin.position.set(side * 1.7, -0.75, 1.4);
    fin.rotation.z = side * 0.45;
    fin.rotation.y = -side * 0.25;
    whale.add(fin);
  });
  whale.scale.setScalar(WHALE_SCALE);
}
whale.position.set(3, -16, -20.5);
whale.rotation.set(-1.05, 0.12, 0);
scene.add(whale);

// Spray: two bursts launched from the click clock — one at exit, one at the crash.
const splashGeo = new THREE.BufferGeometry();
splashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPLASH_COUNT * 3), 3));
{
  const group = new Float32Array(SPLASH_COUNT);
  const dir = new Float32Array(SPLASH_COUNT * 3);
  const speed = new Float32Array(SPLASH_COUNT);
  const seed = new Float32Array(SPLASH_COUNT);
  for (let i = 0; i < SPLASH_COUNT; i++) {
    group[i] = i % 2 === 0 ? 0 : 1;
    const y = 0.25 + Math.random() * 0.75;
    const th = Math.random() * Math.PI * 2;
    const hr = Math.sqrt(Math.max(0, 1 - y * y));
    dir[i * 3] = Math.cos(th) * hr;
    dir[i * 3 + 1] = y;
    dir[i * 3 + 2] = Math.sin(th) * hr * (group[i] === 0 ? 0.6 : 1.0);
    speed[i] = 4 + Math.random() * 7.5;
    seed[i] = Math.random();
  }
  splashGeo.setAttribute('aGroup', new THREE.BufferAttribute(group, 1));
  splashGeo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  splashGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  splashGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
}
const splashMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uClickT: { value: -10 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: /* glsl */ `
    attribute float aGroup;
    attribute vec3 aDir;
    attribute float aSpeed;
    attribute float aSeed;
    uniform float uClickT;
    uniform float uPixelRatio;
    varying float vA;
    void main() {
      float launch = aGroup < 0.5 ? (0.15 + aSeed * 0.35) : (1.15 + aSeed * 0.55);
      float tau = uClickT - launch;
      vec3 origin = aGroup < 0.5 ? vec3(1.8, 0.4, -18.5) : vec3(-1.4, 0.5, -17.0);
      vec3 pos = origin;
      pos += vec3(aDir.x, 0.0, aDir.z) * (aSpeed * 0.7 * tau);
      pos.y += (aSpeed * (0.45 + 0.55 * aDir.y)) * tau - 0.5 * 11.0 * tau * tau;
      float alive = step(0.0, tau) * step(tau, 2.2) * step(0.05, pos.y);
      float fadeIn = smoothstep(0.0, 0.06, tau);
      float fadeOut = 1.0 - smoothstep(1.5, 2.2, tau);
      vA = alive * fadeIn * fadeOut;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = (2.2 + aSeed * 3.6) * uPixelRatio * (150.0 / max(1.0, -mv.z)) * step(0.001, vA);
      gl_Position = projectionMatrix * mv;
      if (vA <= 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.1, d) * vA * 0.9;
      gl_FragColor = vec4(vec3(0.94, 0.97, 0.97), a);
    }
  `,
});
const splash = new THREE.Points(splashGeo, splashMat);
splash.frustumCulled = false;
splash.renderOrder = 3;
scene.add(splash);

// The breach timeline: rise, flatten and twist at the apex, nose-dive, sink.
let breachTl = null;
let clickT = -10; // seconds since the current breach started
let clickAt = -10; // wall-clock seconds when it started

function breach(nowSeconds) {
  if (breachTl) breachTl.kill();
  clickAt = nowSeconds;
  whale.position.set(3, -16, -20.5);
  whale.rotation.set(-1.05, 0.12, 0);
  breachTl = gsap.timeline({ defaults: { ease: 'none' } });
  breachTl.to(whale.position, { y: 7.2, duration: 0.72, ease: 'power2.out' }, 0);
  breachTl.to(whale.position, { x: -0.6, z: -17.8, duration: 1.5 }, 0);
  breachTl.to(whale.rotation, { x: -0.25, duration: 0.72, ease: 'power1.out' }, 0);
  breachTl.to(whale.rotation, { z: Math.PI * 1.6, duration: 1.05, ease: 'power1.inOut' }, 0.1);
  breachTl.to(whale.rotation, { x: 1.25, duration: 0.75, ease: 'power1.in' }, 0.72);
  breachTl.to(whale.position, { y: -3.2, duration: 0.8, ease: 'power2.in' }, 0.72);
  breachTl.to(whale.position, { y: -16, duration: 0.7, ease: 'power1.in' }, 1.52);
}
stage.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  breach(performance.now() / 1000);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const t = now / 1000;
  clickT = t - clickAt;
  splashMat.uniforms.uClickT.value = clickT;
  seaUniforms.uTime.value = t;

  // Two foam rings expand from the exit and the crash.
  const setRing = (r, a, tau) => {
    const on = tau > 0 && tau < 3;
    r.value = on ? Math.min(26, 2 + tau * RING_SPEED) : 0;
    a.value = on ? Math.max(0, 1 - tau / 3) * Math.min(1, tau / 0.12) : 0;
  };
  setRing(seaUniforms.uRingR1, seaUniforms.uRingA1, clickT - EXIT_T);
  setRing(seaUniforms.uRingR2, seaUniforms.uRingA2, clickT - CRASH_T);

  camera.position.y = 5 + Math.sin(t * 0.5) * 0.18;
  camera.lookAt(0.5, 2.5, -16);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
