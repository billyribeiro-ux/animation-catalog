/**
 * Fairground shooting gallery. The pointer is the air rifle's sight: tin ducks slide both ways
 * on two brass rails, and when the aim holds steady for a beat the rifle fires a lead ball at
 * the nearest bird, which pings over backwards around its rail pin. Each parked aim fires once.
 * The rails begin at a return shed to the right of the copy block: taken birds slide in
 * behind it and fresh ones come back out. The brass counter starts the bout at eight: the
 * tenth hit flips the wheel to zero, sweeps the discs off the wire and pops a fresh row.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SETTLE_MS = 200;   // how long the aim must rest before the rifle fires
const PELLET_MS = 120;   // flight time of the lead ball
const FLIP_MS = 450;     // a duck's tumble over its pin
const PICK_R = 190;      // how far the sight will take a duck from the aim point
const START_HITS = 8;    // the bout opens with eight already on the brass
const BOUT = 10;         // hits before the brass resets the row
const DUCK_SPEED = 210;  // px per second along a rail
const PER_RAIL = 5;      // ducks on each rail
const SHED_W = 150;      // width of the return shed at the left end of a rail
const SHED_IN = 75;      // how far inside the shed a duck wraps back around
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const chipEl = document.querySelector('[data-chip]');
const plaqueEl = document.querySelector('[data-plaque]');
const copyEl = document.querySelector('.copy');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutBack = (t) => 1 + 2.70158 * ((t - 1) ** 3) + 1.70158 * ((t - 1) ** 2);

let W = 1;
let H = 1;
let DPR = 1;
let U = 1;
let BX = 0; // the rails begin at the return shed, just right of the copy block

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = H / 720;
  const copyBox = copyEl ? copyEl.getBoundingClientRect() : null;
  BX = copyBox ? copyBox.right + 2 : W * 0.4;
}

const ducks = [];
for (let rail = 0; rail < 2; rail++) {
  for (let i = 0; i < PER_RAIL; i++) {
    ducks.push({
      rail,
      dir: rail === 0 ? 1 : -1,
      phase: (i + rail * 0.37) / PER_RAIL,
      down: false,
      flipAt: 0,
      popAt: 0,
    });
  }
}

const V = {
  inside: false, px: -1, py: -1, pt: 0,
  rx: 0, ry: 0, aimInit: false, fired: false, cool: 0, shotAt: -9999,
};
const pellets = [];
const sparks = [];
let hits = START_HITS;
const hitTimes = [0, 0, 0, 0, 0, 0, 0, 0]; // eight discs already hang on the wire when the bout opens
let R = null; // reset schedule

window.addEventListener('pointermove', (e) => {
  // A fresh sweep of the aim re-arms the rifle; a resting aim fires once.
  if (V.px >= 0 && Math.hypot(e.clientX - V.px, e.clientY - V.py) > 6) V.fired = false;
  V.px = e.clientX;
  V.py = e.clientY;
  V.pt = e.timeStamp;
  V.inside = true;
});

new ResizeObserver(resize).observe(stage);
resize();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

function railY(rail) {
  return H * (rail === 0 ? 0.46 : 0.66);
}

function duckX(duck, now) {
  const x0 = BX + SHED_IN;
  const x1 = W + 160;
  const span = x1 - x0;
  const raw01 = (((duck.phase + (DUCK_SPEED * now) / 1000 / span) % 1) + 1) % 1;
  return duck.dir > 0 ? x0 + raw01 * span : x1 - raw01 * span;
}

function fire(now) {
  // The sight takes the nearest standing duck within reach; otherwise the ball smacks the back wall.
  let best = null;
  let bestD = PICK_R;
  for (const duck of ducks) {
    if (duck.down) continue;
    const dx = duckX(duck, now) - V.rx;
    const dy = railY(duck.rail) - 36 * U - V.ry;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = duck;
    }
  }
  const ang = Math.atan2(V.ry - H * 0.875, V.rx - W * 0.5);
  const mx = W * 0.5 + Math.cos(ang) * 336 * U;
  const my = H * 0.875 + Math.sin(ang) * 336 * U;
  pellets.push({ at: now, duck: best, mx, my, done: false });
  V.shotAt = now;
  V.cool = now + 300;
  V.fired = true;
}

function resolvePellet(p, now) {
  p.done = true;
  if (!p.duck) return;
  const x = duckX(p.duck, now);
  const y = railY(p.duck.rail) - 36 * U;
  p.duck.down = true;
  p.duck.flipAt = now;
  sparks.push({ x, y, at: now });
  if (R) return;
  hits += 1;
  hitTimes.push(now);
  if (hits >= BOUT) {
    R = {
      flipAt: now + 60,
      zeroAt: now + 700,
      popAt: now + 1100,
      end: now + 2700,
      flipped: false,
      zeroed: false,
      popped: false,
    };
  }
}

function drawDuck(duck, now) {
  const u = U;
  const x = duckX(duck, now);
  const baseY = railY(duck.rail) + 6 * u;
  let scale = 1;
  if (duck.popAt && now < duck.popAt + 220) {
    const pt = clamp((now - duck.popAt) / 220, 0, 1);
    scale = pt === 0 ? 0 : easeOutBack(pt);
  }
  ctx.save();
  ctx.translate(x, baseY);
  if (duck.down) {
    const ft = clamp((now - duck.flipAt) / FLIP_MS, 0, 1);
    ctx.rotate(-duck.dir * Math.PI * easeOutBack(ft));
  }
  ctx.scale(duck.dir * scale, scale);
  ctx.fillStyle = '#8d969c';
  ctx.beginPath();
  ctx.ellipse(0, -22 * u, 30 * u, 13 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9c1c6';
  ctx.beginPath();
  ctx.ellipse(0, -32 * u, 34 * u, 21 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-30 * u, -40 * u);
  ctx.lineTo(-48 * u, -54 * u);
  ctx.lineTo(-22 * u, -48 * u);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(24 * u, -54 * u, 13 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a13b';
  ctx.beginPath();
  ctx.moveTo(35 * u, -56 * u);
  ctx.lineTo(50 * u, -52 * u);
  ctx.lineTo(35 * u, -48 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c242b';
  ctx.beginPath();
  ctx.arc(27 * u, -57 * u, 2.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#bf4a34';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.arc(-4 * u, -34 * u, 15 * u, -0.85 * Math.PI, -0.15 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#3a4147';
  ctx.fillRect(-5 * u, -8 * u, 10 * u, 8 * u);
  ctx.restore();
}

function draw(now) {
  const u = U;

  // Back wall and striped awning.
  const wall = ctx.createRadialGradient(W * 0.5, H * 0.42, 80, W * 0.5, H * 0.5, H);
  wall.addColorStop(0, '#1b3d29');
  wall.addColorStop(1, '#0d2015');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  const stripe = 68;
  for (let x = 0, i = 0; x < W + stripe; x += stripe, i++) {
    ctx.fillStyle = i % 2 ? '#e8d9b8' : '#a83a2c';
    ctx.fillRect(x, 0, stripe, H * 0.072);
    ctx.beginPath();
    ctx.arc(x + stripe / 2, H * 0.072, stripe / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(6, 16, 10, 0.35)';
  ctx.fillRect(0, H * 0.072 + stripe / 2 - 4, W, 8);

  // Brass rails on posts.
  for (let rail = 0; rail < 2; rail++) {
    const y = railY(rail);
    ctx.fillStyle = 'rgba(6, 16, 10, 0.5)';
    for (let x = BX + SHED_W + 18; x < W; x += 190) ctx.fillRect(x, y, 9 * u, 26 * u);
    const brass = ctx.createLinearGradient(0, y - 4 * u, 0, y + 6 * u);
    brass.addColorStop(0, '#c79b46');
    brass.addColorStop(1, '#8f6a2e');
    ctx.fillStyle = brass;
    ctx.fillRect(BX, y - 3 * u, W - BX, 6 * u);
  }

  // The wire of taken discs, top right.
  const wireY = H * 0.16;
  ctx.strokeStyle = 'rgba(212, 175, 96, 0.55)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(W * 0.7, wireY);
  ctx.lineTo(W * 0.965, wireY);
  ctx.stroke();
  const fly = R && now > R.flipAt ? clamp((now - R.flipAt) / 400, 0, 1) : 0;
  for (let i = 0; i < hitTimes.length; i++) {
    const drop = clamp((now - hitTimes[i]) / 300, 0, 1);
    const swing = drop < 1 ? Math.sin(drop * 9) * (1 - drop) * 5 * u : 0;
    const dx = W * 0.715 + i * W * 0.024 + fly * fly * W * 0.3;
    if (dx > W + 30) continue;
    ctx.globalAlpha = 1 - fly;
    ctx.fillStyle = '#c2c9cf';
    ctx.beginPath();
    ctx.ellipse(dx, wireY + (13 + (1 - easeOutBack(drop)) * -30 + swing) * u, 9 * u, 12 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d757c';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const duck of ducks) drawDuck(duck, now);

  // The return sheds at the left end of each rail: taken birds slide in behind them and
  // fresh ones come back out, so the copy block keeps clear ground to its left.
  for (let rail = 0; rail < 2; rail++) {
    const y = railY(rail);
    const top = y - 84 * u;
    const w = SHED_W * u;
    ctx.fillStyle = '#16331f';
    ctx.fillRect(BX, top, w, y + 28 * u - top);
    ctx.fillStyle = 'rgba(4, 12, 7, 0.5)';
    ctx.fillRect(BX + w - 30 * u, top + 24 * u, 30 * u, y + 12 * u - top - 24 * u);
    ctx.fillStyle = '#8f6a2e';
    ctx.fillRect(BX, y + 6 * u, w, 3 * u);
    const st = 14 * u;
    for (let sx = BX, i = 0; sx < BX + w; sx += st, i++) {
      const sw = Math.min(st, BX + w - sx);
      ctx.fillStyle = i % 2 ? '#e8d9b8' : '#a83a2c';
      ctx.fillRect(sx, top, sw, 11 * u);
      ctx.beginPath();
      ctx.arc(sx + sw / 2, top + 11 * u, sw / 2, 0, Math.PI);
      ctx.fill();
    }
  }

  // Ping sparks where a duck was taken.
  for (const s of sparks) {
    const t = (now - s.at) / 500;
    if (t < 0 || t > 1) continue;
    const r0 = (10 + 34 * t) * u;
    ctx.strokeStyle = `rgba(255, 217, 138, ${1 - t})`;
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r0, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + t * 0.6;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(ang) * r0, s.y + Math.sin(ang) * r0);
      ctx.lineTo(s.x + Math.cos(ang) * (r0 + 9 * u), s.y + Math.sin(ang) * (r0 + 9 * u));
      ctx.stroke();
    }
  }

  // Lead balls in flight.
  for (const p of pellets) {
    if (p.done) continue;
    const tt = clamp((now - p.at) / PELLET_MS, 0, 1);
    const tx = p.duck ? duckX(p.duck, now) : p.tx;
    const ty = p.duck ? railY(p.duck.rail) - 36 * u : p.ty;
    const x = p.mx + (tx - p.mx) * tt;
    const y = p.my + (ty - p.my) * tt;
    ctx.strokeStyle = 'rgba(255, 207, 125, 0.7)';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(x - (tx - p.mx) * 0.06, y - (ty - p.my) * 0.06);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#ffcf7d';
    ctx.beginPath();
    ctx.arc(x, y, 4.5 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // The rifle, pivoting at its plinth toward the sight.
  const pvx = W * 0.5;
  const pvy = H * 0.875;
  const ang = Math.atan2(V.ry - pvy, V.rx - pvx);
  const recoil = Math.max(0, 1 - (now - V.shotAt) / 150);
  ctx.fillStyle = '#0b1c12';
  ctx.beginPath();
  ctx.ellipse(pvx, pvy + 26 * u, 70 * u, 16 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(pvx, pvy);
  ctx.rotate(ang);
  ctx.translate(-recoil * 9 * u, 0);
  ctx.fillStyle = '#6b4426';
  ctx.beginPath();
  ctx.moveTo(-78 * u, -6 * u);
  ctx.lineTo(24 * u, -13 * u);
  ctx.lineTo(30 * u, 9 * u);
  ctx.lineTo(-70 * u, 16 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3f45';
  ctx.fillRect(20 * u, -7 * u, 316 * u, 11 * u);
  ctx.fillStyle = '#565d64';
  ctx.fillRect(322 * u, -9.5 * u, 14 * u, 16 * u);
  ctx.fillRect(296 * u, -14 * u, 8 * u, 8 * u);
  ctx.restore();

  // The sight: ring, ticks and the lead ball.
  const parked = V.inside && now - V.pt > SETTLE_MS;
  const rr = (parked ? 15 : 20) * u;
  ctx.strokeStyle = parked ? 'rgba(255, 217, 138, 0.95)' : 'rgba(240, 238, 220, 0.85)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(V.rx, V.ry, rr, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a2 = (k / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(V.rx + Math.cos(a2) * (rr + 4 * u), V.ry + Math.sin(a2) * (rr + 4 * u));
    ctx.lineTo(V.rx + Math.cos(a2) * (rr + 12 * u), V.ry + Math.sin(a2) * (rr + 12 * u));
    ctx.stroke();
  }
  const lead = ctx.createRadialGradient(V.rx - 1.5 * u, V.ry - 1.5 * u, 1, V.rx, V.ry, 5 * u);
  lead.addColorStop(0, '#9aa2aa');
  lead.addColorStop(1, '#4d545b');
  ctx.fillStyle = lead;
  ctx.beginPath();
  ctx.arc(V.rx, V.ry, 5 * u, 0, Math.PI * 2);
  ctx.fill();
}

let prev = performance.now();
let lastCount = '';

function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (!V.aimInit) {
    V.rx = W * 0.62;
    V.ry = H * 0.56;
    V.aimInit = true;
  }
  const k = 1 - Math.exp(-dt * 14);
  const tx = V.inside ? V.px : W * 0.62;
  const ty = V.inside ? V.py : H * 0.56;
  V.rx += (tx - V.rx) * k;
  V.ry += (ty - V.ry) * k;

  if (V.inside && !V.fired && now - V.pt > SETTLE_MS && now >= V.cool) fire(now);

  for (const p of pellets) {
    if (!p.done && now - p.at >= PELLET_MS) {
      if (!p.duck) {
        const a = Math.atan2(V.ry - H * 0.875, V.rx - W * 0.5);
        p.tx = V.rx;
        p.ty = V.ry;
        sparks.push({ x: p.tx, y: p.ty, at: now });
      }
      resolvePellet(p, now);
    }
  }
  while (pellets.length > 8) pellets.shift();
  while (sparks.length > 12) sparks.shift();

  if (R) {
    if (!R.zeroed) {
      // The brass reads the full ten from the tenth hit until the wheel flips it to zero.
      const c = String(hits).padStart(2, '0');
      if (c !== lastCount) {
        lastCount = c;
        countEl.textContent = c;
      }
    }
    if (!R.flipped && now >= R.flipAt) {
      R.flipped = true;
      plaqueEl.classList.add('on');
      chipEl.classList.add('flip');
    }
    if (!R.zeroed && now >= R.zeroAt) {
      R.zeroed = true;
      hits = 0;
      hitTimes.length = 0;
      const c = '00';
      if (c !== lastCount) {
        lastCount = c;
        countEl.textContent = c;
      }
      chipEl.classList.remove('flip');
    }
    if (!R.popped && now >= R.popAt) {
      R.popped = true;
      ducks.forEach((duck, i) => {
        duck.down = false;
        duck.popAt = now + i * 55;
      });
    }
    if (now >= R.end) {
      plaqueEl.classList.remove('on');
      R = null;
    }
  } else {
    const c = String(hits).padStart(2, '0');
    if (c !== lastCount) {
      lastCount = c;
      countEl.textContent = c;
    }
  }

  draw(now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
