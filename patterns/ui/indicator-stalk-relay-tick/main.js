/**
 * Indicator stalk relay tick. A self-running cockpit close-up drawn on canvas as a pure
 * function of a looping clock: the ivory stalk flicks up with a pivot click, the green
 * jewel lens blinks in relay rhythm while tick pulses ring the cluster and a small flasher
 * relay counts each tick, then the lever cancels itself and the cluster rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 4.6; // seconds of the whole loop (rest to rest, seamless)
const FLICK_AT = 0.55; // when the stalk flicks up
const FLICK_DUR = 0.18; // seconds the flick takes
const FLICK = 0.42; // radians the lever travels upward
const BLINK_T0 = 0.75; // first flash of the jewel lens
const PERIOD = 0.72; // relay period, seconds
const ON_DUTY = 0.44; // seconds the lens stays lit each period
const BLINK_END = 2.63; // end of the last lit phase
const CANCEL_AT = 3.05; // when the lever self-cancels
const CANCEL_DUR = 0.8; // seconds the cancel takes
const SPEED_FRAC = 62 / 180; // speedometer needle, fraction of sweep
const REV_FRAC = 2.6 / 8; // tachometer needle, fraction of sweep
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');

const NN = (v) => String(v).padStart(2, '0');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (p) => p * p * (3 - 2 * p);
const easeOutBack = (p) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

const TICKS = [];
for (let x = BLINK_T0; x < BLINK_END; x += PERIOD) {
  TICKS.push(x);
  if (x + ON_DUTY < BLINK_END) TICKS.push(x + ON_DUTY);
}
TICKS.push(CANCEL_AT);
const tickCount = (t) => TICKS.filter((x) => x <= t).length;
const lastTick = (t) => {
  let found = null;
  for (const x of TICKS) if (x <= t) found = x;
  return found;
};

let W = 1;
let H = 1;
let S = 1;
const G = {};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));

  G.bx = W * 0.42;
  G.bw = W * 0.54;
  G.by = H * 0.06;
  G.bh = H * 0.46;
  G.dialR = Math.min(G.bh * 0.37, G.bw * 0.19);
  G.dialY = G.by + G.bh * 0.42;
  G.dial1X = G.bx + G.bw * 0.24;
  G.dial2X = G.bx + G.bw * 0.76;
  G.lensX = G.bx + G.bw * 0.5;
  G.lensY = G.dialY;
  G.lensW = Math.min(G.dial2X - G.dial1X - G.dialR * 2 - 12 * S, 118 * S);
  G.lensH = G.bh * 0.32;
  G.px = W * 0.385;
  G.py = H * 0.82;
  G.len = H * 0.4;
}

// --- Cluster ----------------------------------------------------------------------------------

function binnacle(t, now) {
  // ambient dash glow behind the panel
  const amb = ctx.createRadialGradient(G.bx + G.bw / 2, G.by + G.bh / 2, 20, G.bx + G.bw / 2, G.by + G.bh / 2, G.bw * 0.75);
  amb.addColorStop(0, 'rgba(64, 110, 84, 0.14)');
  amb.addColorStop(1, 'rgba(64, 110, 84, 0)');
  ctx.fillStyle = amb;
  ctx.fillRect(G.bx - G.bw * 0.4, G.by - G.bh * 0.5, G.bw * 1.8, G.bh * 2);

  ctx.fillStyle = '#14181e';
  ctx.strokeStyle = '#2b313b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(G.bx, G.by, G.bw, G.bh, 18 * S);
  ctx.fill();
  ctx.stroke();

  const sheen = ctx.createLinearGradient(0, G.by, 0, G.by + G.bh * 0.4);
  sheen.addColorStop(0, 'rgba(255,255,255,0.055)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(G.bx + 2, G.by + 2, G.bw - 4, G.bh * 0.4, [16 * S, 16 * S, 0, 0]);
  ctx.fill();

  // bezel screws
  ctx.fillStyle = '#0c0f13';
  ctx.strokeStyle = '#39404b';
  ctx.lineWidth = 1;
  const screw = (x, y) => {
    ctx.beginPath();
    ctx.arc(x, y, 4.2 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 2.6 * S, y - 1.2 * S);
    ctx.lineTo(x + 2.6 * S, y + 1.2 * S);
    ctx.stroke();
  };
  screw(G.bx + 16 * S, G.by + 16 * S);
  screw(G.bx + G.bw - 16 * S, G.by + 16 * S);
  screw(G.bx + 16 * S, G.by + G.bh - 16 * S);
  screw(G.bx + G.bw - 16 * S, G.by + G.bh - 16 * S);
}

function dial(cx, cy, r, labels, frac, redFrom) {
  const a0 = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const face = ctx.createRadialGradient(cx, cy - r * 0.25, r * 0.1, cx, cy, r);
  face.addColorStop(0, '#1b2129');
  face.addColorStop(1, '#11151b');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#333a44';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (redFrom != null) {
    ctx.strokeStyle = '#b23a2e';
    ctx.lineWidth = 4 * S;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.87, a0 + sweep * redFrom, a0 + sweep);
    ctx.stroke();
  }

  const n = labels.length - 1;
  for (let k = 0; k <= n * 2; k++) {
    const a = a0 + (sweep * k) / (n * 2);
    const major = k % 2 === 0;
    ctx.strokeStyle = major ? '#c9ced6' : '#49525d';
    ctx.lineWidth = (major ? 2 : 1) * Math.max(0.8, S);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (major ? 0.8 : 0.85), cy + Math.sin(a) * r * (major ? 0.8 : 0.85));
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#aeb6c0';
      ctx.font = `500 ${Math.max(9, Math.round(11 * S))}px 'Inter Var'`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[k / 2], cx + Math.cos(a) * r * 0.63, cy + Math.sin(a) * r * 0.63);
    }
  }

  const na = a0 + sweep * frac;
  ctx.strokeStyle = '#e3b34c';
  ctx.lineWidth = 3 * Math.max(0.9, S);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.12, cy - Math.sin(na) * r * 0.12);
  ctx.lineTo(cx + Math.cos(na) * r * 0.78, cy + Math.sin(na) * r * 0.78);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#e3b34c';
  ctx.beginPath();
  ctx.arc(cx, cy, 6 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242b';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6 * S, 0, Math.PI * 2);
  ctx.fill();
}

function lens(now, lit) {
  const cx = G.lensX;
  const cy = G.lensY;
  const w = G.lensW;
  const h = G.lensH;

  const haloA = lit ? 0.2 + 0.05 * Math.sin(now * 0.02) : 0.04;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 90 * S);
  halo.addColorStop(0, `rgba(56, 227, 119, ${haloA})`);
  halo.addColorStop(1, 'rgba(56, 227, 119, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 90 * S, cy - 90 * S, 180 * S, 180 * S);

  ctx.fillStyle = '#0d1015';
  ctx.strokeStyle = '#2a3038';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 9 * S);
  ctx.fill();
  ctx.stroke();

  const w2 = w * 0.62;
  const h2 = h * 0.46;
  if (lit) {
    ctx.shadowColor = 'rgba(60, 232, 118, 0.85)';
    ctx.shadowBlur = 16 * S;
  }
  ctx.fillStyle = lit ? '#3ce876' : '#1e3d2b';
  ctx.beginPath();
  ctx.moveTo(cx - w2 * 0.5, cy - h2 * 0.18);
  ctx.lineTo(cx + w2 * 0.12, cy - h2 * 0.18);
  ctx.lineTo(cx + w2 * 0.12, cy - h2 * 0.42);
  ctx.lineTo(cx + w2 * 0.5, cy);
  ctx.lineTo(cx + w2 * 0.12, cy + h2 * 0.42);
  ctx.lineTo(cx + w2 * 0.12, cy + h2 * 0.18);
  ctx.lineTo(cx - w2 * 0.5, cy + h2 * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#5a636e';
  ctx.font = `600 ${Math.max(8, Math.round(9 * S))}px 'Inter Var'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T U R N', cx, cy + h / 2 + 15 * S);
}

function relayStrip(t, now) {
  const rw = G.bw * 0.3;
  const rh = 42 * S;
  const rx = G.bx + G.bw * 0.5 - rw / 2;
  const ry = G.by + G.bh - rh - 13 * S;
  const cy = ry + rh / 2;

  ctx.fillStyle = '#0f1216';
  ctx.strokeStyle = '#272d36';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 8 * S);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5f6975';
  ctx.font = `600 ${Math.max(8, Math.round(8.5 * S))}px 'Inter Var'`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FLASHER RELAY', rx + 12 * S, ry + 12 * S);

  const tc = tickCount(t);
  const lt = lastTick(t);
  const parity = tc % 2;
  const bounce = lt != null ? Math.exp(-((t - lt) * 7)) : 0;
  const target = parity === 1 ? -0.5 : 0.5;
  const armA = target * (1 - 0.4 * bounce);
  const ax = rx + rw * 0.38;
  ctx.strokeStyle = '#7d8894';
  ctx.lineWidth = 2.5 * Math.max(0.9, S);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax, cy + 6 * S);
  ctx.lineTo(ax + Math.cos(armA - Math.PI / 2) * 15 * S, cy + 6 * S + Math.sin(armA - Math.PI / 2) * 15 * S);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#39414c';
  ctx.beginPath();
  ctx.arc(ax, cy + 6 * S, 2.4 * S, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dfe5ec';
  ctx.font = `600 ${Math.max(10, Math.round(11.5 * S))}px 'Inter Var'`;
  ctx.textAlign = 'right';
  ctx.fillText(`TICK ${NN(tc)}`, rx + rw - 12 * S, cy + 5 * S);
}

function tickRings(t) {
  const lt = lastTick(t);
  if (lt == null) return;
  const age = t - lt;
  if (age >= 0.7) return;
  const a = (1 - age / 0.7) * 0.5;
  const r0 = 16 * S + age * 150 * S;
  ctx.strokeStyle = `rgba(56, 227, 119, ${a})`;
  ctx.lineWidth = 2.5 * Math.max(0.9, S);
  ctx.beginPath();
  ctx.arc(G.lensX, G.lensY, r0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(56, 227, 119, ${a * 0.4})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(G.lensX, G.lensY, r0 * 0.62, 0, Math.PI * 2);
  ctx.stroke();
}

// --- Stalk ------------------------------------------------------------------------------------

function leverAngle(t) {
  if (t < FLICK_AT) return 0;
  if (t < FLICK_AT + FLICK_DUR) return FLICK * easeOutBack((t - FLICK_AT) / FLICK_DUR);
  if (t < CANCEL_AT) return FLICK;
  if (t < CANCEL_AT + CANCEL_DUR) return FLICK * (1 - smooth((t - CANCEL_AT) / CANCEL_DUR));
  return 0;
}

function drawStalk(t) {
  // column shroud
  ctx.fillStyle = '#101418';
  ctx.strokeStyle = '#262c35';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(W * 0.34, H * 0.72, W * 0.16, H * 0.24, 20 * S);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.moveTo(W * 0.355, H * 0.745);
  ctx.lineTo(W * 0.49, H * 0.745);
  ctx.stroke();

  // column stub reaching toward the binnacle
  ctx.save();
  ctx.translate(G.px + 20 * S, G.py - 20 * S);
  ctx.rotate(-0.55);
  ctx.fillStyle = '#12161b';
  ctx.strokeStyle = '#272d36';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, -17 * S, 235 * S, 34 * S, 17 * S);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const a = -0.94 - leverAngle(t);

  // motion streaks while the lever travels
  const inFlick = t >= FLICK_AT && t < FLICK_AT + FLICK_DUR + 0.15;
  const inCancel = t >= CANCEL_AT && t < CANCEL_AT + CANCEL_DUR + 0.15;
  if (inFlick || inCancel) {
    const p = inFlick ? (t - FLICK_AT) / (FLICK_DUR + 0.15) : (t - CANCEL_AT) / (CANCEL_DUR + 0.15);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = `rgba(236, 230, 214, ${(1 - p) * 0.32})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(G.px, G.py, G.len * (0.8 + 0.07 * k), a + 0.28 * (1 - p), a + 0.02 * (1 - p));
      ctx.stroke();
    }
  }

  // click flash at the pivot
  if (t >= FLICK_AT && t < FLICK_AT + 0.3) {
    const p = (t - FLICK_AT) / 0.3;
    ctx.strokeStyle = `rgba(242, 212, 137, ${(1 - p) * 0.85})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) {
      const fa = -0.4 - (k / 7) * Math.PI * 1.2;
      ctx.beginPath();
      ctx.moveTo(G.px + Math.cos(fa) * 8 * S, G.py + Math.sin(fa) * 8 * S);
      ctx.lineTo(G.px + Math.cos(fa) * (8 + 16 * p) * S, G.py + Math.sin(fa) * (8 + 16 * p) * S);
      ctx.stroke();
    }
  }

  // the lever itself
  ctx.save();
  ctx.translate(G.px, G.py);
  ctx.rotate(a);
  const rod = ctx.createLinearGradient(0, -12 * S, 0, 12 * S);
  rod.addColorStop(0, '#f2ecdc');
  rod.addColorStop(0.45, '#e6dfca');
  rod.addColorStop(1, '#bdb394');
  ctx.fillStyle = rod;
  ctx.beginPath();
  ctx.roundRect(14 * S, -12 * S, G.len - 14 * S, 24 * S, 12 * S);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,82,60,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(32 * S, -6 * S);
  ctx.lineTo(G.len - 40 * S, -6 * S);
  ctx.stroke();

  // ergonomic head with finger ridges
  const head = ctx.createLinearGradient(0, -15 * S, 0, 15 * S);
  head.addColorStop(0, '#f4efe1');
  head.addColorStop(1, '#c4ba9d');
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.roundRect(G.len - 26 * S, -15 * S, 66 * S, 30 * S, 13 * S);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,82,60,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,82,60,0.4)';
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.moveTo(G.len + (6 + k * 14) * S, -11 * S);
    ctx.lineTo(G.len + (6 + k * 14) * S, 11 * S);
    ctx.stroke();
  }
  ctx.restore();

  // pivot hub
  ctx.fillStyle = '#14181e';
  ctx.strokeStyle = '#2b313b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(G.px, G.py, 15 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// --- Frame ------------------------------------------------------------------------------------

let lastRO = '';

function render(t, now) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(0, 0, W, H);

  const lit = t >= BLINK_T0 && t < BLINK_END && (t - BLINK_T0) % PERIOD < ON_DUTY;
  const quiver = (seed) => Math.sin(now * 0.011 + seed) * 0.004;

  binnacle(t, now);
  dial(G.dial1X, G.dialY, G.dialR, ['0', '20', '40', '60', '80', '100', '120', '140', '160', '180'], SPEED_FRAC + quiver(1), null);
  dial(G.dial2X, G.dialY, G.dialR, ['0', '1', '2', '3', '4', '5', '6', '7', '8'], REV_FRAC + quiver(2), 0.8125);
  relayStrip(t, now);
  tickRings(t);
  lens(now, lit);
  drawStalk(t);

  const tc = tickCount(t);
  let state;
  if (t < FLICK_AT) state = 'SIGNAL OFF';
  else if (t < CANCEL_AT) state = 'SIGNAL ON';
  else if (t < CANCEL_AT + CANCEL_DUR) state = 'CANCELLING';
  else state = 'SIGNAL OFF';
  const ro = `${state} · TICK ${NN(tc)} · 0.72 S`;
  if (ro !== lastRO) {
    readout.textContent = ro;
    lastRO = ro;
  }
}

function frame(now) {
  const t = ((now - (t0 ?? now)) / 1000) % LOOP;
  render(t0 === null ? 0 : t, now);
  requestAnimationFrame(frame);
}

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

new ResizeObserver(layout).observe(hero);
layout();
render(0, performance.now());
requestAnimationFrame(frame);
