/**
 * Hand-inked dungeon map scrubbed by scroll. A torch marker crawls the corridor graph:
 * fog of war lifts room by room behind it, corridor doors knock open as it approaches,
 * a chest glints in the deep vault, and a bestiary stamp slams onto each chamber door.
 * Every mark on the parchment is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ----------------------------------------------------------------------------
const SCRUB = 0.4;      // seconds the drawing lags behind the scroll
const TRACK_VH = 700;   // scroll track height, viewport heights
const ARRIVE_END = 0.9; // scroll progress at which the torch reaches the deep vault
const DOOR_LEAD = 0.045; // progress before arrival at which a door starts swinging
const FOG_LIFT = 0.045; // progress a room's fog takes to lift
const STAMP_AT = 0.05;  // progress after arrival at which the bestiary stamp slams
// ------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const fillBar = document.querySelector('[data-fill]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- The dungeon --------------------------------------------------------------------------
const ROOMS = [
  { id: 'entrance', x: 90, y: 470, w: 210, h: 150, name: 'WAYSTATION', glyph: 'tent' },
  { id: 'guard', x: 150, y: 300, w: 190, h: 120, name: 'DIRE RATS', glyph: 'rat' },
  { id: 'hall', x: 470, y: 372, w: 290, h: 195, name: 'CAVE OGRE', glyph: 'ogre' },
  { id: 'armory', x: 880, y: 340, w: 200, h: 130, name: 'RUNE GOLEM', glyph: 'rune' },
  { id: 'chapel', x: 800, y: 130, w: 220, h: 140, name: 'DROWNED WRAITH', glyph: 'eye' },
  { id: 'library', x: 560, y: 232, w: 205, h: 118, name: 'INK SPIDERS', glyph: 'spider' },
  { id: 'crypt', x: 620, y: 600, w: 210, h: 100, name: 'BONE PRIESTS', glyph: 'skull' },
  { id: 'vault', x: 900, y: 540, w: 220, h: 150, name: 'ASH WYRM', glyph: 'wyrm' },
];
// a = point at the room being entered, b = point at the far room
const HALLS = [
  { room: 'guard', a: [225, 422], b: [225, 468], side: 1 },
  { room: 'hall', a: [470, 448], b: [340, 372], side: -1 },
  { room: 'armory', a: [880, 408], b: [760, 428], side: 1 },
  { room: 'chapel', a: [958, 272], b: [952, 340], side: -1 },
  { room: 'library', a: [765, 254], b: [800, 252], side: 1 },
  { room: 'hall', a: [612, 372], b: [618, 350], side: -1 },
  { room: 'crypt', a: [710, 598], b: [700, 567], side: 1 },
  { room: 'vault', a: [900, 642], b: [830, 648], side: -1 },
];
// the torch's crawl: legs of two points each, touching rooms and corridors in order
const LEGS = [
  { pts: [[252, 556], [225, 470]], room: 'entrance' },
  { pts: [[225, 470], [225, 420]], hall: 0 },
  { pts: [[225, 420], [245, 360]], room: 'guard' },
  { pts: [[245, 360], [340, 372]] },
  { pts: [[340, 372], [470, 448]], hall: 1 },
  { pts: [[470, 448], [615, 470]], room: 'hall' },
  { pts: [[615, 470], [760, 428]] },
  { pts: [[760, 428], [880, 408]], hall: 2 },
  { pts: [[880, 408], [980, 405]], room: 'armory' },
  { pts: [[980, 405], [952, 340]] },
  { pts: [[952, 340], [958, 272]], hall: 3 },
  { pts: [[958, 272], [910, 200]], room: 'chapel' },
  { pts: [[910, 200], [800, 252]] },
  { pts: [[800, 252], [765, 254]], hall: 4 },
  { pts: [[765, 254], [662, 291]], room: 'library' },
  { pts: [[662, 291], [618, 350]] },
  { pts: [[618, 350], [612, 372]], hall: 5 },
  { pts: [[612, 372], [615, 470]], room: 'hall' },
  { pts: [[615, 470], [700, 567]] },
  { pts: [[700, 567], [710, 598]], hall: 6 },
  { pts: [[710, 598], [725, 650]], room: 'crypt' },
  { pts: [[725, 650], [830, 648]] },
  { pts: [[830, 648], [900, 642]], hall: 7 },
  { pts: [[900, 642], [1062, 668]], room: 'vault' },
];

// route arclength
const LEGD = [];
{
  let acc = 0;
  for (const leg of LEGS) {
    const [a, b] = leg.pts;
    const d0 = acc;
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    LEGD.push({ d0, d1: acc });
  }
}
const D_TOTAL = LEGD[LEGD.length - 1].d1;
function routePos(d) {
  d = clamp(d, 0, D_TOTAL);
  for (let i = 0; i < LEGS.length; i++) {
    const { d0, d1 } = LEGD[i];
    if (d <= d1 || i === LEGS.length - 1) {
      const t = (d - d0) / Math.max(1e-6, d1 - d0);
      const [a, b] = LEGS[i].pts;
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    }
  }
  return LEGS[LEGS.length - 1].pts[1];
}

// schedule: room arrivals spread over 0 .. ARRIVE_END, then the torch rests in the vault
const dRoom = { entrance: 0 };
const hallLeg = [];
LEGS.forEach((leg, i) => {
  if (leg.room && dRoom[leg.room] === undefined) dRoom[leg.room] = LEGD[i].d1;
  if (leg.hall !== undefined) hallLeg[leg.hall] = i;
});
const PKEYS = [[0, 0]];
for (const id of ['guard', 'hall', 'armory', 'chapel', 'library', 'crypt', 'vault']) {
  PKEYS.push([(ARRIVE_END * dRoom[id]) / dRoom.vault, dRoom[id]]);
}
PKEYS.push([1, dRoom.vault]);
const ROOM_P = { entrance: -0.06 };
for (const [pi, di] of PKEYS) {
  for (const id of ['guard', 'hall', 'armory', 'chapel', 'library', 'crypt', 'vault']) {
    if (dRoom[id] === di && ROOM_P[id] === undefined) ROOM_P[id] = pi;
  }
}
function markerDist(p) {
  if (p <= 0) return 0;
  for (let i = 1; i < PKEYS.length; i++) {
    if (p <= PKEYS[i][0]) {
      const [p0, d0] = PKEYS[i - 1];
      const [p1, d1] = PKEYS[i];
      return lerp(d0, d1, (p - p0) / Math.max(1e-6, p1 - p0));
    }
  }
  return dRoom.vault;
}
function pAt(d) {
  if (d <= 0) return 0;
  for (let i = 1; i < PKEYS.length; i++) {
    if (d <= PKEYS[i][1]) {
      const [p0, d0] = PKEYS[i - 1];
      const [p1, d1] = PKEYS[i];
      return lerp(p0, p1, (d - d0) / Math.max(1e-6, d1 - d0));
    }
  }
  return 1;
}

// --- Static ink ---------------------------------------------------------------------------
function wobbleRect(x, y, w, h, seed, amp, step) {
  const r = seeded(seed);
  const pts = [];
  const edges = [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
  ];
  for (const [ax, ay, bx, by] of edges) {
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const n = Math.max(2, Math.round(len / step));
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const off = (r() - 0.5) * 2 * amp;
      pts.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
    }
  }
  return pts;
}
for (const room of ROOMS) {
  room.walls = wobbleRect(room.x + 5, room.y + 5, room.w - 10, room.h - 10, room.x, 3, 30);
  room.fog = wobbleRect(room.x - 14, room.y - 14, room.w + 28, room.h + 28, room.x + 9, 10, 44);
  room.stones = [];
  const r = seeded(room.x + 3);
  for (let i = 0; i < 9; i++) {
    const sx = room.x + 14 + r() * (room.w - 28);
    const sy = room.y + 14 + r() * (room.h - 28);
    room.stones.push([sx, sy, sx + 10 + r() * 16, sy + (r() - 0.5) * 8]);
  }
  room.scrib = [];
  for (let i = 0; i < 10; i++) {
    const x1 = room.x - 8 + r() * (room.w + 16);
    const y1 = room.y - 8 + r() * (room.h + 16);
    room.scrib.push([x1, y1, x1 + 16 + r() * 26, y1 + (r() - 0.5) * 18]);
  }
}
const HALLG = HALLS.map((h, i) => {
  const dx = h.b[0] - h.a[0];
  const dy = h.b[1] - h.a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const r = seeded(400 + i * 17);
  const wallA = [];
  const wallB = [];
  for (let t = 0; t <= 1.001; t += 1 / 3) {
    const j = (r() - 0.5) * 5;
    wallA.push([h.a[0] + dx * t + nx * (17 + j), h.a[1] + dy * t + ny * (17 + j)]);
    wallB.push([h.a[0] + dx * t - nx * (17 - j), h.a[1] + dy * t - ny * (17 - j)]);
  }
  return { len, ang: Math.atan2(dy, dx), wallA, wallB, nx, ny };
});
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function blocked(x, y) {
  if (x > 28 && x < 628 && y > 28 && y < 214) return true;
  if (Math.hypot(x - 1185, y - 640) < 62) return true;
  if (x > 46 && x < 274 && y > 672 && y < 704) return true;
  for (const room of ROOMS) {
    if (x > room.x - 9 && x < room.x + room.w + 9 && y > room.y - 9 && y < room.y + room.h + 9) return true;
  }
  for (const h of HALLS) {
    if (segDist(x, y, h.a[0], h.a[1], h.b[0], h.b[1]) < 30) return true;
  }
  return false;
}
const HATCH = [];
{
  const r = seeded(88);
  let guard = 0;
  while (HATCH.length < 640 && guard < 9000) {
    guard++;
    const x = 24 + r() * 1232;
    const y = 24 + r() * 668;
    if (blocked(x, y)) continue;
    HATCH.push([x, y, 7 + r() * 7, r() * Math.PI]);
  }
}
const BLOTCH = [];
{
  const r = seeded(12);
  for (let i = 0; i < 16; i++) BLOTCH.push([60 + r() * 1160, 60 + r() * 600, 26 + r() * 64]);
}

let cssW = 1;
let cssH = 1;
let dpr = 1;
let sc = 1;
let ox = 0;
let oy = 0;
function resize() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  sc = Math.min(cssW / W, cssH / H);
  ox = (cssW - W * sc) / 2;
  oy = (cssH - H * sc) / 2;
}

function polyPath(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function inkStroke(pts, width) {
  ctx.strokeStyle = 'rgba(59, 45, 29, 0.22)';
  ctx.lineWidth = width + 2.4;
  polyPath(pts);
  ctx.stroke();
  ctx.strokeStyle = '#3b2d1d';
  ctx.lineWidth = width;
  polyPath(pts);
  ctx.stroke();
}

function glyph(type) {
  ctx.strokeStyle = '#8e3a2c';
  ctx.fillStyle = '#8e3a2c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (type === 'tent') {
    ctx.moveTo(-12, 10); ctx.lineTo(0, -11); ctx.lineTo(12, 10); ctx.closePath();
    ctx.moveTo(-4, 10); ctx.lineTo(0, 2); ctx.lineTo(4, 10);
  } else if (type === 'rat') {
    ctx.ellipse(-2, 2, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.moveTo(10, -1); ctx.arc(6.5, -1, 3.5, 0, Math.PI * 2);
    ctx.moveTo(-10, 3); ctx.quadraticCurveTo(-16, -2, -18, -8);
  } else if (type === 'ogre') {
    ctx.moveTo(-8, 6); ctx.lineTo(-4, 3); ctx.lineTo(0, 6); ctx.lineTo(4, 3); ctx.lineTo(8, 6);
    ctx.moveTo(-11, -5); ctx.lineTo(-2, -5);
    ctx.moveTo(2, -5); ctx.lineTo(11, -5);
  } else if (type === 'rune') {
    ctx.rect(-10, -10, 20, 20);
    ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
    ctx.moveTo(6, -3); ctx.lineTo(-3, 6);
  } else if (type === 'eye') {
    ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -9, 11, 0); ctx.quadraticCurveTo(0, 9, -11, 0);
    ctx.moveTo(0, 6); ctx.lineTo(0, 11);
    ctx.moveTo(5, 5); ctx.lineTo(6, 10);
    ctx.moveTo(-5, 5); ctx.lineTo(-6, 10);
  } else if (type === 'spider') {
    ctx.arc(0, 2, 5, 0, Math.PI * 2);
    ctx.moveTo(2, -3); ctx.arc(0, -5, 2.5, 0, Math.PI * 2);
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 4, 0); ctx.quadraticCurveTo(s * 11, -4, s * 13, -9);
      ctx.moveTo(s * 5, 2); ctx.quadraticCurveTo(s * 13, 2, s * 15, -3);
      ctx.moveTo(s * 5, 4); ctx.quadraticCurveTo(s * 13, 8, s * 14, 12);
      ctx.moveTo(s * 4, 6); ctx.quadraticCurveTo(s * 9, 12, s * 10, 16);
    }
  } else if (type === 'skull') {
    ctx.arc(0, -2, 8, 0, Math.PI * 2);
    ctx.rect(-4, 5, 8, 5);
    ctx.moveTo(-2, 2); ctx.lineTo(0, 5); ctx.lineTo(2, 2);
  } else {
    ctx.moveTo(-11, 9); ctx.quadraticCurveTo(0, -14, 11, 9); ctx.closePath();
    ctx.moveTo(0, 9); ctx.lineTo(0, 1);
  }
  ctx.stroke();
  ctx.beginPath();
  if (type === 'rat') { ctx.arc(7.5, -2, 1, 0, Math.PI * 2); }
  if (type === 'ogre') { ctx.arc(-5, -7, 1.4, 0, Math.PI * 2); ctx.arc(5, -7, 1.4, 0, Math.PI * 2); }
  if (type === 'eye') { ctx.arc(0, 0, 3.2, 0, Math.PI * 2); }
  if (type === 'skull') { ctx.arc(-3, -3, 1.6, 0, Math.PI * 2); ctx.arc(3, -3, 1.6, 0, Math.PI * 2); }
  if (type === 'wyrm') { ctx.arc(9, -7, 1.3, 0, Math.PI * 2); }
  ctx.fill();
}

function draw(p) {
  const dMark = markerDist(p);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e9dcbc';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);

  // parchment
  for (const [bx, by, br] of BLOTCH) {
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, 'rgba(196, 170, 120, 0.18)');
    g.addColorStop(1, 'rgba(196, 170, 120, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // unexcavated rock hatching
  ctx.strokeStyle = 'rgba(90, 74, 52, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [hx, hy, hl, ha] of HATCH) {
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(ha) * hl, hy + Math.sin(ha) * hl);
  }
  ctx.stroke();

  // room floors
  for (const room of ROOMS) {
    const clear = 1 - (1 - smooth(ROOM_P[room.id], ROOM_P[room.id] + FOG_LIFT, p));
    if (clear <= 0.02) continue;
    ctx.globalAlpha = 0.3 + 0.7 * clear;
    ctx.fillStyle = '#f4ebd4';
    polyPath(room.walls);
    ctx.fill();
    ctx.globalAlpha = 0.5 * clear;
    ctx.strokeStyle = 'rgba(122, 100, 68, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of room.stones) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // corridor floors (cleared behind the torch)
  HALLS.forEach((h, k) => {
    const seg = LEGD[hallLeg[k]];
    const front = clamp((dMark - seg.d0) / Math.max(1e-6, seg.d1 - seg.d0), 0, 1);
    if (front <= 0.01) return;
    const g = HALLG[k];
    ctx.save();
    ctx.translate(h.a[0], h.a[1]);
    ctx.rotate(g.ang);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#f4ebd4';
    ctx.fillRect(g.len * (1 - front), -17, g.len * front, 34);
    ctx.restore();
    ctx.globalAlpha = 1;
  });

  // walls
  for (const room of ROOMS) inkStroke(room.walls, 2.4);
  HALLS.forEach((h, k) => {
    inkStroke(HALLG[k].wallA, 2);
    inkStroke(HALLG[k].wallB, 2);
  });

  // doors
  HALLS.forEach((h, k) => {
    const seg = LEGD[hallLeg[k]];
    const swing = smooth(pAt(seg.d0) - DOOR_LEAD, pAt(seg.d0) - 0.005, p);
    const g = HALLG[k];
    const dx = h.b[0] - h.a[0];
    const dy = h.b[1] - h.a[1];
    const doorPt = [h.a[0] + dx * 0.25, h.a[1] + dy * 0.25];
    const hinge = [doorPt[0] + g.nx * 17 * h.side, doorPt[1] + g.ny * 17 * h.side];
    const base = Math.atan2(-g.ny * h.side, -g.nx * h.side);
    const ang = base + h.side * 1.75 * swing;
    ctx.strokeStyle = 'rgba(59, 45, 29, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hinge[0], hinge[1]);
    ctx.lineTo(hinge[0] + Math.cos(ang) * 34, hinge[1] + Math.sin(ang) * 34);
    ctx.stroke();
    ctx.strokeStyle = '#3b2d1d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(hinge[0], hinge[1]);
    ctx.lineTo(hinge[0] + Math.cos(ang) * 34, hinge[1] + Math.sin(ang) * 34);
    ctx.stroke();
    ctx.fillStyle = '#3b2d1d';
    ctx.beginPath();
    ctx.arc(hinge[0], hinge[1], 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (swing > 0.12 && swing < 0.9) {
      const pa = Math.sin(Math.PI * swing) * 0.42;
      ctx.fillStyle = `rgba(96, 82, 60, ${pa})`;
      for (let q = 0; q < 3; q++) {
        ctx.beginPath();
        ctx.arc(doorPt[0] + (q - 1) * 9, doorPt[1] - 4 - q * 3, 2.5 + q * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // fog of war over the rooms
  for (const room of ROOMS) {
    const alpha = 1 - smooth(ROOM_P[room.id], ROOM_P[room.id] + FOG_LIFT, p);
    if (alpha <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, -(1 - alpha) * 14);
    polyPath(room.fog);
    ctx.fillStyle = 'rgba(63, 57, 48, 0.58)';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(40, 36, 30, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of room.scrib) {
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 6, x2, y2);
    }
    ctx.stroke();
    ctx.restore();
  }
  // fog over the corridors
  HALLS.forEach((h, k) => {
    const seg = LEGD[hallLeg[k]];
    const front = clamp((dMark - seg.d0) / Math.max(1e-6, seg.d1 - seg.d0), 0, 1);
    const fogLen = HALLG[k].len * (1 - front);
    if (fogLen <= 2) return;
    const g = HALLG[k];
    ctx.save();
    ctx.translate(h.a[0], h.a[1]);
    ctx.rotate(g.ang);
    const solid = Math.max(0, fogLen - 22);
    ctx.fillStyle = 'rgba(63, 57, 48, 0.58)';
    ctx.fillRect(0, -21, solid, 42);
    const grad = ctx.createLinearGradient(solid, 0, fogLen, 0);
    grad.addColorStop(0, 'rgba(63, 57, 48, 0.58)');
    grad.addColorStop(1, 'rgba(63, 57, 48, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(solid, -21, fogLen - solid, 42);
    ctx.restore();
  });

  // the chest in the deep vault, revealed only as its fog lifts
  const chestA = smooth(ROOM_P.vault, ROOM_P.vault + 0.03, p);
  if (chestA > 0.01) {
    ctx.globalAlpha = chestA;
    ctx.fillStyle = 'rgba(59, 45, 29, 0.16)';
    ctx.beginPath();
    ctx.ellipse(1062, 618, 27, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a87f3a';
    ctx.strokeStyle = '#3b2d1d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1040, 594, 44, 22, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#96702f';
    ctx.beginPath();
    ctx.roundRect(1038, 581, 48, 16, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4e1e';
    ctx.fillRect(1051, 581, 7, 35);
    ctx.fillRect(1067, 581, 7, 35);
    ctx.fillRect(1058, 598, 9, 9);
    ctx.fillStyle = '#3b2d1d';
    ctx.beginPath();
    ctx.arc(1062.5, 602.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // dotted survey route behind the torch
  ctx.strokeStyle = 'rgba(59, 45, 29, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.moveTo(LEGS[0].pts[0][0], LEGS[0].pts[0][1]);
  for (let i = 0; i < LEGS.length; i++) {
    const [a, b] = LEGS[i].pts;
    if (LEGD[i].d1 <= dMark) ctx.lineTo(b[0], b[1]);
    else {
      const t = (dMark - LEGD[i].d0) / Math.max(1e-6, LEGD[i].d1 - LEGD[i].d0);
      ctx.lineTo(lerp(a[0], b[0], t), lerp(a[1], b[1], t));
      break;
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // torch marker
  const [tx2, ty2] = routePos(dMark);
  const flick = 1 + 0.1 * Math.sin(p * 310);
  const fx = Math.sin(p * 220) * 1.3;
  const glowR = 96;
  const glow = ctx.createRadialGradient(tx2, ty2 - 18, 4, tx2, ty2 - 18, glowR);
  glow.addColorStop(0, 'rgba(240, 170, 60, 0.26)');
  glow.addColorStop(1, 'rgba(240, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(tx2 - glowR, ty2 - 18 - glowR, glowR * 2, glowR * 2);
  ctx.strokeStyle = '#3b2d1d';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(tx2, ty2);
  ctx.lineTo(tx2, ty2 - 13);
  ctx.stroke();
  ctx.fillStyle = '#e08a2e';
  ctx.beginPath();
  ctx.ellipse(tx2 + fx * 0.4, ty2 - 22, 5.5, 11 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7c05a';
  ctx.beginPath();
  ctx.ellipse(tx2 + fx * 0.3, ty2 - 20, 3.4, 7.5 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbe9a8';
  ctx.beginPath();
  ctx.ellipse(tx2, ty2 - 19, 1.8, 4.5 * flick, 0, 0, Math.PI * 2);
  ctx.fill();

  // bestiary stamps
  for (const room of ROOMS) {
    const slam = room.id === 'entrance'
      ? smooth(-0.08, -0.04, p)
      : smooth(ROOM_P[room.id] + STAMP_AT, ROOM_P[room.id] + STAMP_AT + 0.035, p);
    if (slam <= 0.01) continue;
    const [sx, sy] = STAMP_POS[room.id];
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(room.rot + (1 - slam) * -0.12);
    const scl = lerp(1.55, 1, slam);
    ctx.scale(scl, scl);
    ctx.globalAlpha = slam * 0.85;
    ctx.strokeStyle = '#a03d2e';
    ctx.fillStyle = '#a03d2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -6);
    glyph(room.glyph);
    ctx.restore();
    ctx.font = '600 11px Inter, sans-serif';
    ctx.letterSpacing = '1px';
    ctx.textAlign = 'center';
    ctx.fillText(room.name, 0, 24);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // chest glint
  const vaultClear = smooth(ROOM_P.vault, ROOM_P.vault + FOG_LIFT, p);
  if (vaultClear > 0.5) {
    const gs = 1 + 0.35 * Math.sin(p * 46);
    ctx.strokeStyle = 'rgba(158, 110, 28, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [ax, ay, ln] of [[1, 0, 8], [-1, 0, 8], [0, 1, 8], [0, -1, 8]]) {
      ctx.moveTo(1078 + ax * 2.5, 578 + ay * 2.5);
      ctx.lineTo(1078 + ax * 2.5 * ln * gs, 578 + ay * 2.5 * ln * gs);
    }
    ctx.moveTo(1050, 592);
    ctx.lineTo(1054, 596);
    ctx.stroke();
    ctx.fillStyle = 'rgba(184, 134, 47, 0.9)';
    ctx.beginPath();
    ctx.arc(1078, 578, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // cartouche panel behind the copy
  ctx.fillStyle = 'rgba(244, 235, 214, 0.92)';
  ctx.fillRect(36, 36, 584, 190);
  ctx.strokeStyle = '#3b2d1d';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(36, 36, 584, 190);
  ctx.lineWidth = 1;
  ctx.strokeRect(43, 43, 570, 176);
  ctx.lineWidth = 1.4;
  for (const [cx2, cy2, sx2, sy2] of [[36, 36, 1, 1], [620, 36, -1, 1], [36, 226, 1, -1], [620, 226, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx2 + sx2 * 14, cy2);
    ctx.lineTo(cx2, cy2);
    ctx.lineTo(cx2, cy2 + sy2 * 14);
    ctx.stroke();
  }

  // compass rose
  ctx.strokeStyle = '#3b2d1d';
  ctx.fillStyle = '#3b2d1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1185, 640, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(1185, 640, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(1185, 606);
  ctx.lineTo(1185, 674);
  ctx.moveTo(1151, 640);
  ctx.lineTo(1219, 640);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1185, 606);
  ctx.lineTo(1179, 620);
  ctx.lineTo(1191, 620);
  ctx.closePath();
  ctx.fill();
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 1185, 596);
  ctx.font = '400 9px Inter, sans-serif';
  ctx.fillText('EMBER VAULTS · LEVEL IV', 1185, 694);
  ctx.textAlign = 'left';

  // scale bar
  ctx.strokeStyle = '#3b2d1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 686);
  ctx.lineTo(260, 686);
  for (const sxx of [60, 130, 200, 260]) {
    ctx.moveTo(sxx, 686);
    ctx.lineTo(sxx, 693);
  }
  ctx.stroke();
  ctx.font = '500 9px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#5a4a34';
  ctx.fillText('SCALE · ONE ROOM · FORTY FEET', 60, 706);
  ctx.letterSpacing = '0px';

  // burnt parchment edges
  const edges = [
    [0, 0, cssW, 56, 0, 0, 0, 1],
    [0, cssH - 56, cssW, 56, 0, 1, 0, 0],
    [0, 0, 56, cssH, 0, 0, 1, 0],
    [cssW - 56, 0, 56, cssH, 1, 0, 0, 0],
  ];
  for (const [gx, gy, gw, gh, x0, y0, x1, y1] of edges) {
    const g = ctx.createLinearGradient(gx + x0 * gw, gy + y0 * gh, gx + x1 * gw, gy + y1 * gh);
    g.addColorStop(0, 'rgba(84, 60, 28, 0.26)');
    g.addColorStop(1, 'rgba(84, 60, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx, gy, gw, gh);
  }
}

const STAMP_POS = {
  entrance: [196, 506],
  guard: [244, 332],
  hall: [612, 430],
  armory: [978, 375],
  chapel: [908, 172],
  library: [660, 268],
  crypt: [722, 630],
  vault: [1000, 570],
};
for (const room of ROOMS) {
  const r = seeded(room.x + 41);
  room.rot = (r() - 0.5) * 0.22;
}

function render(p) {
  draw(p);
  let charted = 0;
  for (const room of ROOMS) {
    if (smooth(ROOM_P[room.id], ROOM_P[room.id] + FOG_LIFT, p) > 0.85) charted++;
  }
  countEl.textContent = `CHAMBERS ${charted} / ${ROOMS.length}`;
  fillBar.style.transform = `scaleX(${p})`;
}

resize();
const state = { p: 0 };
render(0);

gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    render(state.p);
  },
});

window.addEventListener('resize', () => {
  resize();
  render(state.p);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render(state.p));
