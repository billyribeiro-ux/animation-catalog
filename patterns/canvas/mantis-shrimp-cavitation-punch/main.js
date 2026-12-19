/**
 * A peacock mantis shrimp fires its raptorial club into a snail's shell. The
 * whole scene is a pure function of the clock: the cocked hold, the whip of the
 * strike, the cavitation flash and shockwave ring, the shell cracking apart.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE = { t0: 1.8, t1: 2.52 }; // the club sweeps out
const IMPACT = 2.52; // the club meets the shell
const FLASH = { t0: 2.52, t1: 3.42, peak: 2.66 }; // cavitation flash window
const RING = { t0: 2.52, life: 1.18 }; // shockwave ring
const RING2 = { t0: 2.66, life: 1.0 }; // fainter second ring
const CRACKS = { t0: 2.55, t1: 3.35 }; // crack lines grow
const CHIPS = { t0: 2.62 }; // chips knocked off the shell
const SPLIT = { t0: 3.1, t1: 3.42 }; // a wedge of shell falls away
const RECOIL = { t0: 3.15, t1: 4.35 }; // the arm folds back
const SNAIL = { x: 0.7, y: 0.525 }; // snail shell centre
const SHRIMP = { x: 0.42, y: 0.73 }; // shrimp body centre
const BODY_LEN = 330; // px at a 720-tall frame
const MERUS = 145; // upper arm segment, px at 720p
const CLUB = 115; // club segment, px at 720p
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1;
let waterGrad, glowGrad, sandGrad, rockGrad, flashGrad;
let spots = [], cracks = [], chips = [], motes = [], pebbles = [];
let impact = { x: 0, y: 0 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = clamp(H / 720, 0.7, 1.3);

  waterGrad = ctx.createLinearGradient(0, 0, 0, H);
  waterGrad.addColorStop(0, '#1b2140');
  waterGrad.addColorStop(0.5, '#2a2c52');
  waterGrad.addColorStop(1, '#191730');
  glowGrad = ctx.createRadialGradient(0.16 * W, 0.04 * H, 0, 0.16 * W, 0.04 * H, 0.55 * W);
  glowGrad.addColorStop(0, 'rgba(224,138,64,0.22)');
  glowGrad.addColorStop(1, 'rgba(224,138,64,0)');
  sandGrad = ctx.createLinearGradient(0, 0.8 * H, 0, H);
  sandGrad.addColorStop(0, '#2e2a3e');
  sandGrad.addColorStop(1, '#1d1a2b');
  rockGrad = ctx.createLinearGradient(0, 0.44 * H, 0, H);
  rockGrad.addColorStop(0, '#38334a');
  rockGrad.addColorStop(1, '#211d2e');
  impact = { x: SNAIL.x * W - 50 * S, y: SNAIL.y * H + 5 * S };
  flashGrad = ctx.createRadialGradient(impact.x, impact.y, 0, impact.x, impact.y, 175 * S);
  flashGrad.addColorStop(0, 'rgba(255,244,214,1)');
  flashGrad.addColorStop(0.35, 'rgba(255,214,150,0.85)');
  flashGrad.addColorStop(1, 'rgba(255,190,110,0)');

  let seed = 37;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  spots = [];
  for (let i = 0; i < 12; i++) spots.push({ x: (rnd() - 0.5) * 0.9, y: (rnd() - 0.5) * 1.3, r: (2 + rnd() * 3.4) * S });
  cracks = [];
  for (let i = 0; i < 5; i++) {
    const dir = -0.75 + i * 0.42;
    const pts = [[0, 0]];
    let a = dir, x = 0, y = 0;
    for (let k = 0; k < 3; k++) {
      a += (rnd() - 0.5) * 0.5;
      const len = (24 + rnd() * 16) * S;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      pts.push([x, y]);
    }
    cracks.push(pts);
  }
  chips = [];
  for (let i = 0; i < 5; i++) chips.push({ vx: -(20 + rnd() * 70) * S, vy: -(50 + rnd() * 110) * S, r: (3 + rnd() * 4) * S, rot: rnd() * 6, rest: { x: (0.63 + rnd() * 0.05) * W, y: (0.632 + rnd() * 0.02) * H } });
  motes = [];
  for (let i = 0; i < 10; i++) motes.push({ x: rnd() * W, y: rnd() * H, r: (1 + rnd() * 1.8) * S, a: 0.08 + rnd() * 0.14, sp: 7 + rnd() * 12 });
  pebbles = [];
  for (let i = 0; i < 7; i++) pebbles.push({ x: rnd() * 0.5 * W, y: (0.84 + rnd() * 0.13) * H, r: (3 + rnd() * 6) * S });
}

function armAngles(t) {
  let a1 = 2.95, a2 = -0.55;
  if (t < STRIKE.t0) {
    a1 += Math.sin(t * 42) * 0.008;
  } else if (t <= STRIKE.t1) {
    const k = Math.pow(clamp((t - STRIKE.t0) / (STRIKE.t1 - STRIKE.t0), 0, 1), 1.6);
    a1 = lerp(2.95, 5.56, k);
    a2 = lerp(-0.55, -0.67, k);
  } else if (t > RECOIL.t0) {
    const k = 1 - Math.pow(1 - clamp((t - RECOIL.t0) / (RECOIL.t1 - RECOIL.t0), 0, 1), 2);
    a1 = lerp(5.56, 3.15, k);
    a2 = lerp(-0.67, -0.5, k);
  } else {
    a1 = 5.56; a2 = -0.67;
  }
  return [a1, a2];
}

function drawShrimp(t, a1, a2) {
  const L = BODY_LEN * S, BH = 44 * S;
  ctx.save();
  ctx.translate(SHRIMP.x * W, SHRIMP.y * H);
  if (t < STRIKE.t0) ctx.translate(Math.sin(t * 46) * 1.1 * S, 0);
  // tail fan
  for (let i = -1; i <= 1; i++) {
    ctx.save();
    ctx.translate(-L * 0.47, 4 * S);
    ctx.rotate(i * 0.5 + 0.1 * Math.sin(t * 1.1 + i));
    ctx.beginPath();
    ctx.moveTo(0, -8 * S);
    ctx.quadraticCurveTo(-70 * S, -26 * S, -88 * S, 0);
    ctx.quadraticCurveTo(-70 * S, 26 * S, 0, 8 * S);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#3f6fae' : '#4f8f7a';
    ctx.fill();
    ctx.strokeStyle = '#c4432e';
    ctx.lineWidth = 2 * S;
    ctx.stroke();
    ctx.restore();
  }
  // walking legs
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const lx = -L * 0.34 + i * L * 0.13;
    ctx.beginPath();
    ctx.moveTo(lx, BH * 0.7);
    ctx.quadraticCurveTo(lx + 6 * S, BH * 0.7 + 12 * S, lx - 2 * S + Math.sin(t * 2 + i) * 2 * S, BH * 0.7 + 20 * S);
    ctx.lineWidth = 4 * S;
    ctx.strokeStyle = '#2b5847';
    ctx.stroke();
  }
  // body
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 6 * S);
    ctx.bezierCurveTo(-L * 0.42, -BH * 0.55, -L * 0.1, -BH, L * 0.22, -BH * 0.92);
    ctx.bezierCurveTo(L * 0.4, -BH * 0.8, L * 0.5, -BH * 0.3, L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.5, BH * 0.4, L * 0.34, BH * 0.85, L * 0.1, BH * 0.9);
    ctx.bezierCurveTo(-L * 0.2, BH * 0.95, -L * 0.42, BH * 0.5, -L * 0.5, 6 * S);
    ctx.closePath();
  };
  bodyPath();
  ctx.fillStyle = '#3f7d6b';
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  for (const sp of spots) {
    ctx.beginPath();
    ctx.arc(sp.x * L, sp.y * BH, sp.r, 0, Math.PI * 2);
    ctx.fillStyle = sp.r > 3.4 * S ? 'rgba(44,88,72,0.7)' : 'rgba(163,199,155,0.6)';
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const sx = -L * 0.4 + i * L * 0.15;
    ctx.beginPath();
    ctx.moveTo(sx, -BH * 0.85);
    ctx.quadraticCurveTo(sx - 9 * S, 0, sx, BH * 0.8);
    ctx.strokeStyle = 'rgba(30,58,46,0.65)';
    ctx.lineWidth = 2.4 * S;
    ctx.stroke();
  }
  ctx.restore();
  bodyPath();
  ctx.strokeStyle = 'rgba(24,48,38,0.8)';
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  // carapace hump
  ctx.beginPath();
  ctx.moveTo(L * 0.02, BH * 0.82);
  ctx.bezierCurveTo(L * 0.04, -BH * 1.14, L * 0.36, -BH * 1.1, L * 0.5, -BH * 0.1);
  ctx.bezierCurveTo(L * 0.52, BH * 0.3, L * 0.4, BH * 0.8, L * 0.02, BH * 0.82);
  ctx.closePath();
  ctx.fillStyle = '#4c8f78';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,48,38,0.7)';
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();
  // raptorial arm (near side)
  const shx = L * 0.34, shy = BH * 0.42;
  const mx = shx + Math.cos(a1) * MERUS * S, my = shy + Math.sin(a1) * MERUS * S;
  ctx.strokeStyle = '#a34a30';
  ctx.lineWidth = 16 * S;
  ctx.beginPath();
  ctx.moveTo(shx, shy);
  ctx.lineTo(mx, my);
  ctx.stroke();
  const cx2 = mx + Math.cos(a2) * CLUB * S, cy2 = my + Math.sin(a2) * CLUB * S;
  ctx.strokeStyle = '#c65a38';
  ctx.lineWidth = 11 * S;
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(cx2, cy2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx2, cy2, 17 * S, 10 * S, a2, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b48c';
  ctx.fill();
  // eyes on stalks
  for (const o of [{ x: 0.3, dy: -30 }, { x: 0.2, dy: -38 }]) {
    const bx = o.x * L, by = -BH * 0.85;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + 8 * S, by + o.dy * S);
    ctx.lineWidth = 5 * S;
    ctx.strokeStyle = '#33604e';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + 10 * S, by + o.dy * S, 13 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#d86a3a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 12.5 * S, by + o.dy * S - 1 * S, 6 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#241410';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 14 * S, by + o.dy * S - 3.5 * S, 2 * S, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,240,220,0.85)';
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(t) {
  ctx.beginPath();
  ctx.moveTo(0.5 * W, H);
  ctx.lineTo(0.56 * W, 0.72 * H);
  ctx.quadraticCurveTo(0.6 * W, 0.63 * H, 0.68 * W, 0.605 * H);
  ctx.quadraticCurveTo(0.73 * W, 0.595 * H, 0.78 * W, 0.62 * H);
  ctx.quadraticCurveTo(0.83 * W, 0.55 * H, 0.86 * W, 0.46 * H);
  ctx.quadraticCurveTo(0.93 * W, 0.47 * H, W + 2, 0.52 * H);
  ctx.lineTo(W + 2, H);
  ctx.closePath();
  ctx.fillStyle = rockGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.6 * W, 0.66 * H);
  ctx.lineTo(0.72 * W, 0.63 * H);
  ctx.lineTo(0.76 * W, 0.78 * H);
  ctx.lineTo(0.63 * W, 0.8 * H);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.68 * W, 0.605 * H);
  ctx.quadraticCurveTo(0.73 * W, 0.595 * H, 0.78 * W, 0.62 * H);
  ctx.strokeStyle = 'rgba(224,150,80,0.4)';
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  // sponge and algae on the rock
  ctx.beginPath();
  ctx.arc(0.8 * W, 0.568 * H, 13 * S, 0, Math.PI * 2);
  ctx.fillStyle = '#8a3d4a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.797 * W, 0.563 * H, 4 * S, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,220,220,0.4)';
  ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = (0.73 + i * 0.014) * W, by = 0.607 * H;
    const sw = Math.sin(t * 0.9 + i * 1.8) * 5 * S;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + sw * 0.4, by - 30 * S, bx + sw, by - 58 * S);
    ctx.lineWidth = 3.5 * S;
    ctx.strokeStyle = i % 2 ? '#1e4a3e' : '#26584a';
    ctx.stroke();
  }
}

function drawSnail(t) {
  const sx = SNAIL.x * W, sy = SNAIL.y * H, r = 55 * S;
  const env = 1 - smooth(SPLIT.t0, SPLIT.t0 + 0.18, t);
  ctx.lineCap = 'round';
  for (const o of [{ dx: -0.55, dy: -0.75, k: 0.42 }, { dx: -0.85, dy: -1.15, k: 0.26 }]) {
    ctx.beginPath();
    ctx.arc(sx + o.dx * r, sy + o.dy * r * 0.8, r * o.k, 0, Math.PI * 2);
    ctx.fillStyle = '#b98a5c';
    ctx.fill();
    ctx.strokeStyle = '#8a6142';
    ctx.lineWidth = 1.8 * S;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#b98a5c';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(sx, sy, r * (0.85 - i * 0.26), 0.5 + i * 0.3, Math.PI * 2.1 - i * 0.2);
    ctx.strokeStyle = 'rgba(95,68,50,0.75)';
    ctx.lineWidth = 5 * S;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(sx - r * 0.38, sy + r * 0.3, r * 0.3, r * 0.36, 0.4, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2c22';
  ctx.fill();
  ctx.strokeStyle = '#8a6142';
  ctx.lineWidth = 1.8 * S;
  ctx.stroke();
  // crack lines
  const env2 = smooth(CRACKS.t0, CRACKS.t1, t);
  if (env2 > 0.01) {
    ctx.strokeStyle = '#201820';
    ctx.lineWidth = 2.4 * S;
    ctx.lineJoin = 'round';
    for (const pts of cracks) {
      ctx.beginPath();
      ctx.moveTo(impact.x, impact.y);
      const n = Math.max(1, Math.ceil(env2 * (pts.length - 1)));
      const sub = 1 + (env2 * (pts.length - 1) - (n - 1));
      for (let k = 1; k <= n; k++) {
        const f = k === n ? sub : 1;
        const px = impact.x + (pts[k][0] - pts[k - 1][0]) * f + (pts[k - 1][0]) * (k - 1) * 0;
        ctx.lineTo(impact.x + (k === n ? lerp(pts[k - 1][0], pts[k][0], f) : pts[k][0]), impact.y + (k === n ? lerp(pts[k - 1][1], pts[k][1], f) : pts[k][1]));
      }
      ctx.stroke();
    }
  }
  // wedge falls away
  if (env < 1) {
    const p = smooth(SPLIT.t0, SPLIT.t1, t);
    const wx = lerp(impact.x + 26 * S, 0.645 * W, p);
    const wy = lerp(impact.y + 40 * S, 0.628 * H, p);
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(p * 0.8);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.42, 2.4, 3.5);
    ctx.closePath();
    ctx.fillStyle = '#b98a5c';
    ctx.fill();
    ctx.strokeStyle = '#8a6142';
    ctx.lineWidth = 1.6 * S;
    ctx.stroke();
    ctx.restore();
  }
  if (env < 1) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, r * 0.98 * (1 - env + 0.001), 2.55, 3.55);
    ctx.closePath();
    ctx.fillStyle = '#1c1720';
    ctx.fill();
  }
}

function drawBurst(t) {
  const env = smooth(FLASH.t0, FLASH.peak, t) * (1 - smooth(FLASH.peak, FLASH.t1, t));
  const bt = t - 2.44;
  if (bt > 0 && bt < 0.34) {
    const r = bt < 0.16 ? (5 + (bt / 0.16) * 12) * S : Math.max(1, 17 * S * (1 - (bt - 0.16) / 0.18));
    ctx.beginPath();
    ctx.arc(impact.x, impact.y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224,244,240,0.9)';
    ctx.fill();
  }
  if (env > 0.01) {
    ctx.beginPath();
    ctx.arc(impact.x, impact.y, (100 + 70 * env) * S, 0, Math.PI * 2);
    ctx.fillStyle = flashGrad;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(impact.x, impact.y, 16 * S * env, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,248,0.95)';
    ctx.fill();
  }
  for (const ring of [RING, RING2]) {
    const p = (t - ring.t0) / ring.life;
    if (p <= 0 || p >= 1) continue;
    ctx.beginPath();
    ctx.arc(impact.x, impact.y, (24 + 290 * p) * S, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,225,180,${((ring === RING ? 0.7 : 0.4) * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, (5.5 - 4.5 * p) * S);
    ctx.stroke();
  }
  if (env > 0.01) {
    ctx.fillStyle = `rgba(255,222,170,${(env * 0.18).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawChips(t) {
  for (const c of chips) {
    const dt = t - CHIPS.t0;
    if (dt <= 0) continue;
    const x = impact.x + c.vx * dt;
    const y = Math.min(impact.y + 10 * S + c.vy * dt + 700 * S * dt * dt, c.rest.y);
    const rest = y >= c.rest.y - 0.5;
    const px = rest ? lerp(x, c.rest.x, Math.min(1, dt - 0.4)) : x;
    ctx.save();
    ctx.translate(px, y);
    ctx.rotate(c.rot + (rest ? 0 : dt * 3));
    ctx.beginPath();
    ctx.moveTo(-c.r, 0);
    ctx.lineTo(0, -c.r * 0.7);
    ctx.lineTo(c.r, 0.2 * c.r);
    ctx.closePath();
    ctx.fillStyle = '#a97f55';
    ctx.fill();
    ctx.restore();
  }
}

function drawShafts(t) {
  const drop = H * 0.5, drift = drop * 0.22;
  for (let i = 0; i < 3; i++) {
    const x0 = (0.56 + i * 0.14) * W;
    ctx.beginPath();
    ctx.moveTo(x0, -20);
    ctx.lineTo(x0 + 80 * S, -20);
    ctx.lineTo(x0 + 80 * S - drift, drop);
    ctx.lineTo(x0 - drift, drop);
    ctx.closePath();
    ctx.fillStyle = `rgba(232,161,92,${(0.05 + 0.02 * Math.sin(t * 0.4 + i * 1.7)).toFixed(3)})`;
    ctx.fill();
  }
}

function render(t) {
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);
  drawShafts(t);
  for (const m of motes) {
    const x = (m.x + t * m.sp * S) % W;
    const y = ((m.y - t * m.sp * 1.4 * S) % H + H) % H;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(232,214,190,${m.a.toFixed(3)})`;
    ctx.fill();
  }
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, 0.8 * H, W, H - 0.8 * H);
  for (const p of pebbles) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(90,82,110,0.5)';
    ctx.fill();
  }
  drawRock(t);
  const [a1, a2] = armAngles(t);
  drawShrimp(t, a1, a2);
  drawSnail(t);
  drawChips(t);
  drawBurst(t);
}

function stageText(t) {
  if (t < STRIKE.t0) return 'club cocked';
  if (t < IMPACT) return 'strike';
  if (t < FLASH.t1) return 'cavitation flash';
  if (t < SPLIT.t1) return 'shell cracking';
  return 'shell cracked';
}

let t0 = null, ready = false;
document.fonts.ready.then(() => { ready = true; });

function frame(now) {
  if (ready && t0 === null) t0 = now;
  const t = t0 === null ? 0 : (now - t0) / 1000;
  render(t);
  const st = stageText(t);
  if (st !== readout.textContent) readout.textContent = st;
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
