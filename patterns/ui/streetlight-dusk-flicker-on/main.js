/**
 * Sodium streetlight ignition at dusk, drawn on canvas as a pure function of a loop clock.
 * The photocell closes, the lantern sputters two pink-white strikes, the arc catches and
 * the street floods with amber — halo, road pool and long shadows all scale with one
 * intensity value, which also drives the LAMP readout on the card.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.9;      // seconds in one dusk-to-dusk cycle
const IDLE_END = 0.6;  // photocell closes, first strike begins
const S1_END = 1.9;    // first, weak sputter ends
const GAP_END = 2.15;  // brief dark gap between strikes
const S2_END = 3.15;   // second, bright sputter ends
const CATCH_T = 3.2;   // the arc catches and warms up
const CATCH_END = 3.9; // full amber from here
const FULL_END = 6.3;  // fade back to dusk until LOOP
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 900;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const card = document.querySelector('.card');
const chipEls = {
  dusk: document.querySelector('[data-chip="dusk"]'),
  strike: document.querySelector('[data-chip="strike"]'),
  full: document.querySelector('[data-chip="full"]'),
};
const pcEl = document.querySelector('[data-pc]');
const lampEl = document.querySelector('[data-lamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let ox = 0;
let oy = 0;
let s = 1;
let chipKey = null;
let pcText = '';
let lampText = '';

// Scene geometry in a 900x700 design space.
const HORIZON = 400;
const GY = 560;           // ground line for pole, bench and tree
const PX = 250;           // pole centre
const HEAD = [407, 158];  // lantern centre
const EYE = [250, 148];   // photocell eye

const BUILDINGS = [
  [0, 150, 130], [160, 110, 185], [285, 125, 150], [420, 95, 200],
  [525, 140, 160], [680, 115, 175], [810, 90, 135],
];
const WINDOWS = [
  [30, 300, 0.6], [58, 300, 0.4], [30, 328, 0.7],
  [176, 252, 0.8], [202, 252, 0.5], [176, 280, 0.6], [228, 330, 0.45],
  [306, 290, 0.6], [334, 290, 0.5], [306, 318, 0.65],
  [438, 240, 0.8], [466, 240, 0.5], [438, 268, 0.6], [490, 268, 0.4], [466, 330, 0.5],
  [544, 280, 0.7], [572, 280, 0.45], [544, 308, 0.6],
  [700, 260, 0.8], [728, 260, 0.5], [700, 288, 0.6],
  [832, 300, 0.55], [858, 300, 0.4],
];
const STARS = [[80, 40], [180, 70], [320, 30], [520, 55], [700, 40], [830, 90]];
const CLOUDS = [[130, 84, 230, 24], [430, 128, 260, 20], [640, 66, 190, 18]];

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
const mix = (a, b, m) => Math.round(a + (b - a) * m);

// One intensity value drives halo, pool, glass, shadows and the readout.
function ignite(t) {
  const burst = (p, amp, floor) => {
    const env = floor + (1 - floor) * Math.sin(clamp(p * 1.12, 0, 1) * Math.PI);
    const fl = floor + (1 - floor) * (0.5 + 0.5 * Math.sin(p * Math.PI * 13 + 1.3));
    return amp * env * fl;
  };
  if (t < IDLE_END) return { i: 0, warm: 0 };
  if (t < S1_END) return { i: burst((t - IDLE_END) / (S1_END - IDLE_END), 0.5, 0.5), warm: 0.18 };
  if (t < GAP_END) return { i: 0.05, warm: 0.1 };
  if (t < S2_END) return { i: burst((t - GAP_END) / (S2_END - GAP_END), 0.9, 0.7), warm: 0.26 }; // a sputtering strike is dimmer than the steady arc, so the flood still grows
  if (t < CATCH_END) {
    const e = easeInOut((t - CATCH_T) / (CATCH_END - CATCH_T));
    const flick = 1 - (1 - e) * (0.5 + 0.5 * Math.sin(t * 46));
    return { i: (0.12 + 0.88 * e) * flick, warm: 0.3 + 0.7 * e };
  }
  if (t < FULL_END) return { i: 1, warm: 1 };
  return { i: 1 - easeInOut((t - FULL_END) / (LOOP - FULL_END)), warm: 1 };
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

function draw(t) {
  const { i, warm } = ignite(t);
  // pink-white strike light maturing into sodium amber
  const lr = 255;
  const lg = mix(214, 166, warm);
  const lb = mix(236, 74, warm);
  const lampRGB = `${lr},${lg},${lb}`;

  // the scene lives in a 900x700 design space, scaled to fit right of the copy card
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // twilight sky
  const sky = ctx.createLinearGradient(0, -80, 0, HORIZON);
  sky.addColorStop(0, '#191c38');
  sky.addColorStop(0.45, '#33294a');
  sky.addColorStop(0.72, '#6b3d55');
  sky.addColorStop(0.9, '#b0574a');
  sky.addColorStop(1, '#d8835c');
  ctx.fillStyle = sky;
  ctx.fillRect(-4000, -4000, 9000, HORIZON + 4000);

  // stars and cloud streaks
  ctx.fillStyle = 'rgba(255,240,220,0.5)';
  for (const [sx, sy] of STARS) {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(36,31,61,0.55)';
  for (const [cxx, cyy, cw, ch] of CLOUDS) {
    ctx.beginPath();
    ctx.roundRect(cxx, cyy, cw, ch, 12);
    ctx.fill();
  }

  // building silhouettes with lit windows
  ctx.fillStyle = '#201d3a';
  for (const [bxx, bw, bh] of BUILDINGS) {
    ctx.fillRect(bxx, HORIZON - bh, bw, bh);
  }
  for (const [wxx, wyy, wa] of WINDOWS) {
    ctx.fillStyle = `rgba(255,196,130,${wa})`;
    ctx.fillRect(wxx, wyy, 11, 14);
  }

  // kerb and road
  ctx.fillStyle = '#2e2848';
  ctx.fillRect(-4000, HORIZON, 9000, 12);
  const road = ctx.createLinearGradient(0, HORIZON, 0, 700);
  road.addColorStop(0, '#17142a');
  road.addColorStop(1, '#0d0b1a');
  ctx.fillStyle = road;
  ctx.fillRect(-4000, HORIZON + 12, 9000, 3000);

  // centre dashes
  ctx.strokeStyle = 'rgba(224,180,110,0.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([46, 36]);
  ctx.beginPath();
  ctx.moveTo(30, 470);
  ctx.lineTo(870, 470);
  ctx.stroke();
  ctx.setLineDash([]);

  // window reflections on the road
  for (const [wxx, wyy, wa] of WINDOWS) {
    const rg = ctx.createLinearGradient(0, HORIZON + 12, 0, HORIZON + 100);
    rg.addColorStop(0, `rgba(255,196,130,${wa * 0.10})`);
    rg.addColorStop(1, 'rgba(255,196,130,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(wxx - 2, HORIZON + 12, 15, 88);
  }

  // light pool on the road
  ctx.save();
  ctx.translate(460, 588);
  ctx.scale(1, 0.2);
  const pool = ctx.createRadialGradient(0, 0, 20, 0, 0, 180 + 200 * i);
  pool.addColorStop(0, `rgba(${lampRGB},${(0.15 + 0.45 * i) * i})`);
  pool.addColorStop(1, `rgba(${lampRGB},0)`);
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, 180 + 200 * i, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // long shadows, growing with the light
  if (i > 0.02) {
    ctx.fillStyle = `rgba(8,7,16,${0.4 * i})`;
    ctx.beginPath();
    ctx.moveTo(246, GY);
    ctx.lineTo(258, GY);
    ctx.lineTo(258 + 210 * i, GY + 12);
    ctx.lineTo(246 + 210 * i, GY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(600, GY);
    ctx.lineTo(724, GY);
    ctx.lineTo(724 + 165 * i, GY + 11);
    ctx.lineTo(600 + 165 * i, GY + 13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(782, GY);
    ctx.lineTo(822, GY);
    ctx.lineTo(822 + 100 * i, GY + 10);
    ctx.lineTo(782 + 100 * i, GY + 12);
    ctx.closePath();
    ctx.fill();
  }

  // cast pole with a twilight rim on its lit edge
  const pole = ctx.createLinearGradient(0, 160, 0, GY);
  pole.addColorStop(0, '#14121f');
  pole.addColorStop(1, '#100e1a');
  ctx.fillStyle = pole;
  ctx.fillRect(PX - 6, 168, 12, GY - 168);
  ctx.fillStyle = 'rgba(215,150,120,0.30)';
  ctx.fillRect(PX + 4, 168, 1.6, GY - 168);
  ctx.fillStyle = '#12101c';
  ctx.beginPath();
  ctx.moveTo(PX - 12, GY);
  ctx.lineTo(PX + 12, GY);
  ctx.lineTo(PX + 8, GY - 18);
  ctx.lineTo(PX - 8, GY - 18);
  ctx.closePath();
  ctx.fill();
  // curved arm out to the lantern
  ctx.strokeStyle = '#14121f';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(PX, 178);
  ctx.quadraticCurveTo(330, 152, 396, 160);
  ctx.stroke();

  // lantern housing and glass
  ctx.fillStyle = '#191727';
  ctx.beginPath();
  ctx.roundRect(368, 136, 78, 42, 9);
  ctx.fill();
  ctx.strokeStyle = '#2c2842';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = i > 0.02 ? `rgba(${lampRGB},${0.18 + 0.82 * i})` : '#232038';
  ctx.beginPath();
  ctx.roundRect(374, 146, 66, 24, 6);
  ctx.fill();
  // hot core inside the glass
  if (i > 0.02) {
    const cr = mix(255, 255, warm);
    const cg2 = mix(244, 200, warm);
    const cb = mix(248, 120, warm);
    blob(HEAD[0], HEAD[1] + 2, 34 + 10 * i, `${cr},${cg2},${cb}`, 0.95 * i);
  }

  // photocell eye on the pole top
  ctx.fillStyle = '#1c1a2c';
  ctx.beginPath();
  ctx.arc(EYE[0], EYE[1], 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#34304e';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (i > 0.9) {
    // satisfied: the eye goes dark once the lamp holds
  } else if (i > 0.1) {
    dot(EYE[0], EYE[1], 3, `rgba(255,215,234,${0.9})`);
    blob(EYE[0], EYE[1], 16, '255,215,234', 0.5);
  } else {
    const standby = 0.45 + 0.3 * Math.sin(t * 3);
    dot(EYE[0], EYE[1], 3, `rgba(255,90,78,${standby})`);
    blob(EYE[0], EYE[1], 14, '255,90,78', standby * 0.4);
  }

  // park bench
  ctx.fillStyle = '#171329';
  ctx.beginPath();
  ctx.roundRect(600, 520, 124, 9, 3);
  ctx.fill();
  ctx.fillRect(600, 494, 124, 7);
  ctx.fillStyle = '#131024';
  ctx.fillRect(608, 529, 6, 31);
  ctx.fillRect(710, 529, 6, 31);

  // small street tree
  ctx.fillStyle = '#151129';
  ctx.beginPath();
  ctx.moveTo(794, GY);
  ctx.lineTo(802, GY);
  ctx.lineTo(800, 505);
  ctx.lineTo(796, 505);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#191531';
  dot(799, 487, 36, '#191531');
  dot(777, 502, 27, '#191531');
  dot(821, 500, 28, '#191531');

  // sodium halo around the lantern
  if (i > 0.01) {
    const halo = ctx.createRadialGradient(HEAD[0], HEAD[1], 8, HEAD[0], HEAD[1], 50 + 300 * i);
    halo.addColorStop(0, `rgba(${lampRGB},${0.6 * i})`);
    halo.addColorStop(0.5, `rgba(${lampRGB},${0.18 * i})`);
    halo.addColorStop(1, `rgba(${lampRGB},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-4000, -4000, 9000, 8000);
    ctx.fillStyle = `rgba(${lampRGB},${0.08 * i})`;
    ctx.fillRect(-4000, -4000, 9000, 8000);
  }

  ctx.restore();

  // DOM readouts, from the same intensity that is drawn
  const pct = String(Math.round(i * 100)).padStart(3, '0');
  if (pct !== lampText) {
    lampText = pct;
    lampEl.textContent = pct;
  }
  const pc = t < IDLE_END ? 'OPEN' : 'CLOSED';
  if (pc !== pcText) {
    pcText = pc;
    pcEl.textContent = pc;
  }
  let plan;
  if (t < CATCH_END) {
    plan = t < IDLE_END ? ['dusk', ''] : ['strike', ' c-pink'];
  } else {
    plan = ['full', ' c-warm'];
  }
  const key = plan[0] + plan[1];
  if (key !== chipKey) {
    chipKey = key;
    for (const name in chipEls) {
      chipEls[name].className = 'chip' + (name === plan[0] ? ' on' + plan[1] : '');
    }
  }
}

function dot(x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function frame(nowMs) {
  layout();
  const t = (((nowMs / 1000) % LOOP) + LOOP) % LOOP;
  draw(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
