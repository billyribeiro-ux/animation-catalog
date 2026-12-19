/**
 * CCTV quad monitor wall. One night scene in three.js is rendered four times per frame
 * through four fixed cameras into a 2x2 wall; scan shimmer, scanlines, blinking REC lamps
 * and ticking timestamps are drawn on an overlay canvas above it. Clicking a feed rolls it
 * up to full frame while the other three shrink into picture-in-picture and keep ticking;
 * clicking again restores the quad.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_TIME = 1.5;    // seconds for the clicked feed to reach full frame
const PIP_TIME = 1.15;    // seconds for the other feeds to reach their picture-in-picture slots
const PIP_STAGGER = 0.12; // seconds between the picture-in-picture moves
const PIP_SCALE = 0.235;  // picture-in-picture width as a share of the wall
const PIP_TOP = 40;       // top of the picture-in-picture stack, below the full-frame feed's corner chips
const BEZEL = 10;         // px between feeds
const SHIMMER_PERIOD = 2.6; // seconds for one scan-shimmer pass down a feed
const WALK_SPEED = 1.7;   // yard-units per second the figure walks
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const glCanvas = wall.querySelector('[data-gl]');
const overlay = wall.querySelector('[data-overlay]');
const octx = overlay.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
renderer.setPixelRatio(DPR);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0d11');
scene.fog = new THREE.FogExp2('#0a0d11', 0.025);

// --- The one scene every camera watches -------------------------------------------------------
const groundTexCanvas = document.createElement('canvas');
groundTexCanvas.width = 256;
groundTexCanvas.height = 256;
{
  const g = groundTexCanvas.getContext('2d');
  g.fillStyle = '#1a1e23';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(10, 12, 14, 0.8)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 22, 0, TAU);
    g.fillStyle = 'rgba(8, 10, 12, 0.28)';
    g.fill();
  }
}
const groundTex = new THREE.CanvasTexture(groundTexCanvas);
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(14, 14);
groundTex.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const concrete = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.9 });
for (const [x, z] of [[-9, -4], [-5.4, -4], [-1.8, -4], [1.8, -4], [5.4, -4], [9, -4]]) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), concrete);
  p.position.set(x, 3.25, z);
  scene.add(p);
}

function van(x, z, rot, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 5), mat);
  body.position.y = 1.05;
  g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.5), mat);
  cab.position.set(0, 2.2, -1.6);
  g.add(cab);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  scene.add(g);
}
van(6.5, 1.5, 0.12, 0x363d44);
van(-4.5, 3.5, -0.35, 0x40382a);

const container = new THREE.Mesh(
  new THREE.BoxGeometry(6.4, 2.6, 2.5),
  new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.8 })
);
container.position.set(-8, 1.3, -12);
scene.add(container);

function pole(x, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 8), concrete);
  m.position.set(x, 2.7, z);
  scene.add(m);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.16, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x1a1d20, emissive: 0xffb45c, emissiveIntensity: 2.2 })
  );
  head.position.set(x, 5.45, z);
  scene.add(head);
}
pole(-7, 2);
pole(7, 2);

const strip = new THREE.Mesh(
  new THREE.BoxGeometry(3.2, 0.12, 0.2),
  new THREE.MeshStandardMaterial({ color: 0x11141a, emissive: 0xd8e6f2, emissiveIntensity: 1.8 })
);
strip.position.set(-2, 4.4, -13);
scene.add(strip);

const walker = new THREE.Group();
const torso = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.26, 0.75, 6, 12),
  new THREE.MeshStandardMaterial({ color: 0x8a5a24, emissive: 0xff9d3a, emissiveIntensity: 1.15, roughness: 0.5 })
);
torso.position.y = 1.0;
walker.add(torso);
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.6 })
);
head.position.y = 1.62;
walker.add(head);
scene.add(walker);

const beacon = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 10, 10),
  new THREE.MeshStandardMaterial({ color: 0x330505, emissive: 0xff4b30, emissiveIntensity: 2 })
);
beacon.position.set(-8, 2.75, -12);
scene.add(beacon);

scene.add(new THREE.HemisphereLight(0x2a333d, 0x0a0c0e, 0.85));
scene.add(new THREE.AmbientLight(0x1c2229, 0.7));
const moon = new THREE.DirectionalLight(0x9fb6cc, 0.55);
moon.position.set(-10, 14, 6);
scene.add(moon);
for (const [x, y, z, c, i] of [[-7, 5, 2, 0xff9d3c, 80], [7, 5, 2, 0xff9d3c, 80], [-2, 4.2, -13, 0xcfe0ee, 40]]) {
  const l = new THREE.PointLight(c, i, 26, 2);
  l.position.set(x, y, z);
  scene.add(l);
}

// --- Four feeds, one scene --------------------------------------------------------------------
const CAMS = [
  { id: 'CAM 01', name: 'YARD NW', pos: [12, 6.5, 9], aim: [0, 0.8, -3], fov: 55 },
  { id: 'CAM 02', name: 'GATE SE', pos: [-12, 1.8, 8], aim: [3, 1.1, -4], fov: 62 },
  { id: 'CAM 03', name: 'MAST TOP', pos: [2, 10.5, 4], aim: [0, 0, -4], fov: 60 },
  { id: 'CAM 04', name: 'DOCK W', pos: [-2, 1.6, -13], aim: [10, 1.2, 2], fov: 58 },
];
const feeds = CAMS.map((cfg) => {
  const cam = new THREE.PerspectiveCamera(cfg.fov, 16 / 9, 0.1, 160);
  cam.position.set(...cfg.pos);
  cam.lookAt(...cfg.aim);
  return {
    cam,
    id: cfg.id,
    name: cfg.name,
    phase: Math.random(),
    rect: { x: 0, y: 0, w: 1, h: 1 },
    home: { x: 0, y: 0, w: 1, h: 1 },
    pip: { x: 0, y: 0, w: 1, h: 1 },
  };
});

// --- Layout and the click roll-up -------------------------------------------------------------
let wallW = 1;
let wallH = 1;
let mode = 'quad';
let fullIndex = 0;

function layout() {
  wallW = Math.max(1, wall.clientWidth);
  wallH = Math.max(1, wall.clientHeight);
  renderer.setSize(wallW, wallH, false);
  overlay.width = Math.round(wallW * DPR);
  overlay.height = Math.round(wallH * DPR);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fw = (wallW - 3 * BEZEL) / 2;
  const fh = (wallH - 3 * BEZEL) / 2;
  const pw = Math.max(170, Math.min(320, wallW * PIP_SCALE));
  const ph = (pw * 9) / 16;
  feeds.forEach((f, i) => {
    f.home = { x: BEZEL + (i % 2) * (fw + BEZEL), y: BEZEL + Math.floor(i / 2) * (fh + BEZEL), w: fw, h: fh };
    f.pip = { x: wallW - pw - 14, y: PIP_TOP, w: pw, h: ph };
  });
  applyTargets();
}

function applyTargets() {
  let k = 0;
  feeds.forEach((f, i) => {
    if (mode === 'quad') Object.assign(f.rect, f.home);
    else if (i === fullIndex) Object.assign(f.rect, { x: 0, y: 0, w: wallW, h: wallH });
    else Object.assign(f.rect, { x: f.pip.x, y: f.pip.y + (k++) * (f.pip.h + 12), w: f.pip.w, h: f.pip.h });
  });
}

function rollUp(i) {
  mode = 'full';
  fullIndex = i;
  feeds.forEach((f) => gsap.killTweensOf(f.rect));
  const tl = gsap.timeline();
  tl.to(feeds[i].rect, { x: 0, y: 0, w: wallW, h: wallH, duration: ROLL_TIME, ease: 'power3.inOut' }, 0);
  let k = 0;
  feeds.forEach((f, j) => {
    if (j === i) return;
    tl.to(
      f.rect,
      { x: f.pip.x, y: f.pip.y + k * (f.pip.h + 12), w: f.pip.w, h: f.pip.h, duration: PIP_TIME, ease: 'power2.inOut' },
      0.1 + k * PIP_STAGGER
    );
    k++;
  });
}

function restore() {
  mode = 'quad';
  feeds.forEach((f) => gsap.killTweensOf(f.rect));
  const tl = gsap.timeline();
  feeds.forEach((f, i) => {
    tl.to(f.rect, { x: f.home.x, y: f.home.y, w: f.home.w, h: f.home.h, duration: 0.85, ease: 'power3.inOut' }, i * 0.04);
  });
}

// The wall is the click target; its centre falls on the bezel cross, so resolve the press to
// the nearest feed. Clicking the full frame restores the quad.
wall.addEventListener('click', (e) => {
  const b = wall.getBoundingClientRect();
  const px = e.clientX - b.left;
  const py = e.clientY - b.top;
  if (mode === 'full') {
    restore();
    return;
  }
  let best = 0;
  let bd = Infinity;
  feeds.forEach((f, i) => {
    const d = Math.hypot(px - (f.home.x + f.home.w / 2), py - (f.home.y + f.home.h / 2));
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  rollUp(best);
});

// --- Overlay: bezel chrome, scanlines, shimmer, timestamps ------------------------------------
const scanCv = document.createElement('canvas');
scanCv.width = 2;
scanCv.height = 3;
{
  const sg = scanCv.getContext('2d');
  sg.fillStyle = 'rgba(0, 0, 0, 0.28)';
  sg.fillRect(0, 0, 2, 1);
}
const scanPattern = octx.createPattern(scanCv, 'repeat');

function chipLabel(x, y, text, color, size = 12, weight = 600) {
  octx.font = `${weight} ${size}px "Inter Var", system-ui, sans-serif`;
  const w = octx.measureText(text).width + 16;
  octx.fillStyle = 'rgba(5, 9, 7, 0.62)';
  octx.beginPath();
  octx.roundRect(x, y, w, 22, 4);
  octx.fill();
  octx.fillStyle = color;
  octx.textAlign = 'left';
  octx.textBaseline = 'middle';
  octx.fillText(text, x + 8, y + 11.5);
  return w;
}

function drawOverlay(nowMs) {
  const t = nowMs / 1000;
  octx.clearRect(0, 0, wallW, wallH);
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const recOn = nowMs % 1000 < 620;
  const order = [...feeds].sort((a, b) => b.rect.w * b.rect.h - a.rect.w * a.rect.h);
  for (const f of order) {
    const { x, y, w, h } = f.rect;
    octx.save();
    octx.beginPath();
    octx.rect(x, y, w, h);
    octx.clip();
    octx.globalAlpha = 0.45;
    octx.fillStyle = scanPattern;
    octx.fillRect(x, y, w, h);
    octx.globalAlpha = 1;
    const sy = y + (((t / SHIMMER_PERIOD + f.phase) % 1) * h);
    const bh = Math.max(10, h * 0.11);
    const grad = octx.createLinearGradient(0, sy - bh, 0, sy + bh * 0.4);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.07)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.16)');
    octx.fillStyle = grad;
    octx.fillRect(x, sy - bh, w, bh * 1.4);
    const vg = octx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.38, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    octx.fillStyle = vg;
    octx.fillRect(x, y, w, h);
    octx.restore();
    // a feed's chips show only where its own tile shows: the scenes stack largest first, so a
    // tile still rolling under a smaller one keeps its label hidden until it slides clear
    octx.save();
    octx.beginPath();
    octx.rect(x, y, w, h);
    for (const g of order) {
      const r = g.rect;
      if (g !== f && r.w * r.h < w * h && r.x < x + w && r.x + r.w > x && r.y < y + h && r.y + r.h > y) octx.rect(r.x, r.y, r.w, r.h);
    }
    octx.clip('evenodd');
    octx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    octx.lineWidth = 1;
    octx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // the label and stamp wait until the tile's top strip has slid clear of the tiles over it
    const covered = order.some((g) => {
      const r = g.rect;
      return g !== f && r.w * r.h < w * h && r.x < x + w && r.x + r.w > x && r.y < y + 30 && r.y + r.h > y;
    });
    if (!covered) {
      chipLabel(x + 8, y + 8, `${f.id} · ${f.name}`, '#c9f2d6');
      octx.font = '600 12px "Inter Var", system-ui, sans-serif';
      const stw = octx.measureText(stamp).width + 16;
      chipLabel(x + w - 8 - stw, y + 8, stamp, '#eef3f7');
    }

    octx.font = '700 11px "Inter Var", system-ui, sans-serif';
    const recW = octx.measureText('REC').width + 30;
    octx.fillStyle = 'rgba(5, 9, 7, 0.62)';
    octx.beginPath();
    octx.roundRect(x + 8, y + h - 30, recW, 22, 4);
    octx.fill();
    octx.globalAlpha = recOn ? 1 : 0.25;
    octx.fillStyle = '#ff4633';
    octx.beginPath();
    octx.arc(x + 8 + 13, y + h - 30 + 11, 3.6, 0, TAU);
    octx.fill();
    octx.globalAlpha = 1;
    octx.fillStyle = '#ff6a55';
    octx.textAlign = 'left';
    octx.textBaseline = 'middle';
    octx.fillText('REC', x + 8 + 22, y + h - 30 + 11.5);
    octx.restore();
  }
}

// --- Frame loop -------------------------------------------------------------------------------
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function frame(nowMs) {
  const t = nowMs / 1000;
  const wx = ((t * WALK_SPEED + 26) % 52) - 26;
  walker.position.set(wx, Math.abs(Math.sin(t * 7)) * 0.05, -2.5 + Math.sin(wx * 0.35) * 0.6);
  beacon.material.emissiveIntensity = 1.4 + Math.sin(t * 4.2) * 1.2;

  renderer.setScissorTest(true);
  const order = [...feeds].sort((a, b) => b.rect.w * b.rect.h - a.rect.w * a.rect.h);
  for (const f of order) {
    const r = f.rect;
    f.cam.aspect = Math.max(0.4, r.w / Math.max(1, r.h));
    f.cam.updateProjectionMatrix();
    const yGl = wallH - (r.y + r.h);
    renderer.setViewport(r.x, yGl, r.w, r.h);
    renderer.setScissor(r.x, yGl, r.w, r.h);
    renderer.render(scene, f.cam);
  }
  renderer.setScissorTest(false);
  drawOverlay(nowMs);

  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  clockEl.textContent = `${p2(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;

  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
