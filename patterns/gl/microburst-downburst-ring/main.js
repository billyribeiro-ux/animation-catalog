/**
 * Microburst, scrubbed by scroll.
 *
 * A chalk-white shaft of rain-cold air lengthens out of a dark shelf cloud, slams into a dry
 * tan plain, and a dust wall races outward as an expanding ring while instanced scrub and
 * fence posts tip flat as the front passes them. The shaft is a fresnel-streaked cylinder
 * anchored at the cloud base; the wall is a scaled open cylinder plus a ring of GPU dust;
 * the haze is the same wall losing its gain. All matte materials, no environment map needed.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHAFT_FULL = 0.36;   // scroll progress where the shaft reaches the ground
const SHAFT_BASE = 11.0;   // shaft length already visible at progress 0
const SHAFT_TOP = 27.0;    // height of the cloud base
const RING_START = 0.34;   // scroll progress of impact
const RING_END = 0.92;     // scroll progress where the ring stops expanding
const RING_MAX = 44;       // final gust-front radius
const FLATTEN_BAND = 5.0;  // metres behind the front over which scrub tips flat
const WALL_COUNT = 14000;
const BURST_COUNT = 4000;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));
const keyed = (p, table) => {
  const seg = Math.min(table.length - 2, Math.floor(p * (table.length - 1)));
  const t = p * (table.length - 1) - seg;
  const s = t * t * (3 - 2 * t);
  const a = table[seg];
  const b = table[seg + 1];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
};

const stageEl = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];
const CAP_WINDOWS = [
  [-0.5, -0.4, 0.34, 0.44],
  [0.4, 0.5, 0.84, 0.94],
  [0.9, 1.0, 2.0, 3.0],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9c69b');
scene.fog = new THREE.Fog('#d9c69b', 70, 260);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 900);
const raw = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

// --- Sky --------------------------------------------------------------------------------------
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 28, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: raw(0x54554c) },
      uMid: { value: raw(0x8b887a) },
      uHorizon: { value: raw(0xd9c69b) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.2, h));
        col = mix(col, uTop, smoothstep(0.15, 0.7, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

// --- Ground -----------------------------------------------------------------------------------
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const groundH = (x, z) => {
  const d = Math.hypot(x, z);
  const h = vnoise(x * 0.02, z * 0.02) * 1.6 + vnoise(x * 0.09, z * 0.09) * 0.4;
  return h * clamp01((d - 8) / 30);
};
const groundGeo = new THREE.PlaneGeometry(420, 420, 72, 72).rotateX(-Math.PI / 2);
{
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cA = new THREE.Color('#c2a06b');
  const cB = new THREE.Color('#a8905c');
  const cC = new THREE.Color('#97905e');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundH(x, z));
    const m = vnoise(x * 0.04 + 3.1, z * 0.04 + 8.7);
    tmp.copy(cA).lerp(cB, m).lerp(cC, clamp01(vnoise(x * 0.015, z * 0.015) - 0.4));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
}
scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })));

// --- Shelf cloud ------------------------------------------------------------------------------
const cloudMat = new THREE.MeshStandardMaterial({ color: 0x56544a, roughness: 1, metalness: 0 });
[
  [0, 30, -8, 14, 2.2, 9],
  [-13, 29.5, -2, 12, 2, 8],
  [11, 30.5, -2, 13, 2.1, 8],
  [-6, 31.4, 7, 11, 1.9, 7],
  [9, 31, 7, 12, 2, 7],
  [-20, 30, -11, 15, 2.3, 9],
  [20, 30.4, -12, 15, 2.3, 9],
].forEach(([x, y, z, sx, sy, sz]) => {
  const blob = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), cloudMat);
  blob.position.set(x, y, z);
  blob.scale.set(sx, sy, sz);
  scene.add(blob);
});

// --- The shaft --------------------------------------------------------------------------------
const columnVert = `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vN = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const columnFrag = `
  uniform float uTime;
  uniform float uGain;
  uniform vec3 uCam;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorld;
  void main() {
    vec3 V = normalize(uCam - vWorld);
    float fres = pow(1.0 - abs(dot(normalize(vN), V)), 1.5);
    float streak = 0.6 + 0.4 * sin(vUv.x * 70.0 + uTime * 1.6 + sin(vUv.x * 31.0) * 2.0);
    float a = uGain * (0.3 + 0.45 * fres) * streak;
    a *= smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
    vec3 col = mix(vec3(0.98, 0.97, 0.94), vec3(0.8, 0.81, 0.8), fres);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
  }`;
const shaftGeo = new THREE.CylinderGeometry(2.0, 3.2, 1, 26, 1, true);
shaftGeo.translate(0, -0.5, 0);
const shaftUniforms = { uTime: { value: 0 }, uGain: { value: 0 }, uCam: { value: new THREE.Vector3() } };
const shaft = new THREE.Mesh(
  shaftGeo,
  new THREE.ShaderMaterial({ uniforms: shaftUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: columnVert, fragmentShader: columnFrag })
);
shaft.position.y = SHAFT_TOP;
scene.add(shaft);

const flareGeo = new THREE.CylinderGeometry(3.4, 10, 4.5, 26, 1, true);
const flareUniforms = { uTime: { value: 0 }, uGain: { value: 0 }, uCam: { value: new THREE.Vector3() } };
const flare = new THREE.Mesh(
  flareGeo,
  new THREE.ShaderMaterial({ uniforms: flareUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: columnVert, fragmentShader: columnFrag })
);
flare.position.y = 2.24;
scene.add(flare);

// --- The expanding dust wall ------------------------------------------------------------------
const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
wallGeo.translate(0, 0.5, 0);
const wallUniforms = { uTime: { value: 0 }, uGain: { value: 0 } };
const wall = new THREE.Mesh(
  wallGeo,
  new THREE.ShaderMaterial({
    uniforms: wallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uGain;
      varying vec2 vUv;
      void main() {
        float band = 0.5 + 0.5 * sin(vUv.x * 90.0 + uTime * 1.2) * sin(vUv.x * 41.0 - uTime * 0.7);
        float a = uGain * (0.3 + 0.5 * band) * smoothstep(1.0, 0.45, vUv.y);
        vec3 col = mix(vec3(0.62, 0.52, 0.38), vec3(0.4, 0.34, 0.26), vUv.y);
        col += vec3(0.2, 0.17, 0.13) * smoothstep(0.5, 0.85, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        gl_FragColor = vec4(col, a);
      }`,
  })
);
scene.add(wall);

function ringBufferGeometry(count, sizeJitter) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const jit = new Float32Array(count * 3);
  const ang = new Float32Array(count);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    jit[i * 3] = Math.random();
    jit[i * 3 + 1] = Math.random() * sizeJitter;
    jit[i * 3 + 2] = Math.random();
    ang[i] = Math.random() * Math.PI * 2;
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aJit', new THREE.BufferAttribute(jit, 3));
  geo.setAttribute('aAng', new THREE.BufferAttribute(ang, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  return geo;
}

const ringUniforms = { uTime: { value: 0 }, uR: { value: 0 }, uH: { value: 2 }, uGain: { value: 0 } };
const ringDust = new THREE.Points(
  ringBufferGeometry(WALL_COUNT, 3),
  new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aJit;
      attribute float aAng;
      attribute float aSeed;
      uniform float uTime;
      uniform float uR;
      uniform float uH;
      uniform float uGain;
      varying float vA;
      varying float vShade;
      void main() {
        float an = aAng + uTime * 0.04 * (aSeed - 0.5);
        float r = uR * (0.88 + aJit.x * 0.2) + aJit.y * 3.0;
        float y = uH * pow(aJit.z, 1.6) * (0.35 + 0.65 * aSeed);
        vec3 p = vec3(cos(an) * r, y, sin(an) * r);
        float a = uGain * (1.0 - aJit.z * 0.75) * smoothstep(0.0, 0.4, uR / 40.0);
        vA = a;
        vShade = aSeed;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min((30.0 + aJit.y * 60.0) * (150.0 / max(1.0, -mv.z)), 110.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      varying float vShade;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.15, 0.5, d)) * vA * 0.62;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(0.78, 0.66, 0.48), vec3(0.6, 0.52, 0.4), vShade);
        gl_FragColor = vec4(col, a);
      }`,
  })
);
ringDust.frustumCulled = false;
scene.add(ringDust);

// Impact burst at the centre
const burstUniforms = { uTime: { value: 0 }, uGain: { value: 0 } };
const burst = new THREE.Points(
  ringBufferGeometry(BURST_COUNT, 1.4),
  new THREE.ShaderMaterial({
    uniforms: burstUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aJit;
      attribute float aAng;
      attribute float aSeed;
      uniform float uTime;
      uniform float uGain;
      varying float vA;
      void main() {
        float life = 0.9 + aSeed * 0.5;
        float t = mod(uTime * (0.9 + aJit.x * 0.3) + aJit.z * 9.0, life);
        float ang = aAng;
        float sp0 = 5.0 + aJit.y * 9.0;
        vec3 p = vec3(cos(ang) * sp0 * t, 0.3 + (2.5 + aJit.y * 4.0) * t - 6.0 * t * t, sin(ang) * sp0 * t);
        float a = uGain * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(life * 0.5, life, t));
        vA = a;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (16.0 + aJit.y * 30.0) * (150.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.15, 0.5, d)) * vA * 0.6;
        if (a < 0.02) discard;
        gl_FragColor = vec4(0.72, 0.6, 0.44, a);
      }`,
  })
);
burst.frustumCulled = false;
scene.add(burst);

// --- Scrub and posts that get flattened -------------------------------------------------------
const dummy = new THREE.Object3D();
const tangent = new THREE.Vector3();
const scrub = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.55, 1.2, 7),
  new THREE.MeshStandardMaterial({ color: 0x575533, roughness: 1, flatShading: true }),
  46
);
const posts = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.09, 1.3, 0.09),
  new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 0.9 }),
  12
);
const scrubData = [];
for (let i = 0; i < 46; i++) {
  const ang = (i / 46) * Math.PI * 2 + hash2(i, 5) * 0.6;
  const dist = 7 + hash2(i, 9) * 49;
  scrubData.push([Math.cos(ang) * dist, Math.sin(ang) * dist, 0.6 + hash2(i, 13) * 0.7]);
}
const postData = [];
for (let i = 0; i < 12; i++) {
  const ang = (i / 12) * Math.PI * 2 + 0.26;
  const dist = 10 + hash2(i, 15) * 30;
  postData.push([Math.cos(ang) * dist, Math.sin(ang) * dist, 0.65]);
}
function layFlat() {
  scrubData.forEach(([x, z, s], i) => {
    dummy.position.set(x, s * 0.5, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    scrub.setMatrixAt(i, dummy.matrix);
  });
  postData.forEach(([x, z, s], i) => {
    dummy.position.set(x, s * 0.5, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  scrub.instanceMatrix.needsUpdate = true;
  posts.instanceMatrix.needsUpdate = true;
}
layFlat();
scene.add(scrub, posts);
function flatten(radius) {
  scrubData.forEach(([x, z, s], i) => {
    const dist = Math.hypot(x, z);
    const tilt = 1.5 * clamp01((radius - dist) / FLATTEN_BAND);
    dummy.position.set(x, s * 0.5 - tilt * 0.25, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(s);
    if (tilt > 0.001) {
      tangent.set(-z / dist, 0, x / dist);
      dummy.quaternion.setFromAxisAngle(tangent, -tilt);
    } else {
      dummy.quaternion.identity();
    }
    dummy.updateMatrix();
    scrub.setMatrixAt(i, dummy.matrix);
  });
  postData.forEach(([x, z], i) => {
    const dist = Math.hypot(x, z);
    const tilt = 1.5 * clamp01((radius - dist) / FLATTEN_BAND);
    dummy.position.set(x, 0.65 - tilt * 0.4, z);
    dummy.scale.setScalar(1);
    if (tilt > 0.001) {
      tangent.set(-z / dist, 0, x / dist);
      dummy.quaternion.setFromAxisAngle(tangent, -tilt);
    } else {
      dummy.quaternion.identity();
    }
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  scrub.instanceMatrix.needsUpdate = true;
  posts.instanceMatrix.needsUpdate = true;
}

// Impact flash
const flash = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,250,240,1)');
      g.addColorStop(0.5, 'rgba(230,215,180,0.4)');
      g.addColorStop(1, 'rgba(230,215,180,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
flash.position.set(0, 2.5, 0);
flash.visible = false;
scene.add(flash);

// --- Lights -----------------------------------------------------------------------------------
const sun = new THREE.DirectionalLight(0xddd8c8, 0.75);
sun.position.set(-30, 40, 25);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x9a978a, 0x7a6a4a, 0.55));

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
tl.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

function setCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const [in0, in1, out0, out1] = CAP_WINDOWS[i];
    const ain = ramp(p, in0, in1);
    const aout = ramp(p, out0, out1);
    const alpha = ain * (1 - aout);
    const dy = (1 - ain) * 26 - aout * 18;
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    el.style.transform = el.classList.contains('bc') ? `translate(-50%, ${dy.toFixed(1)}px)` : `translateY(${dy.toFixed(1)}px)`;
  }
}

const CAM_POS = [
  [13, 5.5, 33],
  [11, 3.6, 38],
  [9, 4.4, 41],
];
const CAM_TGT = [
  [0, 13, 0],
  [0, 4.5, 0],
  [0, 3.0, 0],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;

  // Shaft
  const shaftLen = SHAFT_BASE + (SHAFT_TOP - SHAFT_BASE) * ramp(p, 0.02, SHAFT_FULL);
  shaft.scale.y = shaftLen;
  shaftUniforms.uTime.value = t;
  shaftUniforms.uGain.value = 0.9 * (1 - 0.6 * ramp(p, 0.72, 0.95)) + 0.06;
  shaftUniforms.uCam.value.copy(camera.position);

  // Ring
  const rt = ramp(p, RING_START, RING_END);
  const radius = RING_MAX * (1 - Math.pow(1 - rt, 3));
  const wallH = 3.5 + 6.0 * ramp(p, RING_START, 0.6);
  const ringGain = ramp(p, RING_START - 0.01, RING_START + 0.06) * (1 - 0.75 * ramp(p, 0.78, 1));
  wall.scale.set(Math.max(radius, 0.01), wallH, Math.max(radius, 0.01));
  wallUniforms.uTime.value = t;
  wallUniforms.uGain.value = ringGain;
  ringUniforms.uTime.value = t;
  ringUniforms.uR.value = radius;
  ringUniforms.uH.value = wallH + 1.5;
  ringUniforms.uGain.value = ringGain;

  // Impact
  const burstGain = bell(p, 0.33, 0.37, 0.5, 0.62);
  burstUniforms.uTime.value = t;
  burstUniforms.uGain.value = burstGain;
  const flashPop = bell(p, 0.32, 0.35, 0.42, 0.52);
  flash.visible = flashPop > 0.01;
  if (flash.visible) {
    flash.scale.setScalar(6 + flashPop * 14);
    flash.material.opacity = flashPop;
  }
  flareUniforms.uTime.value = t;
  flareUniforms.uGain.value = bell(p, 0.33, 0.42, 0.75, 0.95) * 0.8;
  flareUniforms.uCam.value.copy(camera.position);

  flatten(radius);

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = Math.round(radius) + ' m';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
