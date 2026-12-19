/**
 * Candle gutter & drip.
 *
 * A brass chamberstick candle chases the pointer on a spring. The flame leans against the
 * motion (buoyancy) and sheds beads of wax that run down its side when it tips; a fast sweep
 * of the pointer gutters an established flame out (a young one is sheltered), smoke streams
 * from the wick, and after a breath a match swings in and relights it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GUTTER_SPEED = 1800; // px/s pointer step that counts as a sweeping draft
const GUTTER_FRAMES = 3;   // consecutive fast steps that gutter the flame
const MIN_LIT_AGE = 1.5;   // seconds a freshly lit flame is sheltered from a sweep
const RELIGHT_DELAY = 0.9; // seconds of smoke before the match strikes
const FLARE_TIME = 1.5;    // seconds the relight flare holds bright
const REGROW_TIME = 0.75;  // seconds for the flame to grow back
const FOLLOW = 9;          // how hard the holder chases the pointer
const LEAN_GAIN = 0.0009;  // flame radians per px/s of pointer motion
const DRIP_ANGLE = 0.22;   // radians of lean that sheds a wax bead
const DRIP_GAP = 0.4;      // seconds between wax beads
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const countEl = document.querySelector('[data-count]');
const stage = document.querySelector('[data-stage]');
const copyEl = document.querySelector('.copy');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2, H = 2, S = 1, mantelY = 2, snapped = false;
// keep the carried ensemble clear of the copy block and the frame edges in every frame
const bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
let bgGrad, vgGrad, mantelGrad;
const grain = [];

const pointer = { x: 0, y: 0 };
const holder = { x: 0, y: 0 };
let vx = 0, lean = 0, flameS = 1;
let lit = true, outT = -10, flareT = -10, litAt = -10;
let fast = 0, lastMoveT = -1, lastMX = 0, lastMY = 0;
let dripCount = 0, lastDrip = -10, lastPuff = -10;
let chipText = '', waxText = '';
const beads = [], setWax = [], puffs = [], sparks = [];

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // the whole ensemble (holder, candle, flame, match, beads, smoke) drawn 1.7x so it reads
  // as the hero of the frame: the candle stands ~340 px from holder base to candle top
  S = Math.max(0.75, Math.min(1.25, H / 720)) * 1.7;
  mantelY = Math.round(H * 0.86);
  // the group reaches 86*S left, 136*S right (handle ring) and ~290*S up (flame tip) of the holder point
  const copyLeft = copyEl.getBoundingClientRect().left;
  bounds.minX = 24 + 86 * S;
  bounds.maxX = copyLeft - 24 - 136 * S;
  bounds.minY = 290 * S + 40;
  bounds.maxY = mantelY - 6 * S;
  if (!snapped) {
    pointer.x = Math.max(bounds.minX, Math.min(bounds.maxX, W * 0.24));
    pointer.y = Math.max(bounds.minY, Math.min(bounds.maxY, H * 0.8));
    holder.x = pointer.x;
    holder.y = pointer.y;
    snapped = true;
  }
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#1a1510');
  bgGrad.addColorStop(1, '#0f0b08');
  vgGrad = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.32, W / 2, H * 0.5, H * 0.92);
  vgGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vgGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
  mantelGrad = ctx.createLinearGradient(0, mantelY, 0, H);
  mantelGrad.addColorStop(0, '#2a1e13');
  mantelGrad.addColorStop(1, '#150f0a');
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  grain.length = 0;
  for (let i = 0; i < 16; i++) {
    grain.push({ x: rnd() * W, y: mantelY + 12 + rnd() * Math.max(4, H - mantelY - 20), len: 40 + rnd() * 130 });
  }
}
layout();
window.addEventListener('resize', layout);

function onMove(e) {
  if (lastMoveT >= 0) {
    const dtMs = Math.max(4, e.timeStamp - lastMoveT);
    const speed = (Math.hypot(e.clientX - lastMX, e.clientY - lastMY) / dtMs) * 1000;
    fast = speed > GUTTER_SPEED ? fast + 1 : 0;
    vx += (speed - vx) * 0.6;
  }
  lastMoveT = e.timeStamp;
  lastMX = e.clientX;
  lastMY = e.clientY;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
}
stage.addEventListener('pointermove', onMove);
stage.addEventListener('pointerdown', onMove);

function flameLayer(h, w, fill) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w, -h * 0.3, -w * 0.52, -h * 0.84, 0, -h);
  ctx.bezierCurveTo(w * 0.52, -h * 0.84, w, -h * 0.3, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shedBead(side) {
  // a bead clings to the candle wall and runs down it before it lets go and falls
  beads.push({ cling: true, side, off: 26 * S, r: 4 + Math.random() * 2, sp: 82 + Math.random() * 26, x: 0, y: 0, vx: 0, vy: 0 });
}

let prev = 0;
function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (t - prev) || 0.016));
  prev = t;

  // physics — chase a target kept inside the clear-of-copy bounds
  const k = 1 - Math.exp(-dt * FOLLOW);
  const tx = Math.max(bounds.minX, Math.min(bounds.maxX, pointer.x));
  const ty = Math.max(bounds.minY, Math.min(bounds.maxY, pointer.y));
  holder.x += (tx - holder.x) * k;
  holder.y += (ty - holder.y) * k;
  vx *= Math.exp(-dt * 6);
  if (t * 1000 - lastMoveT > 120) fast = 0;
  const leanTarget = Math.max(-0.6, Math.min(0.6, -vx * LEAN_GAIN));
  lean += (leanTarget - lean) * Math.min(1, dt * 7);

  // a sweep gutters only an established flame: a freshly lit one is sheltered from the draft
  if (lit && t - litAt > MIN_LIT_AGE && fast >= GUTTER_FRAMES) {
    lit = false;
    outT = t;
    fast = 0;
    // the gust that snuffs the flame shakes a bead of wax loose down the tipped side
    dripCount++;
    lastDrip = t;
    shedBead(lean < 0 ? -1 : 1);
  }
  if (!lit && t - outT > RELIGHT_DELAY && t - flareT > 1.4) {
    lit = true;
    litAt = t;
    flareT = t;
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const sp = 140 + Math.random() * 260;
      sparks.push({ x: holder.x, y: holder.y - 212 * S, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, born: t, life: 0.4 + Math.random() * 0.35 });
    }
  }
  flameS = lit ? Math.min(1, flameS + dt / REGROW_TIME) : Math.max(0, flameS - dt * 9);

  const wx = holder.x;
  const yC = holder.y - 200 * S;
  const wickTop = yC - 12 * S;

  if (lit && flameS > 0.85 && Math.abs(lean) > DRIP_ANGLE && t - lastDrip > DRIP_GAP) {
    shedBead(lean > 0 ? 1 : -1);
    dripCount++;
    lastDrip = t;
  }
  const baseOff = holder.y - 10 * S - yC; // how far down the wall a bead can cling
  for (let i = beads.length - 1; i >= 0; i--) {
    const b = beads[i];
    if (b.cling) {
      b.off += b.sp * dt * S;
      if (b.off >= baseOff) {
        b.cling = false;
        b.x = wx + b.side * 23 * S;
        b.y = yC + b.off;
        b.vx = b.side * 12;
        b.vy = 30;
      }
    } else {
      b.vy += 1700 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= mantelY - 3) {
        setWax.push({ x: b.x, r: b.r });
        if (setWax.length > 16) setWax.shift();
        beads.splice(i, 1);
      }
    }
  }
  if (!lit && t - outT < RELIGHT_DELAY + 0.3 && t - lastPuff > 0.055) {
    puffs.push({ x: wx + (Math.random() * 8 - 4), y: wickTop - 6, born: t, ph: Math.random() * 6.28 });
    lastPuff = t;
  }
  for (let i = puffs.length - 1; i >= 0; i--) if (t - puffs[i].born > 1.15) puffs.splice(i, 1);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vy += 1100 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (t - s.born > s.life) sparks.splice(i, 1);
  }

  // ---- draw ----
  const flick = Math.sin(t * 11) * 0.5 + Math.sin(t * 17.3 + 1.7) * 0.35 + Math.sin(t * 5.1) * 0.15;
  const flareAge = t - flareT;
  const flareP = Math.max(0, Math.min(1, flareAge / (FLARE_TIME + 0.3)));
  const flareOn = lit && flareAge >= 0 && flareAge < FLARE_TIME + 0.3;

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = mantelGrad;
  ctx.fillRect(0, mantelY, W, H - mantelY);
  ctx.fillStyle = 'rgba(94, 68, 40, 0.8)';
  ctx.fillRect(0, mantelY, W, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (const g of grain) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + g.len, g.y);
    ctx.stroke();
  }
  for (const w of setWax) {
    ctx.beginPath();
    ctx.ellipse(w.x, mantelY - 2, w.r + 2, w.r * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(238, 220, 178, 0.92)';
    ctx.fill();
  }

  const glowR = 250 * S * (0.75 + 0.45 * flameS) + (flareOn ? 90 * S * (1 - flareP) : 0);
  const glow = ctx.createRadialGradient(wx, wickTop - 30 * S, 0, wx, wickTop - 30 * S, Math.max(20, glowR));
  glow.addColorStop(0, `rgba(255, 164, 72, ${0.07 + 0.16 * flameS + (flareOn ? 0.22 * (1 - flareP) : 0)})`);
  glow.addColorStop(1, 'rgba(255, 164, 72, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (const p of puffs) {
    const age = t - p.born;
    const px = p.x + Math.sin(age * 2.6 + p.ph) * 9 - age * 12;
    const py = p.y - age * 95;
    const r = 5 + age * 24;
    const a = Math.max(0, 1 - age / 1.15);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(146, 153, 164, ${a * 0.38})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py - r * 0.15, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(224, 229, 238, ${a * 0.7})`;
    ctx.fill();
  }
  for (const s of sparks) {
    const a = Math.max(0, 1 - (t - s.born) / s.life);
    ctx.strokeStyle = `rgba(255, 213, 128, ${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.02, s.y - s.vy * 0.02);
    ctx.stroke();
  }

  // the chamberstick assembly
  const hx = holder.x;
  const hy = holder.y;
  ctx.beginPath(); ctx.ellipse(hx, hy + 10 * S, 34 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#3d2a12'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, hy, 86 * S, 16 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#8f6728'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, hy - 5 * S, 86 * S, 13 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#b9873c'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, hy - 7 * S, 62 * S, 9 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#6b4b20'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, hy - 7 * S, 30 * S, 5 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#e9dcb8'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 60 * S, hy - 26 * S); ctx.lineTo(hx + 90 * S, hy - 26 * S);
  ctx.strokeStyle = '#8f6728'; ctx.lineWidth = 10 * S; ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 112 * S, hy - 24 * S, 24 * S, 0, Math.PI * 2);
  ctx.strokeStyle = '#96682c'; ctx.lineWidth = 9 * S; ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 112 * S, hy - 24 * S, 24 * S, Math.PI * 1.05, Math.PI * 1.75);
  ctx.strokeStyle = '#dfb264'; ctx.lineWidth = 3 * S; ctx.stroke();

  const bodyH = hy - 4 * S - yC;
  const grad = ctx.createLinearGradient(hx - 26 * S, 0, hx + 26 * S, 0);
  grad.addColorStop(0, '#f6ecd6');
  grad.addColorStop(0.55, '#eeddc0');
  grad.addColorStop(1, '#d3bf9c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(hx - 26 * S, yC, 52 * S, Math.max(10, bodyH), [10 * S, 10 * S, 3 * S, 3 * S]);
  ctx.fill();
  ctx.fillStyle = '#e7dabb';
  ctx.beginPath(); ctx.roundRect(hx - 22 * S, yC + 10 * S, 9 * S, 36 * S, 4 * S); ctx.fill();
  ctx.beginPath(); ctx.roundRect(hx + 14 * S, yC + 8 * S, 8 * S, 24 * S, 4 * S); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, yC, 26 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#e0d0ae'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx, yC - S, 17 * S, 5 * S, 0, 0, Math.PI * 2); ctx.fillStyle = '#f4ead0'; ctx.fill();
  ctx.fillStyle = '#241b12';
  ctx.fillRect(wx - 1.5 * S, yC - 12 * S, 3 * S, 13 * S);

  if (flameS > 0.02) {
    const fh = 74 * S * flameS * (0.92 + 0.13 * flick);
    const fw = 15 * S * (0.8 + 0.35 * flameS);
    ctx.save();
    ctx.translate(wx, wickTop + 2);
    ctx.rotate(lean);
    flameLayer(fh, fw, 'rgba(255, 122, 36, 0.95)');
    flameLayer(fh * 0.66, fw * 0.62, 'rgba(255, 197, 92, 0.95)');
    flameLayer(fh * 0.38, fw * 0.36, 'rgba(255, 243, 211, 0.95)');
    ctx.beginPath();
    ctx.ellipse(0, -2, fw * 0.34, fh * 0.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(112, 160, 255, 0.5)';
    ctx.fill();
    ctx.restore();
  } else {
    const ea = Math.max(0, 1 - (t - outT) / 0.8);
    if (ea > 0) {
      ctx.beginPath();
      ctx.arc(wx, wickTop, 3.2 * S, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 96, 48, ${ea})`;
      ctx.fill();
    }
  }

  if (lit && flareAge >= 0 && flareAge < FLARE_TIME + 0.85) {
    const a = flareAge < FLARE_TIME ? 1 : Math.max(0, 1 - (flareAge - FLARE_TIME) / 0.45);
    const mx = hx + 78 * S;
    const my = hy - 18 * S;
    const tipX = wx + 3 * S;
    const tipY = wickTop + 4;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#e6d2a2';
    ctx.lineWidth = 5.5 * S;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx + (tipX - mx) * 0.18, my + (tipY - my) * 0.18, 6 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcf6e';
    ctx.fill();
    if (flareAge < FLARE_TIME) {
      const fp = 1 - flareAge / FLARE_TIME;
      ctx.strokeStyle = `rgba(255, 236, 190, ${fp})`;
      ctx.lineWidth = 2.5 * S;
      ctx.beginPath();
      ctx.moveTo(wx - 26 * S, wickTop - 18 * S);
      ctx.lineTo(wx + 26 * S, wickTop - 18 * S);
      ctx.moveTo(wx, wickTop - 44 * S);
      ctx.lineTo(wx, wickTop + 8 * S);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const b of beads) {
    const bx = b.cling ? wx + b.side * 23 * S : b.x;
    const by = b.cling ? yC + b.off : b.y;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b54a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 236, 190, 0.85)';
    ctx.fill();
  }

  ctx.fillStyle = vgGrad;
  ctx.fillRect(0, 0, W, H);

  let st;
  if (lit) st = flareAge >= 0 && flareAge < FLARE_TIME + 0.9 ? 'relit — flare' : 'flame lit';
  else st = t - outT < 0.35 ? 'guttered — out' : 'streaming smoke';
  if (st !== chipText) { chipText = st; stateEl.textContent = st; }
  const ctext = `wax ${dripCount}`;
  if (ctext !== waxText) { waxText = ctext; countEl.textContent = ctext; }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
