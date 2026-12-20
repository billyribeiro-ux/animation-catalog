/**
 * Tetherball wrap rally. One click serves the ball: it orbits the pole while the rope winds
 * it in a tightening spiral, an opponent knocks it back the other way, and the rally ends
 * when the last coil seats and a FULL WRAP stamp lands. Pure canvas, click driven.
 * Framing: 1280x720 reference, pole centered, both players large at the side edges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POLE_X = 640; // pole position, 1280x720 reference frame
const ATTACH_Y = 44; // rope attachment height (pole crown)
const POLE_BOT = 590;
const POLE_W = 22;
const ROPE_L = 158; // rope length in pixels
const CIRC = 8.9; // pixels of rope per wrap
const PITCH = 30; // vertical drop per wrap
const WRAP_N = 4.5; // wraps at a full wrap
const F_MIN = 118; // free-rope length at full wrap
const Y_SERVE = 302; // orbit height with the rope free
const Y_FULL = 238; // orbit height when the last coil seats
const OMEGA0 = 4.8; // base angular speed of the ball at full rope
const OMEGA_MAX = 8.5;
const STRIKE_END = 0.2; // server's swing window
const RELEASE_AT = 0.16;
const WIND_A_END = 1.8; // half-wrapped by here
const OPP_HIT = 1.9; // opponent knocks it back the other way
const UNWIND_END = 2.4;
const WRAP_AT = 3.0; // last coil seats
const STAMP_AT = 3.25;
const HOLD_END = 6.8; // the win holds, then the rope rewinds to the serve
const RESET_END = 7.4;
const THETA_REST = 0.55; // seat angle once the last coil lands
const BALL_R = 85;
// ---------------------------------------------------------------------------------------------

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
};
const easeOutBack = (t) => {
  const c = 1.70158;
  const x = clamp(t, 0, 1) - 1;
  return 1 + (c + 1) * x ** 3 + c * x ** 2;
};

const stage = document.querySelector('.court');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const elState = document.querySelector('[data-state]');
const elWrap = document.querySelector('[data-wrap]');
const elDir = document.querySelector('[data-dir]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const sceneX = (c) => c.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

function paintBG() {
  const r = seeded(5);
  sceneX(bgx);
  const vx0 = -OX / S;
  const vy0 = -OY / S;
  const vw = W / S;
  const vh = H / S;
  // Sky and hedge
  bgx.fillStyle = '#d8ebe6';
  bgx.fillRect(vx0, vy0, vw, Math.max(0, 344 - vy0));
  bgx.fillStyle = '#a4c69a';
  for (let x = -20; x < 1320; x += 66) {
    bgx.beginPath();
    bgx.arc(x + r() * 24, 344, 34 + r() * 22, Math.PI, 0);
    bgx.fill();
  }
  bgx.fillStyle = '#93b789';
  bgx.fillRect(vx0, 344, vw, 18);
  // Sand court
  const sand = bgx.createLinearGradient(0, 362, 0, 720);
  sand.addColorStop(0, '#f4e2b2');
  sand.addColorStop(0.5, '#ecd39e');
  sand.addColorStop(1, '#dfc088');
  bgx.fillStyle = sand;
  bgx.fillRect(vx0, 362, vw, Math.max(0, vh - 362));
  for (let i = 0; i < 130; i++) {
    const x = vx0 + r() * vw;
    const y = 368 + r() * Math.max(1, vh - 368);
    bgx.globalAlpha = 0.05 + r() * 0.09;
    bgx.fillStyle = r() > 0.5 ? '#8a6f42' : '#fff3d2';
    bgx.beginPath();
    bgx.arc(x, y, 1.4 + r() * 2.6, 0, Math.PI * 2);
    bgx.fill();
  }
  bgx.globalAlpha = 1;
  // Court markings
  bgx.strokeStyle = 'rgba(250,240,214,0.85)';
  bgx.lineWidth = 5;
  bgx.beginPath();
  bgx.moveTo(120, 440);
  bgx.lineTo(1230, 440);
  bgx.moveTo(310, 440);
  bgx.lineTo(310, 560);
  bgx.moveTo(985, 440);
  bgx.lineTo(985, 560);
  bgx.stroke();
  bgx.beginPath();
  bgx.arc(POLE_X, 584, 44, 0, Math.PI * 2);
  bgx.stroke();
  // Static shadows for pole and players
  bgx.fillStyle = 'rgba(107,86,54,0.18)';
  bgx.beginPath();
  bgx.ellipse(POLE_X, 600, 88, 16, 0, 0, Math.PI * 2);
  bgx.fill();
  bgx.beginPath();
  bgx.ellipse(1098, 640, 88, 16, 0, 0, Math.PI * 2);
  bgx.fill();
  bgx.beginPath();
  bgx.ellipse(170, 710, 82, 14, 0, 0, Math.PI * 2);
  bgx.fill();
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  bg.width = canvas.width;
  bg.height = canvas.height;
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
  paintBG();
}

// --- Rally state -------------------------------------------------------------------------------
const rally = { mode: 'ready', t: 0, t0: 0, theta: 0, dir: 1, w: 0, flashes: [] };

stage.addEventListener('click', () => {
  if (rally.mode === 'ready') {
    rally.mode = 'rally';
    rally.t0 = performance.now() / 1000;
    rally.t = 0;
    rally.theta = 0;
    rally.dir = 1;
    rally.w = 0;
    rally.flashes = [];
  }
});

function wrapsAt(t) {
  if (t < STRIKE_END) return 0;
  if (t < WIND_A_END) return (WRAP_N / 2) * easeInOut((t - STRIKE_END) / (WIND_A_END - STRIKE_END));
  if (t < OPP_HIT) return WRAP_N / 2;
  if (t < UNWIND_END) return WRAP_N / 2 - (WRAP_N / 2 - 0.3) * easeInOut((t - OPP_HIT) / (UNWIND_END - OPP_HIT));
  if (t < WRAP_AT) return 0.3 + (WRAP_N - 0.3) * easeInOut((t - UNWIND_END) / (WRAP_AT - UNWIND_END));
  if (t < HOLD_END) return WRAP_N;
  if (t < RESET_END) return WRAP_N * (1 - easeInOut((t - HOLD_END) / (RESET_END - HOLD_END)));
  return 0;
}

function ballState(now, dt) {
  if (rally.mode === 'ready') {
    const theta = Math.sin(now * 1.05) * 0.03;
    return { n: 0, theta, f: ROPE_L, taut: 0.15 };
  }
  // Wall-clock rally time: the choreography keeps its beats even at single-digit fps
  const t = now - rally.t0;
  rally.t = t;
  if (t >= RESET_END) {
    rally.mode = 'ready';
    return ballState(now, 0);
  }
  const n = wrapsAt(t);
  const f = Math.max(F_MIN, ROPE_L - n * CIRC);
  if (t > RELEASE_AT && t < WRAP_AT) {
    if (t >= OPP_HIT && rally.dir === 1) rally.dir = -1;
    const w = OMEGA0 * Math.min(OMEGA_MAX / OMEGA0, (ROPE_L / Math.max(f, 90)) ** 0.9);
    rally.w = rally.dir * w;
  } else if (t >= WRAP_AT) {
    rally.w *= Math.exp(-dt * 3.4);
    if (Math.abs(rally.w) < 0.02) rally.w = 0;
    // The last coil seats: glide the ball to a composed rest beside the coil
    const twoPi = Math.PI * 2;
    let d = (THETA_REST - rally.theta) % twoPi;
    if (d > Math.PI) d -= twoPi;
    if (d < -Math.PI) d += twoPi;
    rally.theta += d * Math.min(1, dt * 2.2);
  } else {
    rally.w = 0;
  }
  rally.theta += rally.w * dt;
  const taut = clamp(Math.abs(rally.w) / 6, 0, 1);
  return { n, theta: rally.theta, f, taut };
}

function ballPos(st, sagBase) {
  const sag = sagBase * (1 - st.taut) + 3;
  const coilBottom = ATTACH_Y + st.n * PITCH;
  const yc = lerp(Y_SERVE, Y_FULL, clamp(st.n / WRAP_N, 0, 1));
  return {
    x: POLE_X + Math.cos(st.theta) * st.f,
    y: yc + Math.sin(st.theta) * st.f * 0.1 + sag,
    depth: Math.sin(st.theta),
    ropeFrom: [POLE_X, coilBottom + 4],
  };
}

// --- Drawing ----------------------------------------------------------------------------------
function drawPole() {
  ctx.fillStyle = 'rgba(107,86,54,0.14)';
  ctx.beginPath();
  ctx.ellipse(POLE_X, POLE_BOT + 10, 86, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(POLE_X - POLE_W / 2, 0, POLE_X + POLE_W / 2, 0);
  g.addColorStop(0, '#d3d8dd');
  g.addColorStop(0.5, '#b9c0c6');
  g.addColorStop(1, '#8e979e');
  ctx.fillStyle = g;
  ctx.fillRect(POLE_X - POLE_W / 2, ATTACH_Y, POLE_W, POLE_BOT - ATTACH_Y);
  ctx.fillStyle = '#c23b2a';
  ctx.fillRect(POLE_X - POLE_W / 2, 214, POLE_W, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(POLE_X - POLE_W / 2 + 3, ATTACH_Y + 2);
  ctx.lineTo(POLE_X - POLE_W / 2 + 3, POLE_BOT - 2);
  ctx.stroke();
  ctx.fillStyle = '#cfd5da';
  ctx.beginPath();
  ctx.arc(POLE_X, ATTACH_Y - 6, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(POLE_X - 4, ATTACH_Y - 9, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoil(n) {
  const full = Math.floor(n);
  const frac = n - full;
  ctx.lineCap = 'round';
  // Back halves behind the pole
  ctx.strokeStyle = '#9c6d2a';
  ctx.lineWidth = 7;
  for (let i = 0; i < full; i++) {
    ctx.beginPath();
    ctx.ellipse(POLE_X, ATTACH_Y + i * PITCH + 8, 40, 11, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  if (frac > 0.08) {
    ctx.beginPath();
    ctx.ellipse(POLE_X, ATTACH_Y + full * PITCH + 8, 40, 11, 0, Math.PI, Math.PI * (1 + frac * 1));
    ctx.stroke();
  }
}

function drawCoilFront(n) {
  const full = Math.floor(n);
  const frac = n - full;
  ctx.strokeStyle = '#cf9640';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < full; i++) {
    ctx.beginPath();
    ctx.ellipse(POLE_X, ATTACH_Y + i * PITCH + 8, 40, 11, 0, 0, Math.PI);
    ctx.stroke();
  }
  if (frac > 0.08) {
    ctx.beginPath();
    ctx.ellipse(POLE_X, ATTACH_Y + full * PITCH + 8, 40, 11, 0, 0, Math.PI * frac);
    ctx.stroke();
  }
}

function drawBall(bp) {
  // Soft ground shadow
  ctx.fillStyle = 'rgba(107,86,54,0.13)';
  ctx.beginPath();
  ctx.ellipse(bp.x, 640, 56, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.rotate(bp.theta * 0.6);
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(-100, -16);
  ctx.quadraticCurveTo(-16, -70, 100, -8);
  ctx.stroke();
  ctx.strokeStyle = '#3a6ea5';
  ctx.beginPath();
  ctx.moveTo(-92, 54);
  ctx.quadraticCurveTo(0, 23, 92, 61);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,60,30,0.1)';
  ctx.beginPath();
  ctx.arc(15, 23, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(bp.x - 27, bp.y - 31, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,30,0.2)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(bp.x, bp.y, BALL_R, 0, Math.PI * 2);
  ctx.stroke();
}

function limb(shoulder, hand, bend) {
  const mx = (shoulder[0] + hand[0]) / 2;
  const my = (shoulder[1] + hand[1]) / 2;
  const dx = hand[0] - shoulder[0];
  const dy = hand[1] - shoulder[1];
  const len = Math.max(1, Math.hypot(dx, dy));
  const ex = mx + (-dy / len) * bend;
  const ey = my + (dx / len) * bend;
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1]);
  ctx.quadraticCurveTo(ex, ey, hand[0], hand[1]);
  ctx.stroke();
}

// Both players are drawn in their authored local space and scaled 1.8x about the feet, so the
// figures stand ~420 px tall at the frame edges with the original limb choreography intact.
const SRV_A = [1098, 628]; // server anchor (feet) in frame coordinates
const SRV_F = [1090, 652]; // server feet in local coordinates
const SRV_K = 1.8;
const OPP_A = [170, 700]; // opponent anchor (feet) in frame coordinates, under the copy block
const OPP_F = [268, 652]; // opponent feet in local coordinates
const OPP_K = 1.7;

function drawServer(bp, t) {
  ctx.save();
  ctx.translate(SRV_A[0], SRV_A[1]);
  ctx.scale(SRV_K, SRV_K);
  ctx.translate(-SRV_F[0], -SRV_F[1]);
  const skin = '#a06a42';
  ctx.lineCap = 'round';
  // Legs and shorts
  ctx.strokeStyle = '#33506b';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(1090, 545);
  ctx.lineTo(1074, 646);
  ctx.moveTo(1090, 545);
  ctx.lineTo(1106, 646);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.roundRect(1064, 640, 26, 12, 5);
  ctx.roundRect(1096, 640, 26, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#33506b';
  ctx.beginPath();
  ctx.roundRect(1068, 528, 44, 30, 9);
  ctx.fill();
  // Torso
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(1090, 546);
  ctx.lineTo(1092, 484);
  ctx.stroke();
  // Off arm
  ctx.strokeStyle = skin;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(1080, 492);
  ctx.lineTo(1058, 545);
  ctx.stroke();
  // Serve arm: holds the ball, swings through it, then follows through. The ball is mapped
  // into the player's local frame; the grip offset scales down by the same factor.
  const bl = [SRV_F[0] + (bp.x - SRV_A[0]) / SRV_K, SRV_F[1] + (bp.y - SRV_A[1]) / SRV_K];
  let hand;
  if (rally.mode === 'ready' || t < RELEASE_AT) {
    const dx = bl[0] - 1104;
    const dy = bl[1] - 478;
    const len = Math.max(1, Math.hypot(dx, dy));
    hand = [bl[0] - (dx / len) * ((BALL_R + 4) / SRV_K), bl[1] - (dy / len) * ((BALL_R + 4) / SRV_K)];
  } else if (t < 0.6) {
    const k = easeInOut((t - RELEASE_AT) / 0.44);
    hand = [lerp(bl[0], 1150, k), lerp(bl[1], 540, k)];
  } else {
    hand = [1150, 540];
  }
  ctx.strokeStyle = skin;
  limb([1104, 484], hand, 16);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], 8, 0, Math.PI * 2);
  ctx.fill();
  // Head with a cap
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(1092, 442, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e2018';
  ctx.beginPath();
  ctx.arc(1092, 436, 20, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a04c';
  ctx.beginPath();
  ctx.arc(1092, 432, 20, Math.PI * 1.05, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(1092, 424, 30, 6);
  ctx.restore();
}

function drawOpponent(t) {
  ctx.save();
  ctx.translate(OPP_A[0], OPP_A[1]);
  ctx.scale(OPP_K, OPP_K);
  ctx.translate(-OPP_F[0], -OPP_F[1]);
  const skin = '#8a5438';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2e4a44';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(268, 545);
  ctx.lineTo(252, 646);
  ctx.moveTo(268, 545);
  ctx.lineTo(284, 646);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.roundRect(242, 640, 26, 12, 5);
  ctx.roundRect(274, 640, 26, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#2e4a44';
  ctx.beginPath();
  ctx.roundRect(246, 528, 44, 30, 9);
  ctx.fill();
  ctx.strokeStyle = '#3a6ea5';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(268, 546);
  ctx.lineTo(266, 484);
  ctx.stroke();
  // Lead arm: rest, wind-up, strike, recover
  let hand = [300, 542];
  if (t > 1.2 && t <= OPP_HIT) hand = [lerp(300, 196, easeInOut((t - 1.2) / 0.7)), lerp(542, 420, easeInOut((t - 1.2) / 0.7))];
  else if (t > OPP_HIT && t <= 2.14) hand = [lerp(196, 336, easeInOut((t - OPP_HIT) / 0.24)), lerp(420, 432, easeInOut((t - OPP_HIT) / 0.24))];
  else if (t > 2.14 && t < 2.9) hand = [lerp(336, 300, easeInOut((t - 2.14) / 0.76)), lerp(432, 542, easeInOut((t - 2.14) / 0.76))];
  ctx.strokeStyle = skin;
  ctx.lineWidth = 12;
  limb([258, 490], hand, -16);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], 8, 0, Math.PI * 2);
  ctx.fill();
  // Off arm
  ctx.beginPath();
  ctx.moveTo(274, 492);
  ctx.lineTo(296, 545);
  ctx.stroke();
  // Head with a bun
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(264, 442, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1410';
  ctx.beginPath();
  ctx.arc(264, 434, 20, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(252, 420, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStamp(t) {
  if (rally.mode === 'ready' || t < STAMP_AT) return;
  const alpha = t < HOLD_END ? 1 : clamp(1 - (t - HOLD_END) / 0.3, 0, 1);
  if (alpha <= 0) return;
  const pop = clamp((t - STAMP_AT) / 0.25, 0, 1);
  const sc = 0.7 + 0.3 * easeOutBack(pop);
  ctx.save();
  ctx.translate(POLE_X, 668);
  ctx.rotate(-0.06);
  ctx.scale(sc, sc);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(248,240,220,0.95)';
  ctx.beginPath();
  ctx.roundRect(-124, -32, 248, 64, 9);
  ctx.fill();
  ctx.strokeStyle = '#b5451d';
  ctx.lineWidth = 3;
  ctx.strokeRect(-112, -24, 224, 48);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-121, -29, 242, 58);
  ctx.fillStyle = '#b5451d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "800 25px 'Mona Sans Var', 'Inter Var', system-ui, sans-serif";
  ctx.fillText('FULL WRAP', 0, -5);
  ctx.fillStyle = '#8a4b26';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('R A L L Y   O V E R', 0, 15);
  ctx.restore();
}

function drawFlashes() {
  for (const f of rally.flashes) {
    const age = rally.t - f.t;
    if (age < 0 || age > 0.3) continue;
    const k = age / 0.3;
    ctx.strokeStyle = `rgba(255,138,90,${(1 - k).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 36 + k * 66, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- Frame ------------------------------------------------------------------------------------
let last = -1;
let lastRead = '';

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.25, now - last);
  last = now;
  const st = ballState(now, dt);
  const bp = ballPos(st, 16);
  // Snap flashes for the two strikes
  if (rally.mode === 'rally') {
    if (rally.t >= RELEASE_AT && !rally.f1) {
      rally.f1 = true;
      rally.flashes.push({ t: RELEASE_AT, x: bp.x, y: bp.y });
    }
    if (rally.t >= OPP_HIT && !rally.f2) {
      rally.f2 = true;
      rally.flashes.push({ t: OPP_HIT, x: bp.x, y: bp.y });
    }
  } else {
    rally.f1 = false;
    rally.f2 = false;
    rally.flashes = [];
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  sceneX(ctx);
  if (bp.depth < 0) {
    // Ball behind the pole plane: rope first, then the coil backs, pole, coil fronts
    ctx.strokeStyle = '#c08a38';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(bp.ropeFrom[0], bp.ropeFrom[1]);
    ctx.quadraticCurveTo((bp.ropeFrom[0] + bp.x) / 2, (bp.ropeFrom[1] + bp.y) / 2 + 14, bp.x, bp.y);
    ctx.stroke();
    drawCoil(st.n);
    drawPole();
    drawCoilFront(st.n);
    drawBall(bp);
  } else {
    drawCoil(st.n);
    drawPole();
    drawCoilFront(st.n);
    ctx.strokeStyle = '#c08a38';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(bp.ropeFrom[0], bp.ropeFrom[1]);
    ctx.quadraticCurveTo((bp.ropeFrom[0] + bp.x) / 2, (bp.ropeFrom[1] + bp.y) / 2 + 14, bp.x, bp.y);
    ctx.stroke();
    drawBall(bp);
  }
  drawOpponent(rally.mode === 'rally' ? rally.t : -1);
  drawServer(bp, rally.mode === 'rally' ? rally.t : -1);
  drawFlashes();
  drawStamp(rally.mode === 'rally' ? rally.t : -1);

  const read =
    (rally.mode === 'rally' && rally.t >= WRAP_AT ? 'WRAPPED' : rally.mode === 'rally' ? 'RALLY' : 'READY') +
    '|' +
    Math.round((st.n / WRAP_N) * 100) +
    '|' +
    (rally.mode === 'rally' ? (rally.dir > 0 ? 'CW' : 'CCW') : '—');
  if (read !== lastRead) {
    const [state, wrap, dir] = read.split('|');
    elState.textContent = state;
    elWrap.textContent = `${wrap}%`;
    elDir.textContent = dir;
    lastRead = read;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
frame(performance.now());
