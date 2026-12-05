/**
 * Facade projection show. The cathedral is built from stone boxes and dark glass insets;
 * every stone surface gets planar world-space UVs, so one canvas texture maps across wall,
 * columns and tracery exactly the way a front projector would paint it, while window glass
 * (unlit basic material) stays black — the artwork is masked out of every opening. Scroll
 * plays three acts: a tracery scan, ornament blooms, then a gold title card, with haze cones
 * and dust making the beams read.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FACADE_W = 19;        // world width the projection canvas maps
const FACADE_H = 13;        // world height the projection canvas maps
const CANVAS = 1024;        // projection texture resolution
const SCRUB = 1.2;          // seconds the show lags the scroll
const ACT_SCAN = 0.5;       // progress where the scan act ends
const ACT_BLOOM = 0.76;     // progress where the bloom act ends
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const actEl = document.querySelector('[data-act]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07070d');
scene.fog = new THREE.Fog('#07070d', 26, 60);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 5.6, 13.4);
camera.lookAt(0, 5.9, -2.1);

scene.add(new THREE.HemisphereLight(0x2e3648, 0x0e0b09, 0.65));
const moon = new THREE.DirectionalLight(0x3d4f6e, 0.95);
moon.position.set(-8, 11, 6);
scene.add(moon);
const moonRim = new THREE.DirectionalLight(0x2a3c5c, 0.6);
moonRim.position.set(9, 6, -7);
scene.add(moonRim);

// --- Projection texture -----------------------------------------------------------------------
const artCanvas = document.createElement('canvas');
artCanvas.width = CANVAS;
artCanvas.height = CANVAS;
const art = artCanvas.getContext('2d');
const projTex = new THREE.CanvasTexture(artCanvas);
projTex.colorSpace = THREE.SRGBColorSpace;
projTex.anisotropy = 4;
const PX = CANVAS / FACADE_W; // canvas pixels per world unit
const X = (x) => (x + FACADE_W / 2) * PX;
const Y = (y) => (1 - y / FACADE_H) * CANVAS;

// Pre-rendered architectural line work: tracery, arches, cornices, tower edges.
const lineCanvas = document.createElement('canvas');
lineCanvas.width = CANVAS;
lineCanvas.height = CANVAS;
{
  const g = lineCanvas.getContext('2d');
  const pass = (width, alpha) => {
    g.lineWidth = width;
    g.strokeStyle = `rgba(223, 234, 255, ${alpha})`;
    g.beginPath();
    // Rose window: rings and spokes.
    for (const r of [1.62, 1.1, 0.52]) {
      g.arc(X(0), Y(6.7), r * PX, 0, Math.PI * 2);
      g.moveTo(X(0) + 1, Y(6.7));
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.moveTo(X(0), Y(6.7));
      g.lineTo(X(0) + Math.cos(a) * 1.55 * PX, Y(6.7) + Math.sin(a) * 1.55 * PX);
    }
    // Portal arch and jambs.
    g.moveTo(X(-1.35), Y(0));
    g.lineTo(X(-1.35), Y(3.0));
    g.moveTo(X(1.35), Y(0));
    g.lineTo(X(1.35), Y(3.0));
    g.arc(X(0), Y(3.0), 1.4 * PX, Math.PI, 0);
    // String courses and cornices.
    for (const y of [4.9, 5.05, 8.32, 9.2, 10.4]) {
      g.moveTo(X(-4.3), Y(y));
      g.lineTo(X(4.3), Y(y));
    }
    // Tower edges, caps and lancets.
    for (const tx of [-6.1, 6.1]) {
      for (const dx of [-1.65, 1.65]) {
        g.moveTo(X(tx + dx), Y(0));
        g.lineTo(X(tx + dx), Y(11.0));
      }
      for (const wy of [6.3, 8.6]) {
        g.moveTo(X(tx - 0.36), Y(wy - 0.8));
        g.lineTo(X(tx - 0.36), Y(wy + 0.7));
        g.lineTo(X(tx), Y(wy + 1.0));
        g.lineTo(X(tx + 0.36), Y(wy + 0.7));
        g.lineTo(X(tx + 0.36), Y(wy - 0.8));
      }
    }
    // Buttresses.
    for (const bx of [-3.55, 3.55]) {
      g.moveTo(X(bx - 0.4), Y(0));
      g.lineTo(X(bx - 0.4), Y(8.6));
      g.moveTo(X(bx + 0.4), Y(0));
      g.lineTo(X(bx + 0.4), Y(8.6));
    }
    g.stroke();
  };
  g.lineCap = 'round';
  pass(7, 0.22);
  pass(2.5, 0.85);
}

// Pre-rendered ornament bloom: a rosette drawn once, stamped at anchors during act two.
const bloomCanvas = document.createElement('canvas');
bloomCanvas.width = 256;
bloomCanvas.height = 256;
{
  const g = bloomCanvas.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const grad = g.createLinearGradient(0, 0, Math.cos(a) * 110, Math.sin(a) * 110);
    grad.addColorStop(0, 'rgba(255, 200, 120, 0.9)');
    grad.addColorStop(1, 'rgba(255, 120, 60, 0)');
    g.strokeStyle = grad;
    g.lineWidth = 14;
    g.beginPath();
    g.ellipse(Math.cos(a) * 62, Math.sin(a) * 62, 52, 20, a, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(190, 225, 255, 0.85)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, 34, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255, 220, 160, 0.95)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.cos(a) * 34, Math.sin(a) * 34, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 10, 0, Math.PI * 2);
  g.fill();
}
const BLOOMS = [
  { x: 0, y: 6.7, s: 1.7, rot: 0 },
  { x: 0, y: 2.2, s: 1.3, rot: 0.3 },
  { x: -6.1, y: 7.4, s: 1.15, rot: 0.8 },
  { x: 6.1, y: 7.4, s: 1.15, rot: 1.9 },
  { x: -6.1, y: 3.6, s: 0.85, rot: 2.6 },
  { x: 6.1, y: 3.6, s: 0.85, rot: 0.5 },
  { x: -3.55, y: 5.2, s: 0.7, rot: 1.2 },
  { x: 3.55, y: 5.2, s: 0.7, rot: 2.2 },
];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
};

let lastDrawn = -1;
function drawProjection(p) {
  art.clearRect(0, 0, CANVAS, CANVAS);
  const g = smooth(0.1, 0.2, p);
  if (g <= 0) {
    projTex.needsUpdate = true;
    return;
  }
  const a1 = g * (1 - smooth(ACT_SCAN, ACT_SCAN + 0.08, p) * 0.45);
  const a2 = smooth(0.46, 0.56, p);
  const a3 = smooth(0.78, 0.88, p);

  // Act one: line work revealed under a climbing scan bar.
  const scan = smooth(0.12, ACT_SCAN, p);
  const ys = (1 - Math.pow(1 - scan, 3)) * (FACADE_H + 0.4);
  if (scan > 0) {
    art.save();
    art.beginPath();
    art.rect(0, Y(ys), CANVAS, CANVAS - Y(ys));
    art.clip();
    art.globalAlpha = a1;
    art.drawImage(lineCanvas, 0, 0);
    art.restore();
  }
  if (p > 0.12 && p < ACT_SCAN + 0.06) {
    const sy = Y(ys);
    const grad = art.createLinearGradient(0, sy - 90, 0, sy);
    grad.addColorStop(0, 'rgba(190, 220, 255, 0)');
    grad.addColorStop(1, 'rgba(190, 220, 255, 0.26)');
    art.fillStyle = grad;
    art.fillRect(0, sy - 90, CANVAS, 90);
    art.fillStyle = 'rgba(232, 244, 255, 0.95)';
    art.fillRect(0, sy - 3, CANVAS, 3);
  }

  // Act two: ornament blooms stamped over the rose, portal, towers, buttresses.
  if (a2 > 0) {
    for (let i = 0; i < BLOOMS.length; i++) {
      const b = BLOOMS[i];
      const local = Math.min(1, Math.max(0, (p - (0.5 + i * 0.026)) / 0.16));
      if (local <= 0) continue;
      const s = easeOutBack(local);
      const size = b.s * s * PX * 2.4;
      art.save();
      art.translate(X(b.x), Y(b.y));
      art.rotate(b.rot);
      art.globalAlpha = Math.min(1, local * 1.2) * 0.95;
      art.drawImage(bloomCanvas, -size / 2, -size / 2, size, size);
      art.restore();
    }
  }

  // Act three: the title card in gold.
  if (a3 > 0) {
    art.save();
    art.globalAlpha = a3;
    art.textAlign = 'center';
    art.textBaseline = 'middle';
    art.font = '600 190px Lora, Georgia, serif';
    art.shadowColor = 'rgba(255, 190, 110, 0.9)';
    art.shadowBlur = 36;
    art.fillStyle = 'rgba(255, 217, 160, 0.96)';
    art.fillText('LUMEN', X(0), Y(10.4));
    art.shadowBlur = 0;
    art.font = 'italic 500 44px Lora, Georgia, serif';
    art.fillStyle = 'rgba(214, 226, 255, 0.85)';
    art.fillText('a nocturne in light', X(0), Y(9.0));
    art.fillStyle = 'rgba(255, 217, 160, 0.8)';
    art.fillRect(X(-6.6), Y(10.4) - 2, X(-4.4) - X(-6.6), 4);
    art.fillRect(X(4.4), Y(10.4) - 2, X(6.6) - X(4.4), 4);
    art.restore();
  }
  projTex.needsUpdate = true;
  lastDrawn = p;
}

// --- The cathedral ----------------------------------------------------------------------------
const facade = new THREE.Group();
scene.add(facade);
const stoneMat = new THREE.MeshStandardMaterial({
  color: 0xa89d89,
  roughness: 0.82,
  metalness: 0.05,
});
const glassMat = new THREE.MeshBasicMaterial({ color: 0x04060c });
function stone(w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
  m.position.set(x, y, z);
  facade.add(m);
  return m;
}
function glassBox(w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
  m.position.set(x, y, z);
  m.userData.noProject = true;
  facade.add(m);
  return m;
}
function glassDisc(r, x, y, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), glassMat);
  m.position.set(x, y, z);
  m.userData.noProject = true;
  facade.add(m);
  return m;
}

// Nave wall with real openings: a deep portal below, the rose above.
stone(2.95, 5.05, 0.5, -2.825, 2.525, -2.35);
stone(2.95, 5.05, 0.5, 2.825, 2.525, -2.35);
stone(2.7, 0.7, 0.5, 0, 4.7, -2.35);
stone(2.72, 4.15, 0.5, -2.94, 7.125, -2.35);
stone(2.72, 4.15, 0.5, 2.94, 7.125, -2.35);
stone(3.16, 0.88, 0.5, 0, 8.76, -2.35);
stone(8.8, 1.2, 0.5, 0, 9.8, -2.35); // gable
glassBox(2.7, 3.0, 0.12, 0, 1.5, -2.4);
glassDisc(1.35, 0, 3.0, -2.4);
glassDisc(1.55, 0, 6.7, -2.6); // rose glass, deep in the opening

// Rose surround, tracery and hub.
const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.15, 10, 44), stoneMat);
roseRing.position.set(0, 6.7, -2.16);
facade.add(roseRing);
for (let i = 0; i < 8; i++) {
  const bar = stone(0.09, 3.0, 0.09, 0, 6.7, -2.3);
  bar.rotation.z = (i / 8) * Math.PI;
}
const hub = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 26), stoneMat);
hub.position.set(0, 6.7, -2.3);
facade.add(hub);

// Portal surround and cornice.
const archivolt = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 10, 30, Math.PI), stoneMat);
archivolt.position.set(0, 3.0, -2.16);
facade.add(archivolt);
stone(0.22, 3.2, 0.22, -1.3, 1.6, -2.05);
stone(0.22, 3.2, 0.22, 1.3, 1.6, -2.05);
stone(3.3, 0.3, 0.5, 0, 4.9, -1.95);
stone(3.5, 0.22, 0.4, 0, 5.05, -2.0);

// String course below the gable, buttresses, pilasters.
stone(8.9, 0.2, 0.22, 0, 8.32, -1.99);
stone(0.8, 8.8, 0.55, -3.55, 4.4, -2.0);
stone(0.8, 8.8, 0.55, 3.55, 4.4, -2.0);
stone(1.05, 0.28, 0.65, -3.55, 8.9, -2.0);
stone(1.05, 0.28, 0.65, 3.55, 8.9, -2.0);
stone(0.2, 4.1, 0.2, -2.0, 7.1, -1.98);
stone(0.2, 4.1, 0.2, 2.0, 7.1, -1.98);

// Towers with lancet windows (stone surround proud, glass set back).
for (const tx of [-6.1, 6.1]) {
  stone(3.3, 11.0, 0.7, tx, 5.5, -2.45);
  stone(3.7, 0.7, 0.8, tx, 11.35, -2.45);
  stone(0.45, 0.9, 0.45, tx - 1.5, 12.15, -2.45);
  stone(0.45, 0.9, 0.45, tx + 1.5, 12.15, -2.45);
  for (const wy of [6.3, 8.6]) {
    stone(0.78, 2.0, 0.14, tx, wy, -2.04);
    const surround = new THREE.Mesh(new THREE.CircleGeometry(0.33, 20), stoneMat);
    surround.position.set(tx, wy + 0.8, -2.04);
    facade.add(surround);
    glassBox(0.5, 1.6, 0.1, tx, wy, -2.0);
    glassDisc(0.25, tx, wy + 0.8, -2.0);
  }
}

// Plinth and steps.
stone(17, 0.6, 1.0, 0, 0.3, -2.1);
stone(5.6, 0.2, 1.3, 0, 0.1, -1.45);
stone(4.8, 0.2, 1.0, 0, 0.3, -1.7);

// Planar world-space UVs on every stone piece: the projection maps in world space, so it
// wraps continuously across wall, cornice, tracery and tower, exactly as a projector paints.
facade.updateMatrixWorld(true);
const wv = new THREE.Vector3();
facade.traverse((o) => {
  if (!o.isMesh || o.userData.noProject || o.material !== stoneMat) return;
  const geo = o.geometry;
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    wv.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
    uv[i * 2] = (wv.x + FACADE_W / 2) / FACADE_W;
    uv[i * 2 + 1] = wv.y / FACADE_H;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
});

// The projector itself: an additive overlay carrying the artwork, planar-mapped in world
// space exactly like front projection, pulled a hair toward the camera so it paints every
// lit stone face while the unlit window glass stays black.
const overlayMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: projTex }, uGain: { value: 0 } },
  vertexShader: `
    varying vec2 vPUv;
    void main() {
      vPUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform float uGain;
    varying vec2 vPUv;
    void main() {
      vec3 art = texture2D(uMap, vPUv).rgb;
      gl_FragColor = vec4(art * uGain, 1.0);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
const overlay = new THREE.Group();
scene.add(overlay);
{
  const stones = [];
  facade.traverse((o) => {
    if (o.isMesh && o.material === stoneMat) stones.push(o);
  });
  for (const o of stones) {
    const twin = new THREE.Mesh(o.geometry, overlayMat);
    twin.position.copy(o.position);
    twin.rotation.copy(o.rotation);
    twin.scale.copy(o.scale);
    overlay.add(twin);
  }
}

// Ground and plaza, kept alive before the show: a warm lamplit square.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 26),
  new THREE.MeshStandardMaterial({ color: 0x1a1720, roughness: 0.85 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, 0, 4);
scene.add(ground);
const lampMat = new THREE.MeshStandardMaterial({ color: 0x2a251d, roughness: 0.6, metalness: 0.4 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
for (const lx of [-4.6, 4.6]) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.1, 10), lampMat);
  post.position.set(lx, 1.05, 1.6);
  scene.add(post);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), bulbMat);
  bulb.position.set(lx, 2.18, 1.6);
  scene.add(bulb);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color: 0xffb46a,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  lampGlow.position.set(lx, 2.18, 1.6);
  lampGlow.scale.setScalar(1.5);
  scene.add(lampGlow);
  const lampLight = new THREE.PointLight(0xffb46a, 30, 0, 2);
  lampLight.position.set(lx, 2.1, 1.8);
  scene.add(lampLight);
}

// The projector: a real spot for the wash; the overlay carries the artwork.
const spot = new THREE.SpotLight(0xdfe8ff, 0, 0, 0.68, 0.35, 2);
spot.position.set(0, 10.5, 11);
spot.target.position.set(0, 5.5, -2.1);
scene.add(spot);
scene.add(spot.target);

// Haze cones from the projector, additive and faint.
const coneGroup = new THREE.Group();
coneGroup.position.copy(spot.position);
scene.add(coneGroup);
const coneMat = new THREE.ShaderMaterial({
  uniforms: { uOp: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uOp;
    varying vec2 vUv;
    void main() {
      float a = uOp * pow(vUv.y, 1.6) * (1.0 - smoothstep(0.86, 1.0, vUv.y) * 0.6);
      gl_FragColor = vec4(vec3(0.62, 0.72, 0.95) * a * 2.2, 1.0);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const coneDir = new THREE.Vector3();
const coneUp = new THREE.Vector3(0, -1, 0);
function beamCone(target) {
  const from = spot.position;
  const to = new THREE.Vector3(...target);
  const dir = to.clone().sub(from);
  const len = dir.length();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3.2, len, 20, 1, true), coneMat);
  coneDir.copy(dir).normalize();
  cone.quaternion.setFromUnitVectors(coneUp, coneDir);
  cone.position.copy(from.clone().sub(coneGroup.position).addScaledVector(coneDir, len / 2));
  coneGroup.add(cone);
}
beamCone([0, 5.5, -2.1]);
beamCone([2.6, 3.5, -2.1]);

// Dust in the beams.
const DUST = 90;
const dustPos = new Float32Array(DUST * 3);
const dustSeed = [];
for (let i = 0; i < DUST; i++) {
  dustSeed.push([Math.random(), Math.random(), Math.random()]);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustTexCanvas = document.createElement('canvas');
dustTexCanvas.width = 64;
dustTexCanvas.height = 64;
{
  const g = dustTexCanvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}
const dustTex = new THREE.CanvasTexture(dustTexCanvas);
dustTex.colorSpace = THREE.SRGBColorSpace;
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  map: dustTex,
  color: 0xcfe0ff,
  size: 0.06,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(dust);

// --- The show ---------------------------------------------------------------------------------
const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const clock = new THREE.Clock();
let actIndex = -1;
function render() {
  const p = state.p;
  const time = clock.getElapsedTime();
  if (Math.abs(p - lastDrawn) > 0.0004) drawProjection(p);

  const g = smooth(0.1, 0.2, p);
  const a2 = smooth(0.46, 0.56, p);
  const a3 = smooth(0.78, 0.88, p);
  const pre = smooth(0.02, 0.12, p); // the projector warming up before act one
  overlayMat.uniforms.uGain.value = g * 1.35 + a3 * 0.25;
  spot.intensity = Math.max(g * 1500 + a3 * 300, pre * 280);
  coneMat.uniforms.uOp.value = Math.max(g * (0.05 + 0.06 * Math.max(a2, a3)), pre * 0.022);
  coneGroup.rotation.z = Math.sin(time * 0.23) * 0.05;
  coneGroup.rotation.x = Math.cos(time * 0.19) * 0.04;

  for (let i = 0; i < DUST; i++) {
    const [u, v, w] = dustSeed[i];
    const t = 1 + v * 11;
    dustPos[i * 3] = (u - 0.5) * 4.5 * (t / 12) + Math.sin(time * 0.3 + i) * 0.2;
    dustPos[i * 3 + 1] = 10.5 - t * 0.42 + Math.sin(time * 0.2 + i * 2.0) * 0.15;
    dustPos[i * 3 + 2] = 11 - t * 0.62 + (w - 0.5) * 1.5;
  }
  dustGeo.attributes.position.needsUpdate = true;

  const idx = p < 0.1 ? 0 : p < ACT_SCAN ? 1 : p < ACT_BLOOM ? 2 : 3;
  if (idx !== actIndex) {
    actIndex = idx;
    actEl.textContent = ['STANDBY', 'ACT I — TRACERY SCAN', 'ACT II — ORNAMENT BLOOM', 'ACT III — TITLE CARD'][idx];
  }
  pctEl.textContent = Math.round(p * 100) + '%';
  gsap.set(fillEl, { scaleX: p });

  renderer.render(scene, camera);
}
drawProjection(0);
render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
