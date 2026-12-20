/**
 * Retractable city bollard, drawn on canvas as a pure function of a loop clock.
 * An amber halo pulses around the flush road plate, the mast telescopes up section by
 * section and locks green, a taxi brakes to a stop at the line, then the mast lowers and
 * the taxi moves on. The mm readout is derived from the same height that is drawn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.0;        // seconds in one full cycle
const RISE_T = 2.2;       // the mast starts rising
const RISE_END = 4.6;     // the mast reaches full height and locks
const LOWER_T = 8.2;      // the mast starts lowering
const LOWER_END = 9.6;    // back flush, warning resumes
const TAXI_IN_T = 2.2;    // the taxi enters from the right
const TAXI_STOP_T = 4.4;  // the taxi stops at the line
const DEPART_T = 8.0;     // the taxi moves on
const MAST_H = 400;       // design px of the fully risen mast
const MM_SCALE = 2.3;     // design px to mm, so a full mast reads 0920 mm
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 900;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const card = document.querySelector('.card');
const chipEls = {
  warn: document.querySelector('[data-chip="warn"]'),
  rise: document.querySelector('[data-chip="rise"]'),
  lock: document.querySelector('[data-chip="lock"]'),
};
const mmEl = document.querySelector('[data-mm]');
const cirEl = document.querySelector('[data-cir]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let ox = 0;
let oy = 0;
let s = 1;
let chipKey = null;
let mmText = '';
let cirText = '';

// Scene geometry in a 900x700 design space.
const HORIZON = 420;
const GY = 560;            // bollard baseline
const TAXI_GY = 545;       // taxi lane, one step up the road
const BX = 150;            // bollard centre
const STOP_NOSE = 320;     // where the taxi nose halts
const TAXI_FROM = 920;
const TAXI_GONE = 980;
const TAXI_LEN = 420;

const BUILDINGS = [
  [0, 130, 150], [140, 100, 210], [250, 120, 160], [380, 105, 240],
  [495, 135, 175], [640, 110, 205], [760, 95, 150], [845, 80, 185],
];
const WINDOWS = [
  [30, 320, 0.8], [54, 320, 0.5], [30, 348, 0.65],
  [160, 272, 0.85], [184, 272, 0.5], [160, 300, 0.6], [206, 344, 0.45],
  [286, 312, 0.7], [312, 312, 0.5], [286, 340, 0.6],
  [406, 232, 0.85], [432, 232, 0.55], [406, 262, 0.6], [454, 262, 0.4], [432, 320, 0.5],
  [522, 300, 0.7], [548, 300, 0.45], [522, 328, 0.6],
  [666, 268, 0.8], [692, 268, 0.5], [666, 296, 0.6],
  [786, 318, 0.55], [810, 318, 0.45],
  [882, 288, 0.5],
];

// The copy card is fixed CSS (4.5vw left, 442px wide; a compact band under 700px), so the
// scene offset is derived from the viewport size itself and refreshed every frame.
function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  const pw = Math.round(W * DPR);
  const ph = Math.round(H * DPR);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (W < 700) {
    oy = 172;
    s = Math.max(0.16, Math.min((W - 16) / DESIGN_W, (H - oy - 10) / 700));
    ox = Math.max(8, (W - DESIGN_W * s) / 2);
  } else {
    ox = Math.min(W * 0.045 + 484, W * 0.62);
    oy = 12;
    s = Math.max(0.2, Math.min(1.12, (W - ox - 14) / DESIGN_W, (H - 24) / 700));
  }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (p) => {
  const c = clamp(p, 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
};

function mastH(t) {
  if (t < RISE_T) return 0;
  if (t < RISE_END) return MAST_H * easeInOut((t - RISE_T) / (RISE_END - RISE_T));
  if (t < LOWER_T) return MAST_H;
  if (t < LOWER_END) return MAST_H * (1 - easeInOut((t - LOWER_T) / (LOWER_END - LOWER_T)));
  return 0;
}

function taxiL(t) {
  if (t < TAXI_IN_T || t >= LOWER_END + 0.2) return null;
  if (t < TAXI_STOP_T) {
    const p = (t - TAXI_IN_T) / (TAXI_STOP_T - TAXI_IN_T);
    return TAXI_FROM + (STOP_NOSE - TAXI_FROM) * (1 - Math.pow(1 - p, 2.2));
  }
  if (t < DEPART_T) return STOP_NOSE;
  const p = clamp((t - DEPART_T) / 1.4, 0, 1);
  return STOP_NOSE + (TAXI_GONE - STOP_NOSE) * p * p;
}

function stage(t) {
  if (t < RISE_T || t >= LOWER_END) return 'warn';
  if (t < RISE_END) return 'rise';
  if (t < LOWER_T) return 'lock';
  return 'warn';
}

function blob(x, y, r, rgb, alpha) {
  if (alpha <= 0.004) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSection(cx, top, wdt, hgt) {
  const g = ctx.createLinearGradient(cx - wdt / 2, 0, cx + wdt / 2, 0);
  g.addColorStop(0, '#78848f');
  g.addColorStop(0.28, '#4a545f');
  g.addColorStop(0.55, '#39424c');
  g.addColorStop(1, '#2a323b');
  ctx.fillStyle = g;
  ctx.fillRect(cx - wdt / 2, top, wdt, hgt);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(cx - wdt * 0.16, top + 2, 3, Math.max(0, hgt - 4));
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - wdt / 2, top);
  ctx.lineTo(cx + wdt / 2, top);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - wdt / 2, top + 2);
  ctx.lineTo(cx + wdt / 2, top + 2);
  ctx.stroke();
}

function drawBollard(t, h, st) {
  const pulse = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.1);
  const haloFade = t < RISE_T ? 1 : clamp(1 - (t - RISE_T) / 0.4, 0, 1);
  const locked = h >= MAST_H - 1 && t < LOWER_T;

  // canister rim in the road
  ctx.fillStyle = '#141920';
  ctx.beginPath();
  ctx.ellipse(BX, GY, 50, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,100,115,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(BX, GY, 62, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (h <= 0) {
    // flush road disc
    const dg = ctx.createLinearGradient(0, GY - 12, 0, GY + 12);
    dg.addColorStop(0, '#4a5462');
    dg.addColorStop(1, '#333b46');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(BX, GY, 54, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#59637a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(BX, GY, 30, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(BX - 54, GY);
    ctx.lineTo(BX + 54, GY);
    ctx.stroke();
  } else {
    // telescoping mast: thin core on top, then mid tube, then sleeve at the road
    const core = Math.min(h, 130);
    const mid = clamp(h - 130, 0, 135);
    const sleeve = clamp(h - 265, 0, 135);
    let top = GY;
    const segs = [[sleeve, 48], [mid, 36], [core, 26]];
    let coreTop = 0;
    for (const [hgt, wdt] of segs) {
      if (hgt <= 0) continue;
      drawSection(BX, top - hgt, wdt, hgt);
      top -= hgt;
      if (wdt === 26) coreTop = top;
    }
    // reflective bands on the core
    ctx.fillStyle = 'rgba(238,242,246,0.8)';
    ctx.fillRect(BX - 11, coreTop + 16, 22, 7);
    ctx.fillRect(BX - 11, coreTop + 38, 22, 7);
    // cap with LED strip
    const cg = ctx.createLinearGradient(0, top - 15, 0, top);
    cg.addColorStop(0, '#98a3af');
    cg.addColorStop(1, '#5a6470');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.roundRect(BX - 28, top - 15, 56, 15, 4);
    ctx.fill();
    let ledRGB = '255,180,84';
    let ledA = Math.sin(t * 9) > 0 ? 0.9 : 0.25;
    if (locked) {
      ledRGB = '70,215,140';
      ledA = 0.95;
    }
    blob(BX, top - 8, 34, ledRGB, ledA * 0.5);
    ctx.fillStyle = `rgba(${ledRGB},${ledA})`;
    ctx.beginPath();
    ctx.roundRect(BX - 13, top - 10, 26, 5, 2.5);
    ctx.fill();
    // lock flash ring
    if (t >= RISE_END && t < RISE_END + 0.45) {
      const p = (t - RISE_END) / 0.45;
      ctx.strokeStyle = `rgba(140,240,180,${0.8 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(BX, top - 8, 10 + 80 * p, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // amber warning halo around the plate
  if (haloFade > 0) {
    ctx.save();
    ctx.translate(BX, GY);
    ctx.scale(1, 0.28);
    const a = 0.5 * pulse * haloFade;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 180);
    g.addColorStop(0, `rgba(255,164,64,${a})`);
    g.addColorStop(1, 'rgba(255,164,64,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = `rgba(255,180,84,${(0.35 + 0.35 * pulse) * haloFade})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(BX, GY, 95, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTaxi(L, t, braking, stopped) {
  // ground shadow and wet reflection
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(L + 210, TAXI_GY + 14, 215, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const refl = ctx.createLinearGradient(0, TAXI_GY, 0, TAXI_GY + 60);
  refl.addColorStop(0, 'rgba(238,176,60,0.10)');
  refl.addColorStop(1, 'rgba(238,176,60,0)');
  ctx.fillStyle = refl;
  ctx.fillRect(L + 50, TAXI_GY, 320, 60);

  const body = ctx.createLinearGradient(0, TAXI_GY - 120, 0, TAXI_GY);
  body.addColorStop(0, '#f0b23e');
  body.addColorStop(1, '#cf922a');
  ctx.beginPath();
  ctx.moveTo(L + 10, TAXI_GY - 12);
  ctx.lineTo(L + 2, TAXI_GY - 34);
  ctx.quadraticCurveTo(L + 2, TAXI_GY - 52, L + 18, TAXI_GY - 56);
  ctx.lineTo(L + 64, TAXI_GY - 60);
  ctx.quadraticCurveTo(L + 108, TAXI_GY - 98, L + 152, TAXI_GY - 104);
  ctx.lineTo(L + 292, TAXI_GY - 104);
  ctx.quadraticCurveTo(L + 330, TAXI_GY - 100, L + 348, TAXI_GY - 62);
  ctx.lineTo(L + 400, TAXI_GY - 56);
  ctx.quadraticCurveTo(L + 418, TAXI_GY - 52, L + 418, TAXI_GY - 32);
  ctx.lineTo(L + 414, TAXI_GY - 12);
  ctx.lineTo(L + 380, TAXI_GY - 12);
  ctx.arc(L + 342, TAXI_GY - 12, 38, 0, Math.PI, true);
  ctx.lineTo(L + 116, TAXI_GY - 12);
  ctx.arc(L + 78, TAXI_GY - 12, 38, 0, Math.PI, true);
  ctx.lineTo(L + 10, TAXI_GY - 12);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // roof sign
  ctx.fillStyle = '#f7f3e8';
  ctx.beginPath();
  ctx.roundRect(L + 168, TAXI_GY - 130, 88, 24, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  ctx.fillStyle = '#1e2228';
  ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', L + 212, TAXI_GY - 117);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // glass band with a pillar
  ctx.fillStyle = '#1d242e';
  ctx.beginPath();
  ctx.moveTo(L + 124, TAXI_GY - 98);
  ctx.lineTo(L + 288, TAXI_GY - 100);
  ctx.lineTo(L + 322, TAXI_GY - 64);
  ctx.lineTo(L + 116, TAXI_GY - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e0a232';
  ctx.fillRect(L + 210, TAXI_GY - 100, 8, 36);

  // checker band
  ctx.fillStyle = 'rgba(28,32,38,0.82)';
  for (let i = 0; i < 26; i++) {
    if (i % 2 === 0) ctx.fillRect(L + 30 + i * 14, TAXI_GY - 48, 14, 12);
  }

  // lights
  blob(L + 8, TAXI_GY - 44, 26, '255,227,160', 0.3);
  dot(L + 8, TAXI_GY - 44, 5, 'rgba(255,227,160,0.9)');
  ctx.fillStyle = braking ? 'rgba(230,57,47,0.95)' : 'rgba(230,57,47,0.3)';
  ctx.fillRect(L + 416, TAXI_GY - 54, 7, 12);
  if (braking) blob(L + 420, TAXI_GY - 48, 26, '230,57,47', 0.4);

  // wheels
  for (const wx of [L + 78, L + 342]) {
    dot(wx, TAXI_GY - 15, 30, '#12151b');
    ctx.strokeStyle = '#2a323c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, TAXI_GY - 15, 30, 0, Math.PI * 2);
    ctx.stroke();
    dot(wx, TAXI_GY - 15, 15, '#46505d');
    dot(wx, TAXI_GY - 15, 5, '#6b7683');
  }

  // idle exhaust puffs once stopped
  if (stopped) {
    for (let k = 0; k < 3; k++) {
      const age = ((t * 0.9 + k * 0.37) % 1 + 1) % 1;
      ctx.fillStyle = `rgba(185,194,204,${0.16 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(L + 418 + age * 30, TAXI_GY - 16 - age * 34, 4 + age * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function dot(x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function draw(t) {
  const st = stage(t);
  const h = mastH(t);
  const L = taxiL(t);
  const pulse = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.1);

  // the scene lives in a 900x700 design space, scaled to fit right of the copy card
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // dusk sky
  const sky = ctx.createLinearGradient(0, -80, 0, HORIZON);
  sky.addColorStop(0, '#313c49');
  sky.addColorStop(1, '#4d5a68');
  ctx.fillStyle = sky;
  ctx.fillRect(-4000, -4000, 9000, HORIZON + 4000);
  ctx.fillStyle = 'rgba(70,82,98,0.5)';
  for (const [cxx, cyy, cw, ch] of [[120, 84, 230, 24], [470, 120, 250, 20], [690, 66, 190, 18]]) {
    ctx.beginPath();
    ctx.roundRect(cxx, cyy, cw, ch, 12);
    ctx.fill();
  }

  // building silhouettes and lit windows
  ctx.fillStyle = '#232a35';
  for (const [bxx, bw, bh] of BUILDINGS) {
    ctx.fillRect(bxx, HORIZON - bh, bw, bh);
  }
  for (const [wxx, wyy, wa] of WINDOWS) {
    ctx.fillStyle = `rgba(255,200,130,${wa})`;
    ctx.fillRect(wxx, wyy, 12, 15);
  }

  // kerb and wet road
  ctx.fillStyle = '#39424e';
  ctx.fillRect(-4000, HORIZON, 9000, 10);
  const road = ctx.createLinearGradient(0, HORIZON, 0, 700);
  road.addColorStop(0, '#262c35');
  road.addColorStop(1, '#14181f');
  ctx.fillStyle = road;
  ctx.fillRect(-4000, HORIZON + 10, 9000, 3000);
  for (const shx of [200, 480, 700]) {
    const sheen = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 220);
    sheen.addColorStop(0, 'rgba(140,165,195,0.06)');
    sheen.addColorStop(1, 'rgba(140,165,195,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(shx, HORIZON, 90, 220);
  }
  // window reflections on the wet asphalt
  for (const [wxx, wyy, wa] of WINDOWS) {
    const rg = ctx.createLinearGradient(0, HORIZON + 10, 0, HORIZON + 74);
    rg.addColorStop(0, `rgba(255,200,130,${wa * 0.06})`);
    rg.addColorStop(1, 'rgba(255,200,130,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(wxx, HORIZON + 10, 10, 64);
  }

  // lane dashes, straight arrow, stop line
  ctx.strokeStyle = 'rgba(235,238,242,0.28)';
  ctx.lineWidth = 4;
  ctx.setLineDash([44, 32]);
  ctx.beginPath();
  ctx.moveTo(30, 474);
  ctx.lineTo(870, 474);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(240,243,246,0.6)';
  ctx.fillRect(632, 500, 46, 13);
  ctx.beginPath();
  ctx.moveTo(606, 506.5);
  ctx.lineTo(632, 492);
  ctx.lineTo(632, 521);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240,243,246,0.5)';
  ctx.beginPath();
  ctx.moveTo(300, 434);
  ctx.lineTo(318, 434);
  ctx.lineTo(326, 592);
  ctx.lineTo(292, 592);
  ctx.closePath();
  ctx.fill();

  // bollard (halo, plate, mast)
  drawBollard(t, h, st);

  // taxi
  if (L !== null) {
    const braking = (t > TAXI_STOP_T - 1.2 && t < TAXI_STOP_T + 0.8) || t >= DEPART_T;
    const stopped = t >= TAXI_STOP_T && t < DEPART_T;
    drawTaxi(L, t, braking, stopped);
  }

  ctx.restore();

  // DOM readouts, derived from the drawn mast
  const mm = String(Math.round(h * MM_SCALE)).padStart(4, '0');
  if (mm !== mmText) {
    mmText = mm;
    mmEl.textContent = mm;
  }
  const cir = st === 'lock' ? 'LOCKED' : 'ARMED';
  if (cir !== cirText) {
    cirText = cir;
    cirEl.textContent = cir;
  }
  let plan;
  if (st === 'rise') plan = ['rise', ' c-warm'];
  else if (st === 'lock') plan = ['lock', ' c-ok'];
  else plan = ['warn', ' c-warm'];
  const key = plan[0] + plan[1];
  if (key !== chipKey) {
    chipKey = key;
    for (const name in chipEls) {
      chipEls[name].className = 'chip' + (name === plan[0] ? ' on' + plan[1] : '');
    }
  }
}

function frame(nowMs) {
  layout();
  const t = (((nowMs / 1000) % LOOP) + LOOP) % LOOP;
  draw(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
