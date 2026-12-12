/**
 * Skipping stone on a dusk lake. The pointer aims the throw: the hand pulls the stone
 * back, flicks, and the stone hops across the water with decaying height — each touch
 * opens an elliptical ripple and kicks spray — until it sinks and its ring joins the
 * others. The choreography runs on one wall-clock loop; the pointer steers it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HORIZON = 0.485;       // horizon line, fraction of viewport height (low hills, copy on sky)
const LAUNCH_U = 0.28;       // thrower stands here across the water
const LAUNCH_V = 0.58;       // ...this near to the camera (whole arm inside the frame)
const BACKSWING = 2.0;       // seconds the hand holds the stone back
const FLIGHT = 1.41;         // seconds the stone is in the air
const LINGER = 1.45;         // seconds the rings linger before the next throw
const HOPS = 5;              // water touches before the sink
const HOP_TIME = 0.30;       // seconds of the first hop
const HOP_DECAY = 0.90;      // each later hop is this much shorter
const HOP_HEIGHT = 92;       // px height of the first hop, near the shore
const HEIGHT_DECAY = 0.82;   // each later hop is this much lower
const MIN_TARGET_V = 0.30;   // the stone never dies nearer the shore than this
const MAX_TARGET_V = 0.60;   // ...or farther out toward the horizon
const RIPPLE_LIFE = 3.4;     // seconds a ring takes to fade
const SPRAY_LIFE = 0.55;     // seconds a droplet lives
const AIM_EASE = 6.0;        // how fast the aim chases the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LOOP = BACKSWING + FLIGHT + LINGER;
const PHASE0 = 0;                    // the page opens inside the backswing
const TOUCH_FRAC = [0.15, 0.29, 0.42, 0.55, 0.68, 0.8]; // fraction of the throw at each touch; last is the sink
const rand = Math.random;

let W = 1, H = 1, horizonY = 1, bg = null;
let glitter = [];
const launch = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };
const aim = { u: 0.55, v: 0.35 };
const ripples = [];
const spray = [];
let flight = null;        // the stone in the air right now
let lastLaunched = -1;    // loop index of the last throw
let throwCount = 0;
let startMs = 0;
let lastNow = 0;
let readoutText = '';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOut = (p) => 1 - (1 - p) * (1 - p);
const scaleAt = (v) => 1.15 - 0.55 * v;
const lakeX = (u) => u * W;
const lakeY = (v) => horizonY + v * (H - horizonY);

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  horizonY = H * HORIZON;
  launch.x = lakeX(LAUNCH_U);
  launch.y = lakeY(LAUNCH_V);
  buildBackground();
  seedScene();
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Salmon sky.
  const sky = g.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#dd9078');
  sky.addColorStop(0.7, '#eeb293');
  sky.addColorStop(1, '#f6d2ab');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizonY);

  // Low sun and its haze.
  const sunX = W * 0.76;
  const sunY = horizonY - H * 0.035;
  const haze = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.42);
  haze.addColorStop(0, 'rgba(255, 224, 186, 0.9)');
  haze.addColorStop(0.25, 'rgba(255, 206, 164, 0.45)');
  haze.addColorStop(1, 'rgba(255, 206, 164, 0)');
  g.fillStyle = haze;
  g.fillRect(0, 0, W, horizonY);
  g.beginPath();
  g.arc(sunX, sunY, H * 0.05, 0, Math.PI * 2);
  g.fillStyle = '#ffe0ba';
  g.fill();

  // Flat cloud bands.
  g.fillStyle = 'rgba(214, 130, 100, 0.30)';
  g.fillRect(W * 0.08, H * 0.1, W * 0.3, H * 0.014);
  g.fillRect(W * 0.42, H * 0.16, W * 0.34, H * 0.011);
  g.fillStyle = 'rgba(190, 108, 84, 0.24)';
  g.fillRect(W * 0.55, H * 0.06, W * 0.24, H * 0.01);

  // Low ridge silhouettes: kept short so the copy block stands on plain sky.
  const ridge = (base, amp, color) => {
    g.beginPath();
    g.moveTo(0, horizonY);
    let x = 0;
    let up = true;
    while (x < W) {
      const step = W * (0.08 + rand() * 0.1);
      const peak = horizonY - base - (up ? amp * (0.4 + rand() * 0.6) : amp * 0.15 * rand());
      g.lineTo(x + step * 0.5, peak);
      g.lineTo(x + step, horizonY - base * (0.7 + rand() * 0.3));
      x += step;
      up = !up;
    }
    g.lineTo(W, horizonY);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  ridge(H * 0.014, H * 0.026, '#5a4136');
  ridge(H * 0.005, H * 0.016, '#382c27');

  // Slate water.
  const water = g.createLinearGradient(0, horizonY, 0, H);
  water.addColorStop(0, '#8d979e');
  water.addColorStop(0.35, '#5f6b74');
  water.addColorStop(1, '#2e3840');
  g.fillStyle = water;
  g.fillRect(0, horizonY, W, H - horizonY);

  // Sun track on the water; the glitter dashes live inside it.
  const track = g.createLinearGradient(0, horizonY, 0, H);
  track.addColorStop(0, 'rgba(255, 205, 160, 0.32)');
  track.addColorStop(0.5, 'rgba(255, 205, 160, 0.13)');
  track.addColorStop(1, 'rgba(255, 205, 160, 0.02)');
  g.fillStyle = track;
  g.beginPath();
  g.moveTo(sunX - W * 0.02, horizonY);
  g.lineTo(sunX + W * 0.02, horizonY);
  g.lineTo(sunX + W * 0.14, H);
  g.lineTo(sunX - W * 0.14, H);
  g.closePath();
  g.fill();

  // Wave strokes.
  for (let i = 0; i < 70; i++) {
    const y = horizonY + rand() * (H - horizonY);
    const depth = (y - horizonY) / (H - horizonY);
    const len = (30 + rand() * 220) * (0.5 + depth);
    const x = rand() * W;
    g.strokeStyle = rand() < 0.5
      ? `rgba(20, 28, 34, ${0.05 + rand() * 0.08})`
      : `rgba(210, 226, 232, ${0.04 + rand() * 0.06})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y);
    g.stroke();
  }

  // Horizon line.
  g.fillStyle = 'rgba(255, 226, 190, 0.5)';
  g.fillRect(0, horizonY - 1, W, 1.2);

  // Glitter dashes, twinkled live every frame.
  glitter = [];
  for (let i = 0; i < 150; i++) {
    const depth = rand();
    const y = horizonY + 6 + depth * (H - horizonY - 10);
    const spread = W * (0.03 + depth * 0.11);
    glitter.push({
      x: sunX + (rand() - 0.5) * 2 * spread,
      y,
      len: (10 + rand() * 48) * (0.6 + depth),
      base: 0.16 + rand() * 0.36,
      phase: rand() * Math.PI * 2,
    });
  }
}

function seedScene() {
  // Rings left on the water by the throw before this one.
  const seeds = [[0.34, 0.62, 75, 0.9], [0.43, 0.54, 85, 2.0], [0.5, 0.47, 65, 2.9]];
  for (const [u, v, r, age] of seeds) {
    ripples.push({ x: lakeX(u), y: lakeY(v), born: PHASE0 - age, R: r * scaleAt(v) });
  }
}

// Precompute the whole flight from the current aim: touch points, times, hop heights.
function makeThrow() {
  const du = aim.u - LAUNCH_U;
  const dv = aim.v - LAUNCH_V;
  const dist = Math.hypot(du, dv);
  const power = Math.min(1, 0.45 + dist * 0.9);
  const D = dist * power;
  const dir = { u: du / dist, v: dv / dist };
  const events = [];
  let t = 0;
  for (let k = 0; k <= HOPS; k++) {
    t += HOP_TIME * Math.pow(HOP_DECAY, k);
    const lake = { u: LAUNCH_U + dir.u * TOUCH_FRAC[k] * D, v: LAUNCH_V + dir.v * TOUCH_FRAC[k] * D };
    const s = scaleAt(lake.v);
    const sink = k === HOPS;
    events.push({
      t,
      lake,
      sink,
      rippleR: (sink ? 160 : 85 + k * 15) * s,
      height: sink ? 0 : HOP_HEIGHT * (0.65 + 0.35 * power) * Math.pow(HEIGHT_DECAY, k) * s,
    });
  }
  return { events, duration: t, ct0: 0, fired: 0 };
}

function spawnSpray(x, y, ct) {
  const n = 28 + Math.round(rand() * 8);
  for (let i = 0; i < n; i++) {
    spray.push({
      x: x + (rand() - 0.5) * 44,
      y,
      vx: (rand() - 0.5) * 340,
      vy: -(90 + rand() * 260),
      born: ct,
    });
  }
}

function drawStone(x, y, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x, y, 52.5 * s, 19 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2c3842';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 6.5 * s, 42.5 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#9db1bc';
  ctx.fill();
  ctx.restore();
}

function render(nowMs) {
  if (!startMs) {
    startMs = nowMs - PHASE0 * 1000;
    lastNow = nowMs;
  }
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  const ct = PHASE0 + (nowMs - startMs) / 1000; // seconds, one clock for everything
  const phase = ct % LOOP;
  const loopIndex = Math.floor(ct / LOOP);

  // The aim glides toward the pointer.
  const tu = clamp(pointer.x / W, 0.1, 0.92);
  const tv = clamp((pointer.y - horizonY) / (H - horizonY), MIN_TARGET_V, MAX_TARGET_V);
  const e = 1 - Math.exp(-AIM_EASE * dt);
  aim.u += (tu - aim.u) * e;
  aim.v += (tv - aim.v) * e;

  // Launch when the flight window opens on a fresh loop.
  if (flight === null && phase >= BACKSWING && phase <= BACKSWING + FLIGHT && loopIndex > lastLaunched) {
    flight = makeThrow();
    flight.ct0 = ct - (phase - BACKSWING);
    lastLaunched = loopIndex;
    throwCount++;
    setReadout(`THROW ${String(throwCount).padStart(2, '0')} · IN THE AIR`);
    spawnSpray(launch.x, launch.y - 8, ct);
  }

  // Aim guide geometry (also used by the next throw).
  const du = aim.u - LAUNCH_U;
  const dv = aim.v - LAUNCH_V;
  const distLake = Math.hypot(du, dv);
  const power = Math.min(1, 0.45 + distLake * 0.9);
  const sinkLake = { u: LAUNCH_U + (du / distLake) * distLake * power * 0.8, v: LAUNCH_V + (dv / distLake) * distLake * power * 0.8 };
  const sinkScreen = { x: lakeX(sinkLake.u), y: lakeY(sinkLake.v) };
  const dirScreen = { x: sinkScreen.x - launch.x, y: sinkScreen.y - launch.y };
  const dirLen = Math.hypot(dirScreen.x, dirScreen.y) || 1;
  dirScreen.x /= dirLen;
  dirScreen.y /= dirLen;

  ctx.drawImage(bg, 0, 0, W, H);

  // Twinkling glitter on the sun track.
  for (const d of glitter) {
    const a = d.base * (0.6 + 0.4 * Math.sin(ct * 1.8 + d.phase));
    ctx.fillStyle = `rgba(255, 214, 172, ${a.toFixed(3)})`;
    ctx.fillRect(d.x, d.y, d.len, 2);
  }

  // Ripples: expand fast, fade slow.
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    const p = (ct - r.born) / RIPPLE_LIFE;
    if (p >= 1) {
      ripples.splice(i, 1);
      continue;
    }
    const radius = r.R * (1 - Math.pow(1 - p, 2));
    const alpha = (1 - p) * 0.78;
    ctx.lineWidth = 5;
    ctx.strokeStyle = `rgba(222, 238, 244, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, radius, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(222, 238, 244, ${(alpha * 0.6).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, radius * 0.55, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (p < 0.15) {
      ctx.fillStyle = `rgba(236, 246, 250, ${(0.5 * (1 - p / 0.15)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, radius, radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Aim dots and the landing crosshair.
  for (let i = 1; i <= 8; i++) {
    const q = i / 9;
    ctx.fillStyle = `rgba(232, 242, 246, ${(0.42 + 0.25 * Math.sin(ct * 2 + i)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(launch.x + dirScreen.x * dirLen * q, launch.y + dirScreen.y * dirLen * q, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const cross = 0.55 + 0.25 * Math.sin(ct * 3.2);
  const cs = scaleAt(sinkLake.v);
  ctx.strokeStyle = `rgba(238, 246, 249, ${cross.toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sinkScreen.x, sinkScreen.y, 32 * cs, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sinkScreen.x - 45 * cs, sinkScreen.y);
  ctx.lineTo(sinkScreen.x - 18 * cs, sinkScreen.y);
  ctx.moveTo(sinkScreen.x + 18 * cs, sinkScreen.y);
  ctx.lineTo(sinkScreen.x + 45 * cs, sinkScreen.y);
  ctx.moveTo(sinkScreen.x, sinkScreen.y - 27 * cs);
  ctx.lineTo(sinkScreen.x, sinkScreen.y - 13 * cs);
  ctx.moveTo(sinkScreen.x, sinkScreen.y + 13 * cs);
  ctx.lineTo(sinkScreen.x, sinkScreen.y + 27 * cs);
  ctx.stroke();
  ctx.fillStyle = `rgba(238, 246, 249, ${cross.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(sinkScreen.x, sinkScreen.y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // The flight: fire touch events, then draw the stone on its arc.
  const holding = !flight && phase < BACKSWING;
  if (flight) {
    const tf = ct - flight.ct0;
    while (flight.fired < flight.events.length && tf >= flight.events[flight.fired].t) {
      const ev = flight.events[flight.fired];
      const x = lakeX(ev.lake.u);
      const y = lakeY(ev.lake.v);
      ripples.push({ x, y, born: ct, R: ev.rippleR });
      if (!ev.sink) spawnSpray(x, y, ct);
      if (ev.sink) {
        const px = Math.hypot((ev.lake.u - LAUNCH_U) * W, (ev.lake.v - LAUNCH_V) * (H - horizonY));
        setReadout(`THROW ${String(throwCount).padStart(2, '0')} · HOPS ${HOPS} · ${Math.max(1, Math.round(px / 10))} M`);
      }
      flight.fired++;
    }
    let seg = -1;
    for (let k = 0; k < flight.events.length; k++) {
      if (tf < flight.events[k].t) { seg = k; break; }
    }
    if (seg === -1) {
      // Sunk: a shadow shrinking under the last ring.
      const lastT = flight.events[flight.events.length - 1].t;
      const p = (tf - lastT) / 0.35;
      if (p < 1) {
        const sinkEv = flight.events[flight.events.length - 1];
        const s = scaleAt(sinkEv.lake.v);
        ctx.fillStyle = `rgba(14, 22, 28, ${(0.45 * (1 - p)).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(lakeX(sinkEv.lake.u), lakeY(sinkEv.lake.v), (44 * (1 - p) + 10) * s, (16 * (1 - p) + 4.5) * s, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        flight = null;
      }
    } else {
      const prev = seg === 0 ? { lake: { u: LAUNCH_U, v: LAUNCH_V }, t: 0, height: 0 } : flight.events[seg - 1];
      const ev = flight.events[seg];
      const q = (tf - prev.t) / (ev.t - prev.t);
      const u = prev.lake.u + (ev.lake.u - prev.lake.u) * q;
      const v = prev.lake.v + (ev.lake.v - prev.lake.v) * q;
      const h = Math.sin(Math.PI * q) * ev.height;
      const s = scaleAt(v);
      ctx.fillStyle = 'rgba(18, 28, 36, 0.22)';
      ctx.beginPath();
      ctx.ellipse(lakeX(u), lakeY(v) + 2, 30 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      drawStone(lakeX(u), lakeY(v) - h, s, 1);
    }
  }

  // Spray droplets.
  for (let i = spray.length - 1; i >= 0; i--) {
    const d = spray[i];
    const age = ct - d.born;
    const p = age / SPRAY_LIFE;
    if (p >= 1) {
      spray.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `rgba(235, 244, 248, ${(0.85 * (1 - p)).toFixed(3)})`;
    ctx.fillRect(d.x + d.vx * age, d.y + d.vy * age + 320 * age * age, 3.4, 3.4);
  }

  // The thrower, entering from the lower-left corner: a shoulder mass cropped by
  // the frame edges, a sleeved arm, and a skin hand — curled under the stone on
  // the backswing, open after the flick. The arm keeps left of and above the
  // readout band in the corner.
  const restHand = { x: W * 0.22, y: H * 0.83 };
  const pull = 95 * power + 40;
  const pulled = {
    x: clamp(launch.x - dirScreen.x * pull, W * 0.24, W * 0.55),
    y: clamp(launch.y - dirScreen.y * pull + 30, H * 0.62, H * 0.8),
  };
  let hand;
  if (phase < BACKSWING - 0.14) {
    const q = easeOut(clamp(phase / (BACKSWING - 0.14), 0, 1));
    hand = { x: launch.x + (pulled.x - launch.x) * q, y: launch.y + (pulled.y - launch.y) * q };
  } else if (phase < BACKSWING) {
    const q = (phase - (BACKSWING - 0.14)) / 0.14;
    hand = { x: pulled.x + (launch.x - pulled.x) * q * q, y: pulled.y + (launch.y - pulled.y) * q * q };
  } else {
    const q = easeOut(clamp((phase - BACKSWING) / 0.45, 0, 1));
    hand = { x: launch.x + (restHand.x - launch.x) * q, y: launch.y + (restHand.y - launch.y) * q };
  }
  const CLOTH = '#4c3830';
  const CLOTH_LIT = 'rgba(246, 208, 168, 0.24)';
  const SKIN = '#c99169';
  const S = { x: W * 0.042, y: H * 0.93 };           // shoulder root on the corner mound
  const elbow = {
    x: S.x + (hand.x - S.x) * 0.5 - 10,
    y: clamp(S.y + (hand.y - S.y) * 0.5 + 16, H * 0.2, H * 0.9),
  };
  const al = Math.hypot(hand.x - elbow.x, hand.y - elbow.y) || 1;
  const armU = { x: (hand.x - elbow.x) / al, y: (hand.y - elbow.y) / al };
  const cuff = { x: hand.x - armU.x * 14, y: hand.y - armU.y * 14 + 3 };

  // Shoulder mound, cropped by the left and bottom edges like a figure stepping in.
  ctx.fillStyle = CLOTH;
  ctx.beginPath();
  ctx.ellipse(W * 0.006, H * 1.035, W * 0.053, H * 0.15, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(S.x, S.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CLOTH_LIT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(S.x, S.y, 12, -Math.PI * 0.95, -Math.PI * 0.2);
  ctx.stroke();

  // Sleeved upper arm and forearm, a lit edge along the top, then the cuff.
  ctx.strokeStyle = CLOTH;
  ctx.lineCap = 'round';
  ctx.lineWidth = 25;
  ctx.beginPath();
  ctx.moveTo(S.x, S.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.stroke();
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(elbow.x, elbow.y);
  ctx.lineTo(cuff.x, cuff.y);
  ctx.stroke();
  ctx.strokeStyle = CLOTH_LIT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(S.x + 2, S.y - 10);
  ctx.quadraticCurveTo(elbow.x, elbow.y - 10, cuff.x - 2, cuff.y - 8);
  ctx.stroke();
  ctx.strokeStyle = '#6d5140';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(cuff.x, cuff.y);
  ctx.lineTo(hand.x - armU.x * 6, hand.y - armU.y * 6 + 2);
  ctx.stroke();

  // The skin hand: curled under the stone on the backswing, open after the flick.
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = SKIN;
  ctx.lineCap = 'round';
  if (holding) {
    ctx.beginPath();
    ctx.ellipse(hand.x, hand.y + 9, 14, 10, 0, 0, Math.PI * 2);   // palm up
    ctx.fill();
    ctx.lineWidth = 7.5;
    ctx.beginPath();                                              // index finger, curled
    ctx.moveTo(hand.x - 3, hand.y + 9);
    ctx.lineTo(hand.x + 2, hand.y + 2);
    ctx.stroke();
    for (const [fx, fy, fr] of [[-9, 8, 5], [-1, 11, 5.5], [8, 9, 5]]) {
      ctx.beginPath();                                            // three curled fingers
      ctx.arc(hand.x + fx, hand.y + fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();                                                   // thumb along the near side
    ctx.translate(hand.x - 14, hand.y + 10);
    ctx.rotate(0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawStone(hand.x, hand.y - 16, 1, 1);                         // the stone on the fingers
    ctx.beginPath();                                              // fingertip over the near edge
    ctx.arc(hand.x + 2, hand.y + 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(hand.x, hand.y + 7, 13, 10, 0, 0, Math.PI * 2);   // palm up, empty
    ctx.fill();
    ctx.lineWidth = 7;
    for (const [fx, fy] of [[15, -11], [21, -2], [22, 7], [16, 14]]) {
      ctx.beginPath();                                            // fingers fanned open
      ctx.moveTo(hand.x + 2, hand.y + 3);
      ctx.quadraticCurveTo(hand.x + fx * 0.55, hand.y + fy * 0.4, hand.x + fx, hand.y + fy);
      ctx.stroke();
    }
    ctx.lineWidth = 7.5;
    ctx.beginPath();                                              // thumb swung wide
    ctx.moveTo(hand.x - 4, hand.y + 5);
    ctx.lineTo(hand.x - 17, hand.y + 13);
    ctx.stroke();
  }

  setReadout(readoutText === '' ? readout.textContent : readoutText);
}

function setReadout(text) {
  if (text !== readoutText) {
    readoutText = text;
    readout.textContent = text;
  }
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
window.addEventListener('resize', layout);

layout();
pointer.x = W * 0.5;
pointer.y = H * 0.52;
const firstNow = performance.now();
startMs = firstNow - PHASE0 * 1000;
lastNow = firstNow;
render(firstNow);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
