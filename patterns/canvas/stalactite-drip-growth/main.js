/**
 * Speleothem growth. Stalactites extend from the ceiling; beads swell at their tips, detach
 * and fall under gravity (integrated in fixed sub-steps so slow software frames do not
 * stretch the motion), and every landing adds mineral to the stalagmite below plus a ripple
 * and spray. When a pair finally meets it joins into a column and goes quiet. Positions are
 * stored as viewport fractions so a resize only rescales the scene.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CEIL = 0.1;            // ceiling line, share of height
const FLOOR = 0.86;          // floor line, share of height
const STALACTITE_COUNT = 11; // paired formations
const GROW = 1.7;            // px of tip growth per second at unit scale
const BEAD_FILL = 2.6;       // seconds to fill a hanging bead
const GRAVITY = 1500;        // px per second squared
const SPLASH = 0.5;          // stalagmite px grown per px of bead radius
const RIPPLE_T = 0.9;        // seconds a splash ring lives
const WARMUP = 7;            // seconds of drip history when the page opens
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const mineralReadout = document.querySelector('[data-mineral]');
const dripsReadout = document.querySelector('[data-drips]');
const columnsReadout = document.querySelector('[data-columns]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;

const stals = [];
const stags = [];
let mineral = 0;

function build() {
  stals.length = 0;
  stags.length = 0;
  mineral = 0;
  for (let i = 0; i < STALACTITE_COUNT; i++) {
    const fx = (i + 0.5) / STALACTITE_COUNT + (Math.random() - 0.5) * 0.026;
    const fw = 0.013 + Math.random() * 0.015;
    stals.push({
      fx,
      fw,
      l: 0.16 + Math.random() * 0.24,
      maxL: 0.46 + Math.random() * 0.24,
      ph: Math.random() * 6.28,
      phase: 'pause',
      timer: Math.random() * 1.6,
      beadR: 0,
      y: 0,
      vy: 0,
      column: false,
    });
    stags.push({
      fx: fx + (Math.random() - 0.5) * 0.022,
      fw: fw * 1.55,
      h: 0.03 + Math.random() * 0.07,
      maxH: 0.56 + Math.random() * 0.16,
      ph: Math.random() * 6.28,
    });
  }
}

const ripples = [];
for (let i = 0; i < 14; i++) ripples.push({ on: false, x: 0, y: 0, age: 0, scale: 1 });
let rippleCursor = 0;
function ripple(x, y, scale) {
  const r = ripples[rippleCursor++ % ripples.length];
  r.on = true;
  r.x = x;
  r.y = y;
  r.age = 0;
  r.scale = scale;
}

const drops = [];
for (let i = 0; i < 24; i++) drops.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0 });
let dropCursor = 0;
function spray(x, y, bead) {
  const n = 3 + Math.floor(bead / (2 * unit));
  for (let k = 0; k < n; k++) {
    const d = drops[dropCursor++ % drops.length];
    d.on = true;
    d.x = x + (Math.random() - 0.5) * 6 * unit;
    d.y = y;
    d.vx = (Math.random() - 0.5) * 130 * unit;
    d.vy = -(50 + Math.random() * 110) * unit;
    d.age = 0;
  }
}

const mist = [];
for (let i = 0; i < 6; i++) {
  mist.push({ fx: Math.random(), y: 0.72 + Math.random() * 0.1, s: 0.16 + Math.random() * 0.16, v: (Math.random() - 0.5) * 0.008, ph: Math.random() * 6.28 });
}

function update(dt) {
  const caveH = (FLOOR - CEIL) * H;
  for (let i = 0; i < stals.length; i++) {
    const st = stals[i];
    const sg = stags[i];
    if (st.column) continue;
    const feed = st.phase === 'fill' ? 1.35 : 0.8;
    st.l = Math.min(st.maxL, st.l + (GROW * feed * dt * unit) / caveH);
    if (st.l + sg.h >= 0.985) {
      st.column = true;
      ripple(st.fx * W, FLOOR * H - sg.h * caveH, 1.5);
      continue;
    }
    if (st.phase === 'pause') {
      st.timer -= dt;
      if (st.timer <= 0) {
        st.phase = 'fill';
        st.beadR = 1.2 * unit;
        st.timer = BEAD_FILL * (0.8 + Math.random() * 0.6);
      }
    } else if (st.phase === 'fill') {
      const rMax = st.fw * W * 0.16 + 1.6 * unit;
      st.beadR = Math.min(rMax, st.beadR + (rMax * dt) / (BEAD_FILL * 0.9));
      st.timer -= dt;
      if (st.timer <= 0) {
        st.phase = 'fall';
        st.y = CEIL * H + st.l * caveH;
        st.vy = 0;
      }
    } else {
      const floorY = FLOOR * H - sg.h * caveH;
      let rem = dt;
      while (rem > 0) {
        const hstep = Math.min(1 / 120, rem);
        st.vy += GRAVITY * hstep;
        st.y += st.vy * hstep;
        rem -= hstep;
        if (st.y >= floorY) break;
      }
      if (st.y >= floorY) {
        ripple(st.fx * W, floorY, 0.7);
        spray(st.fx * W, floorY, st.beadR);
        sg.h = Math.min(sg.maxH, sg.h + (st.beadR * SPLASH) / caveH);
        mineral += (st.beadR * 0.004) / unit;
        st.phase = 'pause';
        st.timer = 0.6 + Math.random() * 1.1;
        st.beadR = 0;
      }
    }
  }
  for (const r of ripples) if (r.on) r.age += dt * (1 / r.scale);
  for (const d of drops) {
    if (!d.on) continue;
    d.age += dt;
    d.vy += GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.age > 0.6 || d.y > FLOOR * H) d.on = false;
  }
  for (const m of mist) {
    m.fx += m.v * dt;
    if (m.fx < -0.15) m.fx = 1.15;
    if (m.fx > 1.15) m.fx = -0.15;
  }
}

function makeGlow(size, r, g, b, inner) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${inner})`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${inner * 0.3})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}
const beadGlow = makeGlow(40, 205, 228, 244, 0.8);
const mistGlow = makeGlow(128, 150, 170, 185, 0.5);

function drawStalactite(st) {
  const caveH = (FLOOR - CEIL) * H;
  const ceilY = CEIL * H;
  const x = st.fx * W;
  const w = st.fw * W;
  const L = st.l * caveH;
  const tipY = ceilY + L;
  const grad = ctx.createLinearGradient(0, ceilY, 0, tipY);
  grad.addColorStop(0, '#9d957f');
  grad.addColorStop(0.55, '#cdc5af');
  grad.addColorStop(1, '#e8e1cd');
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, ceilY);
  ctx.quadraticCurveTo(x - w * 0.3, ceilY + L * 0.6, x, tipY);
  ctx.quadraticCurveTo(x + w * 0.3, ceilY + L * 0.6, x + w / 2, ceilY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(74, 66, 50, 0.15)';
  ctx.lineWidth = 1.4 * unit;
  for (let k = 1; k <= 3; k++) {
    const by = ceilY + L * (0.28 + 0.22 * k);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.52, by);
    ctx.lineTo(x + w * 0.52, by);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 250, 235, 0.5)';
  ctx.fillRect(x - 0.8 * unit, tipY - 2.4 * unit, 1.6 * unit, 2.4 * unit);
  if (st.column) {
    const sg = stags[stals.indexOf(st)];
    const jointY = CEIL * H + st.l * caveH;
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#d9d1bc';
    ctx.beginPath();
    ctx.ellipse(x, jointY, w * 0.55, 5 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    void sg;
  }
}

function drawStalagmite(sg) {
  const caveH = (FLOOR - CEIL) * H;
  const floorY = FLOOR * H;
  const x = sg.fx * W;
  const w = sg.fw * W;
  const h = sg.h * caveH;
  const topY = floorY - h;
  const grad = ctx.createLinearGradient(0, topY, 0, floorY);
  grad.addColorStop(0, '#e2dbc7');
  grad.addColorStop(1, '#877f6c');
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(x - w, floorY);
  ctx.quadraticCurveTo(x - w * 0.72, topY + h * 0.35, x, topY);
  ctx.quadraticCurveTo(x + w * 0.72, topY + h * 0.35, x + w, floorY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(64, 57, 43, 0.14)';
  ctx.lineWidth = 1.4 * unit;
  for (let k = 1; k <= 2; k++) {
    const by = topY + h * (0.4 + 0.3 * k);
    ctx.beginPath();
    ctx.moveTo(x - w * 1.05, by);
    ctx.lineTo(x + w * 1.05, by);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const floorY = FLOOR * H;

  // Moonlight through the cave mouth, then a vignette.
  let g = ctx.createRadialGradient(W * 0.68, -H * 0.12, 0, W * 0.68, -H * 0.12, W * 0.55);
  g.addColorStop(0, 'rgba(140, 170, 190, 0.12)');
  g.addColorStop(1, 'rgba(140, 170, 190, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.3, W / 2, H * 0.52, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(5, 8, 12, 0)');
  g.addColorStop(1, 'rgba(4, 6, 10, 0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Wet floor sheen.
  g = ctx.createLinearGradient(0, floorY, 0, H);
  g.addColorStop(0, 'rgba(120, 150, 175, 0.07)');
  g.addColorStop(1, 'rgba(120, 150, 175, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = 'rgba(190, 215, 235, 0.12)';
  ctx.fillRect(0, floorY, W, 1);

  for (const sg of stags) drawStalagmite(sg);
  for (const st of stals) drawStalactite(st);

  // Mist over the floor.
  for (const m of mist) {
    const s = m.s * W;
    ctx.globalAlpha = 0.05;
    ctx.drawImage(mistGlow, m.fx * W - s / 2, m.y * H + Math.sin(t * 0.4 + m.ph) * 8 - s / 2, s, s * 0.6);
  }

  // Splash rings.
  for (const r of ripples) {
    if (!r.on) continue;
    const life = RIPPLE_T * r.scale;
    if (r.age > life) {
      r.on = false;
      continue;
    }
    const rr = 4 + (r.age / life) * 40 * unit * r.scale;
    ctx.globalAlpha = (1 - r.age / life) * 0.45;
    ctx.strokeStyle = '#bcd6e4';
    ctx.lineWidth = 1.1 * unit;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rr, rr * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spray droplets.
  ctx.fillStyle = '#d5e6ef';
  for (const d of drops) {
    if (!d.on) continue;
    ctx.globalAlpha = (1 - d.age / 0.6) * 0.7;
    ctx.fillRect(d.x, d.y, 1.6 * unit, 1.6 * unit);
  }

  // Beads: hanging, then falling and stretched by speed.
  let inFlight = 0;
  for (const st of stals) {
    if (st.column) continue;
    const tipY = CEIL * H + st.l * ((FLOOR - CEIL) * H);
    const x = st.fx * W;
    if (st.phase === 'fill') {
      const br = st.beadR;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#dcebf5';
      ctx.beginPath();
      ctx.ellipse(x, tipY + br * 0.9, br * 0.92, br * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      const s = br * 5;
      ctx.globalAlpha = 0.4;
      ctx.drawImage(beadGlow, x - s / 2, tipY + br - s / 2, s, s);
    } else if (st.phase === 'fall') {
      inFlight++;
      const stretch = Math.min(14, st.vy * 0.012);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#dcebf5';
      ctx.fillRect(x - 1.3 * unit, st.y - stretch, 2.6 * unit, 3 * unit + stretch);
      const s = 26 * unit;
      ctx.globalAlpha = 0.4;
      ctx.drawImage(beadGlow, x - s / 2, st.y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;

  mineralReadout.textContent = mineral.toFixed(2);
  dripsReadout.textContent = String(inFlight);
  columnsReadout.textContent = String(stals.filter((st) => st.column).length);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
}

new ResizeObserver(layout).observe(hero);
layout();
build();
for (let i = 0; i < Math.round(WARMUP * 60); i++) update(1 / 60);
draw(WARMUP);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
