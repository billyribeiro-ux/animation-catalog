import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('airbrush-canvas');
const ctx = canvas.getContext('2d');
const stageNameEl = document.getElementById('stage-name');
const nozzleStateEl = document.getElementById('nozzle-state');
const grainValEl = document.getElementById('grain-val');
const mistValEl = document.getElementById('mist-val');
const mistFillEl = document.getElementById('mist-fill');
const readoutFootEl = document.getElementById('readout-foot');
const checkItems = Array.from(document.querySelectorAll('.check-item'));

const CONFIG = {
  scrub: 0.62,
  maxDpr: 1.5,
  portW: 480,
  portH: 580,
};

let width = 1280;
let height = 720;
let dpr = 1;
let progress = 0;

let rawCanvas = null;
let polishedCanvas = null;
let oversprayCanvas = null;
let workCanvas = null;
let sprayParticles = [];

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Sculptural 1940s Hurrell-inspired chiaroscuro profile portrait painted procedurally in rich sepia
function drawPortraitBase(g, w, h, softGlamour) {
  // Deep draped studio curtain backdrop with warm diagonal Hollywood spotlight
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#2a1b12');
  bg.addColorStop(0.5, '#1e130d');
  bg.addColorStop(1, '#130c08');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Soft vertical studio velvet folds
  for (let i = 0; i < 7; i++) {
    const fx = (i / 6) * w;
    const fg = g.createLinearGradient(fx - 45, 0, fx + 45, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, i % 2 === 0 ? 'rgba(98, 66, 44, 0.16)' : 'rgba(8, 4, 2, 0.25)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg;
    g.fillRect(fx - 48, 0, 96, h);
  }

  // Luminous diagonal tungsten key-light beam halo behind silhouette
  const halo = g.createRadialGradient(w * 0.34, h * 0.34, 18, w * 0.38, h * 0.36, w * 0.68);
  halo.addColorStop(0, softGlamour ? 'rgba(242, 218, 186, 0.56)' : 'rgba(218, 184, 146, 0.4)');
  halo.addColorStop(0.38, 'rgba(154, 112, 76, 0.22)');
  halo.addColorStop(0.75, 'rgba(72, 46, 28, 0.08)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);

  // Diagonal gobo light shaft across upper left corner
  g.save();
  g.globalCompositeOperation = 'screen';
  const shaft = g.createLinearGradient(0, 0, w * 0.65, h * 0.55);
  shaft.addColorStop(0, softGlamour ? 'rgba(240, 212, 178, 0.18)' : 'rgba(214, 180, 140, 0.11)');
  shaft.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = shaft;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w * 0.56, 0);
  g.lineTo(w * 0.22, h * 0.72);
  g.lineTo(0, h * 0.45);
  g.closePath();
  g.fill();
  g.restore();

  // --- Hair Back Mass (sweeping 1940s Marcel-wave glamour coiffure) ---
  g.save();
  g.beginPath();
  g.moveTo(w * 0.46, h * 0.16);
  g.bezierCurveTo(w * 0.76, h * 0.14, w * 0.87, h * 0.36, w * 0.82, h * 0.56);
  g.bezierCurveTo(w * 0.78, h * 0.70, w * 0.65, h * 0.76, w * 0.54, h * 0.72);
  g.lineTo(w * 0.46, h * 0.54);
  g.closePath();
  const hairDark = g.createRadialGradient(w * 0.58, h * 0.26, 20, w * 0.65, h * 0.45, w * 0.35);
  hairDark.addColorStop(0, '#5d3c26');
  hairDark.addColorStop(0.55, '#2b190f');
  hairDark.addColorStop(1, '#120a06');
  g.fillStyle = hairDark;
  g.fill();

  // Lustrous Marcel-wave highlight ribbons inside hair
  for (let i = 0; i < 6; i++) {
    const oy = h * (0.21 + i * 0.068);
    g.strokeStyle = i % 2 === 0
      ? `rgba(218, 178, 134, ${softGlamour ? 0.34 : 0.22})`
      : `rgba(148, 104, 68, ${softGlamour ? 0.28 : 0.18})`;
    g.lineWidth = softGlamour ? 9 - i * 0.6 : 6.5 - i * 0.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w * 0.47, oy - 12);
    g.bezierCurveTo(w * 0.63, oy + 14, w * 0.74, oy - 18, w * 0.80, oy + 26);
    g.stroke();
  }
  g.restore();

  // --- Sculpted Shoulders & Gown Strap (elegant low-key Hollywood décolletage) ---
  g.save();
  g.beginPath();
  g.moveTo(w * 0.04, h);
  g.bezierCurveTo(w * 0.14, h * 0.82, w * 0.29, h * 0.74, w * 0.41, h * 0.71);
  g.lineTo(w * 0.64, h * 0.73);
  g.bezierCurveTo(w * 0.80, h * 0.76, w * 0.92, h * 0.85, w * 0.99, h);
  g.closePath();
  const shGrad = g.createLinearGradient(w * 0.18, h * 0.72, w * 0.82, h * 0.96);
  shGrad.addColorStop(0, softGlamour ? '#e8ccb0' : '#cfa984');
  shGrad.addColorStop(0.28, softGlamour ? '#c79f78' : '#a97e57');
  shGrad.addColorStop(0.65, '#68462d');
  shGrad.addColorStop(1, '#26170e');
  g.fillStyle = shGrad;
  g.fill();

  // Velvet gown diagonal sweep across chest
  g.beginPath();
  g.moveTo(w * 0.12, h);
  g.bezierCurveTo(w * 0.34, h * 0.88, w * 0.62, h * 0.82, w * 0.96, h * 0.92);
  g.lineTo(w, h);
  g.closePath();
  g.fillStyle = '#19100a';
  g.fill();
  // Satin highlight edge along neckline
  g.strokeStyle = softGlamour ? 'rgba(244, 222, 194, 0.5)' : 'rgba(205, 170, 132, 0.28)';
  g.lineWidth = softGlamour ? 3 : 2;
  g.beginPath();
  g.moveTo(w * 0.14, h * 0.99);
  g.bezierCurveTo(w * 0.34, h * 0.88, w * 0.62, h * 0.82, w * 0.95, h * 0.92);
  g.stroke();

  // Luminous collarbone rim highlight
  const colGrad = g.createRadialGradient(w * 0.44, h * 0.82, 4, w * 0.44, h * 0.82, 74);
  colGrad.addColorStop(0, softGlamour ? 'rgba(250, 232, 208, 0.48)' : 'rgba(218, 186, 152, 0.24)');
  colGrad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = colGrad;
  g.fillRect(w * 0.18, h * 0.72, w * 0.56, h * 0.2);
  g.restore();

  // --- Graceful Swan Neck ---
  g.save();
  g.beginPath();
  g.moveTo(w * 0.39, h * 0.53);
  g.bezierCurveTo(w * 0.40, h * 0.62, w * 0.39, h * 0.70, w * 0.34, h * 0.78);
  g.lineTo(w * 0.62, h * 0.78);
  g.bezierCurveTo(w * 0.58, h * 0.68, w * 0.59, h * 0.58, w * 0.62, h * 0.48);
  g.closePath();
  const neckGrad = g.createLinearGradient(w * 0.36, h * 0.56, w * 0.62, h * 0.64);
  neckGrad.addColorStop(0, softGlamour ? '#e8ccb0' : '#cfa882');
  neckGrad.addColorStop(0.45, softGlamour ? '#bd926c' : '#9c714c');
  neckGrad.addColorStop(0.85, '#593923');
  neckGrad.addColorStop(1, '#2f1c10');
  g.fillStyle = neckGrad;
  g.fill();

  // Soft cast jawline shadow under chin
  const jawSh = g.createRadialGradient(w * 0.45, h * 0.58, 6, w * 0.46, h * 0.60, 68);
  jawSh.addColorStop(0, softGlamour ? 'rgba(66, 40, 24, 0.38)' : 'rgba(38, 22, 12, 0.62)');
  jawSh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = jawSh;
  g.fillRect(w * 0.3, h * 0.5, w * 0.38, h * 0.22);
  g.restore();

  // --- Sculpted Classical Profile Face (Left-facing three-quarter studio pose) ---
  g.save();
  g.beginPath();
  // Start crown/forehead
  g.moveTo(w * 0.46, h * 0.17);
  g.bezierCurveTo(w * 0.37, h * 0.19, w * 0.32, h * 0.26, w * 0.325, h * 0.33);
  // Subtle brow notch -> straight classical nose bridge -> delicate nose tip
  g.bezierCurveTo(w * 0.328, h * 0.355, w * 0.285, h * 0.415, w * 0.282, h * 0.432);
  g.bezierCurveTo(w * 0.28, h * 0.448, w * 0.308, h * 0.455, w * 0.324, h * 0.458);
  // Philtrum & upper lip bow
  g.bezierCurveTo(w * 0.318, h * 0.478, w * 0.306, h * 0.488, w * 0.318, h * 0.498);
  // Lower lip fullness
  g.bezierCurveTo(w * 0.312, h * 0.512, w * 0.322, h * 0.526, w * 0.334, h * 0.532);
  // Delicate chin curve
  g.bezierCurveTo(w * 0.328, h * 0.556, w * 0.348, h * 0.585, w * 0.388, h * 0.59);
  // Sculpted jawline curving back up toward ear
  g.bezierCurveTo(w * 0.46, h * 0.595, w * 0.54, h * 0.55, w * 0.575, h * 0.47);
  g.bezierCurveTo(w * 0.60, h * 0.38, w * 0.59, h * 0.22, w * 0.46, h * 0.17);
  g.closePath();

  // Warm key-to-core-shadow sepia skin modeling
  const faceGrad = g.createLinearGradient(w * 0.28, h * 0.24, w * 0.58, h * 0.52);
  faceGrad.addColorStop(0, softGlamour ? '#f4dfc4' : '#dcb690');
  faceGrad.addColorStop(0.32, softGlamour ? '#e4c39e' : '#c49870');
  faceGrad.addColorStop(0.66, softGlamour ? '#b4855d' : '#8e6240');
  faceGrad.addColorStop(1, softGlamour ? '#6b462d' : '#4a2e1b');
  g.fillStyle = faceGrad;
  g.fill();

  // Clip interior anatomical lighting planes inside face
  g.save();
  g.clip();

  // Luminous cheekbone highlight plane (airbrush star!)
  const cheek = g.createRadialGradient(w * 0.39, h * 0.42, 6, w * 0.41, h * 0.43, 66);
  cheek.addColorStop(0, softGlamour ? 'rgba(255, 244, 228, 0.72)' : 'rgba(235, 200, 165, 0.36)');
  cheek.addColorStop(0.55, softGlamour ? 'rgba(240, 210, 176, 0.26)' : 'rgba(195, 152, 114, 0.08)');
  cheek.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = cheek;
  g.fillRect(w * 0.26, h * 0.28, w * 0.34, h * 0.3);

  // Forehead studio glow
  const fh = g.createRadialGradient(w * 0.36, h * 0.27, 4, w * 0.37, h * 0.27, 56);
  fh.addColorStop(0, softGlamour ? 'rgba(255, 244, 226, 0.56)' : 'rgba(226, 192, 156, 0.28)');
  fh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fh;
  g.fillRect(w * 0.26, h * 0.16, w * 0.28, h * 0.24);

  // Cheek hollow sculptural contour shadow
  const hollow = g.createRadialGradient(w * 0.47, h * 0.50, 4, w * 0.47, h * 0.50, 52);
  hollow.addColorStop(0, softGlamour ? 'rgba(92, 56, 34, 0.24)' : 'rgba(54, 30, 16, 0.48)');
  hollow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hollow;
  g.fillRect(w * 0.36, h * 0.38, w * 0.24, h * 0.24);

  // Serene closed/downcast Hollywood eye & lash arch
  g.strokeStyle = softGlamour ? 'rgba(42, 24, 14, 0.78)' : 'rgba(28, 15, 8, 0.9)';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w * 0.345, h * 0.368);
  g.quadraticCurveTo(w * 0.382, h * 0.384, w * 0.418, h * 0.366);
  g.stroke();

  // Subtle upward lash wing
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(w * 0.402, h * 0.372);
  g.quadraticCurveTo(w * 0.418, h * 0.364, w * 0.428, h * 0.354);
  g.stroke();

  // Soft arched brow
  g.strokeStyle = softGlamour ? 'rgba(62, 36, 20, 0.62)' : 'rgba(38, 22, 12, 0.8)';
  g.lineWidth = softGlamour ? 2.6 : 3.1;
  g.beginPath();
  g.moveTo(w * 0.332, h * 0.338);
  g.quadraticCurveTo(w * 0.382, h * 0.312, w * 0.448, h * 0.332);
  g.stroke();

  // Soft nose bridge highlight line
  g.strokeStyle = softGlamour ? 'rgba(255, 246, 232, 0.72)' : 'rgba(232, 198, 162, 0.45)';
  g.lineWidth = softGlamour ? 4.5 : 3;
  g.beginPath();
  g.moveTo(w * 0.326, h * 0.342);
  g.lineTo(w * 0.289, h * 0.428);
  g.stroke();

  // Subtle nostril shadow
  g.fillStyle = 'rgba(54, 30, 16, 0.55)';
  g.beginPath();
  g.ellipse(w * 0.325, h * 0.448, 6.5, 2.8, -0.25, 0, Math.PI * 2);
  g.fill();

  // Sculpted matte-velvet lips
  g.fillStyle = softGlamour ? '#6a3e28' : '#532f1e';
  g.beginPath();
  g.moveTo(w * 0.313, h * 0.495);
  g.quadraticCurveTo(w * 0.342, h * 0.484, w * 0.376, h * 0.499);
  g.quadraticCurveTo(w * 0.342, h * 0.525, w * 0.322, h * 0.514);
  g.closePath();
  g.fill();
  // Glossy lower lip highlight
  g.fillStyle = softGlamour ? 'rgba(250, 224, 194, 0.55)' : 'rgba(210, 170, 134, 0.28)';
  g.beginPath();
  g.ellipse(w * 0.334, h * 0.512, 8.5, 2.6, 0.1, 0, Math.PI * 2);
  g.fill();

  g.restore();

  // Crisp glowing key-light rim along forehead/nose/lips/chin silhouette
  g.strokeStyle = softGlamour ? 'rgba(255, 244, 226, 0.72)' : 'rgba(222, 188, 150, 0.42)';
  g.lineWidth = softGlamour ? 2.8 : 1.5;
  g.beginPath();
  g.moveTo(w * 0.42, h * 0.185);
  g.bezierCurveTo(w * 0.36, h * 0.20, w * 0.325, h * 0.265, w * 0.326, h * 0.332);
  g.bezierCurveTo(w * 0.322, h * 0.36, w * 0.285, h * 0.418, w * 0.284, h * 0.435);
  g.stroke();

  // Sweeping side wave curl framing temple & ear
  g.fillStyle = '#2d1b10';
  g.beginPath();
  g.moveTo(w * 0.45, h * 0.165);
  g.bezierCurveTo(w * 0.54, h * 0.19, w * 0.58, h * 0.27, w * 0.55, h * 0.38);
  g.bezierCurveTo(w * 0.52, h * 0.31, w * 0.49, h * 0.24, w * 0.43, h * 0.21);
  g.closePath();
  g.fill();

  // Luminous pearl drop earring gleaming cleanly against dark wave hair
  const ex = w * 0.562;
  const ey = h * 0.496;
  const pearl = g.createRadialGradient(ex - 2.5, ey - 2.5, 1, ex, ey, 8.5);
  pearl.addColorStop(0, '#fff7eb');
  pearl.addColorStop(0.55, '#dfc09b');
  pearl.addColorStop(1, '#7c5a3c');
  g.fillStyle = pearl;
  g.beginPath();
  g.arc(ex, ey, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.arc(ex - 2.5, ey - 2.5, 2, 0, Math.PI * 2);
  g.fill();

  g.restore();

  // Extra dreamy Hollywood glamour bloom for polished airbrushed layer
  if (softGlamour) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const mistVeil = g.createRadialGradient(w * 0.38, h * 0.39, 10, w * 0.42, h * 0.42, w * 0.5);
    mistVeil.addColorStop(0, 'rgba(255, 246, 232, 0.22)');
    mistVeil.addColorStop(0.5, 'rgba(240, 214, 184, 0.10)');
    mistVeil.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mistVeil;
    g.fillRect(0, 0, w, h);
    g.restore();
  }
}

function buildPortraitBuffers() {
  const w = CONFIG.portW;
  const h = CONFIG.portH;

  // 1) Raw silver-gelatin contact print (coarse grain, blemishes, dust specks, uneven mottling, scratch hairlines)
  rawCanvas = document.createElement('canvas');
  rawCanvas.width = w;
  rawCanvas.height = h;
  const rg = rawCanvas.getContext('2d');
  drawPortraitBase(rg, w, h, false);

  const rng = makeRng(1948);
  // Subtle uneven skin blemishes / freckles / tonal blotches on cheek, forehead, chin, shoulder
  const blemishes = [
    [0.37, 0.40, 4.2, 0.42], [0.40, 0.43, 3.0, 0.45], [0.43, 0.41, 5.2, 0.34],
    [0.38, 0.46, 2.8, 0.48], [0.45, 0.45, 3.8, 0.36], [0.35, 0.28, 3.5, 0.38],
    [0.39, 0.26, 4.6, 0.32], [0.41, 0.30, 2.4, 0.46], [0.36, 0.54, 3.2, 0.4],
    [0.44, 0.52, 4.4, 0.34], [0.42, 0.64, 5.5, 0.3], [0.47, 0.68, 4.0, 0.34],
    [0.36, 0.78, 6.2, 0.28], [0.45, 0.81, 4.8, 0.3], [0.51, 0.76, 3.6, 0.32],
    [0.49, 0.39, 3.4, 0.36], [0.34, 0.39, 2.2, 0.48], [0.42, 0.47, 2.6, 0.42],
  ];
  blemishes.forEach(([bx, by, br, ba]) => {
    const bg = rg.createRadialGradient(bx * w, by * h, 0.5, bx * w, by * h, br);
    bg.addColorStop(0, `rgba(62, 34, 18, ${ba})`);
    bg.addColorStop(1, 'rgba(62, 34, 18, 0)');
    rg.fillStyle = bg;
    rg.beginPath();
    rg.arc(bx * w, by * h, br, 0, Math.PI * 2);
    rg.fill();
  });

  // Prominent raw under-eye & nasolabial crease lines
  rg.strokeStyle = 'rgba(58, 32, 16, 0.36)';
  rg.lineWidth = 1.6;
  rg.beginPath();
  rg.moveTo(w * 0.34, h * 0.392);
  rg.quadraticCurveTo(w * 0.382, h * 0.408, w * 0.42, h * 0.395);
  rg.stroke();
  rg.beginPath();
  rg.moveTo(w * 0.342, h * 0.448);
  rg.quadraticCurveTo(w * 0.37, h * 0.478, w * 0.365, h * 0.495);
  rg.stroke();

  // Heavy silver-gelatin film grain via pixel buffer
  const rData = rg.getImageData(0, 0, w, h);
  const rd = rData.data;
  for (let i = 0; i < rd.length; i += 4) {
    const n = (rng() - 0.5) * 34 + (rng() > 0.996 ? (rng() > 0.5 ? 58 : -44) : 0);
    rd[i] = clamp(rd[i] + n, 0, 255);
    rd[i + 1] = clamp(rd[i + 1] + n * 0.9, 0, 255);
    rd[i + 2] = clamp(rd[i + 2] + n * 0.72, 0, 255);
  }
  rg.putImageData(rData, 0, 0);

  // Dust specks & delicate vertical negative scratches
  for (let i = 0; i < 64; i++) {
    const dx = rng() * w;
    const dy = rng() * h;
    const dr = 0.6 + rng() * 1.4;
    rg.fillStyle = rng() > 0.4 ? 'rgba(248, 236, 214, 0.55)' : 'rgba(24, 14, 8, 0.5)';
    rg.beginPath();
    rg.arc(dx, dy, dr, 0, Math.PI * 2);
    rg.fill();
  }
  rg.strokeStyle = 'rgba(242, 226, 200, 0.16)';
  rg.lineWidth = 0.8;
  for (let s = 0; s < 5; s++) {
    const sx = w * (0.14 + rng() * 0.72);
    rg.beginPath();
    rg.moveTo(sx, rng() * h * 0.25);
    rg.lineTo(sx + (rng() - 0.5) * 6, h * (0.55 + rng() * 0.42));
    rg.stroke();
  }

  // 2) Polished airbrushed glamour print (smooth skin planes + luminous bloom + powder-fine satin noise)
  polishedCanvas = document.createElement('canvas');
  polishedCanvas.width = w;
  polishedCanvas.height = h;
  const pg = polishedCanvas.getContext('2d');
  drawPortraitBase(pg, w, h, true);

  // Powder-fine satin micro-noise (delicate uniform matte print finish)
  const pRng = makeRng(2048);
  const pData = pg.getImageData(0, 0, w, h);
  const pd = pData.data;
  for (let i = 0; i < pd.length; i += 4) {
    const fine = (pRng() - 0.5) * 10;
    pd[i] = clamp(pd[i] + fine, 0, 255);
    pd[i + 1] = clamp(pd[i + 1] + fine * 0.94, 0, 255);
    pd[i + 2] = clamp(pd[i + 2] + fine * 0.86, 0, 255);
  }
  pg.putImageData(pData, 0, 0);

  // 3) Pre-baked feathery white overspray border texture (visible at print edges when polished)
  oversprayCanvas = document.createElement('canvas');
  oversprayCanvas.width = w + 64;
  oversprayCanvas.height = h + 64;
  const og = oversprayCanvas.getContext('2d');
  const oRng = makeRng(7711);
  for (let i = 0; i < 4800; i++) {
    // Cluster dense powdery white mist stipples around perimeter edges
    const side = Math.floor(oRng() * 4);
    let ox, oy;
    const spread = Math.pow(oRng(), 2.2) * 56;
    if (side === 0) {
      ox = oRng() * (w + 64);
      oy = spread + 8;
    } else if (side === 1) {
      ox = oRng() * (w + 64);
      oy = h + 56 - spread;
    } else if (side === 2) {
      ox = spread + 8;
      oy = oRng() * (h + 64);
    } else {
      ox = w + 56 - spread;
      oy = oRng() * (h + 64);
    }
    const r = 0.5 + oRng() * 1.6;
    const a = (1 - spread / 56) * (0.09 + oRng() * 0.16);
    og.fillStyle = `rgba(252, 246, 236, ${a})`;
    og.beginPath();
    og.arc(ox, oy, r, 0, Math.PI * 2);
    og.fill();
  }

  workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;

  // Deterministic mist droplet cloud for live airbrush nozzle cone (powder-fine atomized mist!)
  const spRng = makeRng(909);
  sprayParticles = [];
  for (let i = 0; i < 420; i++) {
    sprayParticles.push({
      dist: 0.04 + Math.pow(spRng(), 0.78) * 0.96,
      angle: (spRng() - 0.5) * 0.92,
      size: 0.45 + spRng() * 1.25,
      alpha: 0.1 + spRng() * 0.34,
      seed: spRng() * Math.PI * 2,
    });
  }
}

function drawAirbrushTool(tipX, tipY, angleRad, sprayActive) {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angleRad);

  // Soft cast shadow beneath chrome body
  ctx.save();
  ctx.translate(0, 12);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(190, -14);
  ctx.lineTo(190, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Live soft white atomized mist plume shooting leftward (no hard triangle edges!)
  if (sprayActive > 0.01) {
    const plumeLen = 290 * sprayActive;
    const puffs = [
      { ox: -plumeLen * 0.12, rx: plumeLen * 0.18, ry: plumeLen * 0.11, a: 0.56 },
      { ox: -plumeLen * 0.34, rx: plumeLen * 0.32, ry: plumeLen * 0.24, a: 0.36 },
      { ox: -plumeLen * 0.62, rx: plumeLen * 0.46, ry: plumeLen * 0.38, a: 0.22 },
      { ox: -plumeLen * 0.84, rx: plumeLen * 0.44, ry: plumeLen * 0.42, a: 0.11 },
    ];
    for (let i = 0; i < puffs.length; i++) {
      const pf = puffs[i];
      ctx.save();
      ctx.translate(pf.ox, 0);
      ctx.scale(1, pf.ry / pf.rx);
      const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, pf.rx);
      pg.addColorStop(0, `rgba(255, 250, 240, ${pf.a * sprayActive})`);
      pg.addColorStop(0.55, `rgba(248, 238, 222, ${pf.a * 0.42 * sprayActive})`);
      pg.addColorStop(1, 'rgba(244, 232, 214, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, pf.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Powder-fine drifting spray stipples along edges of feathered mist cloud
    for (let i = 0; i < sprayParticles.length; i++) {
      const p = sprayParticles[i];
      const d = p.dist * plumeLen;
      const spread = Math.tan(p.angle) * d * (0.65 + 0.35 * Math.abs(Math.sin(p.seed)));
      const jitter = Math.sin(progress * 26 + p.seed) * 3;
      const edgeFade = 1 - Math.pow(Math.abs(p.angle) / 0.48, 2) * 0.55;
      const fade = (1 - p.dist * 0.78) * sprayActive * edgeFade;
      ctx.fillStyle = `rgba(255, 249, 238, ${p.alpha * fade})`;
      ctx.beginPath();
      ctx.arc(-d, spread + jitter, p.size * (0.75 + p.dist * 0.65), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tapered chrome airbrush tip
  const tipGrad = ctx.createLinearGradient(0, -8, 0, 8);
  tipGrad.addColorStop(0, '#f4efe6');
  tipGrad.addColorStop(0.45, '#8c7e6e');
  tipGrad.addColorStop(1, '#362d24');
  ctx.fillStyle = tipGrad;
  ctx.beginPath();
  ctx.moveTo(0, -1.6);
  ctx.lineTo(36, -6.5);
  ctx.lineTo(36, 6.5);
  ctx.lineTo(0, 1.6);
  ctx.closePath();
  ctx.fill();

  // Knurled brass collar
  const brassGrad = ctx.createLinearGradient(0, -8, 0, 8);
  brassGrad.addColorStop(0, '#f2d99b');
  brassGrad.addColorStop(0.5, '#a87d38');
  brassGrad.addColorStop(1, '#4c3412');
  ctx.fillStyle = brassGrad;
  ctx.fillRect(36, -7.5, 16, 15);
  ctx.strokeStyle = '#2d1c0a';
  ctx.lineWidth = 0.8;
  for (let kx = 39; kx <= 49; kx += 3) {
    ctx.beginPath();
    ctx.moveTo(kx, -7.5);
    ctx.lineTo(kx, 7.5);
    ctx.stroke();
  }

  // Main cylindrical chrome barrel
  const bodyGrad = ctx.createLinearGradient(0, -10, 0, 10);
  bodyGrad.addColorStop(0, '#ebe3d5');
  bodyGrad.addColorStop(0.32, '#f9f5ec');
  bodyGrad.addColorStop(0.58, '#807569');
  bodyGrad.addColorStop(1, '#2b241d');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(52, -9.5, 148, 19, 4);
  ctx.fill();

  // Side gravity paint cup holding milky titanium-white retouch mist
  ctx.fillStyle = brassGrad;
  ctx.fillRect(72, -26, 22, 17);
  const cupGrad = ctx.createLinearGradient(64, -40, 102, -40);
  cupGrad.addColorStop(0, '#8d7f6e');
  cupGrad.addColorStop(0.35, '#fbf7f0');
  cupGrad.addColorStop(0.75, '#b6a897');
  cupGrad.addColorStop(1, '#4a4036');
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.roundRect(65, -44, 36, 22, 4);
  ctx.fill();
  ctx.strokeStyle = '#31261c';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Trigger button on barrel top
  ctx.fillStyle = '#d4ad63';
  ctx.fillRect(108, -17, 11, 8);
  ctx.fillRect(105, -20, 17, 4);

  // Braided vintage air hose curving smoothly off to the bottom-right edge
  ctx.strokeStyle = '#3a2c20';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(200, 0);
  ctx.bezierCurveTo(260, 12, 310, 95, 360, 220);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(205, 170, 126, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawChinagraphMark(x, y, text, align, alpha) {
  if (alpha < 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#c4583c';
  ctx.fillStyle = '#b34c32';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x + 11, y);
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x, y + 11);
  ctx.stroke();
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + (align === 'left' ? 14 : -14), y);
  ctx.restore();
}

function drawFrame() {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const t = progress;
  // Clear 3-beat choreography:
  // 0.0 -> Raw contact print with grain, blemishes, dust specks, chinagraph marks; airbrush parked
  // 0.5 -> Airbrush sweeping across portrait center; luminous white mist feathers raw -> polished
  // 1.0 -> Complete luminous glamour print with delicate overspray stipple visible at the edges
  const sweepT = smoothstep(0.08, 0.92, t);
  const sprayIntensity = Math.sin(clamp((t - 0.05) / 0.9) * Math.PI);
  const oversprayAlpha = smoothstep(0.28, 0.95, t);

  // Portrait archival print geometry (centered right, safe clear margins from left rail)
  const leftEdge = width > 820 ? 404 : 28;
  const availW = width - leftEdge - 56;
  const availH = height - 88;
  const aspect = CONFIG.portW / CONFIG.portH;
  const imgH = Math.min(availH - 70, 520);
  const imgW = imgH * aspect;
  const matPadX = 36;
  const matPadTop = 30;
  const matPadBot = 52;
  const matW = imgW + matPadX * 2;
  const matH = imgH + matPadTop + matPadBot;
  const matX = leftEdge + (availW - matW) * 0.5;
  const matY = (height - matH) * 0.5;
  const imgX = matX + matPadX;
  const imgY = matY + matPadTop;

  // Cast desk shadow under mounted sepia portrait board
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#e7d9c2';
  ctx.fillRect(matX, matY, matW, matH);
  ctx.restore();

  // Subtle cream matte bevel shading
  const matGrad = ctx.createLinearGradient(matX, matY, matX + matW, matY + matH);
  matGrad.addColorStop(0, '#eee2ce');
  matGrad.addColorStop(1, '#d9c8ae');
  ctx.fillStyle = matGrad;
  ctx.fillRect(matX, matY, matW, matH);

  // Darkroom corner mounting tabs
  const cornerSize = 14;
  ctx.fillStyle = '#2c2017';
  const corners = [
    [imgX - 3, imgY - 3, 1, 1],
    [imgX + imgW + 3, imgY - 3, -1, 1],
    [imgX - 3, imgY + imgH + 3, 1, -1],
    [imgX + imgW + 3, imgY + imgH + 3, -1, -1],
  ];
  corners.forEach(([cx, cy, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * cornerSize, cy);
    ctx.lineTo(cx, cy + sy * cornerSize);
    ctx.closePath();
    ctx.fill();
  });

  // Composite feathered raw -> polished portrait inside workCanvas
  if (rawCanvas && polishedCanvas && workCanvas) {
    const wg = workCanvas.getContext('2d');
    wg.clearRect(0, 0, CONFIG.portW, CONFIG.portH);

    // Draw raw print base everywhere
    wg.drawImage(rawCanvas, 0, 0);

    // Feathered diagonal wipe revealing airbrushed glamour portrait from top-right down to bottom-left
    if (sweepT > 0.01) {
      const mCanvas = document.createElement('canvas');
      mCanvas.width = CONFIG.portW;
      mCanvas.height = CONFIG.portH;
      const mg = mCanvas.getContext('2d');
      mg.drawImage(polishedCanvas, 0, 0);

      if (sweepT < 0.99) {
        mg.globalCompositeOperation = 'destination-in';
        const wipePos = lerp(-0.35, 1.38, sweepT);
        const feather = 0.24;
        const gx0 = CONFIG.portW * (wipePos - feather);
        const gx1 = CONFIG.portW * (wipePos + feather);
        const wipeGrad = mg.createLinearGradient(gx1, 0, gx0, CONFIG.portH * 0.45);
        wipeGrad.addColorStop(0, 'rgba(0,0,0,0)');
        wipeGrad.addColorStop(0.5, 'rgba(0,0,0,0.58)');
        wipeGrad.addColorStop(1, 'rgba(0,0,0,1)');
        mg.fillStyle = wipeGrad;
        mg.fillRect(0, 0, CONFIG.portW, CONFIG.portH);
      }

      wg.drawImage(mCanvas, 0, 0);
    }

    ctx.drawImage(workCanvas, imgX, imgY, imgW, imgH);
  }

  // Subtle recessed border hairline around portrait print
  ctx.strokeStyle = 'rgba(54, 34, 20, 0.42)';
  ctx.lineWidth = 1;
  ctx.strokeRect(imgX, imgY, imgW, imgH);

  // Feathery white overspray stipple texture lingering unmistakably along portrait edges & border
  if (oversprayCanvas && oversprayAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = oversprayAlpha * 0.92;
    const pad = 32 * (imgW / CONFIG.portW);
    ctx.drawImage(oversprayCanvas, imgX - pad, imgY - pad, imgW + pad * 2, imgH + pad * 2);
    ctx.restore();
  }

  // Vintage grease-pencil retouching notes on the raw/mid print margin (fade beneath mist)
  const noteAlpha = 1 - smoothstep(0.32, 0.85, t);
  drawChinagraphMark(imgX + imgW * 0.14, imgY + imgH * 0.34, 'SOFTEN', 'left', noteAlpha * 0.86);
  drawChinagraphMark(imgX + imgW * 0.82, imgY + imgH * 0.56, 'DUST', 'right', noteAlpha * 0.72);

  // Bottom archival portrait margin stamp
  ctx.fillStyle = '#4c3422';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    t > 0.78 ? 'PLATE 14 · APPROVED MASTER' : 'PLATE 14 · CONTACT PROOF',
    imgX,
    imgY + imgH + 26
  );
  ctx.textAlign = 'right';
  ctx.font = '500 11px "Lora Var", Georgia, serif';
  ctx.fillText(
    t < 0.25 ? 'Unretouched Silver-Gelatin' : t < 0.78 ? 'Retouching in Progress' : 'Hollywood Glamour Finish',
    imgX + imgW,
    imgY + imgH + 26
  );

  // Subtle diagonal white mist seam glow during active spray pass
  if (sprayIntensity > 0.05) {
    const seamX = imgX + lerp(imgW * 0.9, imgW * 0.12, sweepT);
    const seamY = imgY + lerp(imgH * 0.22, imgH * 0.58, sweepT);
    const plume = ctx.createRadialGradient(seamX, seamY, 8, seamX, seamY, imgW * 0.42);
    plume.addColorStop(0, `rgba(255, 248, 236, ${0.46 * sprayIntensity})`);
    plume.addColorStop(0.55, `rgba(244, 230, 208, ${0.18 * sprayIntensity})`);
    plume.addColorStop(1, 'rgba(244, 230, 208, 0)');
    ctx.fillStyle = plume;
    ctx.fillRect(imgX - 18, imgY - 18, imgW + 36, imgH + 36);
  }

  // Animated vintage chrome airbrush tool positioned across the portrait sweep
  // Parked neatly right at t=0.0, actively spraying face center at t=0.5, withdrawn cleanly at t=1.0
  let tipX, tipY, angleRad, sprayActive;
  if (t < 0.12) {
    const u = smoothstep(0.0, 0.12, t);
    tipX = lerp(matX + matW + 18, matX + matW - 24, u);
    tipY = lerp(imgY + 72, imgY + 122, u);
    angleRad = -0.26;
    sprayActive = u * 0.2;
  } else if (t <= 0.86) {
    const u = (t - 0.12) / 0.74;
    tipX = lerp(imgX + imgW * 0.88, imgX + imgW * 0.52, u);
    tipY = lerp(imgY + imgH * 0.24, imgY + imgH * 0.52, u);
    angleRad = lerp(-0.26, -0.42, u);
    sprayActive = Math.sin(u * Math.PI);
  } else {
    const u = smoothstep(0.86, 1.0, t);
    tipX = lerp(imgX + imgW * 0.52, matX + matW + 24, u);
    tipY = lerp(imgY + imgH * 0.52, imgY + imgH * 0.68, u);
    angleRad = lerp(-0.42, -0.18, u);
    sprayActive = (1 - u) * 0.16;
  }
  drawAirbrushTool(tipX, tipY, angleRad, sprayActive);

  ctx.restore();

  // Update DOM readouts
  const grainPct = Math.round(lerp(100, 12, sweepT));
  const mistPct = Math.round(lerp(0, 94, sweepT));
  grainValEl.textContent = `${grainPct}%`;
  mistValEl.textContent = `${mistPct}%`;
  mistFillEl.style.width = `${mistPct}%`;

  const stepIdx = t < 0.25 ? 0 : t < 0.78 ? 1 : 2;
  checkItems.forEach((el, i) => el.classList.toggle('active', i === stepIdx));

  if (stepIdx === 0) {
    stageNameEl.textContent = 'Raw Negative';
    nozzleStateEl.textContent = 'Parked';
    readoutFootEl.textContent = 'Silver-gelatin plate · Unretouched';
  } else if (stepIdx === 1) {
    stageNameEl.textContent = 'Mid-Spray';
    nozzleStateEl.textContent = 'Spraying 28 PSI';
    readoutFootEl.textContent = 'Feathering titanium mist over cheek';
  } else {
    stageNameEl.textContent = 'Glamour Master';
    nozzleStateEl.textContent = 'Complete';
    readoutFootEl.textContent = 'Powder-fine satin · Overspray border';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  drawFrame();
}

function init() {
  buildPortraitBuffers();
  resize();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { t: 0 };

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : CONFIG.scrub,
    },
    onUpdate: () => {
      progress = proxy.t;
      drawFrame();
    },
  });

  window.addEventListener('resize', resize);
}

init();
