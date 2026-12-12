/**
 * Hand-cranked embossing label maker. One self-running scene, a pure function of the clock:
 * the crank indexes and the character dial steps, each turn squeezing one raised letter
 * (STORAGE) into the vinyl tape; the shear then cuts the label free and it drops onto the
 * bench with its tail curled.
 */

// --- Tunables ----------------------------------------------------------------------------
const WORD = 'STORAGE';
const LETTER_W = 20;      // px between embossed letters
const BLANK0 = 56;        // px of blank tape past the letters before the first press
const T_FIRST = 0.42;     // s the first press starts
const PRESS_STEP = 0.185; // s between the starts of successive presses
const PRESS_DUR = 0.16;   // s one squeeze takes
const T_SHEAR = 1.7;      // s the cutter blade drops
const SHEAR_DUR = 0.09;   // s the cut takes
const T_FALL = 1.84;      // s the cut label starts dropping to the bench
const FALL_DUR = 0.3;     // s the drop takes
const CRANK_DEG = 120;    // degrees the crank turns per letter
// ------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let t0 = -1;
let last = 0;
let chipKey = '';

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const benchY = () => H * 0.78;
const bodyL = () => W * 0.4;
const bodyR = () => W * 0.78;
const bodyT = () => H * 0.52;
const bodyB = () => H * 0.735;
const tapeCY = () => H * 0.628;
const tapeInX = () => W * 0.412;
const pressX = () => W * 0.37;
const bladeX = () => W * 0.384;
const axleP = () => ({ x: W * 0.78, y: H * 0.628 });

const pressStart = (k) => T_FIRST + k * PRESS_STEP;
const pressDone = (k) => pressStart(k) + PRESS_DUR;
function nDone(t) {
  let n = 0;
  while (n < WORD.length && t >= pressDone(n)) n++;
  return n;
}
function pressFrac(t) {
  const n = nDone(t);
  if (n >= WORD.length || t < T_FIRST) return 0;
  return clamp01((t - pressStart(n)) / PRESS_DUR);
}
function shift(t) {
  let s = 0;
  for (let k = 0; k < WORD.length; k++) {
    s += easeOutCubic(clamp01((t - pressDone(k)) / 0.07)) * LETTER_W;
  }
  return s;
}
function crankDeg(t) {
  return (nDone(t) + easeInOut(pressFrac(t))) * CRANK_DEG;
}
function phaseInfo(t) {
  if (t < T_FIRST) return 'READY';
  if (t < T_SHEAR) return nDone(t) < WORD.length ? 'CRANKING' : 'SHEARING';
  if (t < T_SHEAR + SHEAR_DUR + 0.12) return 'SHEARING';
  return 'CUT';
}

function drawWall() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2c333d');
  g.addColorStop(1, '#1b2027');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(W * 0.58, H * 0.55, 20, W * 0.58, H * 0.55, W * 0.45);
  rg.addColorStop(0, 'rgba(240,230,210,0.12)');
  rg.addColorStop(1, 'rgba(240,230,210,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.4, W * 0.5, H * 0.5, W * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawBench() {
  const by = benchY();
  ctx.fillStyle = '#8a6845';
  ctx.fillRect(0, by, W, H * 0.022);
  ctx.fillStyle = '#5f4630';
  ctx.fillRect(0, by + H * 0.022, W, H - by);
  ctx.strokeStyle = 'rgba(30,18,8,0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const y = by + H * 0.05 + i * H * 0.032;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, by, W, 2);
}

function drawBody() {
  const l = bodyL();
  const r = bodyR();
  const tp = bodyT();
  const bt = bodyB();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse((l + r) / 2, benchY() + 6, (r - l) * 0.52, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a352e';
  ctx.fillRect(l + 44, bt - 4, 26, benchY() - bt + 4);
  ctx.fillRect(r - 70, bt - 4, 26, benchY() - bt + 4);
  const g = ctx.createLinearGradient(0, tp, 0, bt);
  g.addColorStop(0, '#f0eadb');
  g.addColorStop(1, '#cfc7b4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(l, tp, r - l, bt - tp, 26);
  ctx.fill();
  ctx.strokeStyle = '#8f8672';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,110,90,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(l + 14, tp + (bt - tp) * 0.2);
  ctx.lineTo(r - 14, tp + (bt - tp) * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#b5ac96';
  ctx.beginPath();
  ctx.roundRect(l - 14, tapeCY() - 26, 30, 52, 8);
  ctx.fill();
  ctx.strokeStyle = '#7c745f';
  ctx.stroke();
  ctx.fillStyle = '#26211b';
  ctx.beginPath();
  ctx.roundRect(l - 10, tapeCY() - 13, 24, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.roundRect(W * 0.455, H * 0.555, 96, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#cfc7b4';
  ctx.font = '500 9px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('M O D E L  1 5 4 0', W * 0.465, H * 0.565 + 1);
  ctx.fillStyle = 'rgba(120,110,90,0.8)';
  for (const [sx, sy] of [[l + 18, tp + 16], [r - 18, tp + 16], [l + 18, bt - 14], [r - 18, bt - 14]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLetter(ch, x, y) {
  ctx.font = '700 16px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(94,64,10,0.55)';
  ctx.fillText(ch, x + 1.6, y + 2);
  ctx.fillStyle = '#6b4d14';
  ctx.fillText(ch, x, y);
  ctx.fillStyle = 'rgba(255,240,200,0.8)';
  ctx.fillText(ch, x - 1.2, y - 1.6);
}

function drawTape(x0, x1, cy) {
  const h2 = 15;
  const g = ctx.createLinearGradient(0, cy - h2, 0, cy + h2);
  g.addColorStop(0, '#e7bd55');
  g.addColorStop(0.5, '#d8a93e');
  g.addColorStop(1, '#b98d30');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x0, cy - h2, x1 - x0, h2 * 2, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,86,20,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,200,0.55)';
  ctx.fillRect(x0 + 2, cy - h2 + 2, Math.max(0, x1 - x0 - 4), 2);
}

function drawDial(t) {
  const c = { x: W * 0.585, y: H * 0.615 };
  const r = Math.min(W, H) * 0.052;
  const f = pressFrac(t);
  const n = nDone(t);
  const dip = 8 * f;
  const ang = Math.PI - (n + easeInOut(f)) * (Math.PI / 4);
  ctx.save();
  ctx.translate(c.x, c.y + dip);
  ctx.fillStyle = '#2e2620';
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = '#d5cdb8';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a8997c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#4a3f2c';
  ctx.font = `700 ${Math.round(r * 0.3)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = (WORD + '·').split('');
  for (let i = 0; i < 8; i++) {
    const a2 = (i * Math.PI) / 4 - Math.PI / 2;
    ctx.fillText(chars[i], Math.cos(a2) * r * 0.62, Math.sin(a2) * r * 0.62);
  }
  ctx.restore();
  ctx.fillStyle = '#b8451a';
  ctx.beginPath();
  ctx.moveTo(0, r + 5);
  ctx.lineTo(-5, r - 4);
  ctx.lineTo(5, r - 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoller(t) {
  const f = pressFrac(t);
  const x0 = pressX();
  const cy = tapeCY();
  ctx.fillStyle = '#8f8672';
  ctx.beginPath();
  ctx.roundRect(x0 - 8, cy - 64, bodyL() - x0 + 20, 10, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x0 - 6, cy - 58, 12, 36, 3);
  ctx.fill();
  const dip = 8 * f;
  ctx.fillStyle = '#3a352e';
  ctx.beginPath();
  ctx.arc(x0, cy - 26 + dip, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,230,210,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x0, cy - 26 + dip, 11, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  if (f > 0.02) {
    ctx.fillStyle = 'rgba(120,86,20,0.5)';
    ctx.beginPath();
    ctx.moveTo(x0 - 14, cy - 15);
    ctx.quadraticCurveTo(x0, cy - 15 + 9 * f, x0 + 14, cy - 15);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBlade(t) {
  const bx = bladeX();
  const cy = tapeCY();
  const u = (t - T_SHEAR) / SHEAR_DUR;
  let drop = 0;
  if (u > 0 && u < 1) {
    drop = easeInOut(clamp01(u / 0.45)) * (1 - easeInOut(clamp01((u - 0.45) / 0.55)));
  }
  ctx.fillStyle = '#7c745f';
  ctx.beginPath();
  ctx.roundRect(bx - 7, cy - 56, 14, 30, 3);
  ctx.fill();
  const tipY = cy - 16 + drop * 34;
  const g = ctx.createLinearGradient(0, tipY - 20, 0, tipY);
  g.addColorStop(0, '#e2e6ea');
  g.addColorStop(1, '#9aa2a9');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(bx, tipY);
  ctx.lineTo(bx - 13, tipY - 20);
  ctx.lineTo(bx + 13, tipY - 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5f686f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawLabel(t) {
  const cutT = T_SHEAR + SHEAR_DUR;
  if (t < cutT) return;
  const sh = shift(cutT);
  const len = (bladeX() - pressX()) + BLANK0 + sh;
  const pf = clamp01((t - T_FALL) / FALL_DUR);
  const e = easeOutCubic(pf);
  const x1 = bladeX();
  const x0 = x1 - len;
  const yTop = tapeCY() + (benchY() - 12 - tapeCY()) * e;
  const rot = Math.sin(Math.min(1, pf) * Math.PI) * -0.16 * (1 - pf * 0.5);
  ctx.save();
  ctx.translate((x0 + x1) / 2, yTop);
  ctx.rotate(rot);
  drawTape(-len / 2, len / 2, 0);
  for (let k = 0; k < WORD.length; k++) {
    drawLetter(WORD[k], x0 + 30 + k * LETTER_W - (x0 + x1) / 2, 0);
  }
  const curl = clamp01((pf - 0.45) / 0.55);
  if (curl > 0.02) {
    ctx.save();
    ctx.translate(-len / 2 + 8, 2);
    ctx.rotate(-0.5 * curl);
    ctx.strokeStyle = '#c1913a';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let first = true;
    for (let a2 = 0; a2 <= curl * 4.2; a2 += 0.15) {
      const rr = 3 + a2 * 2.6;
      const qx = Math.cos(a2 - Math.PI / 2) * rr;
      const qy = Math.sin(a2 - Math.PI / 2) * rr * 0.9;
      if (first) {
        ctx.moveTo(qx, qy);
        first = false;
      } else {
        ctx.lineTo(qx, qy);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCrank(t) {
  const a = axleP();
  const arm = Math.min(W, H) * 0.115;
  const ang = (crankDeg(t) * Math.PI) / 180;
  ctx.fillStyle = '#45403a';
  ctx.beginPath();
  ctx.arc(a.x, a.y, arm * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e2a25';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(arm, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,200,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, -2);
  ctx.lineTo(arm - 6, -2);
  ctx.stroke();
  const kg = ctx.createRadialGradient(arm - 5, -5, 2, arm, 0, 20);
  kg.addColorStop(0, '#5a5650');
  kg.addColorStop(1, '#211f1c');
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.arc(arm, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d9d2c2';
  ctx.beginPath();
  ctx.arc(a.x, a.y, 8, 0, Math.PI * 2);
  ctx.fill();
}

function updateChip(t) {
  const n = nDone(t);
  const ph = phaseInfo(t);
  const key = `${n}|${ph}`;
  if (key === chipKey) return;
  chipKey = key;
  countEl.textContent = String(n);
  phaseEl.textContent = ph;
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  drawWall();
  drawBench();
  drawBody();
  drawDial(t);
  drawRoller(t);
  const n = nDone(t);
  const sh = shift(t);
  if (t < T_SHEAR + SHEAR_DUR) {
    drawTape(pressX() - BLANK0 - sh, tapeInX(), tapeCY());
    for (let k = 0; k < n; k++) drawLetter(WORD[k], pressX() - sh + k * LETTER_W, tapeCY());
  } else {
    drawTape(bladeX() - 4, tapeInX(), tapeCY());
  }
  drawBlade(t);
  drawLabel(t);
  drawCrank(t);
}

function frame(now) {
  if (t0 < 0) {
    t0 = now;
    last = now;
  }
  const t = (now - t0) / 1000;
  last = now;
  render(t);
  updateChip(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
document.fonts.ready.then(async () => {
  try {
    await document.fonts.load('700 16px "Inter Var"');
    await document.fonts.load('500 9px "Inter Var"');
  } catch (e) {
    /* fonts stay as loaded */
  }
  layout();
  render(0);
  requestAnimationFrame(frame);
});
