import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CHAIN_COUNT = 10; // 10 chains = 660 ft = 1 furlong
const SCRUB_TIME = 0.65;
const MAX_DPR = 1.5;

const REF_W = 1280;
const REF_H = 720;

const X_START = 124;
const X_END = 1144;
const CHAIN_LEN = (X_END - X_START) / CHAIN_COUNT; // 102 px per 66-ft chain
const BASE_Y = 398;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elSpan = document.getElementById('st-span');
const elArrows = document.getElementById('st-arrows');
const elFlags = document.getElementById('st-flags');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let paperNoise;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildNoise() {
  paperNoise = document.createElement('canvas');
  paperNoise.width = 160;
  paperNoise.height = 160;
  const nc = paperNoise.getContext('2d');
  let s = 3301;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 1400; i++) {
    const x = Math.floor(rnd() * 160);
    const y = Math.floor(rnd() * 160);
    nc.fillStyle = rnd() > 0.5 ? 'rgba(255,248,230,0.06)' : 'rgba(42,46,32,0.05)';
    nc.fillRect(x, y, 1, 1);
  }
}

function resize() {
  dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}

function drawOak(x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#473c2a';
  ctx.fillRect(-3.5, -18, 7, 22);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -32, 21, 0, Math.PI * 2);
  ctx.arc(-15, -24, 15, 0, Math.PI * 2);
  ctx.arc(16, -24, 14, 0, Math.PI * 2);
  ctx.arc(-7, -42, 13, 0, Math.PI * 2);
  ctx.arc(9, -40, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBackdrop(p) {
  // Warm parchment Georgian cartographic sky band (kept pure behind top-left headline)
  const sky = ctx.createLinearGradient(0, 0, 0, 232);
  sky.addColorStop(0, '#eee8d8');
  sky.addColorStop(0.65, '#e2decb');
  sky.addColorStop(1, '#cdd3be');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, REF_W, 240);

  // Subtle distant rolling downland hills
  ctx.fillStyle = '#b4be9e';
  ctx.beginPath();
  ctx.moveTo(0, 220);
  ctx.quadraticCurveTo(280, 178, 560, 204);
  ctx.quadraticCurveTo(920, 236, REF_W, 184);
  ctx.lineTo(REF_W, 280);
  ctx.lineTo(0, 280);
  ctx.closePath();
  ctx.fill();

  // Mid hill hedgerow silhouette
  ctx.fillStyle = '#92a376';
  ctx.beginPath();
  ctx.moveTo(0, 238);
  ctx.quadraticCurveTo(380, 214, 720, 242);
  ctx.quadraticCurveTo(1060, 266, REF_W, 222);
  ctx.lineTo(REF_W, 310);
  ctx.lineTo(0, 310);
  ctx.closePath();
  ctx.fill();

  // Distant field oaks kept clear of top-left copy & top-right chip
  drawOak(592, 222, 0.85, '#6a7c52');
  drawOak(638, 226, 0.65, '#5d6f47');
  drawOak(918, 238, 0.9, '#60734a');
  drawOak(1182, 222, 1.15, '#566840');

  // Expansive sunlit surveying meadow
  const grass = ctx.createLinearGradient(0, 235, 0, REF_H);
  grass.addColorStop(0, '#9fb078');
  grass.addColorStop(0.28, '#8da065');
  grass.addColorStop(0.68, '#73884f');
  grass.addColorStop(1, '#586b3a');
  ctx.fillStyle = grass;
  ctx.fillRect(0, 235, REF_W, REF_H - 235);

  // Subtle mowed pale-sage survey swath across the baseline corridor
  const swath = ctx.createLinearGradient(0, BASE_Y - 52, 0, BASE_Y + 52);
  swath.addColorStop(0, 'rgba(202,214,162,0)');
  swath.addColorStop(0.2, 'rgba(208,218,166,0.22)');
  swath.addColorStop(0.5, 'rgba(222,228,176,0.34)');
  swath.addColorStop(0.8, 'rgba(208,218,166,0.22)');
  swath.addColorStop(1, 'rgba(202,214,162,0)');
  ctx.fillStyle = swath;
  ctx.fillRect(0, BASE_Y - 52, REF_W, 104);

  // Copperplate cartographic contour lines sweeping gently across the meadow
  ctx.strokeStyle = 'rgba(42,54,30,0.13)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < 6; c++) {
    const cy = 278 + c * 68;
    ctx.beginPath();
    ctx.moveTo(-20, cy);
    ctx.bezierCurveTo(320, cy - 22 + c * 4, 720, cy + 28 - c * 3, REF_W + 20, cy - 12);
    ctx.stroke();
  }

  // Soft sunlit diagonal morning shafts across finished baseline
  if (p > 0.3) {
    const shaftA = smooth(0.3, 1.0, p) * 0.14;
    ctx.fillStyle = `rgba(255,244,198,${shaftA})`;
    ctx.beginPath();
    ctx.moveTo(280, 0);
    ctx.lineTo(440, 0);
    ctx.lineTo(790, REF_H);
    ctx.lineTo(540, REF_H);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle parchment grain over whole canvas
  const np = ctx.createPattern(paperNoise, 'repeat');
  if (np) {
    ctx.fillStyle = np;
    ctx.fillRect(0, 0, REF_W, REF_H);
  }
}

function drawCompassRose(cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(244,238,220,0.34)';
  ctx.fillStyle = 'rgba(244,238,220,0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // North/South/East/West star
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.font = '700 10px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('N', 0, -r - 4);
  ctx.restore();
}

function drawDatumStone(x, y, label) {
  ctx.save();
  ctx.translate(x, y);
  // Cast ground shadow
  ctx.fillStyle = 'rgba(22,30,14,0.34)';
  ctx.beginPath();
  ctx.ellipse(6, 5, 22, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dressed limestone monument block
  ctx.fillStyle = '#ddd7c5';
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-12, -26);
  ctx.lineTo(12, -26);
  ctx.lineTo(16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b9b19c';
  ctx.beginPath();
  ctx.moveTo(4, -26);
  ctx.lineTo(12, -26);
  ctx.lineTo(16, 4);
  ctx.lineTo(4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#534f42';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Brass datum plaque pin
  ctx.fillStyle = '#d4a348';
  ctx.beginPath();
  ctx.arc(0, -26, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 10px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f2419';
  ctx.fillText(label, 0, 22);
  ctx.restore();
}

function drawTheodolite(x, y) {
  // Compact brass surveyor's tripod perched beside western datum stone
  ctx.save();
  ctx.translate(x - 42, y + 4);
  ctx.strokeStyle = '#5c4128';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(-18, 6);
  ctx.moveTo(0, -56);
  ctx.lineTo(16, 6);
  ctx.moveTo(0, -56);
  ctx.lineTo(0, 12);
  ctx.stroke();

  // Brass leveling head & telescope barrel
  ctx.fillStyle = '#c8963e';
  ctx.fillRect(-10, -61, 20, 6);
  ctx.fillStyle = '#d9ad52';
  ctx.fillRect(-14, -71, 32, 7);
  ctx.strokeStyle = '#4a3518';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-14, -71, 32, 7);
  ctx.restore();
}

function drawChainman(x, y, facing, holdingArrows, holdingPole) {
  ctx.save();
  ctx.translate(x, y);

  // Soft elliptical cast shadow on meadow
  ctx.fillStyle = 'rgba(20,28,12,0.3)';
  ctx.beginPath();
  ctx.ellipse(facing * 4, 2, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots & trousers
  ctx.strokeStyle = '#252622';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -22);
  ctx.lineTo(-8 * facing, -2);
  ctx.moveTo(4, -22);
  ctx.lineTo(7 * facing, -2);
  ctx.stroke();

  // Tailored slate-charcoal surveyor's coat
  ctx.fillStyle = facing > 0 ? '#2f3e46' : '#3d332c';
  ctx.beginPath();
  ctx.moveTo(-10, -52);
  ctx.lineTo(10, -52);
  ctx.lineTo(12, -18);
  ctx.lineTo(-12, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b2226';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Extending arm gripping the Gunter chain handle
  ctx.strokeStyle = facing > 0 ? '#2f3e46' : '#3d332c';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(facing * 5, -45);
  ctx.lineTo(facing * 18, -32);
  ctx.stroke();
  ctx.fillStyle = '#e5c19c';
  ctx.beginPath();
  ctx.arc(facing * 18, -32, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Head + surveyor's wide-brim hat
  ctx.fillStyle = '#e5c19c';
  ctx.beginPath();
  ctx.arc(0, -61, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1c19';
  ctx.beginPath();
  ctx.ellipse(0, -65, 13, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-7, -75, 14, 11, 3);
  ctx.fill();

  // Optional bundle of spent iron arrows carried by rear chainman
  if (holdingArrows) {
    ctx.strokeStyle = '#c83e2b';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-facing * 10, -34 - i * 3);
      ctx.lineTo(-facing * 20, -48 - i * 3);
      ctx.stroke();
    }
  }

  // Optional red-white striped ranging pole held by head chainman
  if (holdingPole) {
    const px = facing * 12;
    ctx.strokeStyle = '#f3ede0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, -104);
    ctx.stroke();
    ctx.strokeStyle = '#b83226';
    for (let ry = -16; ry >= -96; ry -= 22) {
      ctx.beginPath();
      ctx.moveTo(px, ry);
      ctx.lineTo(px, ry - 11);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawGunterChain(x0, x1, y, sag) {
  // Ground shadow under stretched brass band
  ctx.strokeStyle = 'rgba(20,28,12,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y + 6);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, y + 6 + sag * 0.5, x1, y + 6);
  ctx.stroke();

  // Draw crisp individual brass links (visual rhythm representing the 100 links)
  const linkCount = 20;
  for (let i = 0; i < linkCount; i++) {
    const t0 = i / linkCount;
    const t1 = (i + 1) / linkCount;
    const tm = (t0 + t1) * 0.5;
    const px0 = lerp(x0, x1, t0);
    const px1 = lerp(x0, x1, t1);
    const py0 = y + Math.sin(t0 * Math.PI) * sag;
    const py1 = y + Math.sin(t1 * Math.PI) * sag;
    const mx = (px0 + px1) * 0.5;
    const my = (py0 + py1) * 0.5;
    const ang = Math.atan2(py1 - py0, px1 - px0);

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.strokeStyle = '#d8a846';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, (px1 - px0) * 0.44), 2.1, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Brass tally marker dots at 20, 40, 50, 60, 80 links
    if (i === 4 || i === 8 || i === 10 || i === 12 || i === 16) {
      ctx.fillStyle = i === 10 ? '#f4e09e' : '#b83226';
      ctx.beginPath();
      ctx.arc(mx, my + 4.5, i === 10 ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    void tm;
  }

  // Distinct bright brass end handles
  ctx.fillStyle = '#c83e2b';
  ctx.beginPath();
  ctx.roundRect(x0 - 4, y - 5, 8, 10, 2);
  ctx.roundRect(x1 - 4, y - 5, 8, 10, 2);
  ctx.fill();
  ctx.strokeStyle = '#e8c166';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawChainingArrow(x, y, idx) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle cast shadow
  ctx.strokeStyle = 'rgba(20,28,12,0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(14, 7);
  ctx.stroke();

  // Iron pin shaft + crisp red surveyor's ring top
  ctx.strokeStyle = '#252626';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -28);
  ctx.stroke();
  ctx.strokeStyle = '#c83e2b';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -32, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // Small station tick label directly beneath baseline (omit at 10 CH where STA 10+00 stone sits)
  if (idx < CHAIN_COUNT) {
    ctx.font = '700 10px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(246,240,224,0.95)';
    ctx.fillText(`${idx} CH`, 0, 22);
  }
  ctx.restore();
}

function drawTallyFlag(x, y, idx, flutter, tall = false) {
  const h = tall ? 114 : 78;
  ctx.save();
  ctx.translate(x, y);

  // Pole shadow
  ctx.strokeStyle = 'rgba(20,28,12,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(34, 14);
  ctx.stroke();

  // Red-and-ivory wooden staff
  ctx.strokeStyle = '#f3ede0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -h);
  ctx.stroke();
  ctx.strokeStyle = '#b83226';
  ctx.lineWidth = 4;
  for (let sy = -14; sy >= -h + 10; sy -= 24) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(0, sy - 12);
    ctx.stroke();
  }

  // Fluttering crimson & cream pennant
  const len = tall ? 48 : 34;
  const wave = Math.sin(flutter) * 4;
  ctx.fillStyle = tall ? '#a9261b' : '#c83e2b';
  ctx.beginPath();
  ctx.moveTo(0, -h + 2);
  ctx.quadraticCurveTo(len * 0.5, -h + 8 + wave, len, -h + 12 + wave * 0.7);
  ctx.quadraticCurveTo(len * 0.5, -h + 18 + wave, 0, -h + 26);
  ctx.closePath();
  ctx.fill();

  // Cream chevron stripe across pennant
  ctx.fillStyle = '#f3ede0';
  ctx.beginPath();
  ctx.moveTo(0, -h + 10);
  ctx.lineTo(len * 0.55, -h + 13 + wave * 0.6);
  ctx.lineTo(0, -h + 17);
  ctx.closePath();
  ctx.fill();

  // Brass finial orb
  ctx.fillStyle = '#e2b552';
  ctx.beginPath();
  ctx.arc(0, -h - 2, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Tall closing furlong pennant gets a crisp badge
  if (tall) {
    ctx.fillStyle = 'rgba(29,36,23,0.92)';
    ctx.beginPath();
    ctx.roundRect(-42, -h - 32, 84, 21, 4);
    ctx.fill();
    ctx.fillStyle = '#f3ede0';
    ctx.font = '700 10px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 FURLONG', 0, -h - 21.5);
  } else {
    ctx.fillStyle = 'rgba(29,36,23,0.88)';
    ctx.beginPath();
    ctx.roundRect(-24, -h - 24, 48, 17, 3);
    ctx.fill();
    ctx.fillStyle = '#f3ede0';
    ctx.font = '700 9px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TALLY ${idx}`, 0, -h - 15.5);
  }

  ctx.restore();
}

function drawDetailPlate(p) {
  // Architectural close-up inset plate in lower-right showing the actual brass figure-8 link geometry
  const px = 548;
  const py = 554;
  const pw = 540;
  const ph = 124;

  ctx.save();
  ctx.fillStyle = 'rgba(27,34,21,0.94)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(218,176,88,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header line inside detail plate
  ctx.fillStyle = '#d8e0c8';
  ctx.font = '600 10px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DETAIL PLATE  ·  GUNTER 100-LINK BAND (66 FT / 7.92 IN PER LINK)', px + 18, py + 24);

  // Magnified wire links with brass ring swivels & toothed brass tally tags
  const lx0 = px + 36;
  const lx1 = px + pw - 36;
  const ly = py + 62;
  const count = 10;
  const step = (lx1 - lx0) / count;
  const tension = 1 - Math.abs(Math.sin(p * Math.PI * 3)) * 0.18;

  for (let i = 0; i < count; i++) {
    const x = lx0 + i * step;
    const mid = x + step * 0.5;
    // Wire link loop
    ctx.strokeStyle = '#e5b856';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(mid, ly, step * 0.36, 7.5 * tension, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Small joining swivel ring between links
    if (i > 0) {
      ctx.strokeStyle = '#f8e2a6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, ly, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Iconic brass tally tags hanging at 10, 30, 50, 70, 90 links with crisp cream numerals below
    if (i === 1 || i === 3 || i === 5 || i === 7 || i === 9) {
      ctx.fillStyle = i === 5 ? '#f5d980' : '#cb9840';
      ctx.beginPath();
      ctx.moveTo(x - 7, ly + 8);
      ctx.lineTo(x + 7, ly + 8);
      ctx.lineTo(x + 5, ly + 24);
      ctx.lineTo(x, ly + 28);
      ctx.lineTo(x - 5, ly + 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3ede0';
      ctx.font = '700 10px "Mona Sans Var", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i * 10), x, ly + 44);
    }
  }

  // Brass D-handles at ends of the magnified section
  ctx.strokeStyle = '#c83e2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lx0, ly - 10);
  ctx.lineTo(lx0 - 12, ly - 10);
  ctx.lineTo(lx0 - 12, ly + 10);
  ctx.lineTo(lx0, ly + 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lx1, ly - 10);
  ctx.lineTo(lx1 + 12, ly - 10);
  ctx.lineTo(lx1 + 12, ly + 10);
  ctx.lineTo(lx1, ly + 10);
  ctx.stroke();

  ctx.restore();
}

function render(p) {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = '#586b3a';
  ctx.fillRect(0, 0, viewW, viewH);

  const scale = Math.max(viewW / REF_W, viewH / REF_H);
  const ox = (viewW - REF_W * scale) * 0.5;
  const oy = (viewH - REF_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawBackdrop(p);

  // Subtle dashed crimson sightline from western theodolite across full datum corridor
  ctx.save();
  ctx.strokeStyle = 'rgba(184,50,38,0.48)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(X_START, BASE_Y - 12);
  ctx.lineTo(X_END, BASE_Y - 12);
  ctx.stroke();
  ctx.restore();

  // Western datum monument & tripod theodolite + eastern closing stone
  drawTheodolite(X_START, BASE_Y);
  drawDatumStone(X_START, BASE_Y, 'STA 0+00');
  drawDatumStone(X_END, BASE_Y, 'STA 10+00');

  // Determine exact station progression:
  // p=0.0 -> 1st chain stretched taut across span 0..1 (102 px), arrow #1 waiting/planted at 1 CH
  // p=0.5 -> 5 chains completed with arrows 1..5 planted, chainmen actively pulling span 5..6, 1 flag at 4/5
  // p=1.0 -> All 10 chains surveyed, arrows 1..10 planted, 5 tall tally flags waving, grand 660 FT bracket
  const activeChainFloat = lerp(0, 9.2, p);
  const completedChains = p < 0.08 ? 1 : p > 0.92 ? 10 : Math.min(9, Math.floor(activeChainFloat) + 1);
  const arrowsPlanted = p < 0.06 ? 1 : p > 0.92 ? 10 : Math.min(9, Math.floor(lerp(1, 10, p)));

  // Completed measured ground line behind chainmen
  const measEnd = X_START + completedChains * CHAIN_LEN;
  ctx.strokeStyle = 'rgba(244,236,214,0.88)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(X_START, BASE_Y + 3);
  ctx.lineTo(measEnd, BASE_Y + 3);
  ctx.stroke();

  // Planted iron chaining arrows at every completed 66-ft station
  for (let i = 1; i <= arrowsPlanted; i++) {
    drawChainingArrow(X_START + i * CHAIN_LEN, BASE_Y, i);
  }

  // Crimson tally flags placed at even stations (2, 4, 6, 8) + grand closing furlong pennant at 10
  const flagStations = [2, 4, 6, 8, 10];
  let flagsRaised = 0;
  for (let f = 0; f < flagStations.length; f++) {
    const st = flagStations[f];
    const threshold = st === 2 ? 0.34 : st === 4 ? 0.5 : st === 6 ? 0.68 : st === 8 ? 0.82 : 0.9;
    if (p >= threshold) {
      flagsRaised++;
      drawTallyFlag(
        X_START + st * CHAIN_LEN,
        BASE_Y - 2,
        st,
        p * Math.PI * 8 + f * 1.1,
        st === 10,
      );
    }
  }

  // Active Gunter chain & chainmen positioning
  const activeStartIdx = p > 0.92 ? 9 : Math.max(0, completedChains - 1);
  const cx0 = X_START + activeStartIdx * CHAIN_LEN;
  const cx1 = cx0 + CHAIN_LEN;
  const sag = p > 0.92 ? 12 : 1.5;

  drawGunterChain(cx0, cx1, BASE_Y - 28, sag);

  // Subtle single-chain brass callout arc lifted cleanly above ranging pole at first stop
  if (p < 0.25) {
    const a = 1 - smooth(0.14, 0.25, p);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(29,36,23,0.92)';
    ctx.beginPath();
    ctx.roundRect(cx0 - 18, BASE_Y - 146, 166, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#f3ede0';
    ctx.font = '700 10.5px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 CH = 66 FT / 100 LINKS', cx0 + 65, BASE_Y - 133);
    ctx.restore();
  }

  // Chainmen standing inside/slightly in front of the active chain span so tally poles never cross bodies
  if (p <= 0.92) {
    drawChainman(cx0 + 18, BASE_Y + 10, 1, p > 0.2, false);
    drawChainman(cx1 - 14, BASE_Y + 10, -1, false, true);
  } else {
    // At completed furlong, both chainmen stand clear beside closing stone admiring the flagged baseline
    drawChainman(X_END - 86, BASE_Y + 10, 1, true, false);
    drawChainman(X_END - 34, BASE_Y + 10, -1, false, false);
  }

  // Grand copperplate dimension bracket spanning the full completed baseline near p=1
  if (p > 0.72) {
    const ba = smooth(0.72, 0.96, p);
    ctx.save();
    ctx.globalAlpha = ba;
    const by = BASE_Y + 56;
    ctx.strokeStyle = '#f3ede0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(X_START, by - 8);
    ctx.lineTo(X_START, by + 4);
    ctx.lineTo(X_END, by + 4);
    ctx.lineTo(X_END, by - 8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(29,36,23,0.92)';
    ctx.beginPath();
    ctx.roundRect((X_START + X_END) * 0.5 - 155, by - 10, 310, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#f3ede0';
    ctx.font = '700 11px "Mona Sans Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('10 CHAINS  ·  1,000 LINKS  ·  660 FT (1 FURLONG)', (X_START + X_END) * 0.5, by + 3);
    ctx.restore();
  }

  // Detail plate showing magnified Gunter wire links & brass tally tags
  drawDetailPlate(p);

  // Subtle compass rose tucked neatly in far lower-right corner
  drawCompassRose(1190, 616, 42);

  // Update readout chip
  const feet = p > 0.92 ? 660 : completedChains * 66;
  elSpan.textContent = `${feet} FT`;
  elArrows.textContent = `${arrowsPlanted} / ${CHAIN_COUNT}`;
  elFlags.textContent = `${flagsRaised} / 5`;

  ctx.restore();
}

async function init() {
  await Promise.all([
    document.fonts.load('600 46px "Lora Var"'),
    document.fonts.load('700 14px "Mona Sans Var"'),
    document.fonts.load('500 13px "Inter Var"'),
  ]);
  buildNoise();
  resize();
  window.addEventListener('resize', () => {
    resize();
    render(proxy.p);
  });

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? 0 : SCRUB_TIME,
    },
    onUpdate: () => render(proxy.p),
  });
}

init();
