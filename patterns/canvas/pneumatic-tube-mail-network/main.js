/**
 * Pneumatic tube mail room. Thick glass-and-brass pipes run from the despatch hopper
 * through a junction — the flapper flips onto the outgoing branch as the capsule passes —
 * up to a wall rack of slots, where a bell rings and a ledger types the department. Tubes,
 * flanges and furniture are pre-rendered to an offscreen layer; the big capsule, its glow
 * and motion streaks, the flapper, bell, clock hands and typing are drawn each frame as a
 * pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_S = 12; // seconds before the rack empties and the round restarts
const FLIGHT_S = 2.3; // seconds a capsule takes from hopper to slot
const TYPE_S = 0.9; // seconds the ledger takes to type one line
const STREAK_GHOSTS = 4; // motion streaks trailing a fast capsule
const BELL_TIME = 0.95; // seconds the arrival bell shakes and rings
const COMMON = 0.38; // share of the path that is the shared hopper-to-junction run
const CAPSULE_SCALE = 1.8; // capsule size against the wall
const SCHEDULE = [
  { depart: 0.35, slot: 2 },
  { depart: 1.6, slot: 4 },
  { depart: 3.0, slot: 0 },
  { depart: 4.5, slot: 1 },
  { depart: 6.0, slot: 3 },
  { depart: 7.5, slot: 2 },
  { depart: 9.0, slot: 0 },
];
const SLOTS = ['FL.5 — LEDGER', 'FL.3 — LEGAL', 'FL.4 — CARTOGRAPHY', 'FL.2 — POSTMASTER', 'FL.1 — ARCHIVE'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", "Inter", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');
const capGlow = makeGlow('#ffd98a');

let W = 1;
let H = 1;
let U = 1;
const G = {};
const events = SCHEDULE.map((e, i) => ({
  ...e,
  id: i,
  arrive: e.depart + FLIGHT_S,
  passHub: e.depart + COMMON * FLIGHT_S,
}));

const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeGlow(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grd.addColorStop(0, colour);
  grd.addColorStop(0.4, `${colour}88`);
  grd.addColorStop(1, `${colour}00`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 96, 96);
  return c;
}

function cubic(a, b, c, d, u) {
  const v = 1 - u;
  return {
    x: v * v * v * a.x + 3 * v * v * u * b.x + 3 * v * u * u * c.x + u * u * u * d.x,
    y: v * v * v * a.y + 3 * v * v * u * b.y + 3 * v * u * u * c.y + u * u * u * d.y,
  };
}

function cubicTan(a, b, c, d, u) {
  const x = 3 * (1 - u) * (1 - u) * (b.x - a.x) + 6 * (1 - u) * u * (c.x - b.x) + 3 * u * u * (d.x - c.x);
  const y = 3 * (1 - u) * (1 - u) * (b.y - a.y) + 6 * (1 - u) * u * (c.y - b.y) + 3 * u * u * (d.y - c.y);
  return { x, y };
}

function strokePath(g, path) {
  g.beginPath();
  g.moveTo(path[0].x, path[0].y);
  g.bezierCurveTo(path[1].x, path[1].y, path[2].x, path[2].y, path[3].x, path[3].y);
  g.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  U = Math.max(0.72, Math.min(1.35, Math.min(W / 1280, H / 720)));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width;
  bg.height = canvas.height;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  G.hopper = { x: W * 0.208, y: H * 0.745 };
  G.hub = { x: W * 0.475, y: H * 0.6 };
  G.rack = { x: W * 0.775, y: H * 0.185, w: W * 0.185, h: H * 0.6 };
  G.slots = [];
  const pad = H * 0.05;
  const step = (G.rack.h - pad * 2) / 5;
  for (let i = 0; i < 5; i++) {
    const y = G.rack.y + pad + step * (i + 0.5);
    G.slots.push({ y, mouth: { x: G.rack.x, y }, centre: { x: G.rack.x + G.rack.w * 0.5, y } });
  }
  G.bell = { x: G.rack.x + G.rack.w * 0.5, y: G.rack.y - H * 0.052 };
  G.ledger = { x: W * 0.415, y: H * 0.775, w: W * 0.3, h: H * 0.185 };
  G.desk = { x: W * 0.09, y: H * 0.83, w: W * 0.22, h: H * 0.07 };
  G.sign = { x: W * 0.6, y: H * 0.055, w: W * 0.17, h: H * 0.05 };
  G.clock = { x: W * 0.5, y: H * 0.125, r: 33 * U };

  G.commonPath = [
    G.hopper,
    { x: G.hopper.x + 40 * U, y: G.hopper.y - 30 * U },
    { x: G.hub.x - 130 * U, y: G.hub.y + 60 * U },
    G.hub,
  ];
  G.branches = G.slots.map((s, i) => [
    G.hub,
    { x: G.hub.x + 120 * U, y: G.hub.y - 20 * U - i * 26 * U },
    { x: G.hub.x + (s.mouth.x - G.hub.x) * 0.45, y: s.y - 64 * U },
    s.mouth,
  ]);
  G.branchAngle = G.branches.map((p) => {
    const tan = cubicTan(p[0], p[1], p[2], p[3], 0);
    return Math.atan2(tan.y, tan.x);
  });

  drawStatic();
}

function brass(g, path) {
  g.lineCap = 'round';
  g.strokeStyle = '#1d1408';
  g.lineWidth = 13;
  strokePath(g, path);
  g.strokeStyle = '#a97e35';
  g.lineWidth = 9.5;
  strokePath(g, path);
  g.strokeStyle = '#f0d68a';
  g.lineWidth = 3;
  strokePath(g, path);
  g.strokeStyle = 'rgba(255, 250, 230, 0.55)';
  g.lineWidth = 1.2;
  strokePath(g, path);
}

function flange(g, path, u) {
  const p = cubic(path[0], path[1], path[2], path[3], u);
  const tan = cubicTan(path[0], path[1], path[2], path[3], u);
  const ang = Math.atan2(tan.y, tan.x);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(ang + Math.PI / 2);
  g.fillStyle = '#c9973b';
  g.beginPath();
  g.ellipse(0, 0, 4.5, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1d1408';
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

function drawStatic() {
  const g = bctx;
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#173329');
  wall.addColorStop(0.65, '#12291f');
  wall.addColorStop(1, '#0d1f18');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 90 * U) {
    g.beginPath();
    g.moveTo(x, H * 0.93);
    g.lineTo(x + 30 * U, H);
    g.stroke();
  }
  g.fillStyle = 'rgba(12, 26, 20, 0.9)';
  g.fillRect(0, H * 0.93, W, H * 0.07);
  g.fillStyle = 'rgba(201, 151, 59, 0.18)';
  g.fillRect(0, H * 0.93, W, 2);

  brass(g, G.commonPath);
  flange(g, G.commonPath, 0.3);
  flange(g, G.commonPath, 0.65);
  G.branches.forEach((p, i) => {
    brass(g, p);
    flange(g, p, 0.45);
    flange(g, p, 0.88);
  });

  g.fillStyle = '#8a6420';
  g.beginPath();
  g.arc(G.hub.x, G.hub.y, 30 * U, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1d1408';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#c9973b';
  g.beginPath();
  g.arc(G.hub.x, G.hub.y, 21 * U, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4a3410';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    g.beginPath();
    g.arc(G.hub.x + Math.cos(a) * 25 * U, G.hub.y + Math.sin(a) * 25 * U, 2.4 * U, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = '#c9973b';
  g.beginPath();
  g.roundRect(G.sign.x, G.sign.y, G.sign.w, G.sign.h, 6 * U);
  g.fill();
  g.strokeStyle = '#6d4f16';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#4a3410';
  g.font = `600 ${Math.round(11 * U)}px ${SANS}`;
  g.letterSpacing = '3px';
  g.textAlign = 'center';
  g.fillText('DESPATCH — ALL LINES', G.sign.x + G.sign.w / 2, G.sign.y + G.sign.h * 0.66);
  g.letterSpacing = '0px';

  g.fillStyle = '#0d211b';
  g.beginPath();
  g.roundRect(G.rack.x, G.rack.y, G.rack.w, G.rack.h, 10 * U);
  g.fill();
  g.strokeStyle = '#c9973b';
  g.lineWidth = 3;
  g.stroke();
  G.slots.forEach((s, i) => {
    g.fillStyle = '#081511';
    g.beginPath();
    g.roundRect(G.rack.x + 12 * U, s.y - 26 * U, G.rack.w - 24 * U, 52 * U, 7 * U);
    g.fill();
    g.strokeStyle = 'rgba(201, 151, 59, 0.75)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#c9a04f';
    g.font = `600 ${Math.round(9.5 * U)}px ${SANS}`;
    g.letterSpacing = '2px';
    g.fillText(SLOTS[i], G.rack.x + G.rack.w / 2, s.y + 44 * U);
    g.letterSpacing = '0px';
    g.fillStyle = '#c9973b';
    g.beginPath();
    g.ellipse(G.rack.x + 2 * U, s.y, 4.5 * U, 11 * U, Math.PI / 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1d1408';
    g.lineWidth = 1.6;
    g.stroke();
  });

  g.fillStyle = '#efe6cf';
  g.beginPath();
  g.roundRect(G.ledger.x, G.ledger.y, G.ledger.w, G.ledger.h, 6 * U);
  g.fill();
  g.strokeStyle = '#d8cba8';
  g.lineWidth = 2;
  g.stroke();
  g.strokeStyle = 'rgba(180, 69, 47, 0.55)';
  g.beginPath();
  g.moveTo(G.ledger.x + G.ledger.w * 0.055, G.ledger.y + 6);
  g.lineTo(G.ledger.x + G.ledger.w * 0.055, G.ledger.y + G.ledger.h - 6);
  g.stroke();
  g.strokeStyle = 'rgba(138, 122, 92, 0.4)';
  g.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const y = G.ledger.y + G.ledger.h * (0.22 + i * 0.2);
    g.beginPath();
    g.moveTo(G.ledger.x + 10, y + 4);
    g.lineTo(G.ledger.x + G.ledger.w - 10, y + 4);
    g.stroke();
  }
  g.fillStyle = '#8a7a5c';
  g.font = `600 ${Math.round(10 * U)}px ${SANS}`;
  g.letterSpacing = '3px';
  g.fillText('DAILY LEDGER', G.ledger.x + G.ledger.w * 0.08, G.ledger.y + G.ledger.h * 0.17);
  g.letterSpacing = '0px';

  g.fillStyle = '#241a12';
  g.fillRect(G.desk.x, G.desk.y, G.desk.w, G.desk.h);
  g.fillStyle = '#3a2b1c';
  g.fillRect(G.desk.x, G.desk.y, G.desk.w, 5);
  g.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  g.beginPath();
  g.moveTo(G.desk.x + G.desk.w * 0.33, G.desk.y + 5);
  g.lineTo(G.desk.x + G.desk.w * 0.33, G.desk.y + G.desk.h);
  g.moveTo(G.desk.x + G.desk.w * 0.66, G.desk.y + 5);
  g.lineTo(G.desk.x + G.desk.w * 0.66, G.desk.y + G.desk.h);
  g.stroke();
  g.fillStyle = '#8a6420';
  g.beginPath();
  g.moveTo(G.hopper.x - 40 * U, G.hopper.y - 52 * U);
  g.lineTo(G.hopper.x + 40 * U, G.hopper.y - 52 * U);
  g.lineTo(G.hopper.x + 16 * U, G.hopper.y);
  g.lineTo(G.hopper.x - 16 * U, G.hopper.y);
  g.closePath();
  g.fill();
  g.strokeStyle = '#1d1408';
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = '#0d1f18';
  g.fillRect(G.hopper.x - 16 * U, G.hopper.y - 3 * U, 32 * U, 6 * U);
  g.fillStyle = '#4a3410';
  g.font = `600 ${Math.round(10 * U)}px ${SANS}`;
  g.letterSpacing = '2px';
  g.fillText('DESPATCH', G.hopper.x, G.hopper.y + 30 * U);
  g.letterSpacing = '0px';
  g.textAlign = 'left';
}

/* --- moving parts -------------------------------------------------------------------------- */

function pathPos(path, u) {
  return cubic(path[0], path[1], path[2], path[3], clamp(u, 0, 1));
}

function pathTan(path, u) {
  return cubicTan(path[0], path[1], path[2], path[3], clamp(u, 0, 1));
}

function capsuleBody(x, y, ang, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale * CAPSULE_SCALE, scale * CAPSULE_SCALE);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#e8c878';
  ctx.beginPath();
  ctx.roundRect(-27, -10, 54, 20, 10);
  ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#8a6420';
  ctx.fillRect(-27, -10, 8, 20);
  ctx.fillRect(19, -10, 8, 20);
  ctx.fillStyle = 'rgba(255, 248, 214, 0.85)';
  ctx.fillRect(-18, -7.5, 36, 3);
  ctx.fillStyle = 'rgba(214, 240, 244, 0.95)';
  ctx.beginPath();
  ctx.roundRect(-13, -6, 22, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#fdfaf3';
  ctx.fillRect(-7, -4, 9, 8);
  ctx.fillStyle = '#b9b2a4';
  ctx.fillRect(-5.5, -2, 6, 1.4);
  ctx.fillRect(-5.5, 0.6, 6, 1.4);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, -8.5);
  ctx.lineTo(4, -8.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCapsule(t, e) {
  const p = (t - e.depart) / FLIGHT_S;
  if (p < 0 || p > 1) return;
  const pe = smooth(p);
  let pos;
  let tan;
  if (pe < COMMON) {
    pos = pathPos(G.commonPath, pe / COMMON);
    tan = pathTan(G.commonPath, pe / COMMON);
  } else {
    pos = pathPos(G.branches[e.slot], (pe - COMMON) / (1 - COMMON));
    tan = pathTan(G.branches[e.slot], (pe - COMMON) / (1 - COMMON));
  }
  if (pe > 0.9) {
    const k = smooth((pe - 0.9) / 0.1);
    pos = {
      x: pos.x + (G.slots[e.slot].centre.x - pos.x) * k,
      y: pos.y + (G.slots[e.slot].centre.y - pos.y) * k,
    };
  }
  const ang = Math.atan2(tan.y, tan.x);
  const speed = Math.sin(Math.min(1, Math.max(0, (pe - 0.05) / 0.9)) * Math.PI);
  for (let k = STREAK_GHOSTS; k >= 1; k--) {
    const q = pe - k * 0.032;
    if (q <= 0) continue;
    const gp = q < COMMON ? pathPos(G.commonPath, q / COMMON) : pathPos(G.branches[e.slot], (q - COMMON) / (1 - COMMON));
    capsuleBody(gp.x, gp.y, ang, 1 - k * 0.07, (0.06 + speed * 0.16) / k);
  }
  ctx.globalAlpha = 0.4 + speed * 0.25;
  ctx.drawImage(capGlow, pos.x - 55, pos.y - 38, 110, 76);
  ctx.globalAlpha = 1;
  const scale = 0.65 + 0.35 * smooth(clamp((t - e.depart) / 0.12, 0, 1));
  capsuleBody(pos.x, pos.y, ang, scale, 1);
}

function parkedCapsules(t) {
  for (let i = 0; i < 5; i++) {
    let filled = false;
    for (const e of events) if (e.slot === i && e.arrive <= t) filled = true;
    if (filled) capsuleBody(G.slots[i].centre.x, G.slots[i].centre.y, 0, 1, 1);
  }
}

function flapper(t) {
  let idx = -1;
  for (let i = 0; i < events.length; i++) if (events[i].passHub <= t) idx = i;
  const atRest = G.branchAngle[4];
  let angle = atRest;
  if (idx >= 0) {
    const prev = idx > 0 ? G.branchAngle[events[idx - 1].slot] : atRest;
    const target = G.branchAngle[events[idx].slot];
    let delta = target - prev;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    angle = prev + delta * smooth(clamp((t - events[idx].passHub) / 0.24, 0, 1));
  }
  ctx.save();
  ctx.translate(G.hub.x, G.hub.y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#f0d68a';
  ctx.lineWidth = 5 * U;
  ctx.beginPath();
  ctx.moveTo(-11 * U, 0);
  ctx.lineTo(24 * U, 0);
  ctx.stroke();
  ctx.fillStyle = '#b4452f';
  ctx.beginPath();
  ctx.moveTo(24 * U, 0);
  ctx.lineTo(31 * U, -5 * U);
  ctx.lineTo(31 * U, 5 * U);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6420';
  ctx.beginPath();
  ctx.arc(-11 * U, 0, 5 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1408';
  ctx.beginPath();
  ctx.arc(0, 0, 3.6 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bell(t) {
  let age = -1;
  for (const e of events) {
    const a = t - e.arrive;
    if (a >= 0 && a < BELL_TIME && (age < 0 || a < age)) age = a;
  }
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 3.5 * U;
  ctx.beginPath();
  ctx.moveTo(G.bell.x, G.bell.y - 26 * U);
  ctx.lineTo(G.bell.x, G.bell.y - 15 * U);
  ctx.stroke();
  const shake = age >= 0 ? Math.sin(age * 32) * Math.exp(-age * 4.5) * 0.32 : 0;
  ctx.save();
  ctx.translate(G.bell.x, G.bell.y);
  ctx.rotate(shake);
  const b = 1.22;
  ctx.fillStyle = '#e8c878';
  ctx.beginPath();
  ctx.moveTo(-13 * b * U, 9 * b * U);
  ctx.quadraticCurveTo(-13 * b * U, -11 * b * U, 0, -13 * b * U);
  ctx.quadraticCurveTo(13 * b * U, -11 * b * U, 13 * b * U, 9 * b * U);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#a97e35';
  ctx.fillRect(-15 * b * U, 9 * b * U, 30 * b * U, 4 * b * U);
  ctx.fillStyle = '#6d4f16';
  ctx.beginPath();
  ctx.arc(0, 16 * b * U, 3.5 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (age >= 0) {
    for (let k = 0; k < 2; k++) {
      const r = (12 + age * (64 + k * 22)) * U;
      ctx.globalAlpha = (1 - age / BELL_TIME) * 0.35;
      ctx.strokeStyle = '#e8bd6a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(G.bell.x, G.bell.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (age < 0.3) {
      ctx.strokeStyle = '#ffe9b0';
      ctx.lineWidth = 2.2;
      const len = (7 + (0.3 - age) * 30) * U;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(G.bell.x + Math.cos(a) * 17 * U, G.bell.y - 16 * U + Math.sin(a) * 17 * U);
        ctx.lineTo(G.bell.x + Math.cos(a) * (17 + len) * U, G.bell.y - 16 * U + Math.sin(a) * (17 + len) * U);
        ctx.stroke();
      }
    }
  }
}

function puffs(t) {
  for (const e of events) {
    const a = t - e.depart;
    if (a < 0 || a > 0.3) continue;
    ctx.globalAlpha = (1 - a / 0.3) * 0.4;
    ctx.strokeStyle = '#e8c476';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(G.hopper.x, G.hopper.y, (10 + a * 90) * U, (6 + a * 50) * U, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function clockLabel(a) {
  const m = 9 * 60 + Math.round((a / LOOP_S) * 480);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function ledger(t) {
  const done = events.filter((e) => e.arrive <= t).slice(-3);
  ctx.font = `500 ${Math.round(17 * U)}px ${MONO}`;
  done.forEach((e, i) => {
    const age = t - e.arrive;
    const y = G.ledger.y + G.ledger.h * (0.42 + i * 0.2);
    const text = `${clockLabel(e.arrive)}  ${SLOTS[e.slot]}`;
    const n = Math.min(text.length, Math.floor((age / TYPE_S) * text.length));
    const shown = text.slice(0, n);
    ctx.globalAlpha = i === done.length - 1 ? 0.95 : 0.55;
    ctx.fillStyle = '#241c10';
    ctx.fillText(shown, G.ledger.x + G.ledger.w * 0.09, y);
    if (n < text.length && i === done.length - 1 && t % 0.9 < 0.55) {
      const wch = ctx.measureText(shown).width;
      ctx.fillStyle = '#b4452f';
      ctx.fillRect(G.ledger.x + G.ledger.w * 0.09 + wch + 3, y - 13 * U, 8 * U, 15 * U);
    }
    ctx.globalAlpha = 1;
  });
}

function wallClock(t) {
  const { x, y, r } = G.clock;
  ctx.fillStyle = '#efe6cf';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d4f16';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = '#5d5340';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    ctx.stroke();
  }
  const minute = (t / LOOP_S) * Math.PI * 2 - Math.PI / 2;
  const hour = minute / 12 - Math.PI / 2 + Math.PI;
  const second = t * 2.2;
  ctx.strokeStyle = '#3a3126';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(minute) * r * 0.72, y + Math.sin(minute) * r * 0.72);
  ctx.stroke();
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(hour) * r * 0.45, y + Math.sin(hour) * r * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#b4452f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(second) * r * 0.18, y - Math.sin(second) * r * 0.18);
  ctx.lineTo(x + Math.cos(second) * r * 0.82, y + Math.sin(second) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#3a3126';
  ctx.beginPath();
  ctx.arc(x, y, 2.8 * U, 0, Math.PI * 2);
  ctx.fill();
}

function render(t) {
  const time = t % LOOP_S;
  ctx.drawImage(bg, 0, 0, W, H);
  wallClock(time);
  puffs(time);
  flapper(time);
  parkedCapsules(time);
  events.forEach((e) => drawCapsule(time, e));
  bell(time);
  ledger(time);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
