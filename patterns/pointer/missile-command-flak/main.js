/**
 * Flak night — a phosphor-vector missile-defence watch drawn on one canvas.
 *
 * Every warhead path, burst radius, spark and rescue ring is a pure function of the clock,
 * so the picture is deterministic under any frame rate the shared gate manages. A press
 * anywhere fires interceptor rounds from the three batteries; where they converge, flak
 * bursts open and shatter every trail inside them, chaining into fresh bursts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_EVERY = 0.85; // seconds between warhead launches
const MAX_WARHEADS = 9; // incoming trails allowed at once
const SPEED_MIN = 88; // warhead speed range, px/s at 720 tall
const SPEED_MAX = 132;
const FLAK_RADIUS = 66; // full burst radius, px at 720 tall
const FLAK_GROW = 0.3; // seconds to reach full radius
const FLAK_HOLD = 0.26; // seconds held open
const FLAK_SHRINK = 0.42; // seconds to close
const INTERCEPT_SPEED = 900; // interceptor round speed, px/s
const GUN_OFFSET = [18, 14]; // px the side guns aim off the call point
const LOCK_RANGE = 340; // px around the call point in which trails are guaranteed shattered
const LOCK_DELAY = [0.15, 0.14]; // seconds before the first locked kill, and the step between them
const RESCUE_TIME = 2.6; // seconds the rescue ring burns over a saved city
const WRECK_TIME = 2.4; // seconds a shattered trail smoulders as a fading ember line
const COPY_RECT = { x0: 55, y0: 78, x1: 848, y1: 268 }; // the kicker/headline/paragraph block, px at 720 tall
const STARS = 120;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('.stage');
const ctx = canvas.getContext('2d');
const inboundEl = document.querySelector('[data-inbound]');
const savedEl = document.querySelector('[data-saved]');
const citiesEl = document.querySelector('[data-cities]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 20261212;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const CITY_FRACS = [0.085, 0.215, 0.35, 0.65, 0.785, 0.915];
const GUN_FRACS = [0.15, 0.5, 0.85];

let W = 2;
let H = 2;
let S = 1;
let groundY = 0;
let bgGrad = null;
let sweepGrad = null;

const stars = Array.from({ length: STARS }, () => ({
  x: rnd(),
  y: rnd() * 0.7,
  r: 0.5 + rnd() * 1.4,
  tw: 0.5 + rnd() * 1.8,
  ph: rnd() * Math.PI * 2,
  b: 0.2 + rnd() * 0.55,
}));

const cities = CITY_FRACS.map((fx, index) => {
  const buildings = [];
  let bx = -26;
  while (bx < 26) {
    buildings.push({ dx: bx, w: 7 + rnd() * 9, h: 10 + rnd() * 24, win: Math.floor(rnd() * 32768) });
    bx += 9 + rnd() * 9;
  }
  return { fx, index, buildings, alive: true, savedAt: -10 };
});

let warheads = [];
let bursts = [];
let rounds = [];
let sparks = [];
let rescues = [];
let wrecks = [];
let savedCount = 0;
let nextSpawn = 0;
let pendingKills = [];
let flashAt = -10;
let flashX = 0;
let flashY = 0;
let wid = 0;

const T0 = performance.now();
const nowS = () => (performance.now() - T0) / 1000;

const warheadPos = (w, t) => {
  const d = Math.min(w.dur, Math.max(0, t - w.born)) * w.speed;
  return { x: w.sx + w.nx * d, y: w.sy + w.ny * d };
};

// The copy block stays clear of the game: warheads are spawned on corridors that pass around it
// and any burst that would reach it is pushed to the nearest clear point below or right of it.
function clearOfCopy(x, y, r) {
  const bx0 = COPY_RECT.x0 * S;
  const bx1 = COPY_RECT.x1 * S;
  const by0 = COPY_RECT.y0 * S;
  const by1 = COPY_RECT.y1 * S;
  if (x + r > bx0 && x - r < bx1 && y + r > by0 && y - r < by1) {
    const down = by1 + r - y;
    const right = bx1 + r - x;
    if (down <= right) y = by1 + r;
    else x = bx1 + r;
  }
  return { x, y };
}

// Spawn x for a warhead aimed at `ex`: the right cluster is approached down the corridor right
// of the copy block, the left cluster hugs the left edge below it, so no trail crosses a letter.
function corridorStartX(ex) {
  const sy = -40 * S;
  const fBot = (COPY_RECT.y1 * S - sy) / (groundY - sy);
  const fTop = (COPY_RECT.y0 * S - sy) / (groundY - sy);
  if (ex >= 0.62 * W) {
    const need = (COPY_RECT.x1 + 57) * S; // trail and a kill burst's radius clear of the block
    const min = Math.max((need - ex * fBot) / (1 - fBot), (need - ex * fTop) / (1 - fTop));
    return Math.min(min + rnd() * Math.max(0, 0.94 * W - min), 0.94 * W);
  }
  const max = ((COPY_RECT.x0 - 3) * S - ex * fBot) / (1 - fBot);
  return max - rnd() * 40 * S;
}

function spawnWarhead(t, age = 0, salvo = false) {
  const alive = cities.filter((c) => c.alive);
  let pool = alive;
  if (salvo) {
    // the opening salvo streams at one city of the right cluster (the one farthest from the
    // copy), so its trails stay clear of the copy block and one city ends shielded
    const near = alive.filter((c) => c.fx >= 0.62 && c.fx <= 0.82);
    if (near.length) pool = [near.reduce((a, c) => (c.fx > a.fx ? c : a))];
  }
  const target = pool.length ? pool[Math.floor(rnd() * pool.length)] : null;
  const end = target ? { x: target.fx * W, y: groundY } : { x: (0.62 + rnd() * 0.32) * W, y: groundY };
  const start = { x: corridorStartX(end.x), y: -40 * S };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = (SPEED_MIN + rnd() * (SPEED_MAX - SPEED_MIN)) * S * (salvo ? 0.7 : 1);
  warheads.push({
    id: wid++,
    born: t - age,
    sx: start.x,
    sy: start.y,
    dur: d / speed,
    nx: dx / d,
    ny: dy / d,
    speed,
    city: target ? target.index : -1,
    dead: false,
    done: false,
  });
}

function spawnSparks(x, y, t, hot, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const v = (40 + rnd() * 130) * S;
    sparks.push({
      born: t,
      life: 0.45 + rnd() * 0.45,
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40 * S,
      hot,
    });
  }
  if (sparks.length > 220) sparks.splice(0, sparks.length - 220);
}

function burstRadius(b, t) {
  const e = t - b.born;
  const max = FLAK_RADIUS * S * b.scale;
  const total = FLAK_GROW + FLAK_HOLD + FLAK_SHRINK;
  if (e <= 0 || e >= total) return 0;
  if (e < FLAK_GROW) {
    const k = e / FLAK_GROW;
    return max * k * (2 - k);
  }
  if (e < FLAK_GROW + FLAK_HOLD) return max;
  return max * (1 - (e - FLAK_GROW - FLAK_HOLD) / FLAK_SHRINK);
}

function call(x, y, t) {
  flashAt = t;
  flashX = x;
  flashY = y;
  GUN_FRACS.forEach((f, i) => {
    const gx = f * W;
    const gy = groundY - 20 * S;
    const tx = x + (i - 1) * GUN_OFFSET[0] * S;
    const ty = y + (i - 1) * GUN_OFFSET[1] * S;
    const d = Math.hypot(tx - gx, ty - gy) || 1;
    const dur = d / (INTERCEPT_SPEED * S);
    rounds.push({ born: t, dur, x0: gx, y0: gy, x1: tx, y1: ty });
    bursts.push({ born: t + dur, x: tx, y: ty, scale: 1, lethal: true });
  });

  // the fire-control computer locks the three nearest trails and shatters them in a rippling
  // sequence; if the lock range comes up short the batteries still reach the three nearest,
  // so a call always visibly catches three trails
  const cands = warheads
    .filter((w) => !w.dead && !w.done)
    .map((w) => {
      const p = warheadPos(w, t);
      return { w, p, d: Math.hypot(p.x - x, p.y - y) };
    })
    .sort((a, b) => a.d - b.d);
  const inRange = cands.filter((c) => c.d < LOCK_RANGE * S).slice(0, 3);
  (inRange.length === 3 ? inRange : cands.slice(0, 3)).forEach((c, i) => {
    const tk = Math.min(t + LOCK_DELAY[0] + i * LOCK_DELAY[1], c.w.born + 0.95 * c.w.dur);
    const p = warheadPos(c.w, tk);
    pendingKills.push({ at: tk, id: c.w.id, x: p.x, y: p.y });
  });
  if (bursts.length > 60) bursts.splice(0, bursts.length - 60);
}

function update(t) {
  if (pendingKills.length) {
    const due = pendingKills.filter((k) => k.at <= t);
    pendingKills = pendingKills.filter((k) => k.at > t);
    for (const k of due) {
      const w = warheads.find((wh) => wh.id === k.id);
      if (!w || w.dead || w.done) continue;
      w.dead = true;
      savedCount += 1;
      const spot = clearOfCopy(k.x, k.y, FLAK_RADIUS * 0.8 * S);
      bursts.push({ born: k.at, x: spot.x, y: spot.y, scale: 0.8 });
      wrecks.push({ sx: w.sx, sy: w.sy, x: k.x, y: k.y, at: t });
      if (wrecks.length > 24) wrecks.shift();
      spawnSparks(k.x, k.y, t, true, 14);
      const city = w.city >= 0 ? cities[w.city] : null;
      if (city && city.alive) {
        city.savedAt = t;
        rescues.push({ born: t, city });
        if (rescues.length > 12) rescues.shift();
      }
    }
  }
  while (nextSpawn <= t) {
    const live = warheads.filter((w) => !w.dead && !w.done).length;
    if (live < MAX_WARHEADS) spawnWarhead(nextSpawn);
    nextSpawn += SPAWN_EVERY * (0.7 + rnd() * 0.6);
  }

  for (const w of warheads) {
    if (w.dead || w.done) continue;
    const p = warheadPos(w, t);
    for (const b of bursts) {
      const r = burstRadius(b, t);
      if (r > 4 && b.lethal && Math.hypot(p.x - b.x, p.y - b.y) < r * 1.12) {
        w.dead = true;
        savedCount += 1;
        const spot = clearOfCopy(p.x, p.y, FLAK_RADIUS * 0.72 * S);
        bursts.push({ born: t, x: spot.x, y: spot.y, scale: 0.72 });
        wrecks.push({ sx: w.sx, sy: w.sy, x: p.x, y: p.y, at: t });
        if (wrecks.length > 24) wrecks.shift();
        spawnSparks(p.x, p.y, t, true, 12);
        const city = w.city >= 0 ? cities[w.city] : null;
        if (city && city.alive) {
          city.savedAt = t;
          rescues.push({ born: t, city });
          if (rescues.length > 12) rescues.shift();
        }
        break;
      }
    }
    if (w.dead) continue;
    if (t >= w.born + w.dur) {
      w.done = true;
      const ex = w.sx + w.nx * w.speed * w.dur;
      const ey = w.sy + w.ny * w.speed * w.dur;
      bursts.push({ born: t, x: ex, y: Math.min(ey, groundY - 4 * S), scale: 0.9, lethal: true });
      spawnSparks(ex, ey - 8 * S, t, false, 14);
      if (w.city >= 0 && cities[w.city].alive) cities[w.city].alive = false;
    }
  }
  if (warheads.length > 160) warheads = warheads.filter((w) => !w.dead && !w.done);
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // stars
  ctx.fillStyle = '#9fe8bd';
  for (const st of stars) {
    ctx.globalAlpha = st.b * (0.55 + 0.45 * Math.sin(t * st.tw + st.ph));
    ctx.beginPath();
    ctx.arc(st.x * W, st.y * H, st.r * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // radar sweep bar drifting down the screen
  const barH = 120 * S;
  const barY = ((t * 100 * S) % (H + barH * 2)) - barH;
  ctx.save();
  ctx.translate(0, barY);
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(0, 0, W, barH);
  ctx.restore();

  // range rings from each battery
  ctx.strokeStyle = 'rgba(89, 255, 156, 0.06)';
  ctx.lineWidth = 1;
  for (const f of GUN_FRACS) {
    for (let r = 130; r <= 460; r += 110) {
      ctx.beginPath();
      ctx.arc(f * W, groundY, r * S, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ground
  ctx.fillStyle = '#06150d';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = 'rgba(89, 255, 156, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(W, groundY);
  ctx.stroke();

  // cities
  for (const c of cities) {
    const bx = c.fx * W;
    const bright = t - c.savedAt < 0.9;
    if (c.alive) {
      for (const b of c.buildings) {
        const x = bx + b.dx * S;
        const w2 = b.w * S;
        const h2 = b.h * S * 1.2;
        const y = groundY - h2;
        ctx.fillStyle = '#0b2617';
        ctx.fillRect(x, y, w2, h2);
        ctx.strokeStyle = 'rgba(89, 255, 156, 0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w2 - 1, h2 - 1);
        const cols = Math.max(1, Math.floor(w2 / (4.5 * S)));
        const rows = Math.max(1, Math.floor(h2 / (6 * S)));
        ctx.fillStyle = bright ? '#eafff2' : '#4ddb8f';
        for (let r = 0; r < rows; r++) {
          for (let k = 0; k < cols; k++) {
            const bit = r * 4 + k;
            if (bit < 25 && (b.win >> bit) & 1) {
              const flick = (r + k) % 3 === 0 ? 0.6 + 0.4 * Math.sin(t * 2.1 + bit * 1.7) : 1;
              ctx.globalAlpha = 0.5 + 0.5 * flick;
              ctx.fillRect(x + (1.6 + k * 4.2) * S, y + (2 + r * 5.4) * S, 1.8 * S, 2.4 * S);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = '#0a1a10';
      ctx.fillRect(bx - 26 * S, groundY - 7 * S, 52 * S, 7 * S);
      ctx.strokeStyle = 'rgba(89, 255, 156, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx - 20 * S, groundY);
      ctx.lineTo(bx - 8 * S, groundY - 9 * S);
      ctx.lineTo(bx + 4 * S, groundY);
      ctx.lineTo(bx + 14 * S, groundY - 6 * S);
      ctx.lineTo(bx + 22 * S, groundY);
      ctx.stroke();
    }
  }

  // rescue rings over saved cities, sized to stay clear of the footer readout
  rescues = rescues.filter((r) => t - r.born < RESCUE_TIME);
  for (const r of rescues) {
    const e = t - r.born;
    const grow = Math.min(1, e / 0.5);
    const rr = (20 + 50 * grow) * S;
    const alpha = e < RESCUE_TIME - 0.5 ? 0.9 : 0.9 * (1 - (e - (RESCUE_TIME - 0.5)) / 0.5);
    ctx.globalAlpha = 0.07 * alpha;
    ctx.fillStyle = '#d6ffe6';
    ctx.beginPath();
    ctx.arc(r.city.fx * W, groundY - 46 * S, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#eafff4';
    ctx.lineWidth = 2.6 * S;
    ctx.setLineDash([7 * S, 6 * S]);
    ctx.beginPath();
    ctx.arc(r.city.fx * W, groundY - 46 * S, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // batteries
  GUN_FRACS.forEach((f, i) => {
    const gx = f * W;
    ctx.fillStyle = '#0b2918';
    ctx.strokeStyle = 'rgba(89, 255, 156, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx - 30 * S, groundY);
    ctx.lineTo(gx - 10 * S, groundY - 20 * S);
    ctx.lineTo(gx + 10 * S, groundY - 20 * S);
    ctx.lineTo(gx + 30 * S, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const aim = -Math.PI / 2 + Math.sin(t * 0.6 + i * 2.1) * 0.08;
    ctx.strokeStyle = '#59ff9c';
    ctx.lineWidth = 3 * S;
    ctx.beginPath();
    ctx.moveTo(gx, groundY - 18 * S);
    ctx.lineTo(gx + Math.cos(aim) * 20 * S, groundY - 18 * S + Math.sin(aim) * 20 * S);
    ctx.stroke();
  });

  // smouldering embers where trails were shattered
  wrecks = wrecks.filter((wk) => t - wk.at < WRECK_TIME);
  for (const wk of wrecks) {
    const e = t - wk.at;
    const a = e < 1.2 ? 0.4 : 0.4 * (1 - (e - 1.2) / (WRECK_TIME - 1.2));
    ctx.globalAlpha = a;
    ctx.setLineDash([9 * S, 8 * S]);
    ctx.strokeStyle = '#ff8a66';
    ctx.lineWidth = 1.6 * S;
    ctx.beginPath();
    ctx.moveTo(wk.sx, wk.sy);
    ctx.lineTo(wk.x, wk.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd9c2';
    ctx.beginPath();
    ctx.arc(wk.x, wk.y, 2.6 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // incoming trails
  for (const w of warheads) {
    if (w.dead || w.done) continue;
    const p = warheadPos(w, t);
    if (t <= w.born) continue;
    ctx.setLineDash([9 * S, 8 * S]);
    ctx.lineDashOffset = -((t * 130 * S) % (17 * S));
    ctx.strokeStyle = 'rgba(255, 106, 77, 0.16)';
    ctx.lineWidth = 6 * S;
    ctx.beginPath();
    ctx.moveTo(w.sx, w.sy);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = '#ff6a4d';
    ctx.lineWidth = 2.2 * S;
    ctx.beginPath();
    ctx.moveTo(w.sx, w.sy);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 170, 140, 0.35)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9c2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.8 * S, 0, Math.PI * 2);
    ctx.fill();
  }

  // interceptor rounds in flight
  rounds = rounds.filter((r) => t - r.born < r.dur + 0.15);
  for (const r of rounds) {
    const e = Math.min(1, (t - r.born) / r.dur);
    if (e <= 0) continue;
    const hx = r.x0 + (r.x1 - r.x0) * e;
    const hy = r.y0 + (r.y1 - r.y0) * e;
    ctx.setLineDash([8 * S, 7 * S]);
    ctx.lineDashOffset = -((t * 150 * S) % (15 * S));
    ctx.strokeStyle = 'rgba(125, 255, 192, 0.2)';
    ctx.lineWidth = 5 * S;
    ctx.beginPath();
    ctx.moveTo(r.x0, r.y0);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = '#7dffc0';
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.moveTo(r.x0, r.y0);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.6 * S, 0, Math.PI * 2);
    ctx.fill();
  }

  // flak bursts
  const BURST_LIFE = FLAK_GROW + FLAK_HOLD + FLAK_SHRINK;
  bursts = bursts.filter((b) => t - b.born < BURST_LIFE + 0.05);
  for (const b of bursts) {
    const r = burstRadius(b, t);
    if (r < 1) continue;
    const life = t - b.born;
    const fade = life > FLAK_GROW + FLAK_HOLD ? Math.max(0, 1 - (life - FLAK_GROW - FLAK_HOLD) / FLAK_SHRINK) : 1;
    ctx.globalAlpha = 0.16 * fade;
    ctx.fillStyle = '#8dffbc';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85 * fade;
    ctx.strokeStyle = '#d9ffe9';
    ctx.lineWidth = 2.4 * S;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.95 * fade;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, Math.max(1.5, r * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // debris
  sparks = sparks.filter((sp) => t - sp.born < sp.life);
  for (const sp of sparks) {
    const e = t - sp.born;
    const x = sp.x + sp.vx * e;
    const y = sp.y + sp.vy * e + 260 * S * e * e;
    ctx.globalAlpha = Math.max(0, 1 - e / sp.life);
    ctx.fillStyle = sp.hot && e < 0.14 ? '#ffffff' : '#9fe8b8';
    ctx.fillRect(x, y, 2.2 * S, 2.2 * S);
  }
  ctx.globalAlpha = 1;

  // click flash
  const fe = t - flashAt;
  if (fe >= 0 && fe < 0.32) {
    const k = fe / 0.32;
    ctx.globalAlpha = 0.6 * (1 - k);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.arc(flashX, flashY, (8 + 150 * k) * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // HUD counters
  const inbound = warheads.filter((w) => !w.dead && !w.done).length;
  setNum(inboundEl, inbound);
  setNum(savedEl, savedCount);
  setNum(citiesEl, cities.filter((c) => c.alive).length);
}

const setNum = (el, v) => {
  if (!el || el.__v === v) return;
  el.__v = v;
  el.textContent = String(v).padStart(2, '0');
};

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));
  groundY = H - 78 * S;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#08170f');
  bgGrad.addColorStop(0.65, '#050f0a');
  bgGrad.addColorStop(1, '#04100a');
  const barH = 120 * S;
  sweepGrad = ctx.createLinearGradient(0, 0, 0, barH);
  sweepGrad.addColorStop(0, 'rgba(89, 255, 156, 0)');
  sweepGrad.addColorStop(0.5, 'rgba(89, 255, 156, 0.07)');
  sweepGrad.addColorStop(1, 'rgba(89, 255, 156, 0)');
}

layout();
window.addEventListener('resize', layout);
canvas.addEventListener('pointerdown', (e) => call(e.clientX, e.clientY, nowS()));

[1.7, 1.15, 0.6, 0.18].forEach((age) => spawnWarhead(nowS() - age, age, true));
nextSpawn = nowS() + 0.55;

render(nowS());
(function frame() {
  const t = nowS();
  update(t);
  render(t);
  requestAnimationFrame(frame);
})();
