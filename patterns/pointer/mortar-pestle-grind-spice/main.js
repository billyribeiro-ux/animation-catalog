/**
 * Mortar & pestle grind. The pestle rides the pointer and grinds in small circles:
 * dried chilies crack, fracture into flakes and finally powder into a paprika pile
 * that deepens as the work accumulates; loose flakes jump the rim onto the counter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_R = 26;       // px radius of the pestle's grinding circles
const ORBIT_HZ = 1.9;     // grinding circles per second
const CHASE = 9;          // how fast the pestle catches the pointer (per second)
const GRIND_RATE = 4.5;   // grind work per second under the pestle
const GRIND_BAND = 0.5;   // pestle reach, in bowl-floor units
const CRACK_AT = 0.35;    // work that cracks a pod in two
const FRACTURE_AT = 0.8;  // work that shatters a pod into flakes
const POWDER_AT = 1.45;   // work that grinds flakes into the pile
const STRAY_CHANCE = 0.6; // chance a fracture or powdering throws a flake over the rim
const CHILI_FLOOR = [
  // (u, v) bowl-floor units; the first two rows sit under the gate's two hover points
  [-0.36, -0.92], [-0.14, -0.88], [0.10, -0.95], [-0.06, -0.79],
  [-0.93, -0.14], [-0.69, 0.02], [-0.90, 0.10], [-0.80, -0.20],
  [0.30, -0.45], [0.55, -0.05], [0.45, 0.35], [0.12, 0.45],
  [-0.25, 0.42], [-0.55, 0.35], [-0.38, -0.42], [0.72, -0.45], [-0.62, -0.62],
];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPct = document.querySelector('[data-pct]');
const chipWord = document.querySelector('[data-word]');

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const chilis = CHILI_FLOOR.map(([u, v], i) => {
  const r = seeded(i * 13 + 5);
  return {
    u, v, state: 0, heat: 0,
    ang: (r() - 0.5) * 1.4,
    len: 0.095 + r() * 0.03,
    tone: r(),
    flakes: [],
  };
});
const pile = { units: 0, powdered: 0, fractured: 0, speckles: [] };
{
  const r = seeded(404);
  for (let i = 0; i < 110; i++) {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r());
    pile.speckles.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.5, 1.4 + r() * 1.8, r()]);
  }
}
const rimDots = [];
{
  const r = seeded(777);
  for (let i = 0; i < 84; i++) {
    rimDots.push([r() * Math.PI * 2, 0.9 + r() * 0.09, r(), 1 + r() * 1.6]);
  }
}
const pestleDots = [];
{
  const r = seeded(77);
  for (let i = 0; i < 14; i++) pestleDots.push([r(), (r() - 0.5) * 1.4, r()]);
}
const dustPatches = [];
const strays = [];
const motes = [];
const marks = [];

const pointer = { x: -1, y: -1, seen: false };
const tip = { u: 0.02, v: 0.12 };
let phase = 0;
let chipWordCache = 'resting';

let W = 1, H = 1, DPR = 1;
let R = 300, bx = 0, by = 0, rimRy = 120, fu = 200, fv = 80, fcy = 0;
let bgGrad, poolGrad, cavGrad, wallGrad;

const floorX = (u) => bx + u * fu;
const floorY = (v) => fcy + v * fv;
function clampFloor(u, v) {
  const n = Math.hypot(u, v);
  return n > 0.95 ? [u * (0.95 / n), v * (0.95 / n)] : [u, v];
}
function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function layout() {
  W = Math.max(360, window.innerWidth);
  H = Math.max(360, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.max(170, Math.min(W * 0.32, H * 0.58, 470));
  bx = W * 0.56;
  by = H * 0.645;
  rimRy = R * 0.42;
  fu = R * 0.78;
  fv = R * 0.24;
  fcy = by + R * 0.12;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#221a13');
  bgGrad.addColorStop(0.6, '#1a140e');
  bgGrad.addColorStop(1, '#120d09');
  poolGrad = ctx.createRadialGradient(bx, by, R * 0.2, bx, by, R * 2.1);
  poolGrad.addColorStop(0, 'rgba(214, 150, 90, 0.13)');
  poolGrad.addColorStop(1, 'rgba(214, 150, 90, 0)');
  cavGrad = ctx.createLinearGradient(0, by - rimRy, 0, by + R * 0.42);
  cavGrad.addColorStop(0, '#141009');
  cavGrad.addColorStop(0.55, '#2a241e');
  cavGrad.addColorStop(1, '#3d352b');
  wallGrad = ctx.createLinearGradient(bx - R, by, bx + R, by + R * 0.4);
  wallGrad.addColorStop(0, '#262019');
  wallGrad.addColorStop(0.5, '#4c4339');
  wallGrad.addColorStop(1, '#221c15');
  draw(performance.now() / 1000);
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.seen = true;
});

function spawnStrayOut(x, y) {
  if (strays.length > 34) return;
  const side = x < bx ? -1 : 1;
  strays.push({
    x, y,
    vx: side * (90 + Math.random() * 110) + (Math.random() - 0.5) * 60,
    vy: -(210 + Math.random() * 140),
    rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 9,
    landY: by + R * (0.42 + Math.random() * 0.16),
    landed: false, out: true, tone: Math.random(),
  });
}
function spawnStrayIn(x, y) {
  if (strays.length > 34) return;
  strays.push({
    x, y,
    vx: (Math.random() - 0.5) * 90, vy: -(220 + Math.random() * 100),
    rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 9,
    landY: y + 4 + Math.random() * 10,
    landed: false, out: false, tone: Math.random(),
  });
}
function spawnMote(x, y) {
  if (motes.length > 14) return;
  motes.push({
    x: x + (Math.random() - 0.5) * 18, y: y - 4,
    age: 0, life: 0.8 + Math.random() * 0.5, drift: (Math.random() - 0.5) * 16,
  });
}

function crackChili(c) {
  c.state = 1;
  spawnMote(floorX(c.u), floorY(c.v));
}
function fractureChili(c) {
  c.state = 2;
  pile.fractured += 1;
  pile.units += 0.45;
  const r = seeded(1000 + pile.fractured * 17);
  c.flakes = [];
  for (let i = 0; i < 7; i++) c.flakes.push([(r() - 0.5) * 30, (r() - 0.5) * 14, r() * 6.3, 2.4 + r() * 2.6, r()]);
  const x = floorX(c.u), y = floorY(c.v);
  spawnMote(x, y);
  const nearRim = Math.abs(c.u) > 0.55 || c.v < -0.72 || c.v > 0.52;
  if (nearRim && Math.random() < STRAY_CHANCE) spawnStrayOut(x, y);
  else if (Math.random() < 0.4) spawnStrayIn(x, y);
}
function powderChili(c) {
  c.state = 3;
  pile.powdered += 1;
  pile.units += 1;
  const r = seeded(2000 + pile.powdered * 31);
  const dots = [];
  for (let i = 0; i < 12; i++) dots.push([(r() - 0.5) * 80, (r() - 0.5) * 30, 1.6 + r() * 1.6]);
  dustPatches.push({ u: c.u, v: c.v, dots });
  spawnMote(floorX(c.u), floorY(c.v));
  const x = floorX(c.u), y = floorY(c.v);
  const nearRim = Math.abs(c.u) > 0.55 || c.v < -0.72 || c.v > 0.52;
  if (nearRim && Math.random() < STRAY_CHANCE) spawnStrayOut(x, y);
}

function update(dt) {
  if (pointer.seen) {
    const [tu, tv] = clampFloor((pointer.x - bx) / fu, (pointer.y - fcy) / fv);
    const k = 1 - Math.exp(-dt * CHASE);
    tip.u += (tu - tip.u) * k;
    tip.v += (tv - tip.v) * k;
    phase += dt * Math.PI * 2 * ORBIT_HZ;
    const gu = tip.u + Math.cos(phase) * (ORBIT_R / fu);
    const gv = tip.v + Math.sin(phase) * (ORBIT_R / fv);
    for (const c of chilis) {
      if (c.state >= 3) continue;
      if (Math.hypot(gu - c.u, (gv - c.v) * 1.6) < GRIND_BAND) {
        c.heat = Math.min(3.05, c.heat + dt * GRIND_RATE);
        if (c.state === 0 && c.heat >= CRACK_AT) crackChili(c);
        if (c.state === 1 && c.heat >= FRACTURE_AT) fractureChili(c);
        if (c.state === 2 && c.heat >= POWDER_AT) powderChili(c);
      }
    }
    if (Math.random() < dt * 2) spawnMote(floorX(gu), floorY(gv));
    marks.push({ u: gu, v: gv, a: 0.5 });
    if (marks.length > 30) marks.shift();
  }
  for (const m of marks) m.a -= dt * 0.55;
  while (marks.length && marks[0].a <= 0) marks.shift();
  for (const s of strays) {
    if (!s.landed) {
      s.vy += 1400 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      if (s.vy > 0 && s.y >= s.landY) s.landed = true;
    }
  }
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    m.age += dt;
    m.y -= 30 * dt;
    m.x += m.drift * dt;
    if (m.age >= m.life) motes.splice(i, 1);
  }
  updateChip();
}

function updateChip() {
  let cracked = 0, fractured = 0, powdered = 0, heatSum = 0;
  for (const c of chilis) {
    heatSum += Math.min(c.heat, 3);
    if (c.state >= 1) cracked++;
    if (c.state >= 2) fractured++;
    if (c.state >= 3) powdered++;
  }
  const pct = Math.round((heatSum / (chilis.length * 3)) * 100);
  const word = powdered >= 2 ? 'powdering'
    : fractured >= 2 ? 'fracturing'
    : cracked >= 1 ? 'cracking'
    : pointer.seen ? 'warming' : 'resting';
  const text = String(Math.min(999, pct)).padStart(3, '0');
  if (chipPct.textContent !== text) chipPct.textContent = text;
  if (word !== chipWordCache) {
    chipWordCache = word;
    chipWord.textContent = word;
  }
}

function pod(x, y, ang, len, tone, half = 1, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + tilt);
  const L = Math.max(8, len * fu * half);
  const Wd = L * 0.34;
  ctx.fillStyle = tone > 0.5 ? '#b23e1d' : '#9c3317';
  ctx.strokeStyle = '#5f1c0c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2);
  else ctx.rect(-L / 2, -Wd / 2, L, Wd);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(240, 150, 90, 0.45)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-L / 2 + 2, -Wd / 2 + 1.5, L * 0.55, Wd * 0.32, Wd * 0.16);
  else ctx.rect(-L / 2 + 2, -Wd / 2 + 1.5, L * 0.55, Wd * 0.32);
  ctx.fill();
  ctx.fillStyle = '#54402a';
  ctx.beginPath();
  ctx.arc(-L / 2 + 1, 0, Math.max(1.5, Wd * 0.24), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChili(c) {
  const x = floorX(c.u), y = floorY(c.v);
  const L = Math.max(8, c.len * fu);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 3, L * 0.5, L * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  if (c.state === 0) {
    pod(x, y, c.ang, c.len, c.tone);
  } else if (c.state === 1) {
    pod(x - 5, y - 2, c.ang, c.len, c.tone, 0.6, -0.35);
    pod(x + 5, y + 2, c.ang, c.len, c.tone, 0.6, 0.3);
  } else {
    for (const [fx, fy, rot, sz, tn] of c.flakes) {
      ctx.save();
      ctx.translate(x + fx, y + fy);
      ctx.rotate(rot);
      ctx.fillStyle = tn > 0.5 ? '#c14a20' : '#8f2a12';
      ctx.fillRect(-sz / 2, -sz / 3, sz, sz * 0.66);
      ctx.restore();
    }
  }
}

function drawDust(p) {
  const x = floorX(p.u), y = floorY(p.v);
  ctx.fillStyle = 'rgba(190, 70, 34, 0.10)';
  ctx.beginPath();
  ctx.ellipse(x, y, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy, r] of p.dots) {
    ctx.fillStyle = 'rgba(207, 90, 46, 0.75)';
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlake(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.fillStyle = s.tone > 0.5 ? '#c14a20' : '#a03518';
  ctx.strokeStyle = 'rgba(60, 16, 6, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-3.2, -2.1, 6.4, 4.2, 1.5);
  else ctx.rect(-3.2, -2.1, 6.4, 4.2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPile() {
  const p01 = Math.min(1, pile.units / 7);
  const mx = floorX(0.02), my = floorY(0.18);
  const mw = fu * (0.30 + 0.50 * p01);
  const mh = 12 + 54 * p01;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(mx, my + 3, mw * 1.04, fv * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  const dark = Math.min(1, p01 * 0.9);
  const top = mix([216, 99, 47], [125, 32, 16], dark);
  const bot = mix([140, 45, 20], [86, 22, 10], dark);
  const g = ctx.createLinearGradient(0, my - mh, 0, my);
  g.addColorStop(0, `rgb(${top[0]}, ${top[1]}, ${top[2]})`);
  g.addColorStop(1, `rgb(${bot[0]}, ${bot[1]}, ${bot[2]})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(mx, my - mh * 0.30, mw, mh * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  const n = Math.floor(12 + pile.units * 10);
  for (let i = 0; i < Math.min(n, pile.speckles.length); i++) {
    const [su, sv, sr, st] = pile.speckles[i];
    ctx.fillStyle = st > 0.55 ? 'rgba(232, 130, 70, 0.8)' : 'rgba(90, 24, 10, 0.7)';
    ctx.beginPath();
    ctx.arc(mx + su * mw * 0.94, my - mh * 0.30 + sv * mh * 0.52, sr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPestle() {
  const gu = tip.u + Math.cos(phase) * (ORBIT_R / fu);
  const gv = tip.v + Math.sin(phase) * (ORBIT_R / fv);
  const tx = floorX(gu), ty = floorY(gv);
  const L = R * 0.52;
  const ang = -1.05 + Math.sin(phase * 0.5) * 0.05;
  const dxm = Math.cos(ang), dym = Math.sin(ang);
  const topx = tx + dxm * L, topy = ty + dym * L;
  const px = -dym, py = dxm;
  const wT = R * 0.038, wB = R * 0.06;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(tx + 9, ty + 5, R * 0.085, R * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(tx - px * wB, ty - py * wB, tx + px * wB, ty + py * wB);
  g.addColorStop(0, '#453f38');
  g.addColorStop(0.45, '#6e675e');
  g.addColorStop(1, '#8a8378');
  ctx.lineCap = 'round';
  ctx.strokeStyle = g;
  ctx.lineWidth = wB * 2;
  ctx.beginPath();
  ctx.moveTo(tx + dxm * L * 0.42, ty + dym * L * 0.42);
  ctx.lineTo(topx, topy);
  ctx.stroke();
  ctx.lineWidth = wT * 2.1;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(topx - dxm * 14, topy - dym * 14);
  ctx.stroke();
  for (const [t, off, tone] of pestleDots) {
    const bx2 = tx + dxm * L * t + px * off * wB * 1.4;
    const by2 = ty + dym * L * t + py * off * wB * 1.4;
    ctx.fillStyle = tone > 0.5 ? 'rgba(46, 42, 37, 0.5)' : 'rgba(180, 172, 160, 0.4)';
    ctx.beginPath();
    ctx.arc(bx2, by2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#3e3831';
  ctx.beginPath();
  ctx.arc(topx, topy, wB, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d766c';
  ctx.beginPath();
  ctx.arc(tx, ty, wT * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function draw(time) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, W, H);

  // counter shadow under the bowl
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.47, R * 0.92, R * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // bowl body bulging below the rim, then its foot
  ctx.fillStyle = wallGrad;
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.24, R * 0.9, R * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191410';
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.47, R * 0.5, R * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();

  // rim plane with granite speckle
  ctx.fillStyle = '#443d35';
  ctx.beginPath();
  ctx.ellipse(bx, by, R, rimRy, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [a, rad, t, sr] of rimDots) {
    ctx.fillStyle = t > 0.5 ? 'rgba(200, 190, 175, 0.22)' : 'rgba(20, 16, 12, 0.30)';
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * R * rad, by + Math.sin(a) * rimRy * rad, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // cavity
  ctx.fillStyle = cavGrad;
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.01, R * 0.88, rimRy * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.02, R * 0.84, rimRy * 0.8, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235, 220, 195, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(bx, by + R * 0.02, R * 0.84, rimRy * 0.8, 0, 0, Math.PI);
  ctx.stroke();

  // faint swirl marks on the floor, under everything that sits there
  for (const m of marks) {
    if (m.a <= 0) continue;
    ctx.strokeStyle = `rgba(232, 201, 160, ${m.a * 0.16})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(floorX(m.u), floorY(m.v), 7, 2.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // floor content, painter order by depth (v)
  const tipV = tip.v + Math.sin(phase) * (ORBIT_R / fv);
  const items = [];
  for (const p of dustPatches) items.push({ v: p.v, k: 'dust', p });
  for (const c of chilis) if (c.state < 3) items.push({ v: c.v, k: 'chili', c });
  for (const s of strays) if (!s.out) items.push({ v: (s.y - fcy) / fv, k: 'flin', s });
  if (pile.units >= 0.2) items.push({ v: 0.18, k: 'pile' });
  items.push({ v: tipV, k: 'pestle' });
  items.sort((a, b) => a.v - b.v);
  for (const it of items) {
    if (it.k === 'dust') drawDust(it.p);
    else if (it.k === 'chili') drawChili(it.c);
    else if (it.k === 'flin') drawFlake(it.s);
    else if (it.k === 'pile') drawPile();
    else drawPestle();
  }

  // rising dust
  for (const m of motes) {
    const a = 1 - m.age / m.life;
    ctx.fillStyle = `rgba(224, 106, 56, ${0.55 * a})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // flakes that jumped the rim, resting on the counter
  for (const s of strays) if (s.out) drawFlake(s);
}

new ResizeObserver(layout).observe(document.body);
layout();

let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  const steps = Math.max(1, Math.min(8, Math.ceil(raw / 0.033)));
  const dt = raw / steps;
  for (let i = 0; i < steps; i++) update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
