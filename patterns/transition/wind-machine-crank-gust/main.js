/**
 * Wind-machine crank → gust transition.
 *
 * One clock, the seconds since the click, drives everything. A crank spins up, wind streaks
 * cross the page, the pennant garland flaps and tears away, the sail and the old bill are
 * blown off, playbills scatter and land, and the new bill drops in pinned while the air
 * settles. Every position is a pure function of t, so the calm after lands exactly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GUST_RAMP = 0.75;    // s: gust reaches full strength
const GUST_HOLD_END = 1.3; // s: full gust stops being held
const GUST_END = 1.95;     // s: air fully calm again
const CRANK_EASE = 6;      // crank ease-in constant, rad/s^2
const CRANK_FAST = 13;     // rad/s at full crank
const STREAKS = 26;        // wind streaks per gust
const SAIL_TEAR = 0.95;    // s: the sail tears off
const GARLAND_SWAP = 0.9;  // s: garland A hauls off, garland B drops in after
const CARD_BLOW = 0.8;     // s: the old bill is blown off
const CARD_PIN = 1.05;     // s: the new bill pins in
const POSTER_A_DRAIN = 0.95;
const POSTER_B_PIN = 1.1;
const BILLS = [0.55, 0.68, 0.8]; // launch times of the three playbills
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-streaks]');
const ctx = canvas.getContext('2d');
const garA = document.querySelector('[data-garland-a]');
const garB = document.querySelector('[data-garland-b]');
const fly = document.querySelector('[data-fly]');
const sail = document.querySelector('[data-sail]');
const posterA = document.querySelector('[data-poster-a]');
const posterB = document.querySelector('[data-poster-b]');
const handle = document.querySelector('[data-handle]');
const cardA = document.querySelector('[data-card-a]');
const cardB = document.querySelector('[data-card-b]');
const pinB = [...document.querySelectorAll('[data-pin-b]')];
const pinPoster = [...document.querySelectorAll('[data-pin]')];
const stateEls = [...document.querySelectorAll('[data-state]')];
const crankBtn = document.querySelector('.crank-btn');
const replayBtn = document.querySelector('[data-replay]');

const bills = [...document.querySelectorAll('.bill')].map((el, i) => ({
  el,
  base: el.dataset.base || '',
  launch: BILLS[i],
  land: BILLS[i] + 0.62 + i * 0.06,
  dx: [90, 140, 8][i],
  dy: [-235, -30, 92][i],
  rot: [-16, 20, -8][i],
  hop: 46 + i * 14,
}));

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const outCubic = (u) => 1 - (1 - u) ** 3;
const smooth = (u) => u * u * (3 - 2 * u);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let W = 1;
let H = 1;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resize).observe(canvas);
resize();

// Pennant garland A: six stay tied, four tear off and fly.
const PALETTE = ['#1d2a3a', '#b8451a', '#d9a441'];
const TORN = [2, 5, 7, 9];
const pennants = [];
for (let i = 0; i < 10; i++) {
  const u = i / 9;
  const el = document.createElement('span');
  el.className = 'pennant';
  el.style.left = `${(3.5 + u * 89).toFixed(2)}vw`;
  el.style.top = `${(0.9 + Math.sin(Math.PI * u) * 6.8).toFixed(2)}vh`;
  el.style.borderTopColor = PALETTE[i % 3];
  const tornIndex = TORN.indexOf(i);
  const p = {
    el,
    i,
    xF: (3.5 + u * 89) / 100,
    yF: (0.9 + Math.sin(Math.PI * u) * 6.8) / 100,
    torn: tornIndex >= 0,
    tearAt: 0.75 + Math.max(0, tornIndex) * 0.07,
    v: 1050 + Math.max(0, tornIndex) * 90,
    dir: i % 2 ? 1 : -1,
  };
  (p.torn ? fly : garA).appendChild(el);
  pennants.push(p);
}
// Pinned garland B: a straight, calm row.
const garlandB = [];
for (let i = 0; i < 12; i++) {
  const el = document.createElement('span');
  el.className = 'pennant-b';
  el.style.left = `${(3 + i * 8.1).toFixed(2)}%`;
  el.style.borderTopColor = PALETTE[i % 3];
  garB.appendChild(el);
  garlandB.push(el);
}

let streaks = null;
function seedStreaks() {
  const rnd = mulberry32(424242);
  streaks = [];
  for (let i = 0; i < STREAKS; i++) {
    streaks.push({
      born: 0.35 + (i / STREAKS) * 1.05,
      lane: 0.05 + rnd() * 0.9,
      speed: 900 + rnd() * 500,
      len: 90 + rnd() * 70,
      phase: rnd() * Math.PI * 2,
      rust: i % 6 === 0,
    });
  }
}

function drawStreaks(t, g) {
  ctx.clearRect(0, 0, W, H);
  if (t === null || g <= 0 || !streaks) return;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const s of streaks) {
    const x = -160 + (t - s.born) * s.speed;
    if (x - s.len > W + 160 || t < s.born) continue;
    const y = s.lane * H;
    const wob = 16 * Math.sin(x * 0.012 + s.phase);
    const wob2 = 16 * Math.sin((x - s.len) * 0.012 + s.phase);
    ctx.strokeStyle = s.rust ? 'rgba(184, 69, 26, 0.5)' : 'rgba(107, 124, 146, 0.5)';
    ctx.globalAlpha = Math.min(1, g * 1.2);
    ctx.beginPath();
    ctx.moveTo(x - s.len, y + wob2);
    ctx.quadraticCurveTo(x - s.len / 2, y + (wob + wob2) / 2, x, y + wob);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function gust(t) {
  if (t <= 0.35 || t >= GUST_END) return 0;
  if (t < GUST_RAMP) return (t - 0.35) / (GUST_RAMP - 0.35);
  if (t < GUST_HOLD_END) return 1;
  return 1 - (t - GUST_HOLD_END) / (GUST_END - GUST_HOLD_END);
}

function crankAngle(t) {
  const T1 = 0.55;
  const T2 = GUST_HOLD_END;
  const T3 = GUST_END;
  const a1 = CRANK_EASE * T1 * T1;
  const a2 = a1 + CRANK_FAST * (T2 - T1);
  if (t <= 0) return 0;
  if (t < T1) return CRANK_EASE * t * t;
  if (t < T2) return a1 + CRANK_FAST * (t - T1);
  if (t < T3) {
    const u = t - T2;
    return a2 + CRANK_FAST * u - ((CRANK_FAST / (2 * (T3 - T2))) * u * u);
  }
  return a2 + (CRANK_FAST * (T3 - T2)) / 2;
}

function phaseLabel(t) {
  if (t < 0.35) return 'STILL';
  if (t < 1.6) return 'GUST';
  if (t < GUST_END) return 'SETTLING';
  return 'CALM AFTER';
}

let start = null;
let lastLabel = 'STILL';

function setLabel(label) {
  if (label === lastLabel) return;
  lastLabel = label;
  for (const el of stateEls) el.textContent = label;
}

function frame(nowMs) {
  const t = start === null ? null : (nowMs - start) / 1000; // seconds since the click
  const g = t === null ? 0 : gust(t);

  handle.style.transform = `rotate(${(t === null ? 0 : crankAngle(t)).toFixed(3)}rad)`;

  // Garland A flaps, then hauls off; its torn pennants fly on their own.
  const haul = t === null ? 0 : clamp01((t - GARLAND_SWAP) / 0.5);
  garA.style.transform = `translateY(${(-130 * haul).toFixed(1)}%)`;
  garA.style.opacity = (1 - haul).toFixed(3);
  for (const p of pennants) {
    if (!p.torn) {
      const ang = g * 30 * Math.sin(t * (5.2 + p.i * 0.9) + p.i * 1.7);
      p.el.style.transform = `rotate(${ang.toFixed(2)}deg)`;
    } else if (t === null || t < p.tearAt) {
      const ang = g * 30 * Math.sin(t * (5.2 + p.i * 0.9) + p.i * 1.7);
      p.el.style.transform = `rotate(${ang.toFixed(2)}deg)`;
      p.el.style.opacity = '1';
    } else {
      const tau = t - p.tearAt;
      const dx = p.v * tau;
      const dy = 300 * tau * tau - 70 * tau;
      const rot = p.dir * 240 * tau;
      const fade = tau > 0.55 ? Math.max(0, 1 - (tau - 0.55) / 0.25) : 1;
      p.el.style.transform =
        `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
      p.el.style.opacity = fade.toFixed(3);
    }
  }
  // Pinned garland B drops into the calm.
  if (t === null || t < 1.0) {
    garB.style.visibility = 'hidden';
    garB.style.transform = 'translateY(-130%)';
  } else {
    const u = outCubic(clamp01((t - 1.0) / 0.55));
    garB.style.visibility = 'visible';
    garB.style.transform = `translateY(${(-130 * (1 - u)).toFixed(1)}%)`;
  }

  // The sail billows, tears off and is gone with the gust.
  if (t === null || t < SAIL_TEAR) {
    sail.style.opacity = '1';
    sail.style.transform =
      `scale(${(1 + 0.06 * g).toFixed(3)}, ${(1 + 0.03 * g).toFixed(3)}) ` +
      `skewY(${(-3.5 * g * Math.sin(t * 9)).toFixed(2)}deg) rotate(${(2 * g * Math.sin(t * 6.4)).toFixed(2)}deg)`;
  } else {
    const tau = t - SAIL_TEAR;
    const dx = 900 * tau ** 1.6;
    const dy = -140 * tau + 260 * tau * tau;
    const fade = tau > 0.5 ? Math.max(0, 1 - (tau - 0.5) / 0.25) : 1;
    sail.style.opacity = fade.toFixed(3);
    sail.style.transform =
      `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${(120 * tau).toFixed(1)}deg)`;
  }

  // Poster A drains, poster B drops in pinned.
  if (t === null || t < POSTER_A_DRAIN) {
    posterA.style.opacity = '1';
    posterA.style.transform = 'rotate(2deg)';
    posterA.style.visibility = 'visible';
  } else {
    const u = clamp01((t - POSTER_A_DRAIN) / 0.35);
    posterA.style.opacity = (1 - u).toFixed(3);
    posterA.style.transform = `rotate(${(2 + 4 * u).toFixed(2)}deg) translateY(${(40 * u).toFixed(1)}px)`;
    posterA.style.visibility = u >= 1 ? 'hidden' : 'visible';
  }
  if (t === null || t < POSTER_B_PIN) {
    posterB.style.visibility = 'hidden';
    posterB.style.opacity = '0';
    posterB.style.transform = 'translateY(-120%) rotate(-2.5deg)';
    for (const pin of pinPoster) pin.style.transform = 'scale(0)';
  } else {
    const u = outCubic(clamp01((t - POSTER_B_PIN) / 0.55));
    posterB.style.visibility = 'visible';
    posterB.style.opacity = Math.min(1, u * 1.6).toFixed(3);
    posterB.style.transform =
      `translateY(${(-120 * (1 - u)).toFixed(1)}%) rotate(${(-2.5 * (1 - u)).toFixed(2)}deg)`;
    const pu = outCubic(clamp01((t - 1.5) / 0.18));
    for (const pin of pinPoster) pin.style.transform = `scale(${pu.toFixed(3)})`;
  }

  // Playbills scatter across the deck and land.
  for (const b of bills) {
    if (t === null || t < b.launch) {
      b.el.style.transform = b.base;
    } else {
      const u = clamp01((t - b.launch) / (b.land - b.launch));
      const e = 1 - (1 - u) ** 2;
      const hop = -b.hop * 4 * u * (1 - u);
      b.el.style.transform =
        `${b.base} translate(${(b.dx * e).toFixed(1)}px, ${(b.dy * e + hop).toFixed(1)}px) ` +
        `rotate(${(b.rot * e).toFixed(1)}deg)`;
    }
  }

  // The old bill flaps, is blown off; the new bill pins itself in.
  if (t === null || t < CARD_BLOW) {
    cardA.style.opacity = '1';
    cardA.style.visibility = 'visible';
    cardA.style.transform =
      `skewY(${(-2 * g * Math.sin(t * 7.3)).toFixed(2)}deg) rotate(${(1.2 * g * Math.sin(t * 5.1 + 0.8)).toFixed(2)}deg)`;
  } else {
    const tau = t - CARD_BLOW;
    const dx = 2300 * tau ** 1.7;
    const dy = -260 * tau ** 1.3;
    const rot = -9 * tau ** 1.1;
    const fade = t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.32);
    cardA.style.opacity = fade.toFixed(3);
    cardA.style.visibility = fade <= 0 ? 'hidden' : 'visible';
    cardA.style.transform =
      `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
  }
  if (t === null || t < CARD_PIN) {
    cardB.style.visibility = 'hidden';
    cardB.style.opacity = '0';
    cardB.style.transform = 'scale(0.92) rotate(-2deg)';
    for (const pin of pinB) pin.style.transform = 'scale(0)';
  } else {
    const u = outCubic(clamp01((t - CARD_PIN) / 0.45));
    cardB.style.visibility = 'visible';
    cardB.style.opacity = u.toFixed(3);
    cardB.style.transform =
      `scale(${(0.92 + 0.08 * u).toFixed(3)}) rotate(${(-2 * (1 - u)).toFixed(2)}deg)`;
    const pu = outCubic(clamp01((t - 1.5) / 0.18));
    for (const pin of pinB) pin.style.transform = `scale(${pu.toFixed(3)})`;
  }

  setLabel(t === null ? 'STILL' : phaseLabel(t));
  drawStreaks(t, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

crankBtn.addEventListener('click', () => {
  if (start !== null) return;
  seedStreaks();
  start = performance.now();
});
replayBtn.addEventListener('click', () => {
  start = null;
});
