/**
 * Change ringing on six. Every row of Plain Hunt, adjacent pairs of bells trade places; each
 * bell then nods through a damped arc (bigger if it moved this row), its clapper strikes with
 * a ring at the lip, and its rope is pulled by the ringer. The diagram in the corner records
 * the rows. All motion is an envelope over the clock, so slow rendering cannot shift it.
 */
// --- Tunables ---------------------------------------------------------------------------------
const BELLS = 6;
const ROW_T = 1.15; // seconds per row of the method
const STRIKE_GAP = 0.11; // seconds between one bell and the next within a row
const SWING_FREQ = 6.0; // rad/s of a bell's nod
const SWING_DAMP = 1.05; // damping of the nod
const SWING_AMP = 0.5; // rad for a bell that moved this row
const TICK_AMP = 0.17; // rad for a bell that stayed put
const PULL = 26; // px a rope is pulled down on its strike
const MATRIX_ROWS = 9; // rows kept in the ringing diagram
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let vignette = null;
let gold = null;
let fontsReady = false;
document.fonts.load('600 13px "Inter Var"').then(() => {
  fontsReady = true;
});

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vignette = ctx.createRadialGradient(W / 2, H * 0.32, Math.min(W, H) * 0.18, W / 2, H * 0.45, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(18, 20, 31, 0)');
  vignette.addColorStop(1, 'rgba(6, 7, 12, 0.8)');
  gold = ctx.createLinearGradient(-26, 0, 26, 0);
  gold.addColorStop(0, '#8f6c2a');
  gold.addColorStop(0.45, '#e2b45c');
  gold.addColorStop(0.62, '#f4d488');
  gold.addColorStop(1, '#9a762f');
}
window.addEventListener('resize', layout);
layout();

let now = 0;
let order = [0, 1, 2, 3, 4, 5]; // bell ids by position
let step = 0;
let nextRowAt = 0.55;
let history = [];
const strikes = []; // { bell, at, big, dir }
const rings = []; // { bell, at }
const bellCount = [0, 0, 0, 0, 0, 0];

function nextRow(src) {
  const out = src.slice();
  const pairs = step % 2 === 0 ? [[0, 1], [2, 3], [4, 5]] : [[1, 2], [3, 4]];
  for (const pair of pairs) {
    const t = out[pair[0]];
    out[pair[0]] = out[pair[1]];
    out[pair[1]] = t;
  }
  return out;
}

function advance() {
  const newRow = nextRow(order);
  const moved = [];
  for (let i = 0; i < BELLS; i++) {
    if (newRow[i] !== order[i]) moved.push(i);
  }
  history.push({ order: newRow, moved });
  if (history.length > MATRIX_ROWS) history.shift();
  for (let i = 0; i < BELLS; i++) {
    const bell = newRow[i];
    const big = moved.indexOf(i) >= 0;
    const at = nextRowAt + i * STRIKE_GAP;
    strikes.push({ bell, at, big, dir: (bellCount[bell]++ % 2) * 2 - 1 });
    rings.push({ bell, at: at + 0.26 });
  }
  order = newRow;
  step++;
  nextRowAt += ROW_T;
}

function bellX(i) {
  // the row hangs on the right of the stage so bells and ropes never cross the copy column
  return W * (0.6625 + (i - (BELLS - 1) / 2) * 0.097);
}

function swing(bell) {
  let a = 0;
  for (let k = 0; k < strikes.length; k++) {
    const s = strikes[k];
    if (s.bell !== bell) continue;
    const tau = now - s.at;
    if (tau > 0 && tau < 3) {
      const amp = s.big ? SWING_AMP : TICK_AMP;
      a += amp * s.dir * Math.sin(SWING_FREQ * tau) * Math.exp(-SWING_DAMP * tau);
    }
  }
  return Math.max(-0.85, Math.min(0.85, a));
}

function pull(bell) {
  let p = 0;
  for (let k = 0; k < strikes.length; k++) {
    const s = strikes[k];
    if (s.bell !== bell) continue;
    const tau = now - s.at;
    if (tau > 0 && tau < 0.75) {
      const env = tau < 0.22 ? tau / 0.22 : Math.max(0, 1 - (tau - 0.22) / 0.53);
      p = Math.max(p, env);
    }
  }
  return PULL * p;
}

function render() {
  ctx.fillStyle = '#12141f';
  ctx.fillRect(0, 0, W, H);
  // lancet arches
  ctx.strokeStyle = 'rgba(230, 225, 212, 0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ax = W * (0.22 + i * 0.28);
    const aw = W * 0.12;
    const top = H * 0.16;
    const bot = H * 0.62;
    ctx.beginPath();
    ctx.moveTo(ax - aw / 2, bot);
    ctx.lineTo(ax - aw / 2, top + aw / 2);
    ctx.arc(ax, top + aw / 2, aw / 2, Math.PI, 0);
    ctx.lineTo(ax + aw / 2, bot);
    ctx.stroke();
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // prune old events
  let w = 0;
  for (let i = 0; i < strikes.length; i++) {
    if (now - strikes[i].at < 3.2) strikes[w++] = strikes[i];
  }
  strikes.length = w;
  w = 0;
  for (let i = 0; i < rings.length; i++) {
    if (now - rings[i].at < 0.55) rings[w++] = rings[i];
  }
  rings.length = w;
  if (now >= nextRowAt) advance();

  // headstock beam
  const beamY = 96;
  ctx.fillStyle = '#33281e';
  ctx.fillRect(0, beamY - 18, W, 34);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(0, beamY + 12, W, 4);
  ctx.strokeStyle = 'rgba(230, 225, 212, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-1, beamY - 18, W + 2, 34);

  // floor of the ringing room
  const floorY = H - 34;
  ctx.fillStyle = '#181426';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = 'rgba(217, 180, 92, 0.22)';
  ctx.fillRect(0, floorY, W, 2);

  // ropes first (behind bells)
  for (let i = 0; i < BELLS; i++) {
    const rx = bellX(i) + 10;
    const top = beamY + 16;
    const bot = floorY - 30 - pull(i);
    ctx.strokeStyle = '#d9cfc0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rx, top);
    ctx.lineTo(rx, bot - 84);
    ctx.stroke();
    // sally: striped grip
    ctx.lineWidth = 10;
    ctx.lineCap = 'butt';
    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const y1 = bot - 84 + (84 / segs) * s;
      const y2 = y1 + 84 / segs;
      ctx.strokeStyle = s % 2 ? '#efe7d8' : '#c8452e';
      ctx.beginPath();
      ctx.moveTo(rx, y1);
      ctx.lineTo(rx, y2);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // bells
  for (let i = 0; i < BELLS; i++) {
    const bx = bellX(i);
    const a = swing(i);
    ctx.save();
    ctx.translate(bx, beamY + 12);
    ctx.rotate(a);
    ctx.scale(1.35, 1.35);
    // canons (loop) + head
    ctx.fillStyle = '#8f6c2a';
    ctx.fillRect(-5, -10, 10, 12);
    // bell body
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-11, 26, -23, 38);
    ctx.quadraticCurveTo(-26, 42, -22, 44);
    ctx.lineTo(22, 44);
    ctx.quadraticCurveTo(26, 42, 23, 38);
    ctx.quadraticCurveTo(11, 26, 9, 0);
    ctx.closePath();
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 14, 4, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // lip highlight
    ctx.beginPath();
    ctx.moveTo(-22, 38);
    ctx.lineTo(22, 38);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // clapper
    const tauBase = now;
    let cl = 0;
    for (let k = 0; k < strikes.length; k++) {
      const s = strikes[k];
      if (s.bell !== i) continue;
      const tau = tauBase - s.at;
      if (tau > 0 && tau < 2.2) {
        const amp = s.big ? SWING_AMP * 1.9 : TICK_AMP * 1.9;
        cl += amp * s.dir * Math.sin(SWING_FREQ * tau - 0.55) * Math.exp(-SWING_DAMP * tau);
      }
    }
    ctx.save();
    ctx.rotate(cl * 0.5);
    ctx.strokeStyle = '#5a4a30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, 36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 38, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#7a6338';
    ctx.fill();
    ctx.restore();
    ctx.restore();
    // number plate on the beam
    ctx.beginPath();
    ctx.arc(bx, beamY - 18, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1f2e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 180, 92, 0.6)';
    ctx.stroke();
    if (fontsReady) {
      ctx.font = '600 12px "Inter Var", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d9b45c';
      ctx.fillText(String(i + 1), bx, beamY - 17);
      ctx.textBaseline = 'alphabetic';
    }
  }

  // strike rings at the lips
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const age = now - r.at;
    if (age < 0) continue;
    const bx = bellX(r.bell);
    ctx.beginPath();
    ctx.arc(bx, beamY + 12 + 44 * 1.35, 8 + age * 150, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217, 180, 92,' + (0.5 * (1 - age / 0.55)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ringing diagram
  if (fontsReady) {
    const cellW = 30;
    const rowH = 24;
    const x0 = 46;
    for (let r = 0; r < history.length; r++) {
      const row = history[r];
      const y = H - 60 - (history.length - 1 - r) * rowH;
      const isCurrent = r === history.length - 1;
      for (let c = 0; c < BELLS; c++) {
        const moved = isCurrent && row.moved.indexOf(c) >= 0;
        ctx.font = (moved ? '700 ' : '500 ') + '15px "Inter Var", sans-serif';
        ctx.textAlign = 'center';
        const alpha = isCurrent ? 1 : 0.16 + 0.5 * (r / (history.length - 1 || 1));
        ctx.fillStyle = moved ? '#f4d488' : isCurrent ? '#d9b45c' : 'rgba(230, 225, 212, ' + alpha.toFixed(3) + ')';
        ctx.fillText(String(row.order[c] + 1), x0 + c * cellW, y);
        if (moved) {
          ctx.fillRect(x0 + c * cellW - 6, y + 4, 12, 2);
        }
      }
    }
    ctx.font = '500 10px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(230, 225, 212, 0.4)';
    ctx.fillText('THE CHANGES', x0, H - 60 - (history.length - 1) * rowH - 18);
  }
}

let lastMs = 0;
function frame(ms) {
  lastMs = ms;
  now = ms / 1000;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
