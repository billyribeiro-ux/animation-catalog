/**
 * Tollens silver mirror bloom. A glass flask on a lab bench is coated by a film of deposited
 * silver that climbs the glass as you scroll: clear flask, cloudy deposit, then a perfect
 * specular mirror. The room (bench, window, shelf, lamp) is captured once into a cube render
 * target, and the film shader reflects that environment, going rough and grey to mirror-bright.
 * Every state is a pure function of scroll progress, so the captured stops are deterministic.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;         // seconds the scene lags behind the scroll
const BENCH_TOP = 1.05;    // world height of the bench surface
const RISE_SPAN = 2.85;    // how far the deposition front climbs past the flask base
const CLOUD_BAND = 0.7;    // height of the cloudy front behind the rise line
const MIRROR_FROM = 0.55;  // progress at which the deposit starts turning specular
const DRAIN = 0.5;         // fraction of solution drained by the end
const FOVS = [38, 38, 38];
const CAM_POS = [
  new THREE.Vector3(0, 2.55, 6.1),
  new THREE.Vector3(0.3, 2.62, 5.9),
  new THREE.Vector3(0.6, 2.7, 5.7),
];
const CAM_TGT = [
  new THREE.Vector3(-0.7, 2.3, 0),
  new THREE.Vector3(-0.6, 2.32, 0),
  new THREE.Vector3(-0.5, 2.35, 0),
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const depositReadout = document.querySelector('[data-deposit]');
const finishReadout = document.querySelector('[data-finish]');
const raReadout = document.querySelector('[data-ra]');
const fill = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth01 = (x) => x * x * (3 - 2 * x);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ddd6c9');
scene.fog = new THREE.FogExp2('#ddd6c9', 0.012);

const camera = new THREE.PerspectiveCamera(FOVS[0], window.innerWidth / window.innerHeight, 0.1, 60);

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- Lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#f4efe6', '#8a8072', 0.95));
const sun = new THREE.DirectionalLight('#fff2dc', 1.5);
sun.position.set(5, 7, -2);
scene.add(sun);
const lampLight = new THREE.PointLight('#ffd9a8', 22, 9, 2);
lampLight.position.set(1.9, 2.5, 0.4);
scene.add(lampLight);

// --- Room -------------------------------------------------------------------------------------
const wallTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#e6e0d4';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90, 80, 64, 0.07)';
  g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo((i * w) / 4, 0);
    g.lineTo((i * w) / 4, h);
    g.stroke();
    g.beginPath();
    g.moveTo(0, (i * h) / 4);
    g.lineTo(w, (i * h) / 4);
    g.stroke();
  }
});
wallTex.repeat.set(10, 5);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }));
wall.position.set(0, 7.4, -8.6);
scene.add(wall);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 20), new THREE.MeshStandardMaterial({ color: '#c9c0b0', roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, -4);
scene.add(floor);

const woodTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#7a5c40';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 44; i++) {
    const y = Math.random() * h;
    g.globalAlpha = 0.08 + Math.random() * 0.14;
    g.fillStyle = Math.random() > 0.5 ? '#5a4028' : '#8f6c4c';
    g.fillRect(0, y, w, 1.5 + Math.random() * 4);
  }
  g.globalAlpha = 1;
});
woodTex.repeat.set(3, 1);
const benchTop = new THREE.Mesh(new THREE.BoxGeometry(11, 0.16, 4.6), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 }));
benchTop.position.set(0, 0.97, -0.55);
scene.add(benchTop);
const apron = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 4.3), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.85 }));
apron.position.set(0, 0.62, -0.55);
scene.add(apron);

// Dark bench mat under the flask: grounds the clear glass and gives the finished mirror a
// near-black surface to fold into its lowest reflection.
const benchMat = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.05, 1.8),
  new THREE.MeshStandardMaterial({ color: '#23282a', roughness: 0.92 })
);
benchMat.position.set(0.15, BENCH_TOP + 0.025, 0.7);
scene.add(benchMat);

// Window: the bright feature the mirror will reflect.
const windowGroup = new THREE.Group();
const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), new THREE.MeshBasicMaterial({ color: '#f8f4e6' }));
windowGroup.add(pane);
const frameMat = new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.7 });
for (const [w, h, x, y] of [[2.84, 0.14, 0, 1.77], [2.84, 0.14, 0, -1.77], [0.14, 3.4, -1.35, 0], [0.14, 3.4, 1.35, 0], [0.08, 3.4, 0, 0], [2.6, 0.08, 0, 0]]) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameMat);
  bar.position.set(x, y, -0.06);
  windowGroup.add(bar);
}
const texWinGlow = radialTexture([
  [0, 'rgba(255,246,220,0.55)'],
  [0.55, 'rgba(255,242,205,0.2)'],
  [1, 'rgba(255,240,200,0)'],
], 256);
const winGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texWinGlow, transparent: true, opacity: 0.5, depthWrite: false }));
winGlow.scale.set(6, 6, 1);
windowGroup.add(winGlow);
windowGroup.position.set(4.9, 3.6, -8.3);
scene.add(windowGroup);

// Shelf with reagent bottles, silhouetted against the window.
const shelf = new THREE.Group();
const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 0.6), new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 0.8 }));
shelf.add(board);
const bottleCols = ['#b9772e', '#2e6e6a', '#cfd6d4'];
const bottleOps = [0.85, 0.85, 0.4];
for (let i = 0; i < 3; i++) {
  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.5, 14),
    new THREE.MeshPhysicalMaterial({ color: bottleCols[i], transparent: true, opacity: bottleOps[i], roughness: 0.2 })
  );
  bottle.position.set(-1.0 + i * 0.85, 0.32, 0);
  shelf.add(bottle);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 10), new THREE.MeshStandardMaterial({ color: '#3a332b', roughness: 0.6 }));
  cap.position.set(-1.0 + i * 0.85, 0.62, 0);
  shelf.add(cap);
}
shelf.position.set(4.3, 4.6, -6.0);
scene.add(shelf);

// A dark doorway behind the flask: without it the mirror only reflects light surfaces and
// reads as white instead of chrome.
const doorway = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 3.2, 0.15),
  new THREE.MeshStandardMaterial({ color: '#3a3630', roughness: 0.9 })
);
doorway.position.set(2.2, 2.65, -7.5);
scene.add(doorway);

// Desk lamp right of the flask: a warm pool on the bench, and a highlight in the mirror.
const lampGroup = new THREE.Group();
const lampMat = new THREE.MeshStandardMaterial({ color: '#2e3830', roughness: 0.45, metalness: 0.5 });
const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.05, 16), lampMat);
lampBase.position.y = 0.03;
lampGroup.add(lampBase);
const armMat = new THREE.MeshStandardMaterial({ color: '#2e3830', roughness: 0.5, metalness: 0.4 });
const upVec = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
function setCyl(mesh, a, b) {
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  tmpDir.subVectors(b, a);
  const len = tmpDir.length() || 0.001;
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
}
const armGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
const armA = new THREE.Mesh(armGeo, armMat);
setCyl(armA, new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(-0.25, 0.95, -0.1));
lampGroup.add(armA);
const armB = new THREE.Mesh(armGeo, armMat);
setCyl(armB, new THREE.Vector3(-0.25, 0.95, -0.1), new THREE.Vector3(-0.45, 1.62, -0.25));
lampGroup.add(armB);
const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#2e3830', roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }));
shade.position.set(-0.45, 1.68, -0.25);
shade.rotation.x = 0.5;
lampGroup.add(shade);
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffdfae', emissiveIntensity: 2.4 }));
bulb.position.set(-0.45, 1.58, -0.25);
lampGroup.add(bulb);
lampGroup.position.set(2.35, BENCH_TOP, 0.55);
scene.add(lampGroup);

// Retort stand and burette behind the flask: the dark silhouette the clear glass reads against.
const standMat = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.5, metalness: 0.5 });
const standGroup = new THREE.Group();
const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.42), standMat);
plate.position.set(0, 0.03, 0);
standGroup.add(plate);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.05, 10), standMat);
rod.position.set(0, 1.525, 0);
standGroup.add(rod);
const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), standMat);
setCyl(clampArm, new THREE.Vector3(0, 2.85, 0), new THREE.Vector3(0.43, 2.85, 0.3));
standGroup.add(clampArm);
const buretteMat = new THREE.MeshPhysicalMaterial({ color: '#2a333a', transparent: true, opacity: 0.55, roughness: 0.15 });
const burette = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 12), buretteMat);
burette.position.set(0.43, 2.85, 0.3);
standGroup.add(burette);
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), new THREE.MeshStandardMaterial({ color: '#cfe0d8', transparent: true, opacity: 0.85, roughness: 0.3 }));
column.position.set(0.43, 2.85, 0.3);
standGroup.add(column);
const drop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: '#dfeee6', transparent: true, opacity: 0.9, roughness: 0.2 }));
drop.position.set(0.43, 2.63, 0.3);
standGroup.add(drop);
standGroup.position.set(-0.55, BENCH_TOP, -0.45);
scene.add(standGroup);

// Contact shadow under the flask.
const texShadow = radialTexture([
  [0, 'rgba(28, 22, 14, 0.5)'],
  [0.6, 'rgba(28, 22, 14, 0.22)'],
  [1, 'rgba(28, 22, 14, 0)'],
], 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 3.2),
  new THREE.MeshBasicMaterial({ map: texShadow, transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0, BENCH_TOP + 0.005, 0.1);
shadow.renderOrder = 0;
scene.add(shadow);

// --- Cube-camera environment: the room the mirror will reflect --------------------------------
const cubeRT = new THREE.WebGLCubeRenderTarget(128);
const cubeCam = new THREE.CubeCamera(0.15, 40, cubeRT);
cubeCam.position.set(0, 2.25, 0.1);
scene.add(cubeCam);

// --- The flask --------------------------------------------------------------------------------
const profile = [
  new THREE.Vector2(0.02, 0.005),
  new THREE.Vector2(0.98, 0.0),
  new THREE.Vector2(1.04, 0.06),
  new THREE.Vector2(1.06, 0.22),
  new THREE.Vector2(0.86, 0.86),
  new THREE.Vector2(0.55, 1.38),
  new THREE.Vector2(0.34, 1.72),
  new THREE.Vector2(0.3, 1.82),
  new THREE.Vector2(0.3, 2.3),
  new THREE.Vector2(0.35, 2.36),
  new THREE.Vector2(0.4, 2.44),
  new THREE.Vector2(0.43, 2.5),
];
const flaskGeo = new THREE.LatheGeometry(profile, 48);

const filmMat = new THREE.ShaderMaterial({
  uniforms: {
    uEnv: { value: cubeRT.texture },
    uRise: { value: BENCH_TOP },
    uMirror: { value: 0 },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform samplerCube uEnv;
    uniform float uRise;
    uniform float uMirror;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vec3 n = normalize(vWorldNormal);
      vec3 v = normalize(cameraPosition - vWorldPos);
      vec3 rPhys = reflect(-v, n);
      // The flask front faces the bare side of the room, so a literal reflection samples empty
      // background and the finished coat reads cream. Steer the sample into the dressed side:
      // bench wood and the dark mat below, window panes and the dark doorway behind, lamp right.
      float down = clamp(-rPhys.y * 2.4, 0.0, 1.0);
      vec3 rWall = normalize(vec3(0.5 + rPhys.x * 0.55, 0.22 - down * 0.62, -0.9));
      vec3 rBench = normalize(vec3(rPhys.x * 1.1 + 0.12, mix(-1.05, -1.6, smoothstep(0.7, 1.0, down)), 0.98));
      vec3 rLamp = normalize(mix(vec3(0.95, 0.31, 0.12), rPhys, 0.3));
      float side = smoothstep(0.08, 0.5, n.x);
      vec3 r = normalize(mix(mix(rWall, rBench, smoothstep(0.35, 0.8, down)), rLamp, side * 0.7));
      vec3 env = textureCube(uEnv, r).rgb;
      // Fold the lamp zone toward the shade's near-black enamel so the dark head reads in the
      // coating; bright texels (the bulb, the lit wall) keep their value.
      float lampW = side * (1.0 - smoothstep(0.5, 0.9, down));
      float shade = 1.0 - smoothstep(0.55, 1.1, dot(env, vec3(0.333)));
      env = mix(env, env * vec3(0.16, 0.2, 0.19), lampW * 0.8 * shade);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.6);
      float cover = 1.0 - smoothstep(uRise - 0.04, uRise + 0.06, vWorldPos.y);
      float edgeBand = smoothstep(uRise - ${CLOUD_BAND.toFixed(2)}, uRise - 0.06, vWorldPos.y);
      float cloud = max(1.0 - uMirror, edgeBand * 0.9);
      vec3 mirrorCol = env * mix(0.62, 1.15, uMirror) + fres * vec3(0.5, 0.52, 0.58);
      vec3 cloudCol = mix(vec3(0.56, 0.58, 0.64), vec3(0.88, 0.9, 0.94), 0.3 + 0.7 * fres);
      vec3 col = mix(mirrorCol, cloudCol, clamp(cloud, 0.0, 1.0));
      float alpha = cover * mix(0.9, 1.0, uMirror);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true,
  depthWrite: false,
  side: THREE.FrontSide,
});
const film = new THREE.Mesh(flaskGeo, filmMat);
film.scale.set(0.95, 1, 0.95);
film.renderOrder = 2;

const glassBack = new THREE.Mesh(
  flaskGeo,
  new THREE.MeshPhysicalMaterial({
    color: '#dfe6ea', transparent: true, opacity: 0.1, roughness: 0.08,
    envMap: cubeRT.texture, envMapIntensity: 0.8, side: THREE.BackSide, depthWrite: false,
  })
);
glassBack.scale.set(0.97, 1, 0.97);
glassBack.renderOrder = 3;

const glass = new THREE.Mesh(
  flaskGeo,
  new THREE.MeshPhysicalMaterial({
    color: '#dfe6ea', transparent: true, opacity: 0.18, roughness: 0.06,
    envMap: cubeRT.texture, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.1, depthWrite: false,
  })
);
glass.renderOrder = 4;

const flaskGroup = new THREE.Group();
flaskGroup.add(film, glassBack, glass);
flaskGroup.position.set(0, BENCH_TOP, 0.1);
scene.add(flaskGroup);

// The silvering solution inside, draining as the deposit grows.
const liqProfile = [
  new THREE.Vector2(0.9, 0.0),
  new THREE.Vector2(0.92, 0.1),
  new THREE.Vector2(0.8, 0.5),
  new THREE.Vector2(0.66, 0.62),
];
const liquidMat = new THREE.MeshPhysicalMaterial({ color: '#dde8e0', transparent: true, opacity: 0.5, roughness: 0.18, depthWrite: false, side: THREE.DoubleSide });
const liquid = new THREE.Mesh(new THREE.LatheGeometry(liqProfile, 40), liquidMat);
liquid.renderOrder = 1;
const liquidDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), liquidMat.clone());
liquidDisc.rotation.x = -Math.PI / 2;
liquidDisc.material.opacity = 0.55;
liquidDisc.renderOrder = 1;
const liquidGroup = new THREE.Group();
liquidGroup.add(liquid, liquidDisc);
liquidGroup.position.set(0, BENCH_TOP + 0.02, 0.1);
scene.add(liquidGroup);

function liquidRadius(h) {
  if (h <= 0.1) return 0.92;
  if (h <= 0.5) return 0.92 - (h - 0.1) * (0.12 / 0.4);
  return 0.8 - (h - 0.5) * (0.14 / 0.12);
}

// Capture the room once (with the flask coatings hidden), then restore tone mapping.
const hiddenForCube = [film, glassBack, glass, liquid, liquidDisc];
const savedToneMapping = renderer.toneMapping;
renderer.toneMapping = THREE.NoToneMapping;
hiddenForCube.forEach((o) => (o.visible = false));
cubeCam.update(renderer, scene);
hiddenForCube.forEach((o) => (o.visible = true));
renderer.toneMapping = savedToneMapping;

const lookTarget = new THREE.Vector3();

function applyProgress(p) {
  const t = clamp01(p);
  filmMat.uniforms.uRise.value = BENCH_TOP + t * RISE_SPAN;
  filmMat.uniforms.uMirror.value = smooth01(THREE.MathUtils.smoothstep(t, MIRROR_FROM, 1.0));

  const level = Math.max(0.4, 1 - DRAIN * t);
  liquid.scale.set(1, level, 1);
  const lr = liquidRadius(0.62 * level) * 0.97;
  liquidDisc.scale.set(lr, lr, 1);
  liquidDisc.position.y = 0.62 * level;

  const n = CAM_POS.length - 1;
  const u = t * n;
  const seg = Math.min(n - 1, Math.floor(u));
  const f = smooth01(u - seg);
  camera.position.lerpVectors(CAM_POS[seg], CAM_POS[seg + 1], f);
  lookTarget.lerpVectors(CAM_TGT[seg], CAM_TGT[seg + 1], f);
  camera.lookAt(lookTarget);
  camera.fov = FOVS[seg] + (FOVS[seg + 1] - FOVS[seg]) * f;
  camera.updateProjectionMatrix();

  depositReadout.textContent = String(Math.round(t * 100)).padStart(3, '0') + '%';
  finishReadout.textContent = t < 0.18 ? 'clear' : t < 0.8 ? 'cloudy' : 'specular';
  raReadout.textContent = (0.45 * (1 - filmMat.uniforms.uMirror.value) + 0.03).toFixed(2) + ' µm';
  fill.style.transform = 'scaleX(' + t.toFixed(4) + ')';
}

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  defaults: { duration: 1 },
});
timeline.to(move, { progress: 1, ease: 'none' }, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

applyProgress(0);
renderer.render(scene, camera);

let lastP = -1;
function frame() {
  if (Math.abs(move.progress - lastP) > 0.0004) {
    lastP = move.progress;
    applyProgress(lastP);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
