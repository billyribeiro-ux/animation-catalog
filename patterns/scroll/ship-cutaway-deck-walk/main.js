/**
 * Clipper cutaway: scroll slides the hull planking off and walks the view down through her
 * decks — quarterdeck, gun deck with run-in guns, the crated hold, and the lantern-lit
 * orlop above the keel. The camera is a pure function of scroll progress; the planking
 * strakes peel away on a stagger while the descent runs.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRAKES = 7;        // planking bands on the hull side
const PEEL_START = 0.05;  // progress at which the first strake begins sliding
const PEEL_SPAN = 0.34;   // scroll share each strake takes to leave
const HOLD_FT = 24;       // depth readout at the keel
// ----------------------------------------------------------------------------------------------

const VW = 1280;
const VH = 720;
const SHIP_X = 348; // screen offset for the world so the hull clears the copy card
const SHIP_S = 0.8; // uniform scene scale: hull lands at screen x 444..1276, card ends at 420
const WORLD_H = 2480;
const HULL_L = 120;
const HULL_R = 1160;
const TAU = Math.PI * 2;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const deckRows = [...document.querySelectorAll('[data-deck]')];
const depthOut = document.querySelector('[data-depth]');

let W = 2;
let H = 2;
let progress = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// Hull side view: deck (sheer) and keel lines as functions of x, in design coordinates.
const deckY = (x) =>
  320 - 150 * Math.pow(clamp01((x - 840) / 320), 1.4) - 110 * Math.pow(clamp01((250 - x) / 220), 1.3);
const keelY = (x) =>
  2360 - 520 * Math.pow(clamp01((x - 1000) / 160), 1.2) - 160 * Math.pow(clamp01((320 - x) / 260), 1.5);
const fracY = (x, f) => deckY(x) + (keelY(x) - deckY(x)) * f;

const WOODS = ['#8d6d45', '#7d5f3c', '#5a422a', '#7d5f3c', '#71583a', '#66503a', '#74592f'];
const PORTS = [560, 700, 840];
const CRATES = [
  [250, 1452, 96, 96], [354, 1452, 88, 96], [450, 1466, 110, 82], [568, 1452, 90, 96],
  [666, 1466, 104, 82], [778, 1452, 92, 96], [878, 1466, 96, 82],
  [300, 1350, 104, 92], [412, 1350, 90, 92], [510, 1364, 108, 78], [626, 1350, 92, 92],
  [726, 1364, 100, 78], [834, 1350, 96, 92],
  [350, 1252, 96, 88], [454, 1252, 108, 88], [570, 1266, 90, 74], [668, 1252, 104, 88],
  [780, 1252, 92, 88],
  [420, 1158, 100, 84], [528, 1158, 92, 84], [628, 1172, 106, 70], [742, 1158, 96, 84],
];
const NOTES = [
  { y: 235, fx: 700, text: 'Quarterdeck rail' },
  { y: 655, fx: 720, text: 'Wale strake' },
  { y: 1012, fx: 840, text: 'Gun deck · guns run in' },
  { y: 1330, fx: 800, text: 'Upper hold · tea in crates' },
  { y: 1885, fx: 860, text: 'Orlop · lanterns lit' },
  { y: 2300, fx: 830, text: 'Keel & garboard strake' },
];

// Slab paths for the strakes (fixed in design space, scaled by the canvas transform).
const slabs = [];
for (let k = 0; k < STRAKES; k++) {
  const a = k / STRAKES;
  const b = (k + 1) / STRAKES;
  const path = new Path2D();
  for (let x = HULL_L; x <= HULL_R; x += 20) {
    const y = fracY(x, a);
    if (x === HULL_L) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  for (let x = HULL_R; x >= HULL_L; x -= 20) {
    path.lineTo(x, fracY(x, b));
  }
  path.closePath();
  slabs.push(path);
}
const hullPath = new Path2D();
for (let x = HULL_L; x <= HULL_R; x += 20) {
  const y = deckY(x);
  if (x === HULL_L) hullPath.moveTo(x, y);
  else hullPath.lineTo(x, y);
}
for (let x = HULL_R; x >= HULL_L; x -= 20) {
  hullPath.lineTo(x, keelY(x));
}
hullPath.closePath();

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform((W / VW) * DPR, 0, 0, (H / VH) * DPR, 0, 0);
}

function seamCurve(f, style, width) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let x = HULL_L; x <= HULL_R; x += 24) {
    const y = fracY(x, f);
    if (x === HULL_L) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawFurniture() {
  // quarterdeck rail, fore and aft of the deckhouse
  ctx.strokeStyle = '#6b5133';
  ctx.lineWidth = 4;
  for (let x = 320; x <= 700; x += 32) {
    const base = deckY(x) - 6;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - 52);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let x = 320; x <= 700; x += 12) {
    const y = deckY(x) - 58;
    if (x === 320) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 6;
  ctx.stroke();
  // taffrail aft
  for (let x = 140; x <= 300; x += 26) {
    const base = deckY(x) - 6;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - 44);
    ctx.stroke();
  }
  // deckhouse with lit windows
  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(470, 202, 170, 114);
  ctx.fillStyle = '#33291c';
  ctx.fillRect(462, 192, 186, 14);
  ctx.fillStyle = '#2c2114';
  ctx.fillRect(548, 244, 26, 70);
  for (const wx of [500, 586]) {
    ctx.fillStyle = '#ffc06a';
    ctx.fillRect(wx - 9, 232, 18, 20);
  }
}

function drawInterior(p, t) {
  ctx.fillStyle = '#231a10';
  ctx.fill(hullPath);

  // frames (ribs)
  for (let x = 190; x <= 1120; x += 44) {
    const top = deckY(x) + 26;
    const bot = keelY(x) - 70;
    ctx.strokeStyle = '#4a3521';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + 10, (top + bot) / 2, x, bot);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(124,92,56,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 5, top + 4);
    ctx.quadraticCurveTo(x + 15, (top + bot) / 2, x + 5, bot - 4);
    ctx.stroke();
  }

  // decks
  for (const dy of [1080, 1830]) {
    ctx.fillStyle = '#5d452c';
    ctx.fillRect(130, dy, 1020, 26);
    ctx.fillStyle = 'rgba(30,22,12,0.5)';
    for (let x = 180; x < 1140; x += 90) ctx.fillRect(x, dy, 3, 26);
  }
  // hatch coaming over the hold
  ctx.fillStyle = '#4a3620';
  ctx.fillRect(600, 1040, 160, 120);
  ctx.fillStyle = '#6e5333';
  ctx.fillRect(608, 1048, 144, 16);

  // guns run in behind open ports
  const peel2 = clamp01((p - (PEEL_START + 2 * 0.055)) / PEEL_SPAN);
  for (const px of PORTS) {
    ctx.fillStyle = '#100c08';
    ctx.fillRect(px - 27, 985, 54, 50);
    ctx.strokeStyle = '#3a2b1a';
    ctx.lineWidth = 4;
    ctx.strokeRect(px - 27, 985, 54, 50);
    if (peel2 > 0.5) {
      ctx.fillStyle = '#3a2b1a';
      ctx.beginPath();
      ctx.moveTo(px - 30, 1078);
      ctx.lineTo(px + 60, 1078);
      ctx.lineTo(px + 44, 1040);
      ctx.lineTo(px - 14, 1040);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#23262b';
      ctx.fillRect(px + 6, 1000, 70, 18);
      ctx.fillStyle = '#4a4e55';
      ctx.fillRect(px + 66, 996, 10, 26);
      ctx.save();
      ctx.translate(px - 27, 985);
      ctx.rotate(-1.9);
      ctx.fillStyle = '#3a2b1a';
      ctx.fillRect(0, 0, 54, 48);
      ctx.restore();
    }
  }

  // crated hold
  ctx.font = '700 11px "Inter Var", Arial, sans-serif';
  ctx.textAlign = 'center';
  CRATES.forEach(([x, y, w, h], i) => {
    ctx.fillStyle = '#7d5f3c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#4a3620';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(58,43,26,0.6)';
    ctx.lineWidth = 1.5;
    for (let sx = x + 22; sx < x + w - 8; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, y + 4);
      ctx.lineTo(sx, y + h - 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,214,0.18)';
    ctx.fillRect(x + 2, y + 2, w - 4, 5);
    if (i === 2 || i === 12) {
      ctx.fillStyle = 'rgba(43,32,20,0.75)';
      ctx.fillText('TEA', x + w / 2, y + h / 2 + 4);
    }
  });
  ctx.textAlign = 'left';

  // orlop gear below the beams
  for (const cx of [330, 930]) {
    ctx.strokeStyle = '#6e5a3e';
    for (let r = 26; r >= 10; r -= 8) {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 1962, r, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#4a4238';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(280 + i * 96, 2078 + (i % 2) * 16, 22, 12, 0, 0, TAU);
    ctx.fill();
  }

  // lanterns on the orlop
  for (const lx of [640, 860]) {
    const flick = 0.75 + 0.25 * Math.sin(t * 6.3 + lx);
    const glow = ctx.createRadialGradient(lx, 1878, 4, lx, 1878, 120);
    glow.addColorStop(0, `rgba(255,178,90,${0.42 * flick})`);
    glow.addColorStop(1, 'rgba(255,178,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 120, 1758, 240, 240);
    ctx.fillStyle = 'rgba(255,196,120,0.12)';
    ctx.beginPath();
    ctx.ellipse(lx, 1848, 90, 16, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#14100b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 1830);
    ctx.lineTo(lx, 1858);
    ctx.stroke();
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(lx - 8, 1858, 16, 30);
    ctx.fillStyle = '#ffc06a';
    ctx.fillRect(lx - 5, 1862, 10, 22);
  }

  // keel, garboard seam, stem and stern post
  ctx.fillStyle = '#38291a';
  ctx.fillRect(150, 2320, 980, 72);
  ctx.fillStyle = '#6e5233';
  ctx.fillRect(150, 2320, 980, 4);
  ctx.fillStyle = '#1d150c';
  for (let x = 190; x < 1120; x += 60) {
    ctx.beginPath();
    ctx.arc(x, 2356, 3, 0, TAU);
    ctx.fill();
  }
  seamCurve(0.955, '#6e5233', 5);
  ctx.fillStyle = '#4a3620';
  ctx.fillRect(1128, deckY(1145) + 12, 32, keelY(1145) - deckY(1145) - 12);
  ctx.fillRect(120, deckY(140) + 12, 32, keelY(140) - deckY(140) - 12);
  ctx.strokeStyle = 'rgba(234,222,190,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(1146, 520 + i * 220);
    ctx.lineTo(1160, 520 + i * 220);
    ctx.stroke();
  }
}

function drawStrakes(p) {
  for (let k = 0; k < STRAKES; k++) {
    const start = PEEL_START + k * 0.055;
    const peel = clamp01((p - start) / PEEL_SPAN);
    const alpha = 1 - clamp01((peel - 0.3) / 0.7);
    if (alpha <= 0.02) continue;
    const dir = k % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dir * 340 * peel * peel, 0);
    ctx.fillStyle = WOODS[k];
    ctx.fill(slabs[k]);
    const a = k / STRAKES;
    const b = (k + 1) / STRAKES;
    for (const f of [a + (b - a) * 0.36, a + (b - a) * 0.7]) {
      seamCurve(f, 'rgba(43,32,20,0.55)', 2);
    }
    ctx.restore();
  }
  // closed gunport lids ride out with their strake
  const peel2 = clamp01((p - (PEEL_START + 2 * 0.055)) / PEEL_SPAN);
  const alpha2 = 1 - clamp01((peel2 - 0.3) / 0.7);
  if (alpha2 > 0.5) {
    ctx.save();
    ctx.globalAlpha = alpha2;
    ctx.translate(340 * peel2 * peel2, 0);
    for (const px of PORTS) {
      const cy = (fracY(px, 2 / STRAKES) + fracY(px, 3 / STRAKES)) / 2;
      ctx.fillStyle = '#33261a';
      ctx.strokeStyle = '#1d150d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - 27, cy - 26, 54, 50, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Notes draw in screen space (after the world transform): the anchor is the feature dot at
// (SHIP_X + SHIP_S * n.fx, SHIP_S * (n.y - cam)), the same mapping the world is drawn under;
// leader and chip are clamped to stay whole in frame.
function drawNotes(cam) {
  ctx.font = '600 13px "Inter Var", Arial, sans-serif';
  ctx.letterSpacing = '1.5px';
  for (const n of NOTES) {
    const sy = (n.y - cam) * SHIP_S;
    if (sy < 50 || sy > 648) continue; // the chip sits 36 px above its dot: keep both in frame
    const dx = SHIP_X + SHIP_S * n.fx;
    const tw = ctx.measureText(n.text).width;
    const cx = Math.min(dx + 26, VW - tw - 30);
    ctx.strokeStyle = 'rgba(234,217,176,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dx, sy);
    ctx.lineTo(cx + 6, sy - 10);
    ctx.stroke();
    ctx.fillStyle = '#ead9b0';
    ctx.beginPath();
    ctx.arc(dx, sy, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(14,20,28,0.66)';
    ctx.beginPath();
    ctx.roundRect(cx, sy - 36, tw + 20, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#ead9b0';
    ctx.fillText(n.text, cx + 10, sy - 16);
  }
  ctx.letterSpacing = '0px';
}

function drawDock() {
  ctx.fillStyle = '#121821';
  ctx.fillRect(-600, 2438, VW + 1200, 220);
  ctx.fillStyle = 'rgba(232,224,205,0.12)';
  ctx.fillRect(-600, 2438, VW + 1200, 2);
  for (const bx of [320, 640, 960]) {
    ctx.fillStyle = '#241c12';
    ctx.beginPath();
    ctx.moveTo(bx - 45, 2438);
    ctx.lineTo(bx + 45, 2438);
    ctx.lineTo(bx + 30, 2392);
    ctx.lineTo(bx - 30, 2392);
    ctx.closePath();
    ctx.fill();
  }
}

function updateDom(p, cam) {
  const center = cam + VH / 2;
  const zone = center < 880 ? 0 : center < 1180 ? 1 : center < 1720 ? 2 : center < 2080 ? 3 : 4;
  deckRows.forEach((row, i) => row.classList.toggle('on', i === zone));
  depthOut.textContent = `${Math.round(HOLD_FT * p)} ft`;
}

function render(p, t) {
  const cam = (WORLD_H - VH) * smooth(p);
  ctx.clearRect(0, 0, VW, VH);
  ctx.fillStyle = '#1b2430';
  ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(SHIP_X, 0);
  ctx.scale(SHIP_S, SHIP_S);
  ctx.translate(0, -cam);
  drawDock();
  drawFurniture();
  drawInterior(p, t);
  drawStrakes(p);
  ctx.restore();
  drawNotes(cam);
  updateDom(p, cam);
}

function frame(nowMs) {
  // A frame callback's timestamp is milliseconds: make seconds once, right here.
  const t = nowMs / 1000;
  render(progress, t);
  requestAnimationFrame(frame);
}

if (document.fonts && document.fonts.load) {
  document.fonts.load('600 13px "Inter Var"');
  document.fonts.load('700 11px "Inter Var"');
}

layout();
render(0, 0);
window.addEventListener('resize', layout);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});
requestAnimationFrame(frame);
