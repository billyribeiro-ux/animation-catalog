/**
 * Grasp hand lift. The cursor is a pale sculpted hand: the index leads while it travels,
 * the fingers close into a grip on press and the plate lifts from the table, dipping with
 * held weight before a throw releases it. A quick click plays the whole grasp-lift-toss
 * sequence on the plate under the point; holding the press drags the plate live and the
 * release throws it with the pointer's velocity.
 */

// --- Tunables --------------------------------------------------------------------------------
const GRAB_AT = 0.06;   // seconds after the press when the hand reaches the plate
const CLOSED_AT = 0.30; // fingers fully closed on the edge
const LIFT_AT = 0.75;   // plate fully lifted
const DIP_AT = 1.50;    // end of the held-weight dip
const TOSS_AT = 1.50;   // the throw leaves the grip
const LIFT_PX = 115;    // lift height (scene units)
const TOSS_VX = 128;    // throw velocity across the table (units/s)
const TOSS_VY = -548;   // throw velocity upward (units/s)
const GRAVITY = 1100;   // flight gravity (units/s²)
const FOLLOW = 14;      // hand follow rate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const bgCanvas = document.querySelector('[data-bg]');
const topCanvas = document.querySelector('[data-top]');
const bg = bgCanvas.getContext('2d');
const fg = topCanvas.getContext('2d');
const gripEl = document.querySelector('[data-grip]');
const cardEls = [...document.querySelectorAll('[data-card]')];
const shadowEls = [...document.querySelectorAll('[data-shadow]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, u = 1, shelf = 0, cardW = 225, cardH = 290;
let vig = null, noisePat = null, noiseImg = null;
let restTip = { x: 0, y: 0 };

const cards = cardEls.map((el, i) => ({
  el,
  shadow: shadowEls[i],
  xr: [0.28, 0.5, 0.78][i],
  rot0: [-5, 0, 4][i],
  x: 0,
  top: 0,
  rot: 0,
  vx: 0,
  vy: 0,
  spin: 0,
  squash: 1,
  state: 'table', // table | held | fly | settle
  seq: 0,
  moved: false,
  settleT: 0,
}));

const POSES = {
  idle: { c: [[8, 10, 8], [10, 12, 10], [12, 14, 12], [14, 16, 14]], t: [18, 14], sp: 3, pt: 0 },
  travel: { c: [[-2, 4, 6], [12, 14, 12], [16, 16, 14], [20, 18, 16]], t: [14, 10], sp: 4, pt: 6 },
  grip: { c: [[58, 62, 55], [62, 66, 58], [66, 70, 60], [70, 72, 62]], t: [46, 38], sp: 0, pt: 4 },
  toss: { c: [[-10, -4, -2], [-6, 0, 2], [0, 4, 4], [6, 8, 8]], t: [8, 4], sp: 12, pt: -14 },
};
const poseCopy = (p) => ({ c: p.c.map((f) => f.slice()), t: p.t.slice(), sp: p.sp, pt: p.pt });
const hand = {
  tip: { x: 0, y: 0 },
  wx: 0,
  wy: 0,
  pose: poseCopy(POSES.idle),
  name: 'idle',
};

const ptr = { x: 0, y: 0, has: false };
let pvx = 0, pvy = 0, lastPtr = { x: 0, y: 0, t: 0 };
let grab = null, grabT0 = 0, script = false, downT = 0;
let releasePt = null, releaseT = 0, lastChip = '';

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  for (const c of [bgCanvas, topCanvas]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  bg.setTransform(DPR, 0, 0, DPR, 0, 0);
  fg.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = clamp(Math.min(W / 1280, H / 720), 0.3, 1.25);
  shelf = H * 0.94;
  cardW = 225 * u;
  cardH = 290 * u;
  restTip = { x: W * 0.5, y: shelf - 4 * u - cardH - 23 * u };

  vig = bg.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vig.addColorStop(0, 'rgba(90, 74, 50, 0)');
  vig.addColorStop(1, 'rgba(90, 74, 50, 0.26)');

  for (const c of cards) {
    if (c.state === 'table' && !c.moved) {
      c.x = c.xr * W;
      c.top = shelf - 4 * u - cardH;
      c.rot = c.rot0;
    }
    c.x = clamp(c.x, cardW / 2 + 20, W - cardW / 2 - 20);
  }
  if (!ptr.has) {
    hand.tip.x = restTip.x;
    hand.tip.y = restTip.y;
  }
  hand.tip.x = clamp(hand.tip.x, 20, W - 20);
  hand.tip.y = clamp(hand.tip.y, 40, H - 20);
}

noiseImg = new Image();
noiseImg.onload = () => {
  noisePat = bg.createPattern(noiseImg, 'repeat');
};
noiseImg.src = '/assets/noise.png';

function cardAt(x, y) {
  for (const c of cards) {
    if (c.state !== 'table') continue;
    if (Math.abs(x - c.x) <= cardW / 2 && y >= c.top && y <= c.top + cardH) return c;
  }
  return null;
}

function throwCard(c, vx, vy, now) {
  c.state = 'fly';
  c.seq = 0;
  c.vx = vx;
  c.vy = vy;
  c.spin = 10 + Math.random() * 6;
  releasePt = { x: c.x, y: c.top + 9 * u };
  releaseT = now;
  hand.name = 'toss';
}

window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const dt = Math.max(0.008, (now - lastPtr.t) / 1000);
  if (lastPtr.t) {
    pvx = pvx * 0.6 + ((e.clientX - lastPtr.x) / dt) * 0.4;
    pvy = pvy * 0.6 + ((e.clientY - lastPtr.y) / dt) * 0.4;
  }
  lastPtr = { x: e.clientX, y: e.clientY, t: now };
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  ptr.has = true;
});

window.addEventListener('pointerdown', (e) => {
  const now = performance.now();
  downT = now;
  const c = cardAt(e.clientX, e.clientY);
  if (c) {
    grab = c;
    grabT0 = now;
    script = true;
    c.state = 'held';
    c.seq = now;
  }
});

window.addEventListener('pointerup', () => {
  const now = performance.now();
  if (grab && grab.state === 'held') {
    if (script && now - downT < 200) return; // the scripted toss is still to come
    script = false;
    throwCard(grab, clamp(pvx * 0.9, -700 * u, 700 * u), clamp(pvy * 0.9, -700 * u, 700 * u) - 150 * u, now);
  }
});

function update(now, dt) {
  // scripted grasp-lift-dip-toss
  if (grab && script && grab.state === 'held') {
    const t = (now - grabT0) / 1000;
    if (t < TOSS_AT) {
      const restTop = shelf - 4 * u - cardH;
      const lp = clamp((t - CLOSED_AT) / (LIFT_AT - CLOSED_AT), 0, 1);
      grab.top = restTop - LIFT_PX * u * (1 - Math.pow(1 - lp, 3));
      const dp = clamp((t - LIFT_AT) / (DIP_AT - LIFT_AT), 0, 1);
      grab.rot = grab.rot0 + Math.sin(dp * Math.PI) * 10 * (1 - dp * 0.35);
    } else {
      script = false;
      throwCard(grab, TOSS_VX * u, TOSS_VY * u, now);
    }
  }

  // flight and settling
  for (const c of cards) {
    if (c.state === 'fly') {
      c.vy += GRAVITY * u * dt;
      c.x += c.vx * dt;
      c.top += c.vy * dt;
      c.rot += c.spin * dt;
      if (c.x < cardW / 2 + 16 || c.x > W - cardW / 2 - 16) {
        c.x = clamp(c.x, cardW / 2 + 16, W - cardW / 2 - 16);
        c.vx = -c.vx * 0.4;
      }
      const bottom = c.top + cardH;
      if (bottom >= shelf - 4 * u && c.vy > 0) {
        if (c.vy > 300 * u) {
          c.top = shelf - 4 * u - cardH;
          c.vy = -c.vy * 0.22;
          c.vx *= 0.6;
        } else {
          c.state = 'settle';
          c.top = shelf - 4 * u - cardH;
          c.settleT = now;
        }
      }
    } else if (c.state === 'settle') {
      const p = Math.min(1, (now - c.settleT) / 260);
      c.rot += (c.rot0 - c.rot) * Math.min(1, dt * 8);
      c.squash = 1 - 0.05 * (1 - p);
      if (p >= 1) {
        c.state = 'table';
        c.moved = true;
        c.squash = 1;
        if (grab === c) grab = null;
      }
    } else if (c.state === 'held' && grab && !script) {
      // live drag: the plate hangs from the grip with a swing
      const k = Math.min(1, dt * 10);
      c.x += (hand.tip.x - c.x) * k;
      c.top += (hand.tip.y + 12 * u - c.top) * k;
      const targetRot = c.rot0 + clamp(-pvx * 0.02, -14, 14);
      c.rot += (targetRot - c.rot) * Math.min(1, dt * 6);
    }
  }

  // hand target and pose
  let tipT, poseName, rate;
  if (grab && grab.state === 'held') {
    tipT = script
      ? { x: grab.x, y: grab.top + 9 * u }
      : { x: ptr.x, y: ptr.y };
    poseName = 'grip';
    rate = 13;
  } else if (grab && grab.state === 'fly') {
    // follow-through: the open hand sweeps below-left of the plate's flight, clear of it
    tipT = {
      x: clamp(grab.x - 170 * u, 60, W - 60),
      y: clamp(grab.top + cardH + 10 * u, 60, H - 60),
    };
    poseName = 'toss';
    rate = 15;
  } else {
    tipT = ptr.has ? { x: ptr.x, y: ptr.y } : restTip;
    const speed = Math.hypot(ptr.x - lastPtr.x, ptr.y - lastPtr.y) / Math.max(0.016, dt);
    poseName = speed > 260 ? 'travel' : 'idle';
    rate = 8;
    if (grab && grab.state !== 'held' && now - releaseT > 1200) grab = null;
  }
  const k = Math.min(1, dt * FOLLOW);
  hand.tip.x += (tipT.x - hand.tip.x) * k;
  hand.tip.y += (tipT.y - hand.tip.y) * k;
  const target = POSES[poseName];
  const pk = Math.min(1, dt * rate);
  for (let f = 0; f < 4; f++) for (let s = 0; s < 3; s++) hand.pose.c[f][s] += (target.c[f][s] - hand.pose.c[f][s]) * pk;
  for (let i = 0; i < 2; i++) hand.pose.t[i] += (target.t[i] - hand.pose.t[i]) * pk;
  hand.pose.sp += (target.sp - hand.pose.sp) * pk;
  hand.pose.pt += (target.pt - hand.pose.pt) * pk;
  hand.name = poseName;

  // wrist sits above the index tip by the pose's reach
  const c0 = hand.pose.c[0][0] * Math.PI / 180;
  const c1 = (hand.pose.c[0][0] + hand.pose.c[0][1]) * Math.PI / 180;
  const c2 = (hand.pose.c[0][0] + hand.pose.c[0][1] + hand.pose.c[0][2]) * Math.PI / 180;
  const reach = 118 + 38 * Math.cos(c0) + 30 * Math.cos(c1) + 24 * Math.cos(c2);
  hand.wx = clamp(hand.tip.x + 30 * u, 20, W - 20);
  hand.wy = clamp(hand.tip.y - reach * u, 40, H - 20);

  // chip
  let chip = 'OPEN';
  if (grab) {
    chip = grab.state === 'held' ? 'HOLDING' : 'RELEASED';
  }
  if (chip !== lastChip) {
    gripEl.textContent = chip;
    lastChip = chip;
  }

  placeCards();
}

function placeCards() {
  for (const c of cards) {
    const X = c.x - 112.5;
    const Y = c.top + cardH / 2 - 145;
    c.el.style.transform =
      `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) rotate(${c.rot.toFixed(2)}deg) ` +
      `scale(${(u * c.squash).toFixed(3)}, ${(u / c.squash).toFixed(3)})`;
    const restTop = shelf - 4 * u - cardH;
    const lift = Math.max(0, restTop - c.top);
    c.shadow.style.opacity = (0.32 * Math.max(0, 1 - lift / (240 * u))).toFixed(3);
    c.shadow.style.transform =
      `translate(${(c.x - 95).toFixed(1)}px, ${(shelf - 12 * u - 13).toFixed(1)}px) scale(${u.toFixed(3)}, ${u.toFixed(3)})`;
  }
}

function drawBG() {
  bg.clearRect(0, 0, W, H);
  bg.fillStyle = '#d9cdb6';
  bg.fillRect(0, 0, W, H);
  if (noisePat) {
    bg.globalAlpha = 0.07;
    bg.fillStyle = noisePat;
    bg.fillRect(0, 0, W, H);
    bg.globalAlpha = 1;
  }
  bg.fillStyle = vig;
  bg.fillRect(0, 0, W, H);
  bg.fillStyle = '#e2d5b8';
  bg.fillRect(0, shelf - 12 * u, W, 12 * u);
  bg.fillStyle = '#c3b294';
  bg.fillRect(0, shelf, W, H - shelf);
  bg.fillStyle = 'rgba(90, 74, 50, 0.35)';
  bg.fillRect(0, shelf, W, 2 * u);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function drawHand() {
  fg.clearRect(0, 0, W, H);
  // cast shadow on the shelf
  fg.beginPath();
  fg.ellipse(hand.tip.x + 26 * u, shelf - 10 * u, 62 * u, 10 * u, 0, 0, Math.PI * 2);
  fg.fillStyle = 'rgba(60, 48, 30, 0.13)';
  fg.fill();

  // toss streaks
  for (const c of cards) {
    if (c.state !== 'fly') continue;
    const sp = Math.hypot(c.vx, c.vy);
    if (sp < 240 * u) continue;
    const ux = c.vx / sp, uy = c.vy / sp;
    fg.strokeStyle = 'rgba(90, 78, 58, 0.35)';
    fg.lineWidth = 2.5 * u;
    fg.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 24 * u;
      const ox = -uy * off, oy = ux * off;
      const cx = c.x + ox, cy = c.top + cardH / 2 + oy;
      fg.beginPath();
      fg.moveTo(cx - ux * 90 * u, cy - uy * 90 * u);
      fg.lineTo(cx - ux * 190 * u, cy - uy * 190 * u);
      fg.stroke();
    }
  }

  const P = hand.pose;
  fg.save();
  fg.translate(hand.wx, hand.wy);
  fg.scale(u, u);
  fg.lineJoin = 'round';

  // wrist stub
  roundRect(fg, -34, 0, 68, 36, 16);
  fg.fillStyle = '#e4dbc9';
  fg.fill();
  fg.strokeStyle = '#a4967e';
  fg.lineWidth = 2;
  fg.stroke();

  // palm
  roundRect(fg, -42, 28, 84, 92, 30);
  fg.fillStyle = '#f0e9db';
  fg.fill();
  fg.strokeStyle = '#a4967e';
  fg.lineWidth = 2;
  fg.stroke();
  fg.beginPath();
  fg.moveTo(36, 60);
  fg.quadraticCurveTo(40, 76, 36, 100);
  fg.strokeStyle = 'rgba(150, 132, 106, 0.55)';
  fg.lineWidth = 3;
  fg.stroke();

  // fingers: three segments each, curled by the pose
  const F = [
    { xs: -30, w: 20, seg: [38, 30, 24] },
    { xs: -8, w: 21, seg: [42, 33, 26] },
    { xs: 14, w: 20, seg: [38, 30, 24] },
    { xs: 35, w: 17, seg: [28, 22, 18] },
  ];
  const finger = (x, y, f, s, cum) => {
    cum += (P.c[f][s] * Math.PI) / 180;
    fg.save();
    fg.translate(x, y);
    fg.rotate(cum);
    roundRect(fg, -F[f].w / 2, -3, F[f].w, F[f].seg[s] + 3, F[f].w / 2);
    fg.fillStyle = '#f0e9db';
    fg.fill();
    fg.strokeStyle = '#a4967e';
    fg.lineWidth = 2;
    fg.stroke();
    fg.beginPath();
    fg.arc(0, 0, F[f].w / 2 - 1.5, 0, Math.PI * 2);
    fg.strokeStyle = 'rgba(150, 132, 106, 0.7)';
    fg.lineWidth = 1.5;
    fg.stroke();
    if (s < 2) {
      fg.translate(0, F[f].seg[s]);
      finger(0, 0, f, s + 1, cum);
    }
    fg.restore();
  };
  for (let f = 0; f < 4; f++) finger(F[f].xs, 116, f, 0, 0);

  // thumb across the near side
  const thumb = (x, y, s, cum) => {
    cum += ((s === 0 ? -52 + P.t[0] : P.t[1]) * Math.PI) / 180;
    fg.save();
    fg.translate(x, y);
    fg.rotate(cum);
    roundRect(fg, -11, -3, 22, (s === 0 ? 34 : 26) + 3, 11);
    fg.fillStyle = '#f0e9db';
    fg.fill();
    fg.strokeStyle = '#a4967e';
    fg.lineWidth = 2;
    fg.stroke();
    if (s === 0) {
      fg.translate(0, 34);
      thumb(0, 0, 1, cum);
    }
    fg.restore();
  };
  thumb(-38, 64, 0, 0);

  fg.restore();
}

window.addEventListener('resize', layout);

layout();
placeCards();
hand.wx = hand.tip.x + 30 * u;
hand.wy = hand.tip.y - 160 * u;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(now, dt);
  drawBG();
  drawHand();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
