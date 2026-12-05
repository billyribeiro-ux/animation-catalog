/**
 * Electromagnet crane. The trolley glides along a top rail toward the pointer's x. Pressing
 * energises the magnet: the cable lowers it to the scrap pile, anything within grab radius
 * snaps on, and once loaded the crane hoists to travel height — scraps dangling on stiff
 * springs, swinging behind the trolley and clumping apart from each other. Releasing cuts
 * the magnet: the load falls, bounces and settles back into the yard.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAIL_YF = 0.12; // rail height, fraction of the viewport
const YARD_YF = 0.84; // yard floor, fraction of the viewport
const TROLLEY_LERP = 6; // 1/s ease of the trolley toward pointer x
const CABLE_LERP = 3.2; // 1/s ease of the magnet toward its target depth
const GRAB_RADIUS = 112; // px around the magnet head a scrap is lifted from
const IDLE_YF = 0.3; // magnet depth when de-energised
const PICKUP_YF = 0.72; // magnet depth while hunting for scrap
const HOIST_YF = 0.44; // magnet depth once carrying a load
const SWING_K = 90; // spring of a hanging scrap
const SWING_DAMP = 8.5;
const DROP_BOUNCE = 0.28;
const SCRAP_COUNT = 26;
const CLUSTERS = [0.34, 0.5, 0.66]; // scrap pile centres, fraction of the viewport
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const loadEl = document.querySelector('[data-load]');
const travelEl = document.querySelector('[data-travel]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let railY = 0;
let yardY = 0;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');
const scraps = [];

let pressed = false;
let hoisting = false;
let pointerX = -1;
let mx = 0;
let my = 0;
let lastState = '';
let lastLoad = '';
let lastTravel = '';

function paintBackground() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bgCtx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#12171d');
  sky.addColorStop(1, '#0a0d11');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(148, 168, 190, 0.05)';
  g.lineWidth = 1;
  for (let x = 80; x < W; x += 160) {
    g.beginPath();
    g.moveTo(x, railY + 24);
    g.lineTo(x, yardY);
    g.stroke();
  }
  // the gantry beam with hazard stripes
  g.fillStyle = '#1a2027';
  g.fillRect(0, railY - 9, W, 18);
  g.save();
  g.beginPath();
  g.rect(0, railY - 9, W, 18);
  g.clip();
  for (let x = -20; x < W + 20; x += 44) {
    g.fillStyle = 'rgba(224, 163, 60, 0.55)';
    g.beginPath();
    g.moveTo(x, railY + 9);
    g.lineTo(x + 16, railY - 9);
    g.lineTo(x + 30, railY - 9);
    g.lineTo(x + 14, railY + 9);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.fillStyle = 'rgba(227, 232, 238, 0.55)';
  g.font = '500 10px ui-monospace, Menlo, monospace';
  g.textAlign = 'right';
  g.fillText('BAY 09 · SWL 9T', W - 24, railY + 4);
  // the yard floor
  g.fillStyle = '#141920';
  g.fillRect(0, yardY, W, H - yardY);
  g.strokeStyle = 'rgba(148, 168, 190, 0.22)';
  g.beginPath();
  g.moveTo(0, yardY + 0.5);
  g.lineTo(W, yardY + 0.5);
  g.stroke();
  g.strokeStyle = 'rgba(148, 168, 190, 0.07)';
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.beginPath();
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W;
    const y = yardY + 6 + rnd() * (H - yardY - 12);
    g.moveTo(x, y);
    g.lineTo(x + 10 + rnd() * 26, y);
  }
  g.stroke();
}

function makeScrap(cx, i) {
  const kinds = ['plate', 'rod', 'hex'];
  const type = kinds[i % 3];
  const cols = ['#5d6670', '#6e5f52', '#4b5563', '#66594a'];
  const s = {
    type,
    col: cols[(Math.random() * cols.length) | 0],
    rust: 'rgba(150, 84, 40, 0.5)',
    x: W * cx + (Math.random() - 0.5) * 170,
    vx: 0,
    vy: 0,
    ang: (Math.random() - 0.5) * 0.4,
    rotV: 0,
    air: false,
    attached: false,
    offX: 0,
    hang: 0,
  };
  if (type === 'plate') {
    s.w = 18 + Math.random() * 14;
    s.h = 7 + Math.random() * 4;
  } else if (type === 'rod') {
    s.w = 26 + Math.random() * 16;
    s.h = 5;
  } else {
    s.w = 6 + Math.random() * 3.5;
    s.h = s.w;
  }
  s.restY = yardY - s.h / 2 - Math.random() * 5;
  s.y = s.restY;
  return s;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  railY = H * RAIL_YF;
  yardY = H * YARD_YF;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBackground();
  for (const s of scraps) {
    s.restY = yardY - s.h / 2 - Math.random() * 5;
    if (!s.air && !s.attached) s.y = s.restY;
  }
  if (pointerX < 0) {
    pointerX = W / 2;
    mx = W / 2;
    my = H * IDLE_YF;
  }
}

stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  pointerX = Math.min(W - 80, Math.max(80, e.clientX - r.left));
  pressed = true;
});
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointerX = Math.min(W - 80, Math.max(80, e.clientX - r.left));
});
const release = () => {
  pressed = false;
  hoisting = false;
  for (const s of scraps) {
    if (s.attached) {
      s.attached = false;
      s.air = true;
      s.rotV = (Math.random() - 0.5) * 5;
    }
  }
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', release);

window.addEventListener('resize', layout);
layout();
for (let i = 0; i < SCRAP_COUNT; i++) scraps.push(makeScrap(CLUSTERS[i % CLUSTERS.length], i));

function drawScrap(s, jx) {
  ctx.save();
  ctx.translate(s.x + jx, s.y);
  ctx.rotate(s.ang);
  ctx.fillStyle = s.col;
  if (s.type === 'hex') {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const px = Math.cos(a) * s.w;
      const py = Math.sin(a) * s.w;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 13, 17, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, s.w * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, 1.6);
    ctx.fillStyle = s.rust;
    ctx.fillRect(-s.w * 0.24, -s.h / 2 + 2, s.w * 0.3, Math.max(1.5, s.h - 4));
  }
  ctx.restore();
}

function step(dt, t) {
  mx += (pointerX - mx) * Math.min(1, dt * TROLLEY_LERP);
  if (!pressed) hoisting = false;
  else {
    let load = 0;
    for (const s of scraps) if (s.attached) load++;
    // finish the descent to the pile before hoisting, so the magnet gathers a whole clump
    if (!hoisting && load > 0 && my > PICKUP_YF * H - 36) hoisting = true;
  }
  const targetY = !pressed ? IDLE_YF * H : hoisting ? HOIST_YF * H : PICKUP_YF * H;
  my += (targetY - my) * Math.min(1, dt * CABLE_LERP);

  const headY = my + 24;
  if (pressed) {
    for (const s of scraps) {
      if (s.attached || s.air) continue;
      const d = Math.hypot(s.x - mx, s.y - headY);
      if (d < GRAB_RADIUS) {
        s.attached = true;
        s.air = false;
        s.offX = (Math.random() - 0.5) * 36;
        s.hang = 42 + Math.random() * 26;
      }
    }
  }

  const hangers = [];
  for (const s of scraps) {
    if (s.attached) {
      hangers.push(s);
      const ax = mx + s.offX;
      const ay = my + 30 + s.hang;
      s.vx += ((ax - s.x) * SWING_K - s.vx * SWING_DAMP) * dt;
      s.vy += ((ay - s.y) * SWING_K * 1.3 - s.vy * SWING_DAMP * 1.2) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const targetAng = Math.max(-0.6, Math.min(0.6, s.vx * 0.004));
      s.ang += (targetAng - s.ang) * Math.min(1, dt * 6);
    } else if (s.air) {
      s.vy += 1500 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.ang += s.rotV * dt;
      s.rotV *= Math.exp(-1.4 * dt);
      if (s.y >= s.restY) {
        s.y = s.restY;
        if (Math.abs(s.vy) > 110) {
          s.vy = -s.vy * DROP_BOUNCE;
          s.vx *= 0.55;
          s.rotV = s.vx * 0.02;
        } else {
          s.vy = 0;
          s.vx = 0;
          s.air = false;
          s.ang *= 0.6;
        }
      }
    }
  }
  // clump: hanging scraps push apart so the load reads as a clump, not a stack
  for (let i = 0; i < hangers.length; i++) {
    for (let j = i + 1; j < hangers.length; j++) {
      const a = hangers[i];
      const b = hangers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 && d > 0.01) {
        const f = ((30 - d) / 30) * 300 * dt;
        a.vx -= (dx / d) * f;
        a.vy -= (dy / d) * f * 0.4;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f * 0.4;
      }
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  for (let i = 0; i < scraps.length; i++) {
    const s = scraps[i];
    if (s.attached) continue;
    let jx = 0;
    if (pressed && !s.air) {
      const d = Math.abs(s.x - mx);
      if (d < 190) jx = Math.sin(t * 46 + i * 7) * 0.9 * (1 - d / 190);
    }
    drawScrap(s, jx);
  }

  if (pressed) {
    // field rings around the head
    for (let k = 0; k < 2; k++) {
      const p = ((t * 1.3 + k * 0.5) % 1);
      ctx.strokeStyle = `rgba(255, 107, 61, ${(1 - p) * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my + 24, 16 + p * 78, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const s of scraps) {
      if (!s.attached) continue;
      ctx.strokeStyle = 'rgba(255, 107, 61, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, my + 24);
      ctx.lineTo(s.x, s.y - s.h / 2);
      ctx.stroke();
    }
  }

  // cable, trolley, magnet head
  ctx.strokeStyle = '#55606c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mx, railY + 15);
  ctx.lineTo(mx, my - 20);
  ctx.stroke();
  ctx.fillStyle = '#2b333d';
  ctx.fillRect(mx - 32, railY - 7, 64, 12);
  ctx.fillStyle = '#12161b';
  ctx.beginPath();
  ctx.arc(mx - 22, railY + 6, 6, 0, Math.PI * 2);
  ctx.arc(mx + 22, railY + 6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pressed ? '#ff6b3d' : '#3a4650';
  ctx.beginPath();
  ctx.arc(mx + 26, railY - 2, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#39434e';
  ctx.strokeStyle = 'rgba(227, 232, 238, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx - 33, my, 66, 40, 5);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = pressed ? 'rgba(255, 107, 61, 0.7)' : 'rgba(148, 168, 190, 0.3)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(mx - 18 + k * 18, my + 40, 8, 0, Math.PI);
    ctx.stroke();
  }

  for (const s of scraps) {
    if (s.attached) drawScrap(s, 0);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  step(dt, t);
  render(t);

  const state = pressed ? 'ENERGISED' : 'IDLE';
  if (state !== lastState) {
    stateEl.textContent = state;
    stateEl.classList.toggle('on', pressed);
    lastState = state;
  }
  let load = 0;
  for (const s of scraps) if (s.attached) load++;
  const loadText = `${(load * 0.18).toFixed(1)} t`;
  if (loadText !== lastLoad) {
    loadEl.textContent = loadText;
    lastLoad = loadText;
  }
  const travel = `${mx >= W / 2 ? '+' : ''}${Math.round((mx - W / 2) * 1.4).toString().padStart(4, '0')} mm`;
  if (travel !== lastTravel) {
    travelEl.textContent = travel;
    lastTravel = travel;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
