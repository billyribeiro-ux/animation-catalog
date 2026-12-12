/**
 * Epoxy river pour table. Clear resin pours from a moving pot into the wavy gap between two
 * walnut slabs: the level climbs, the surface self-levels while burping bubbles, then cures
 * to glass over a deep layer of glow pigment. Scroll drives the pour, the cure and the
 * camera; the liquid surface keeps a gentle live shimmer.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const GAP_LEN = 8.4; // table length along x
const POUR_END = 0.55; // progress at which the pour finishes
const CURE0 = 0.6; // progress at which curing begins
const CURE1 = 0.95; // progress at which the cure completes
const RESIN_H = 0.215; // full resin thickness
const BUBBLE_N = 130;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const track = document.querySelector('[data-track]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

track.style.height = TRACK_VH + 'vh';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece6da');
scene.fog = new THREE.Fog('#ece6da', 16, 36);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 90);

let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The gap half-width as a function of x; mirrored in the surface shader below.
function gapHalf(x) {
  return 0.42 + 0.16 * Math.sin(x * 0.85 + 1.3) + 0.08 * Math.sin(x * 2.1 + 4.0);
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#4b3020';
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 150; i++) {
    const y = rnd() * 512;
    const shade = 20 + rnd() * 40;
    g.strokeStyle = `rgba(${shade + 34},${shade + 16},${shade},${0.25 + rnd() * 0.3})`;
    g.lineWidth = 2 + rnd() * 14;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i * 1.7) * 6 + (rnd() - 0.5) * 4);
    g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(130,86,52,0.08)';
    g.fillRect(rnd() * 1024, rnd() * 512, 20 + rnd() * 80, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(0.24, 0.24);
  return t;
}

// --- Room -------------------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: '#d8d1c3', roughness: 0.92, envMapIntensity: 0.3 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.01;
scene.add(floor);

const legMat = new THREE.MeshStandardMaterial({ color: '#33241a', roughness: 0.7 });
[[-3.5, -2.0], [-3.5, 2.0], [3.5, -2.0], [3.5, 2.0]].forEach(([x, z]) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), legMat);
  leg.position.set(x, 0.26, z);
  scene.add(leg);
});

// --- Slabs ------------------------------------------------------------------------------------
function slabShape(sign) {
  const s = new THREE.Shape();
  const X0 = -4.2;
  const X1 = 4.2;
  const N = 70;
  s.moveTo(X0, sign * gapHalf(X0));
  for (let i = 1; i <= N; i++) {
    const x = X0 + (X1 - X0) * (i / N);
    s.lineTo(x, sign * gapHalf(x));
  }
  s.lineTo(X1, sign * 2.7);
  s.lineTo(X0, sign * 2.7);
  s.closePath();
  return s;
}
const woodTex = woodTexture();
const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55, envMapIntensity: 0.5 });
const slabOpts = { depth: 0.24, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 };
const slabA = new THREE.Mesh(new THREE.ExtrudeGeometry(slabShape(1), slabOpts), woodMat);
slabA.rotation.x = -Math.PI / 2;
slabA.position.y = 0.52;
scene.add(slabA);
const slabB = new THREE.Mesh(new THREE.ExtrudeGeometry(slabShape(-1), slabOpts), woodMat);
slabB.rotation.x = -Math.PI / 2;
slabB.position.y = 0.52;
scene.add(slabB);

// --- Resin ------------------------------------------------------------------------------------
const Y0 = 0.565; // resin bottom
function resinShape() {
  const s = new THREE.Shape();
  const X0 = -4.14;
  const X1 = 4.14;
  const N = 70;
  s.moveTo(X0, gapHalf(X0) - 0.05);
  for (let i = 1; i <= N; i++) {
    const x = X0 + (X1 - X0) * (i / N);
    s.lineTo(x, gapHalf(x) - 0.05);
  }
  for (let i = N; i >= 0; i--) {
    const x = X0 + (X1 - X0) * (i / N);
    s.lineTo(x, -(gapHalf(x) - 0.05));
  }
  s.closePath();
  return s;
}
const resin = new THREE.Mesh(
  new THREE.ExtrudeGeometry(resinShape(), { depth: RESIN_H, bevelEnabled: false }),
  new THREE.MeshPhysicalMaterial({
    color: '#d9efe9',
    transparent: true,
    opacity: 0.36,
    roughness: 0.16,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3,
    depthWrite: false,
  })
);
resin.rotation.x = -Math.PI / 2;
resin.position.y = Y0;
resin.renderOrder = 3;
scene.add(resin);

// Form bottom inside the gap
const formBottom = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.03, 1.35), new THREE.MeshStandardMaterial({ color: '#2a2119', roughness: 0.8 }));
formBottom.position.y = Y0 - 0.025;
scene.add(formBottom);

// Deep glow layer, masked to the river band by the texture's own alpha
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 1024;
glowCanvas.height = 256;
{
  const g = glowCanvas.getContext('2d');
  for (let i = 0; i < 280; i++) {
    const x = rnd() * 1024;
    const xw = (x / 1024) * 8.4 - 4.2;
    const half = ((gapHalf(xw) - 0.12) / 1.5) * 256;
    const y = 128 + (rnd() - 0.5) * 2 * half * 0.9;
    const r = 2 + rnd() * 5;
    const col = rnd() > 0.45 ? '43,212,184' : '255,179,92';
    const grad = g.createRadialGradient(x, y, 0, x, y, r * 3);
    grad.addColorStop(0, `rgba(${col},0.9)`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r * 3, 0, Math.PI * 2);
    g.fill();
  }
}
const glowTex = new THREE.CanvasTexture(glowCanvas);
glowTex.colorSpace = THREE.SRGBColorSpace;
const glowLayer = new THREE.Mesh(
  new THREE.PlaneGeometry(8.3, 1.5),
  new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.12 })
);
glowLayer.rotation.x = -Math.PI / 2;
glowLayer.position.y = Y0 + 0.02;
glowLayer.renderOrder = 2;
scene.add(glowLayer);

// Living liquid surface: waves in the vertex stage, river-band mask in the fragment stage
const surfUniforms = {
  uTime: { value: 0 },
  uAmp: { value: 1 },
  uPourX: { value: -3.6 },
  uPourAmt: { value: 0 },
};
const surf = new THREE.Mesh(
  (() => {
    const geo = new THREE.PlaneGeometry(8.3, 1.5, 110, 8);
    geo.rotateX(-Math.PI / 2);
    return geo;
  })(),
  new THREE.ShaderMaterial({
    uniforms: surfUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform float uAmp;
      uniform float uPourX;
      uniform float uPourAmt;
      varying vec2 vXZ;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 2.1 + uTime * 2.2) * 0.012;
        float w2 = sin(p.x * 4.7 - uTime * 3.1 + p.z * 3.0) * 0.008;
        float w3 = sin(length(vec2(p.x - uPourX, p.z * 1.6)) * 14.0 - uTime * 9.0) * 0.02 * uPourAmt;
        p.y += (w1 + w2 + w3) * uAmp;
        vXZ = p.xz;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vXZ;
      varying vec3 vWorld;
      float gapHalfG(float x) {
        return 0.42 + 0.16 * sin(x * 0.85 + 1.3) + 0.08 * sin(x * 2.1 + 4.0);
      }
      void main() {
        if (abs(vXZ.y) > gapHalfG(vXZ.x) - 0.04) discard;
        vec3 view = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(dot(view, vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 3.0);
        vec3 col = mix(vec3(0.62, 0.83, 0.78), vec3(1.0), fres * 0.8);
        float a = 0.4 + fres * 0.45;
        gl_FragColor = vec4(col, a);
      }
    `,
  })
);
surf.renderOrder = 4;
scene.add(surf);

// --- Pour pot and stream ----------------------------------------------------------------------
const pot = new THREE.Mesh(
  new THREE.CylinderGeometry(0.16, 0.2, 0.3, 16),
  new THREE.MeshStandardMaterial({ color: '#3d4148', metalness: 0.8, roughness: 0.35 })
);
pot.position.y = 1.35;
scene.add(pot);
const potNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#2b2e33', metalness: 0.8, roughness: 0.4 }));
potNozzle.position.y = 1.13;
scene.add(potNozzle);
const stream = new THREE.Mesh(
  new THREE.CylinderGeometry(0.03, 0.05, 1, 10),
  new THREE.MeshPhysicalMaterial({ color: '#eaf6f2', transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false })
);
stream.renderOrder = 5;
scene.add(stream);
const splash = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })(),
    color: '#dff4ee',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
splash.scale.set(0.7, 0.7, 1);
splash.renderOrder = 6;
scene.add(splash);

// --- Bubbles ----------------------------------------------------------------------------------
const bubbleData = [];
const bubbleGeo = new THREE.BufferGeometry();
const bubblePos = new Float32Array(BUBBLE_N * 3);
for (let i = 0; i < BUBBLE_N; i++) {
  const bx = (rnd() * 2 - 1) * 3.9;
  bubbleData.push({
    bx,
    bz: (rnd() * 2 - 1) * (gapHalf(bx) - 0.15),
    born: 0.06 + rnd() * 0.48,
    rise: 0.1 + rnd() * 0.12,
    wob: rnd() * Math.PI * 2,
  });
}
bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
bubbleGeo.setDrawRange(0, 0);
const bubbles = new THREE.Points(
  bubbleGeo,
  new THREE.PointsMaterial({ size: 0.035, color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })
);
bubbles.frustumCulled = false;
bubbles.renderOrder = 6;
scene.add(bubbles);

// --- Lights -----------------------------------------------------------------------------------
const key = new THREE.DirectionalLight('#fff3e2', 1.3);
key.position.set(-4, 7, 5);
scene.add(key);
const fill2 = new THREE.DirectionalLight('#dfe9f2', 0.5);
fill2.position.set(5, 5, -4);
scene.add(fill2);
scene.add(new THREE.HemisphereLight('#f3ede1', '#b3a893', 0.45));

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const CAPTION_CENTERS = [0.05, 0.5, 0.95];
const smooth = (x) => x * x * (3 - 2 * x);

function update(p, t) {
  const lp = THREE.MathUtils.clamp(p / POUR_END, 0, 1);
  const level = RESIN_H * smooth(lp);
  const cure = THREE.MathUtils.smoothstep(p, CURE0, CURE1);
  const pourAmt = 1 - THREE.MathUtils.smoothstep(p, POUR_END - 0.05, POUR_END + 0.05);

  // Resin body, surface and cure states
  resin.scale.y = Math.max(0.001, (level - 0.005) / RESIN_H);
  resin.material.opacity = THREE.MathUtils.lerp(0.36, 0.22, cure);
  resin.material.roughness = THREE.MathUtils.lerp(0.16, 0.04, cure);
  surf.position.y = Y0 + level + 0.004;
  surfUniforms.uTime.value = t;
  surfUniforms.uAmp.value = (1 - cure) * (0.6 + 0.4 * lp) + 0.06;
  surfUniforms.uPourAmt.value = pourAmt;
  glowLayer.material.opacity = 0.12 + cure * 0.75;

  // Pour pot and stream travel the gap, kept low and clear of the headline
  const pourX = THREE.MathUtils.lerp(-2.2, 3.6, lp);
  pot.position.x = pourX;
  potNozzle.position.x = pourX;
  stream.position.x = pourX;
  stream.position.z = 0;
  const surfaceY = Y0 + level;
  const streamH = Math.max(0.05, 1.06 - surfaceY);
  stream.scale.y = streamH;
  stream.position.y = surfaceY + streamH / 2;
  stream.material.opacity = 0.5 * pourAmt;
  pot.visible = pourAmt > 0.02;
  potNozzle.visible = pot.visible;
  stream.visible = pourAmt > 0.02;
  splash.position.set(pourX, surfaceY + 0.03, 0);
  splash.material.opacity = pourAmt * (0.35 + 0.25 * Math.sin(t * 11));

  // Bubbles rise while the resin is liquid
  let visible = 0;
  if (cure < 0.25 && level > 0.02) {
    for (let i = 0; i < BUBBLE_N; i++) {
      const b = bubbleData[i];
      const age = (p - b.born) / b.rise;
      if (age < 0 || age > 1) continue;
      bubblePos[visible * 3] = b.bx + Math.sin(t * 2 + b.wob) * 0.02;
      bubblePos[visible * 3 + 1] = Y0 + 0.02 + Math.max(0.01, level - 0.03) * age;
      bubblePos[visible * 3 + 2] = b.bz;
      visible++;
    }
  }
  bubbleGeo.setDrawRange(0, visible);
  bubbleGeo.attributes.position.needsUpdate = true;

  // Camera
  camera.position.set(Math.sin(p * Math.PI) * 0.8, 4.9 - p * 0.5, 6.4);
  camera.lookAt(0, 0.55 + p * 0.1, 0.1);

  // Captions and rail
  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  readout.textContent = cure > 0.01
    ? `cure ${String(Math.round(cure * 100)).padStart(3, '0')}%`
    : `pour ${String(Math.round(lp * 100)).padStart(3, '0')}%`;
  fillBar.style.transform = `scaleX(${p.toFixed(4)})`;
}

update(progress, 0);

function frame(nowMs) {
  update(progress, nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
