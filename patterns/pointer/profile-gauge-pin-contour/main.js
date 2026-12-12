/**
 * Contour gauge of spring pins.
 *
 * A comb of independent steel pins hangs from a machined bar. Pressed against a silhouette,
 * a wave runs through the pins until every tip rests on the shape's surface - the profile is
 * captured. The gauge then lifts, carries the contour to the plinth and stamps it, stacking
 * impressions into a totem. Every position is a pure function of the clock, so the sequence
 * plays the same at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PIN_COUNT = 64;      // spring pins in the comb
const GAUGE_W = 420;       // width of the bar, px at 720p
const BAR_H = 30;          // height of the bar
const PIN_W = 6;           // thickness of a pin
const COMB_LEN = 132;      // resting length of a pin
const GLIDE = 0.3;         // seconds to glide onto the silhouette
const WAVE = 0.09;         // seconds for the conforming wave to cross the comb
const SETTLE = 0.22;       // seconds one pin takes to settle after the wave arrives
const WOBBLE_FREQ = 14;    // rad/s of a pin's overshoot as it seats
const WOBBLE_DECAY = 6.5;  // 1/s decay of the overshoot
const HOLD = 0.08;         // seconds the pressed profile holds before the lift
const FLIGHT = 0.32;       // seconds of the lift to the plinth
const STAMP_DRAW = 0.16;   // seconds an impression takes to appear
const STAMP_H = 88;        // height of one impression row
const GLEAM_SPEED = 0.8;   // rad/s of the gleam sweeping the pressed steel
// ----------------------------------------------------------------------------------------------

const SETTLE_END = GLIDE + WAVE + SETTLE;
const LIFT_AT = SETTLE_END + HOLD;
const STAMP_AT = LIFT_AT + FLIGHT + 0.02;
const DONE_AT = STAMP_AT + STAMP_DRAW;

const SHAPES = [
  { name: 'BOTTLE', draw: drawBottle },
  { name: 'ARCH', draw: drawArch },
  { name: 'LETTER R', draw: drawGlyph },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const pressEl = document.querySelector('[data-press]');

const state = {
  mode: 'idle',   // 'idle' | 'run'
  clock: 0,
  t0: 0,
  slot: 0,
  next: 0,
  total: 0,
  from: null,
  park: null,
  held: null,
  lens: new Float32Array(PIN_COUNT),
  stamps: [],
  active: -1,
  lastStatus: '',
};

const view = {};
const TMP = new Float32Array(PIN_COUNT);
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let sky = null;
let off = null;

const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOut = (u) => 1 - Math.pow(1 - u, 3);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = clamp(Math.min(w / 1280, h / 720), 0.72, 1.3);
  view.w = w;
  view.h = h;
  view.u = u;
  view.board = { x: w * 0.7, y: h * 0.1, w: w * 0.265, h: h * 0.8 };
  view.slotH = view.board.h / 3;
  view.floor = h * 0.88;
  view.shelf = { x: w * 0.27, w: w * 0.28, cx: w * 0.41 };
  view.rest = { x: w * 0.52, y: h * 0.34 };
  view.gaugeW = GAUGE_W * u;
  view.barH = BAR_H * u;
  view.pinW = PIN_W * u;
  view.comb = COMB_LEN * u;
  view.stampH = STAMP_H * u;
  view.bg = ctx.createLinearGradient(0, 0, 0, h);
  view.bg.addColorStop(0, '#141820');
  view.bg.addColorStop(1, '#0e1116');
  if (!state.park) state.park = { x: view.rest.x, y: view.rest.y };
  if (state.active >= 0) buildSkyline(state.active);
}

// --- silhouettes ------------------------------------------------------------------------------

function drawBottle(o, x, y, w, h) {
  const bw = w * 0.62;
  const cx = x + w / 2;
  const base = y + h * 0.88;
  const top = y + h * 0.1;
  const bh = base - top;
  o.beginPath();
  o.moveTo(cx - bw * 0.3, base);
  o.quadraticCurveTo(cx - bw * 0.52, base - bh * 0.1, cx - bw * 0.4, base - bh * 0.22);
  o.lineTo(cx - bw * 0.4, base - bh * 0.52);
  o.quadraticCurveTo(cx - bw * 0.4, base - bh * 0.66, cx - bw * 0.16, base - bh * 0.74);
  o.lineTo(cx - bw * 0.13, top + bh * 0.12);
  o.lineTo(cx - bw * 0.26, top + bh * 0.08);
  o.lineTo(cx - bw * 0.26, top);
  o.lineTo(cx + bw * 0.26, top);
  o.lineTo(cx + bw * 0.26, top + bh * 0.08);
  o.lineTo(cx + bw * 0.13, top + bh * 0.12);
  o.lineTo(cx + bw * 0.16, base - bh * 0.74);
  o.quadraticCurveTo(cx + bw * 0.4, base - bh * 0.66, cx + bw * 0.4, base - bh * 0.52);
  o.lineTo(cx + bw * 0.4, base - bh * 0.22);
  o.quadraticCurveTo(cx + bw * 0.52, base - bh * 0.1, cx + bw * 0.3, base);
  o.closePath();
  o.fill();
}

function drawArch(o, x, y, w, h) {
  const aw = w * 0.72;
  const cx = x + w / 2;
  const base = y + h * 0.86;
  const springY = base - aw * 0.42;
  o.beginPath();
  o.moveTo(cx - aw / 2, base);
  o.lineTo(cx - aw / 2, springY);
  o.arc(cx, springY, aw / 2, Math.PI, 0);
  o.lineTo(cx + aw / 2, base);
  o.closePath();
  o.fill();
}

function drawGlyph(o, x, y, w, h) {
  o.font = `900 ${Math.round(h * 0.72)}px "Mona Sans Var", sans-serif`;
  o.textAlign = 'center';
  o.textBaseline = 'alphabetic';
  o.fillText('R', x + w / 2, y + h * 0.8);
}

// The skyline is sampled once per silhouette: the topmost filled pixel of each column.
function buildSkyline(slot) {
  const b = view.board;
  const bw = Math.max(2, Math.round(b.w));
  const bh = Math.max(2, Math.round(b.h));
  if (!off || off.width !== bw || off.height !== bh) {
    off = document.createElement('canvas');
    off.width = bw;
    off.height = bh;
  }
  const o = off.getContext('2d');
  o.clearRect(0, 0, bw, bh);
  o.fillStyle = '#fff';
  SHAPES[slot].draw(o, 0, 0, bw, bh);
  const img = o.getImageData(0, 0, bw, bh).data;
  sky = new Float32Array(bw);
  for (let x = 0; x < bw; x++) {
    sky[x] = bh;
    for (let y = 0; y < bh; y++) {
      if (img[(y * bw + x) * 4 + 3] > 60) {
        sky[x] = y;
        break;
      }
    }
  }
  state.active = slot;
}

function surfaceAt(x) {
  if (!sky) return view.board.y + view.board.h;
  const i = clamp(Math.round(x - view.board.x), 0, sky.length - 1);
  return view.board.y + sky[i];
}

// --- geometry ---------------------------------------------------------------------------------

function pressPos(slot) {
  return { x: view.board.x + view.board.w / 2, y: view.board.y + slot * view.slotH + 26 * view.u };
}

function rowFloor(k) {
  return view.floor - k * view.stampH;
}

function shelfPos(k) {
  return { x: view.shelf.cx, y: rowFloor(k) - view.stampH - view.barH + 6 * view.u };
}

function targetLens(slot, out) {
  const pp = pressPos(slot);
  const barBottom = pp.y + view.barH;
  const floor = view.board.y + view.board.h;
  for (let i = 0; i < PIN_COUNT; i++) {
    const px = pp.x - view.gaugeW / 2 + ((i + 0.5) * view.gaugeW) / PIN_COUNT;
    const surface = Math.min(surfaceAt(px), floor);
    out[i] = clamp(surface - barBottom, 16 * view.u, 620 * view.u);
  }
}

function quad(a, b, u) {
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - 70 * view.u;
  const iu = 1 - u;
  return {
    x: iu * iu * a.x + 2 * u * iu * cx + u * u * b.x,
    y: iu * iu * a.y + 2 * u * iu * cy + u * u * b.y,
  };
}

function gaugePos(e) {
  if (state.mode !== 'run') return state.park;
  const pp = pressPos(state.slot);
  if (e < GLIDE) return quad(state.from, pp, easeInOut(e / GLIDE));
  if (e < LIFT_AT) return pp;
  const sp = shelfPos(state.stamps.length);
  return quad(pp, sp, easeInOut(clamp((e - LIFT_AT) / FLIGHT, 0, 1)));
}

function computePins(e) {
  const lens = state.lens;
  if (state.mode !== 'run') {
    for (let i = 0; i < PIN_COUNT; i++) lens[i] = state.held ? state.held[i] : view.comb;
    return;
  }
  targetLens(state.slot, TMP);
  const fly = easeInOut(clamp((e - LIFT_AT) / FLIGHT, 0, 1));
  for (let i = 0; i < PIN_COUNT; i++) {
    const target = TMP[i];
    const ai = GLIDE + (i / (PIN_COUNT - 1)) * WAVE;
    const u = clamp((e - ai) / SETTLE, 0, 1);
    let len = view.comb;
    if (u >= 1) len = target;
    else if (u > 0) len = target + (view.comb - target) * Math.exp(-WOBBLE_DECAY * u) * Math.cos(WOBBLE_FREQ * u);
    const r = clamp(e / 0.14, 0, 1);
    if (r < 1) {
      const prev = state.held ? state.held[i] : view.comb;
      len = prev + (view.comb - prev) * easeOut(r);
    }
    const shelfLen = 26 * view.u + target * view.sscaleRow;
    lens[i] = len * (1 - fly) + shelfLen * fly;
  }
}

function finishRun() {
  targetLens(state.slot, TMP);
  let maxT = 1;
  for (let i = 0; i < PIN_COUNT; i++) maxT = Math.max(maxT, TMP[i]);
  const sscale = (view.stampH * 0.85) / maxT;
  const imprint = new Float32Array(PIN_COUNT);
  const held = new Float32Array(PIN_COUNT);
  for (let i = 0; i < PIN_COUNT; i++) {
    imprint[i] = TMP[i];
    held[i] = 26 * view.u + TMP[i] * sscale;
  }
  if (state.stamps.length >= 3) state.stamps.shift();
  state.stamps.push({ lens: imprint, name: SHAPES[state.slot].name, sscale });
  state.held = held;
  state.park = shelfPos(state.stamps.length - 1);
  state.total += 1;
  state.mode = 'idle';
}

function press() {
  if (state.mode === 'run') return;
  state.from = { x: state.park.x, y: state.park.y };
  state.slot = state.next % SHAPES.length;
  state.next += 1;
  buildSkyline(state.slot);
  targetLens(state.slot, TMP);
  let maxT = 1;
  for (let i = 0; i < PIN_COUNT; i++) maxT = Math.max(maxT, TMP[i]);
  view.sscaleRow = (view.stampH * 0.85) / maxT;
  state.t0 = state.clock;
  state.mode = 'run';
}

// --- drawing ----------------------------------------------------------------------------------

function drawBoard() {
  const b = view.board;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14 * view.u);
  ctx.fillStyle = '#171b23';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const active = state.mode === 'run' ? state.slot : state.next - 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let s = 0; s < 3; s++) {
    const sy = b.y + s * view.slotH;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.strokeRect(b.x + 14 * view.u, sy + 10 * view.u, b.w - 28 * view.u, view.slotH - 20 * view.u);
    ctx.fillStyle = 'rgba(233,238,246,0.35)';
    ctx.font = `500 ${Math.round(10 * view.u)}px "Inter Var", sans-serif`;
    ctx.fillText(`0${s + 1}`, b.x + 20 * view.u, sy + 30 * view.u);
    if (s === active) {
      const g = ctx.createRadialGradient(b.x + b.w / 2, sy + view.slotH / 2, 8, b.x + b.w / 2, sy + view.slotH / 2, view.slotH);
      g.addColorStop(0, 'rgba(255,179,92,0.15)');
      g.addColorStop(1, 'rgba(255,179,92,0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x, sy, b.w, view.slotH);
      ctx.shadowColor = 'rgba(255,170,80,0.7)';
      ctx.shadowBlur = 26 * view.u;
      ctx.fillStyle = '#ffb35c';
    } else {
      ctx.fillStyle = '#39414e';
    }
    SHAPES[s].draw(ctx, b.x + 14 * view.u, sy + 12 * view.u, b.w - 28 * view.u, view.slotH - 24 * view.u);
    ctx.shadowBlur = 0;
  }
}

function drawPlinth() {
  const s = view.shelf;
  for (let k = 0; k < 3; k++) {
    const top = rowFloor(k) - view.stampH;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.strokeRect(s.x + 6 * view.u, top, s.w - 12 * view.u, view.stampH);
  }
  const g = ctx.createLinearGradient(0, view.floor, 0, view.floor + 58 * view.u);
  g.addColorStop(0, '#2a313d');
  g.addColorStop(0.14, '#39414e');
  g.addColorStop(1, '#161a21');
  ctx.beginPath();
  ctx.roundRect(s.x, view.floor, s.w, 58 * view.u, 6 * view.u);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(233,238,246,0.4)';
  ctx.font = `500 ${Math.round(10 * view.u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('IMPRESSIONS', s.x + 16 * view.u, view.floor + 36 * view.u);

  const stampW = view.gaugeW * 0.86;
  for (let k = 0; k < state.stamps.length; k++) {
    const st = state.stamps[k];
    const rf = rowFloor(k) - 4 * view.u;
    const x0 = s.cx - stampW / 2;
    const e = state.mode === 'run' ? state.clock - state.t0 : DONE_AT;
    const q = k === state.stamps.length - 1 && state.mode === 'run' && e > STAMP_AT
      ? clamp((e - STAMP_AT) / STAMP_DRAW, 0, 1)
      : 1;
    if (q < 1) {
      ctx.fillStyle = `rgba(255,190,110,${(1 - q) * 0.2})`;
      ctx.fillRect(s.x + 6 * view.u, rf - view.stampH, s.w - 12 * view.u, view.stampH);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 6, rf - view.stampH - 6, (stampW + 12) * q, view.stampH + 12);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < PIN_COUNT; i++) {
      const px = x0 + (i / (PIN_COUNT - 1)) * stampW;
      const py = rf - st.lens[i] * st.sscale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#ffc27a';
    ctx.lineWidth = 2.5 * view.u;
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,170,80,0.55)';
    ctx.shadowBlur = 10 * view.u;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, rf);
    ctx.lineTo(x0, rf - st.lens[0] * st.sscale);
    ctx.moveTo(x0 + stampW, rf);
    ctx.lineTo(x0 + stampW, rf - st.lens[PIN_COUNT - 1] * st.sscale);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

function drawGauge(t) {
  const e = state.mode === 'run' ? state.clock - state.t0 : DONE_AT;
  const g = gaugePos(e);
  computePins(state.mode === 'run' ? e : DONE_AT);
  const half = view.gaugeW / 2;
  const barTop = g.y;
  const barBottom = g.y + view.barH;
  const sheen = g.x + Math.sin(t * GLEAM_SPEED) * half * 0.62;
  for (let i = 0; i < PIN_COUNT; i++) {
    const x = g.x - half + ((i + 0.5) * view.gaugeW) / PIN_COUNT;
    const len = state.lens[i];
    ctx.fillStyle = '#8f99a7';
    ctx.beginPath();
    ctx.roundRect(x - view.pinW / 2, barBottom, view.pinW, len, view.pinW / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - view.pinW / 2 + 1, barBottom + 2, 1.4, len - 4);
    ctx.fillStyle = 'rgba(10,14,20,0.45)';
    ctx.fillRect(x + view.pinW / 2 - 2, barBottom + 2, 1.6, len - 4);
    const glint = Math.max(0, 1 - Math.abs(x - sheen) / 64) * 0.7;
    if (glint > 0.02) {
      ctx.globalAlpha = glint;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(x - view.pinW / 2, barBottom, view.pinW, len, view.pinW / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  const barGrad = ctx.createLinearGradient(0, barTop, 0, barBottom);
  barGrad.addColorStop(0, '#4d5766');
  barGrad.addColorStop(0.18, '#39424f');
  barGrad.addColorStop(1, '#1d232d');
  ctx.beginPath();
  ctx.roundRect(g.x - half, barTop, view.gaugeW, view.barH, 8 * view.u);
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(g.x - half + 6 * view.u, barTop + 2, view.gaugeW - 12 * view.u, 1.5);
  ctx.fillStyle = '#5d6878';
  ctx.fillRect(g.x - half, barTop, 10 * view.u, view.barH);
  ctx.fillRect(g.x + half - 10 * view.u, barTop, 10 * view.u, view.barH);
  ctx.fillStyle = '#141920';
  for (const f of [-1, -0.45, 0.45, 1]) {
    ctx.beginPath();
    ctx.arc(g.x + f * (half - 26 * view.u), barTop + view.barH / 2, 3.2 * view.u, 0, Math.PI * 2);
    ctx.fill();
  }
  const sa = Math.max(0, 1 - Math.abs(g.x - sheen) / (half * 0.9)) * 0.1;
  if (sa > 0.01) {
    ctx.globalAlpha = sa;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(g.x - half, barTop, view.gaugeW, view.barH, 8 * view.u);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function setStatus() {
  let s;
  if (state.mode === 'run') {
    const e = state.clock - state.t0;
    const name = SHAPES[state.slot].name;
    if (e < SETTLE_END) s = `PRESSING · ${name}`;
    else if (e < LIFT_AT) s = `PROFILE HELD · ${name}`;
    else if (e < STAMP_AT) s = 'LIFTING · CARRYING THE PROFILE';
    else s = 'STAMPING THE PLINTH';
  } else if (state.stamps.length) {
    s = `IMPRESSION 0${state.total} · ${state.stamps[state.stamps.length - 1].name} SET`;
  } else {
    s = 'COMB AT REST · AWAITING PRESS';
  }
  if (s !== state.lastStatus) {
    statusEl.textContent = s;
    state.lastStatus = s;
  }
}

function draw(t) {
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = view.bg;
  ctx.fillRect(0, 0, view.w, view.h);
  if (state.mode === 'run' && state.clock - state.t0 >= DONE_AT) finishRun();
  setStatus();
  drawBoard();
  drawPlinth();
  drawGauge(t);
}

function frame(nowMs) {
  const t = nowMs / 1000; // the one clock: milliseconds in, seconds out
  state.clock = t;
  draw(t);
  requestAnimationFrame(frame);
}

pressEl.addEventListener('click', press);
window.addEventListener('resize', layout);
document.fonts.load('900 200px "Mona Sans Var"').then(() => {
  if (state.active >= 0) buildSkyline(state.active);
});
layout();
requestAnimationFrame(frame);
