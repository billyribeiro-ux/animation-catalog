/**
 * A brine pool as an underwater lake. Scroll descends the water column, reveals the pool
 * lying in its crater, then closes on the rim where brine spills over in a slow cascade.
 * Everything — shoreline shimmer, the spill's flow, the marine snow drift — is keyed to one
 * scrubbed value, so the page settles at every stop.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the scene lags behind the scroll
const FOG_DENSITY = 0.03; // turbidity of the water column
const POOL_RADIUS = 9.8; // brine surface extends under the crater walls
const RING_RADIUS = 8.9; // where the shoreline shimmer sits
const CAMERA_STOPS = [
  [-9, 5.2, 26],
  [7.0, 11.5, 20.0],
  [1.8, 0.8, 1.4],
];
const TARGET_STOPS = [
  [-9, -0.8, 6],
  [7.0, -1.3, 0.5],
  [9.9, -0.75, -3.6],
];
const FOV_KEYS = [46, 50, 46];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#03141d');
scene.fog = new THREE.FogExp2('#03141d', FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 500);

const NOISE_GLSL = /* glsl */ `
  float hash01(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 q = f * f * (3.0 - 2.0 * f);
    float a = hash01(i);
    float b = hash01(i + vec2(1.0, 0.0));
    float c = hash01(i + vec2(0.0, 1.0));
    float d = hash01(i + vec2(1.0, 1.0));
    return mix(mix(a, b, q.x), mix(c, d, q.x), q.y);
  }
`;

// --- Seafloor ---------------------------------------------------------------------------------
function floorHeight(x, z) {
  const r = Math.hypot(x, z);
  const dunes = Math.sin(x * 0.16) * Math.cos(z * 0.13) * 0.42 + Math.sin(x * 0.31 + z * 0.22) * 0.2;
  const crater = -3.2 * Math.exp(-((r * r) / 92.2));
  const rim = 0.55 * Math.exp(-(((r - 11.8) / 1.7) ** 2));
  return dunes + crater + rim;
}
const floorGeo = new THREE.PlaneGeometry(240, 240, 120, 120);
floorGeo.rotateX(-Math.PI / 2);
{
  const fp = floorGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    fp.setY(i, floorHeight(fp.getX(i), fp.getZ(i)));
  }
  floorGeo.computeVertexNormals();
}
const seafloor = new THREE.Mesh(
  floorGeo,
  new THREE.MeshStandardMaterial({ color: '#1a242b', roughness: 0.95, metalness: 0 })
);
scene.add(seafloor);

// scattered rocks
{
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.35, 0),
    new THREE.MeshStandardMaterial({ color: '#131b21', roughness: 0.9 }),
    46
  );
  const dum = new THREE.Object3D();
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 12.5 + rnd() * 26;
    const s = 0.5 + rnd() * 1.7;
    dum.position.set(Math.cos(a) * r, floorHeight(Math.cos(a) * r, Math.sin(a) * r) + s * 0.1, Math.sin(a) * r);
    dum.scale.set(s, s * (0.5 + rnd() * 0.5), s);
    dum.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
    dum.updateMatrix();
    rocks.setMatrixAt(i, dum.matrix);
  }
  scene.add(rocks);
}

// --- Brine surface ----------------------------------------------------------------------------
const poolUniforms = {
  uProgress: { value: 0 },
  uMilk: { value: new THREE.Color('#bfe8dc') },
  uDeep: { value: new THREE.Color('#2e6b60') },
  uFogColor: { value: new THREE.Color('#03141d') },
  uFogDensity: { value: FOG_DENSITY },
  uSpill: { value: new THREE.Vector2(6.06, -3.5) },
};
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(POOL_RADIUS, 96),
  new THREE.ShaderMaterial({
    uniforms: poolUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uMilk;
      uniform vec3 uDeep;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec2 uSpill;
      varying vec3 vWorld;
      ${NOISE_GLSL}
      void main() {
        vec2 q = vWorld.xz;
        float sw = vnoise(q * 0.22 + vec2(uProgress * 1.4, -uProgress * 0.8)) * 0.6
                 + vnoise(q * 0.75 - vec2(uProgress * 2.2, 0.0)) * 0.4;
        vec3 col = mix(uMilk, uDeep, sw * 0.45);
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float graze = 1.0 - clamp(viewDir.y, 0.0, 1.0);
        col += uMilk * graze * 0.35;
        float streaks = vnoise(q * vec2(3.0, 1.4) + vec2(0.0, uProgress * 3.0));
        col = mix(col, uMilk, smoothstep(0.62, 0.9, streaks) * 0.35);
        float sd = length(q - uSpill);
        col += vec3(0.75, 1.0, 0.95) * exp(-sd * sd * 0.22) * (0.5 + 0.25 * sin(uProgress * 26.0));
        float r = length(q);
        col += uMilk * smoothstep(6.8, 8.85, r) * 0.5;
        float dist = length(vWorld - cameraPosition);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = -1.35;
scene.add(pool);

// shoreline shimmer rings
const ringMatA = new THREE.MeshBasicMaterial({ color: '#d9fbf1', transparent: true, opacity: 0.5 });
const ringMatB = new THREE.MeshBasicMaterial({ color: '#a9e8dc', transparent: true, opacity: 0.3 });
const ringA = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, 0.055, 8, 160), ringMatA);
ringA.rotation.x = -Math.PI / 2;
ringA.position.y = -1.33;
scene.add(ringA);
const ringB = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS - 0.18, 0.035, 8, 160), ringMatB);
ringB.rotation.x = -Math.PI / 2;
ringB.position.y = -1.37;
scene.add(ringB);

// --- Brine waterfall over the rim -------------------------------------------------------------
const spillCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(11.17, 0.32, -6.45),
  new THREE.Vector3(9.87, 0.58, -5.7),
  new THREE.Vector3(9.09, 0.66, -5.25),
  new THREE.Vector3(8.4, 0.05, -4.85),
  new THREE.Vector3(7.62, -0.55, -4.4),
  new THREE.Vector3(6.62, -1.02, -3.82),
  new THREE.Vector3(6.1, -1.33, -3.53),
]);
const spillUniforms = {
  uProgress: { value: 0 },
  uMilk: { value: new THREE.Color('#bfe8dc') },
  uFogColor: { value: new THREE.Color('#03141d') },
  uFogDensity: { value: FOG_DENSITY },
};
const SEGS = 48;
{
  const widthDir = new THREE.Vector3(0.5, 0, 0.866).normalize();
  const halfW = 1.2;
  const verts = [];
  const uvs = [];
  for (let i = 0; i < SEGS; i++) {
    const t0 = i / SEGS;
    const t1 = (i + 1) / SEGS;
    const w0 = halfW * (1 + 0.55 * smoothstep(0.4, 1.0, t0));
    const w1 = halfW * (1 + 0.55 * smoothstep(0.4, 1.0, t1));
    const p0 = spillCurve.getPoint(t0);
    const p1 = spillCurve.getPoint(t1);
    const a0 = p0.clone().addScaledVector(widthDir, -w0);
    const b0 = p0.clone().addScaledVector(widthDir, w0);
    const a1 = p1.clone().addScaledVector(widthDir, -w1);
    const b1 = p1.clone().addScaledVector(widthDir, w1);
    verts.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
    verts.push(a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
    uvs.push(0, t0, 1, t0, 1, t1, 0, t0, 1, t1, 0, t1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const spill = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: spillUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform vec3 uMilk;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        void main() {
          float flow = vUv.y * 26.0 - uProgress * 9.0;
          float n = vnoise(vec2(vUv.x * 6.0, flow));
          float streak = smoothstep(0.38, 0.78, n);
          vec3 col = mix(uMilk * 0.8, vec3(0.95, 1.0, 0.98), 0.35 + 0.55 * streak);
          float billow = vnoise(vec2(vUv.x * 5.0, vUv.y * 6.0 - uProgress * 3.0));
          float front = smoothstep(0.55, 0.95, vUv.y);
          col = mix(col, vec3(0.97, 1.0, 0.99), front * (0.3 + 0.35 * billow));
          float edge = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float ends = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.955, 1.0, vUv.y));
          float dist = length(vWorld - cameraPosition);
          float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
          float distFade = exp(-dist * 0.055);
          gl_FragColor = vec4(col, edge * ends * (0.85 + 0.45 * billow) * 1.25 * distFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  spill.renderOrder = 2;
  scene.add(spill);
}

// --- Marine snow ------------------------------------------------------------------------------
const SNOW_COUNT = 3800;
const snowGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(SNOW_COUNT * 3);
  const seeds = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos[i * 3] = -22 + Math.random() * 44;
    pos[i * 3 + 1] = -6 + Math.random() * 16;
    pos[i * 3 + 2] = -8 + Math.random() * 42;
    seeds[i] = Math.random();
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
}
const snowUniforms = {
  uProgress: { value: 0 },
  uPx: { value: renderer.getPixelRatio() },
};
const snow = new THREE.Points(
  snowGeo,
  new THREE.ShaderMaterial({
    uniforms: snowUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uProgress;
      uniform float uPx;
      varying float vLum;
      void main() {
        vec3 p = position;
        p.y += uProgress * 2.4;
        p.x += sin(uProgress * 9.0 + aSeed * 41.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = max(1.0, -mv.z);
        vLum = clamp(30.0 / (4.0 + d * d * 0.05), 0.05, 1.0);
        gl_PointSize = clamp((1.2 + 2.6 * aSeed) * uPx * 120.0 / d, 1.0, 7.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLum;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.12, 0.5, d)) * vLum;
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.35, 0.55, 0.6), vec3(0.95, 1.0, 1.0), vLum), a * 0.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
snow.renderOrder = 4;
scene.add(snow);

// --- Lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#0e3038', '#010508', 0.5));
const lamp = new THREE.PointLight('#cfeef4', 260, 60, 2);
scene.add(lamp);
const poolGlow = new THREE.PointLight('#9fe8dc', 130, 34, 2);
poolGlow.position.set(0, 1.8, 0);
scene.add(poolGlow);
const wallLight = new THREE.PointLight('#bfeadf', 0, 26, 2);
wallLight.position.set(9.3, 2.6, -5.3);
scene.add(wallLight);
const topLight = new THREE.DirectionalLight('#7fb8c8', 0.3);
topLight.position.set(2, 12, 4);
scene.add(topLight);

// --- Scroll rig -------------------------------------------------------------------------------
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)));
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)));
const fovPath = new THREE.CatmullRomCurve3(FOV_KEYS.map((f) => new THREE.Vector3(f, 0, 0)));

const move = { progress: 0 };
const dwell = (p) => {
  const scaled = p * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const depth = Math.round(3186 + self.progress * 742);
      readout.textContent = `DEPTH ${String(depth).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} M`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (i) => i / (captions.length - 1);
captions.forEach((caption, i) => {
  const stop = stopAt(i);
  const first = i === 0;
  const last = i === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(
      caption,
      { autoAlpha: 0, yPercent: 12 },
      { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' },
      first ? 0 : stop - 0.12
    )
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();
const lampDir = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = dwell(clamp01(move.progress));
  poolUniforms.uProgress.value = p;
  spillUniforms.uProgress.value = p;
  snowUniforms.uProgress.value = p;
  ringMatA.opacity = Math.max(0.08, 0.4 + 0.32 * Math.sin(p * 26));
  ringMatB.opacity = Math.max(0.08, 0.4 - 0.32 * Math.sin(p * 26));
  lamp.intensity = 260 * (1 - 0.55 * smoothstep(0.6, 0.95, p));
  wallLight.intensity = 42 * smoothstep(0.55, 0.92, p);
  const dt = clamp01(p);
  cameraPath.getPoint(dt, camPos);
  targetPath.getPoint(dt, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  camera.fov = fovPath.getPoint(dt).x;
  camera.updateProjectionMatrix();
  lampDir.copy(camTgt).sub(camPos).normalize().multiplyScalar(2.2);
  lamp.position.copy(camPos).add(lampDir);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
