/**
 * Pointer-anchored map zoom on a printed-atlas city plate. The camera (centre + scale)
 * eases toward its targets: hovering glides the plate so the pointer's world point becomes
 * the centre and eases in to a reading zoom, the wheel rescales about the exact pointer
 * coordinates (the anchored-zoom identity: keep the world point under the cursor fixed),
 * and a two-pointer pinch scales and pans about its midpoint.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOVER_ZOOM = 2.3; // scale the plate eases to while the pointer rests on it
const ZOOM_MIN = 0.8;
const ZOOM_MAX = 5;
const WHEEL_K = 0.0016; // wheel pixels to log-zoom
const GLIDE = 4.0; // easing rate of the camera, per second
const WORLD = { w: 2600, h: 1800 };
const INK = '47, 44, 36';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
document.fonts.load('500 12px "Inter Var"');

let w = 1;
let h = 1;
const cam = { x: 0, y: 0, s: 1 };
const target = { x: 0, y: 0, s: 1 };
const pointer = { x: 0, y: 0, on: false };
const pts = new Map(); // active pointers, for pinch

// --- Build the city plate once ----------------------------------------------------------------
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const V_NAMES = ['Meridian', 'Halstead', 'Corliss', 'Vine', 'Larkspur', 'Ondine', 'Marlow', 'Kestrel'];
const H_NAMES = ['12th St', 'Pine St', 'Canal St', 'Weaver St', '9th St', 'Foundry St', 'Alder St'];
const STEP_X = 130;
const STEP_Y = 112;
const linesX = [];
const linesY = [];
const labels = [];
let vi = 0;
for (let x = -WORLD.w / 2 + STEP_X; x < WORLD.w / 2; x += STEP_X) {
  const j = Math.round(x + (rnd() - 0.5) * 14);
  linesX.push({ x: j, major: true });
  linesX.push({ x: j + STEP_X / 2, major: false });
  const name = V_NAMES[vi++ % V_NAMES.length];
  labels.push({ x: j, y: -WORLD.h / 2 + 120, text: name, vertical: true });
  labels.push({ x: j, y: WORLD.h / 2 - 220, text: name, vertical: true });
}
let hi = 0;
for (let y = -WORLD.h / 2 + STEP_Y; y < WORLD.h / 2; y += STEP_Y) {
  const j = Math.round(y + (rnd() - 0.5) * 12);
  linesY.push({ y: j, major: true });
  linesY.push({ y: j + STEP_Y / 2, major: false });
  const name = H_NAMES[hi++ % H_NAMES.length];
  labels.push({ x: -WORLD.w / 2 + 150, y: j, text: name, vertical: false });
  labels.push({ x: WORLD.w / 2 - 320, y: j, text: name, vertical: false });
}
const TONES = ['#e3ded0', '#ded8c8', '#e6e1d4', '#d9d3c1'];
const blockPaths = TONES.map(() => new Path2D());
const inset = 7;
for (let i = 0; i < linesX.length - 1; i++) {
  for (let k = 0; k < linesY.length - 1; k++) {
    if (rnd() < 0.08) continue;
    const x0 = linesX[i].x + (linesX[i].major ? 5 : 3) + inset;
    const x1 = linesX[i + 1].x - (linesX[i + 1].major ? 5 : 3) - inset;
    const y0 = linesY[k].y + (linesY[k].major ? 5 : 3) + inset;
    const y1 = linesY[k + 1].y - (linesY[k + 1].major ? 5 : 3) - inset;
    if (x1 - x0 < 12 || y1 - y0 < 12) continue;
    blockPaths[Math.floor(rnd() * TONES.length)].rect(x0, y0, x1 - x0, y1 - y0);
  }
}
const majorPath = new Path2D();
const minorPath = new Path2D();
for (const l of linesX) {
  const p = l.major ? majorPath : minorPath;
  p.moveTo(l.x, -WORLD.h / 2);
  p.lineTo(l.x, WORLD.h / 2);
}
for (const l of linesY) {
  const p = l.major ? majorPath : minorPath;
  p.moveTo(-WORLD.w / 2, l.y);
  p.lineTo(WORLD.w / 2, l.y);
}
const PARK = { x: -20, y: -180, w: 240, h: 220 };
const trees = [];
for (let i = 0; i < 42; i++) {
  trees.push([PARK.x + 14 + rnd() * (PARK.w - 28), PARK.y + 14 + rnd() * (PARK.h - 28)]);
}
const riverPath = new Path2D();
for (let x = -WORLD.w / 2; x <= WORLD.w / 2; x += 100) {
  const y = 470 + Math.sin(x * 0.004 + 1.2) * 90;
  if (x === -WORLD.w / 2) riverPath.moveTo(x, y);
  else riverPath.lineTo(x, y);
}
const POIS = [
  { x: -180, y: -140, name: 'Kiln District' },
  { x: 240, y: 90, name: 'Alder House' },
  { x: -60, y: 300, name: 'Boatyard' },
  { x: 420, y: -260, name: 'Print Works' },
  { x: -420, y: 60, name: 'Larkspur Yard' },
];
const routePath = new Path2D();
routePath.moveTo(POIS[0].x, POIS[0].y);
routePath.lineTo(POIS[1].x, POIS[0].y);
routePath.lineTo(POIS[1].x, POIS[1].y);
const plate = new Path2D();
plate.roundRect(-WORLD.w / 2, -WORLD.h / 2, WORLD.w, WORLD.h, 26);
// ----------------------------------------------------------------------------------------------

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(hero);
layout();

const local = (event) => {
  const r = canvas.getBoundingClientRect();
  return { x: event.clientX - r.left, y: event.clientY - r.top };
};
const toWorld = (px, py) => ({ x: cam.x + (px - w / 2) / cam.s, y: cam.y + (py - h / 2) / cam.s });

canvas.addEventListener('pointerenter', () => {
  target.s = HOVER_ZOOM;
});
canvas.addEventListener('pointerleave', () => {
  pointer.on = false;
  target.s = 1;
  target.x = 0;
  target.y = 0;
});
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  const p = local(event);
  pts.set(event.pointerId, p);
});
canvas.addEventListener('pointerup', (event) => pts.delete(event.pointerId));
canvas.addEventListener('pointercancel', (event) => pts.delete(event.pointerId));
canvas.addEventListener('pointermove', (event) => {
  const p = local(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.on = true;
  if (pts.size >= 2) {
    if (pts.has(event.pointerId)) pts.set(event.pointerId, p);
    const [a, b] = [...pts.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch.lastDist) {
      const next = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, target.s * (dist / pinch.lastDist)));
      const wx = target.x + (mid.x - w / 2) / target.s + (pinch.lastMid ? (pinch.lastMid.x - mid.x) / target.s : 0);
      const wy = target.y + (mid.y - h / 2) / target.s + (pinch.lastMid ? (pinch.lastMid.y - mid.y) / target.s : 0);
      target.s = next;
      target.x = wx - (mid.x - w / 2) / next;
      target.y = wy - (mid.y - h / 2) / next;
    }
    pinch.lastDist = dist;
    pinch.lastMid = mid;
  } else if (pts.size === 0) {
    const pW = toWorld(p.x, p.y);
    target.x = pW.x;
    target.y = pW.y;
  }
});
const pinch = { lastDist: 0, lastMid: null };
canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    const p = local(event);
    const next = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, target.s * Math.exp(-event.deltaY * WHEEL_K)));
    const ax = p.x - w / 2;
    const ay = p.y - h / 2;
    const wx = target.x + ax / target.s; // world point under the cursor, on the target camera
    const wy = target.y + ay / target.s;
    target.s = next;
    target.x = wx - ax / next; // keep that world point exactly under the cursor
    target.y = wy - ay / next;
  },
  { passive: false }
);

const fmt = (v) => `${v >= 0 ? '+' : '-'}${String(Math.abs(Math.round(v))).padStart(4, '0')}`;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const k = 1 - Math.exp(-GLIDE * dt);
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
  cam.s += (target.s - cam.s) * k;

  ctx.fillStyle = '#ded9c9';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.s, cam.s);
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = '#efece2';
  ctx.fill(plate);
  ctx.lineWidth = 2 / cam.s;
  ctx.strokeStyle = '#b9b29c';
  ctx.stroke(plate);
  TONES.forEach((tone, i) => {
    ctx.fillStyle = tone;
    ctx.fill(blockPaths[i]);
  });
  ctx.fillStyle = '#9cb489';
  ctx.fillRect(PARK.x, PARK.y, PARK.w, PARK.h);
  ctx.fillStyle = '#7d9a6b';
  for (const [tx, ty] of trees) {
    ctx.beginPath();
    ctx.arc(tx, ty, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#a3bfca';
  ctx.lineWidth = 44;
  ctx.stroke(riverPath);
  ctx.strokeStyle = `rgba(${INK}, 0.3)`;
  ctx.lineWidth = 2.4;
  ctx.stroke(minorPath);
  ctx.strokeStyle = `rgba(${INK}, 0.52)`;
  ctx.lineWidth = 6;
  ctx.stroke(majorPath);
  ctx.setLineDash([26, 20]);
  ctx.lineDashOffset = -t * 46;
  ctx.strokeStyle = '#c25434';
  ctx.lineWidth = 5;
  ctx.stroke(routePath);
  ctx.setLineDash([]);
  for (const poi of POIS) {
    ctx.fillStyle = '#c25434';
    ctx.beginPath();
    ctx.arc(poi.x, poi.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efece2';
    ctx.beginPath();
    ctx.arc(poi.x, poi.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const pulse = 12 + 10 * (0.5 + 0.5 * Math.sin(t * 2.2));
  ctx.strokeStyle = 'rgba(194, 84, 52, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(POIS[0].x, POIS[0].y, pulse, 0, Math.PI * 2);
  ctx.stroke();

  // Labels in world space with a screen-constant size (font divided by zoom).
  const vx0 = cam.x - w / (2 * cam.s) - 60;
  const vx1 = cam.x + w / (2 * cam.s) + 60;
  const vy0 = cam.y - h / (2 * cam.s) - 60;
  const vy1 = cam.y + h / (2 * cam.s) + 60;
  ctx.fillStyle = `rgba(${INK}, 0.62)`;
  ctx.font = `500 ${11 / cam.s}px "Inter Var", sans-serif`;
  for (const l of labels) {
    if (l.x < vx0 || l.x > vx1 || l.y < vy0 || l.y > vy1) continue;
    if (l.vertical) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(l.text, -ctx.measureText(l.text).width / 2, 4);
      ctx.restore();
    } else {
      const width = ctx.measureText(l.text).width;
      ctx.fillText(l.text, l.x - width / 2, l.y - 10);
    }
  }
  ctx.font = `600 ${11.5 / cam.s}px "Inter Var", sans-serif`;
  ctx.fillStyle = '#26231b';
  for (const poi of POIS) {
    if (poi.x < vx0 || poi.x > vx1 || poi.y < vy0 || poi.y > vy1) continue;
    ctx.fillText(poi.name, poi.x + 14, poi.y + 4);
  }
  ctx.restore();

  readout.textContent = `${cam.s.toFixed(2)}× · x ${fmt(cam.x)} · y ${fmt(cam.y)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
