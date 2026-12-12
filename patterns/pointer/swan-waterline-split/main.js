/**
 * Swan, waterline split. The pond is drawn in cross-section: above the waterline a mute
 * swan glides serenely toward the pointer's x, leaving a small wake; below it, huge pink
 * feet paddle in circles — frantically while she travels, lazily while she drifts —
 * kicking bubbles that rise, wobble and pop into rings at the surface.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WATERLINE = 0.54;   // share of the viewport height the water sits at
const FOLLOW_RATE = 3.4;  // how fast the swan glides toward the cursor x, per second
const PADDLE_BOOST = 15;  // extra rad/s of paddling at full glide speed
const REST_PADDLE = 1.3;  // rad/s of lazy drifting paddles at rest
const BUBBLE_RATE = 44;   // bubbles per second at full frenzy
const REACH_MIN = 0.42;   // leftmost share of width the swan swims to (clear of the copy)
const REACH_MAX = 0.74;   // rightmost share of width the swan swims to
const LEG2 = 58;          // px of shin, the thigh circle is derived from paddle effort
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rateEl = document.querySelector('[data-rate]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

let W = 2;
let H = 2;
let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const pointer = { x: 0, y: 0, has: false };
const swan = { x: 0, vel: 0, facing: 1, paddlePhase: 0.6, paddleSpeed: REST_PADDLE };
let speedFac = 0;
let bubbles = [];
let rings = [];
let bubbleAcc = 0;
let feet = [[0, 0], [0, 0]];
let bg = null;

function build() {
  seed = 5;
  const wl = H * WATERLINE;
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Dusk sky with a low sun.
  const sky = g.createLinearGradient(0, 0, 0, wl);
  sky.addColorStop(0, '#f7ecd4');
  sky.addColorStop(1, '#f3cf9e');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, wl);
  const glow = g.createRadialGradient(W * 0.72, H * 0.3, 10, W * 0.72, H * 0.3, 190);
  glow.addColorStop(0, 'rgba(255,240,205,0.95)');
  glow.addColorStop(0.5, 'rgba(255,232,190,0.4)');
  glow.addColorStop(1, 'rgba(255,232,190,0)');
  g.fillStyle = glow;
  g.fillRect(W * 0.72 - 200, H * 0.3 - 200, 400, 400);
  g.fillStyle = 'rgba(250,231,189,0.9)';
  g.beginPath();
  g.arc(W * 0.72, H * 0.3, 34, 0, TAU);
  g.fill();

  // Far bank strip and reeds at the right edge.
  g.fillStyle = 'rgba(122,88,54,0.3)';
  g.fillRect(0, wl - 7, W, 7);
  g.strokeStyle = 'rgba(96,70,44,0.5)';
  g.lineWidth = 2.5;
  g.fillStyle = '#6b4a2c';
  for (let i = 0; i < 5; i++) {
    const x = W * (0.9 + i * 0.022);
    const h = 90 + rnd() * 70;
    g.beginPath();
    g.moveTo(x, wl - 4);
    g.quadraticCurveTo(x + 10, wl - 4 - h * 0.6, x + 3, wl - 4 - h);
    g.stroke();
    if (i % 2 === 0) {
      g.beginPath();
      g.ellipse(x + 3, wl - 8 - h, 5, 14, 0.1, 0, TAU);
      g.fill();
    }
  }

  // Water below the line.
  const wat = g.createLinearGradient(0, wl, 0, H);
  wat.addColorStop(0, '#417d74');
  wat.addColorStop(1, '#0d2e33');
  g.fillStyle = wat;
  g.fillRect(0, wl, W, H - wl);

  // Light rays slanting down from the surface.
  g.save();
  g.beginPath();
  g.rect(0, wl, W, H - wl);
  g.clip();
  g.fillStyle = 'rgba(255,244,214,0.05)';
  for (let i = 0; i < 4; i++) {
    const x = W * (0.2 + i * 0.22);
    g.beginPath();
    g.moveTo(x - 30, wl);
    g.lineTo(x + 30, wl);
    g.lineTo(x + 130, H);
    g.lineTo(x - 10, H);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Pebbles along the bottom and sunken plant stems.
  for (let i = 0; i < 12; i++) {
    const x = rnd() * W;
    const y = H - 8 - rnd() * 26;
    const rx = 14 + rnd() * 26;
    g.fillStyle = i % 2 ? '#0e3338' : '#123d42';
    g.beginPath();
    g.ellipse(x, y, rx, rx * 0.42, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(180,220,210,0.14)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y - 2, rx * 0.8, rx * 0.3, 0, Math.PI, TAU);
    g.stroke();
  }
  g.strokeStyle = '#0a2427';
  g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const x = rnd() * W;
    if (x > W * 0.78) continue; // keep the bottom-right corner clear for the readout
    const h = 60 + rnd() * 80;
    g.beginPath();
    g.moveTo(x, H);
    g.quadraticCurveTo(x + 18, H - h * 0.6, x + 4, H - h);
    g.stroke();
  }
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.has) {
    pointer.x = W * 0.5;
    pointer.y = H * 0.5;
    swan.x = W * 0.5;
  }
  build();
}

new ResizeObserver(layout).observe(stage);
layout();

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.has = true;
});

function drawLeg(g, hipX, hipY, phase, far = false) {
  const leg = far ? '#d67c74' : '#ef8f88';
  const webLine = far ? '#a8564f' : '#c96a62';
  const toes = far ? 'rgba(130,56,50,0.85)' : 'rgba(160,74,66,0.85)';
  const knee = far ? '#bd665f' : '#d97770';
  const circleR = 28 + 18 * speedFac;
  const kx = hipX + Math.cos(phase) * circleR * 1.2;
  const ky = hipY + Math.sin(phase) * circleR * 0.8 + 10;
  const footAng = phase + 1.3 + Math.sin(phase * 2) * 0.2;
  const fx = kx + Math.cos(footAng) * LEG2;
  const fy = ky + Math.sin(footAng) * LEG2;
  g.lineCap = 'round';
  g.strokeStyle = leg;
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(hipX, hipY);
  g.lineTo(kx, ky);
  g.stroke();
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(kx, ky);
  g.lineTo(fx, fy);
  g.stroke();
  // Webbed foot: a rounded fan of toes, so it reads as a foot at any stroke angle
  // rather than as an arrowhead.
  g.fillStyle = leg;
  g.strokeStyle = webLine;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(fx, fy);
  g.arc(fx, fy, 16, footAng - 0.62, footAng + 0.62);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = toes;
  for (const t of [-0.41, -0.14, 0.14, 0.41]) {
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + Math.cos(footAng + t) * 15, fy + Math.sin(footAng + t) * 15);
    g.stroke();
  }
  g.fillStyle = knee;
  g.beginPath();
  g.arc(kx, ky, 5, 0, TAU);
  g.fill();
  feet.push([fx, fy]);
}

// Two legs half a stroke out of phase, the far one drawn first so it sits behind and a
// touch darker: while one folds up under the hull the other kicks down, so a webbed foot
// shows below the hull through the whole stroke, reaching past the hull's reflection.
function drawLegs(g, hipX, hipY, phase, facing) {
  drawLeg(g, hipX - facing * 16, hipY, phase + Math.PI, true);
  drawLeg(g, hipX, hipY, phase, false);
}

function update(dt, now) {
  const tx = clamp(pointer.x, W * REACH_MIN, W * REACH_MAX);
  const k = 1 - Math.exp(-FOLLOW_RATE * dt);
  const nx = swan.x + (tx - swan.x) * k;
  swan.vel += ((nx - swan.x) / Math.max(dt, 0.001) - swan.vel) * Math.min(1, dt * 6);
  swan.x = nx;
  speedFac = clamp(Math.abs(swan.vel) / 420, 0, 1);
  if (Math.abs(swan.vel) > 26) swan.facing = swan.vel > 0 ? 1 : -1;
  const target = REST_PADDLE + speedFac * PADDLE_BOOST;
  swan.paddleSpeed += (target - swan.paddleSpeed) * Math.min(1, dt * 4);
  swan.paddlePhase += swan.paddleSpeed * dt;

  rateEl.textContent = String(Math.round((swan.paddleSpeed * 60) / TAU)).padStart(3, '0');

  // Bubbles kick off the feet, rise, wobble and pop into rings at the waterline.
  bubbleAcc += dt * BUBBLE_RATE * (0.06 + speedFac);
  feet = [];
  const wl = H * WATERLINE;
  const hipX = swan.x - swan.facing * 34;
  const hipY = wl + 28;
  drawLegsForBubbles(hipX, hipY);
  while (bubbleAcc > 1) {
    bubbleAcc -= 1;
    if (bubbles.length >= 80) break;
    const f = feet[Math.floor(Math.random() * feet.length)] || [swan.x, wl + 60];
    const r = 3 + Math.random() * 7;
    bubbles.push({
      x: f[0] + (Math.random() - 0.5) * 12,
      y: f[1],
      r,
      vy: 35 + r * 6,
      ph: Math.random() * TAU,
    });
  }
  for (const b of bubbles) {
    b.vy += 22 * dt;
    b.y -= b.vy * dt;
    b.x += Math.sin(now * 3 + b.ph) * 16 * dt;
    if (b.y <= wl + 6) {
      if (rings.length < 10) rings.push({ x: b.x, age: 0 });
      b.dead = true;
    }
  }
  bubbles = bubbles.filter((b) => !b.dead);
  for (const r of rings) r.age += dt;
  rings = rings.filter((r) => r.age < 0.9);
}

// A light pass that only records foot positions for the bubble emitter.
function drawLegsForBubbles(hipX, hipY) {
  drawLegs(scratchCtx || ctx, hipX, hipY, swan.paddlePhase, swan.facing);
}

const scratchCanvas = document.createElement('canvas');
scratchCanvas.width = 4;
scratchCanvas.height = 4;
const scratchCtx = scratchCanvas.getContext('2d');

function render(now) {
  const wl = H * WATERLINE;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // Waterline shimmer.
  ctx.strokeStyle = 'rgba(255,246,224,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = wl + Math.sin(x * 0.02 + now * 1.6) * 2.2 + Math.sin(x * 0.043 - now * 2.2) * 1.2;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,224,0.16)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 22) {
    const y = wl + 7 + Math.sin(x * 0.017 - now * 1.1) * 2.6;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Sunken body mass and the paddling leg below the line.
  const hipX = swan.x - swan.facing * 34;
  const hipY = wl + 28;
  ctx.fillStyle = 'rgba(248,246,238,0.07)';
  ctx.beginPath();
  ctx.ellipse(swan.x - swan.facing * 6, wl + 38, 72, 30, 0, 0, TAU);
  ctx.fill();
  drawLegs(ctx, hipX, hipY, swan.paddlePhase, swan.facing);

  // Bubbles.
  ctx.strokeStyle = 'rgba(226,248,250,0.5)';
  ctx.lineWidth = 1.4;
  for (const b of bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.35, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,248,250,0.5)';
  }

  // Pop rings spreading along the surface.
  for (const r of rings) {
    const a = Math.max(0, 0.5 - r.age * 0.9);
    ctx.strokeStyle = `rgba(255,248,230,${a.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(r.x, wl, 3 + r.age * 46, (3 + r.age * 46) * 0.32, 0, 0, TAU);
    ctx.stroke();
  }

  // Wake behind the hull.
  if (speedFac > 0.05) {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,250,238,${(0.35 * speedFac * (1 - i * 0.25)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(swan.x - swan.facing * (60 + i * 34), wl + 3, 16 + i * 8, 4, 0, 0, TAU);
      ctx.stroke();
    }
  }

  // Reflection under the line.
  ctx.fillStyle = 'rgba(250,248,242,0.1)';
  ctx.beginPath();
  ctx.ellipse(swan.x, wl + 26, 85, 26, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250,248,242,0.08)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(swan.x + swan.facing * 60, wl + 20);
  ctx.quadraticCurveTo(swan.x + swan.facing * 96, wl + 44, swan.x + swan.facing * 84, wl + 66);
  ctx.stroke();

  // The swan herself, above the waterline.
  ctx.save();
  ctx.translate(swan.x, wl);
  ctx.strokeStyle = 'rgba(255,250,238,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 4, 108, 11, 0, 0, TAU);
  ctx.stroke();
  ctx.scale(swan.facing, 1);
  ctx.fillStyle = '#fbf8f1';
  ctx.beginPath();
  ctx.moveTo(-62, -44);
  ctx.quadraticCurveTo(-96, -88, -120, -74);
  ctx.quadraticCurveTo(-94, -52, -58, -36);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-8, -30, 92, 42, -0.05, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-8, -30, 92, 42, -0.05, 0, TAU);
  ctx.clip();
  ctx.fillStyle = 'rgba(196,190,176,0.4)';
  ctx.beginPath();
  ctx.ellipse(-24, -12, 72, 26, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,155,145,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, -54);
  ctx.quadraticCurveTo(-64, -40, -84, -22);
  ctx.stroke();
  ctx.strokeStyle = '#fbf8f1';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(66, -40);
  ctx.quadraticCurveTo(104, -70, 90, -112);
  ctx.quadraticCurveTo(84, -130, 62, -136);
  ctx.stroke();
  ctx.fillStyle = '#fbf8f1';
  ctx.beginPath();
  ctx.arc(56, -138, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath();
  ctx.arc(62, -148, 4.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(64, -142);
  ctx.lineTo(88, -132);
  ctx.lineTo(64, -127);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#241f1a';
  ctx.beginPath();
  ctx.arc(60, -141, 1.9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
