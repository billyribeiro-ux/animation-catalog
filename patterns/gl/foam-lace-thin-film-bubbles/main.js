/**
 * A lace of soap bubbles with real thin-film interference colours.
 *
 * All 24 bubbles are one instanced draw call. The vertex shader drives each bubble's
 * whole life from a clock and a per-instance seed: it bobs, grows in at birth and pops
 * at the end of its span. The fragment shader computes the interference itself — for
 * each of three wavelengths the optical path difference is 4·π·n·thickness·cosθ/λ, and
 * the squared cosines of that phase give the swirl of soap-film colours, thinning toward
 * the drained top of each bubble. A Fresnel term mixes in a fake environment reflection
 * and everything is added over a deep blue still life backdrop.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 24;
const FILM_N = 1.33; // refractive index of the soap wall
const THICK_MIN = 130; // nm, the drained thin end
const THICK_MAX = 560; // nm, the thick swollen end
const LIFESPAN_MIN = 5; // seconds a bubble lives at least
const LIFESPAN_SPAN = 4; // extra seconds a bubble can live
const POP_START = 0.86; // life fraction where the pop begins
const BOB = 0.1; // amplitude of each bubble's wander
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050a14');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 3.3, 9.4);
camera.lookAt(0, 3.3, 0);

// Deep blue still-life backdrop with a soft pool of light behind the cluster.
const backCv = document.createElement('canvas');
backCv.width = 512;
backCv.height = 512;
const bctx = backCv.getContext('2d');
const bgrad = bctx.createRadialGradient(256, 256, 20, 256, 256, 256);
bgrad.addColorStop(0, '#16294a');
bgrad.addColorStop(0.55, '#0c1830');
bgrad.addColorStop(1, '#050a14');
bctx.fillStyle = bgrad;
bctx.fillRect(0, 0, 512, 512);
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 22),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(backCv) })
);
backdrop.position.set(0, 3, -12);
scene.add(backdrop);

// Per-bubble data: centre offset and radius, packed as instanced attributes.
let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const data = new Float32Array(COUNT * 4);
const seeds = new Float32Array(COUNT);
const pack = (index, x, y, z, r) => {
  data[index * 4] = x;
  data[index * 4 + 1] = y;
  data[index * 4 + 2] = z;
  data[index * 4 + 3] = r;
  seeds[index] = rand();
};
pack(0, 0, 0, 0, 1.5); // the big central bubble
for (let i = 1; i < 10; i++) {
  const ang = ((i - 1) / 9) * Math.PI * 2 + rand() * 0.4;
  pack(i, Math.cos(ang) * (2.1 + rand() * 0.2), rand() * 0.5 - 0.25, Math.sin(ang) * (2.1 + rand() * 0.2), 0.62 + rand() * 0.3);
}
for (let i = 10; i < COUNT; i++) {
  const ang = rand() * Math.PI * 2;
  const dist = 2.9 + rand() * 0.9;
  pack(i, Math.cos(ang) * dist, rand() * 1.3 - 0.65, Math.sin(ang) * dist, 0.4 + rand() * 0.42);
}

const base = new THREE.SphereGeometry(1, 40, 26);
const geo = new THREE.InstancedBufferGeometry();
geo.index = base.index;
geo.setAttribute('position', base.attributes.position);
geo.setAttribute('normal', base.attributes.normal);
geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 4));
geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seeds, 1));
geo.instanceCount = COUNT;

const uniforms = { uTime: { value: 0 } };
const material = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute vec4 iData;
    attribute float iSeed;
    uniform float uTime;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying vec3 vLocal;
    varying float vSeed;
    varying float vLife;
    void main() {
      float lifespan = ${LIFESPAN_MIN.toFixed(1)} + iSeed * ${LIFESPAN_SPAN.toFixed(1)};
      float local = mod(uTime * (0.85 + iSeed * 0.3) + iSeed * 37.0, lifespan) / lifespan;
      vec3 c = iData.xyz;
      c += ${BOB.toFixed(2)} * vec3(sin(uTime * 0.7 + iSeed * 31.0), sin(uTime * 0.9 + iSeed * 17.0), cos(uTime * 0.6 + iSeed * 23.0));
      float birth = smoothstep(0.0, 0.05, local);
      float popPhase = clamp((local - ${POP_START.toFixed(2)}) / ${(1 - POP_START).toFixed(2)}, 0.0, 1.0);
      float pop = 1.0 + 0.55 * sin(popPhase * 3.14159);
      vLife = birth * (1.0 - smoothstep(${(POP_START + 0.04).toFixed(2)}, 0.99, local));
      vec3 p = position * iData.w * birth * pop;
      p.xz *= 1.0 + 0.05 * sin(uTime * 2.2 + iSeed * 40.0 + position.y * 3.0);
      vLocal = position;
      vSeed = iSeed;
      vNormalW = normalize(normal);
      vec4 wp = vec4(p + c, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying vec3 vLocal;
    varying float vSeed;
    varying float vLife;

    float vhash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(vhash(i), vhash(i + vec2(1.0, 0.0)), f.x),
        mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float vfbm(vec2 p) {
      return vnoise(p) * 0.6 + vnoise(p * 2.3) * 0.28 + vnoise(p * 4.7) * 0.12;
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float cosT = clamp(dot(N, V), 0.0, 1.0);

      // Swirling film thickness, thinning toward the drained top of the bubble.
      float swirl = vfbm(vLocal.xy * 2.6 + vec2(vSeed * 13.0, uTime * 0.12));
      float drain = 0.5 - 0.5 * vLocal.y;
      float thick = mix(${THICK_MIN.toFixed(1)}, ${THICK_MAX.toFixed(1)}, clamp(swirl * 0.85 + drain * 0.3, 0.0, 1.0));

      // Thin-film interference per wavelength: phase = 4·π·n·d·cosθ/λ.
      vec3 lam = vec3(6.45, 5.25, 4.45);
      vec3 phase = (4.0 * 3.14159 * ${FILM_N.toFixed(2)} * thick / lam) * cosT + vSeed * 6.28;
      vec3 film = 0.5 + 0.5 * cos(phase);
      film *= film;

      float fres = 0.035 + 0.965 * pow(1.0 - cosT, 4.0);
      vec3 R = reflect(-V, N);
      vec3 env = mix(vec3(0.04, 0.08, 0.15), vec3(0.3, 0.5, 0.72), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
      env += vec3(1.0, 0.88, 0.75) * pow(max(dot(R, normalize(vec3(0.4, 0.55, 0.5))), 0.0), 60.0) * 1.3;

      vec3 col = film * (0.35 + 0.65 * fres) * 2.6 + env * fres * 0.6;
      float alpha = (0.22 + 0.78 * fres) * vLife;
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
const bubbles = new THREE.Mesh(geo, material);
bubbles.frustumCulled = false;
bubbles.scale.setScalar(1.25);
const cluster = new THREE.Group();
cluster.add(bubbles);
cluster.position.y = 3.5;
scene.add(cluster);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  cluster.rotation.y = t * 0.08;
  cluster.position.y = 3.5 + Math.sin(t * 0.4) * 0.12;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
