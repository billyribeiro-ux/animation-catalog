/**
 * Crème brûlée torch. A kitchen torch follows the pointer and caramelizes wherever it
 * lingers: cream sugars to amber glass with fine rising bubbles; once enough lacquer has
 * set, a spoon descends, taps once and spider-cracks the glassed patches into shards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLAME_REACH = 92;   // px around the flame that a patch is heated within
const HEAT_RATE = 3.2;    // lacquer deepening per second under the flame
const GLASS_CAP = 3.4;    // deepest lacquer value
const PATCH_GAP = 145;    // px of travel before a new patch registers (>= 1.6x max patch radius)
const TAP_AT = 2.6;       // lacquer depth that summons the spoon tap
const TAP_DESCEND = 0.26; // seconds of the spoon's descent
const TAP_LIFT = 0.32;    // seconds of the spoon's lift back to its rest
const CRACK_MIN = 1.35;   // a patch must be at least this glassed to crack
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipWord = document.querySelector('[data-word]');
const chipCount = document.querySelector('[data-count]');

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const patches = [];
const bubbles = [];
const shards = [];
let flash = null;
const spoon = { state: 'park', t: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 } };

const pointer = { x: -1, y: -1, seen: false };
const flame = { x: 0, y: 0 };
let chipCache = '';

let W = 1, H = 1, DPR = 1;
let dishRx = 460, dishRy = 158, dishCx = 0, dishCy = 0, wallBot = 0;
let cuRx = 400, cuRy = 136, cuCx = 0, cuCy = 0;
let bgGrad, poolGrad, ceramicGrad, custardGrad;

const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const lerp = (a, b, t) => a + (b - a) * t;

function clampCustard(x, y) {
  let dx = (x - cuCx) / (cuRx * 0.93);
  let dy = (y - cuCy) / (cuRy * 0.93);
  const n = Math.hypot(dx, dy);
  if (n > 1) {
    dx /= n;
    dy /= n;
  }
  return [cuCx + dx * cuRx * 0.93, cuCy + dy * cuRy * 0.93];
}

function layout() {
  W = Math.max(360, window.innerWidth);
  H = Math.max(360, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  dishRx = Math.max(240, Math.min(W * 0.365, 620));
  dishRy = Math.max(110, Math.min(H * 0.222, 220));
  dishCx = W * 0.47;
  dishCy = H * 0.645;
  wallBot = dishCy + dishRy * 1.1;
  cuRx = dishRx * 0.875;
  cuRy = dishRy * 0.86;
  cuCx = dishCx;
  cuCy = dishCy - dishRy * 0.07;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#efe1c4');
  bgGrad.addColorStop(1, '#ddc8a0');
  poolGrad = ctx.createRadialGradient(dishCx, dishCy, dishRx * 0.2, dishCx, dishCy, dishRx * 2);
  poolGrad.addColorStop(0, 'rgba(255, 244, 214, 0.55)');
  poolGrad.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ceramicGrad = ctx.createLinearGradient(dishCx - dishRx, 0, dishCx + dishRx, 0);
  ceramicGrad.addColorStop(0, '#e6d8bc');
  ceramicGrad.addColorStop(0.35, '#fbf5e9');
  ceramicGrad.addColorStop(0.75, '#f3ead7');
  ceramicGrad.addColorStop(1, '#decdb0');
  custardGrad = ctx.createLinearGradient(0, cuCy - cuRy, 0, cuCy + cuRy);
  custardGrad.addColorStop(0, '#f6e5b2');
  custardGrad.addColorStop(1, '#e4c686');
  if (!pointer.seen) {
    const [fx, fy] = clampCustard(W / 2, H / 2);
    flame.x = fx;
    flame.y = fy;
  }
  draw(performance.now() / 1000);
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.seen = true;
});

const patchR = (p) => 50 + 35 * Math.min(1, p.heat / 3.2); // patches span 50-85 px on the dish

function makeCracks(p) {
  const r = seeded(p.seed);
  const cracks = [];
  const rays = 6;
  const angles = [];
  for (let i = 0; i < rays; i++) angles.push((i / rays) * Math.PI * 2 + (r() - 0.5) * 0.5);
  for (let i = 0; i < rays; i++) {
    const pts = [];
    let a = angles[i];
    const rad = patchR(p);
    for (let seg = 0; seg < 3; seg++) {
      const rr = rad * (0.2 + (seg / 2) * 0.95);
      a += (r() - 0.5) * 0.5;
      pts.push([p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.38]);
    }
    cracks.push(pts);
  }
  for (let i = 0; i < 4; i++) {
    const a0 = angles[i % rays];
    const a1 = angles[(i + 1) % rays];
    const mid = a0 + (((a1 - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * (0.3 + r() * 0.4);
    const rr = patchR(p) * (0.45 + r() * 0.35);
    cracks.push([
      [p.x + Math.cos(a0) * rr * 0.8, p.y + Math.sin(a0) * rr * 0.3],
      [p.x + Math.cos(mid) * rr, p.y + Math.sin(mid) * rr * 0.38],
      [p.x + Math.cos(a1) * rr * 0.8, p.y + Math.sin(a1) * rr * 0.3],
    ]);
  }
  return cracks;
}

function update(dt) {
  if (pointer.seen) {
    const [cx, cy] = clampCustard(pointer.x, pointer.y);
    const k = 1 - Math.exp(-dt * 10);
    flame.x += (cx - flame.x) * k;
    flame.y += (cy - flame.y) * k;

    let nearest = 1e9;
    for (const p of patches) nearest = Math.min(nearest, Math.hypot(flame.x - p.x, flame.y - p.y));
    if (patches.length === 0 || nearest > PATCH_GAP) {
      patches.push({ x: flame.x, y: flame.y, heat: 0, seed: patches.length * 7 + 11, cracked: false, cracks: null, summoned: false });
    }
    for (const p of patches) {
      if (Math.hypot(flame.x - p.x, flame.y - p.y) < FLAME_REACH) {
        p.heat = Math.min(GLASS_CAP, p.heat + dt * HEAT_RATE);
      }
    }
    for (const p of patches) {
      if (
        p.heat > 0.6 &&
        Math.hypot(flame.x - p.x, flame.y - p.y) < FLAME_REACH &&
        bubbles.length < 26 &&
        Math.random() < dt * 7
      ) {
        const r = patchR(p);
        bubbles.push({
          x: p.x + (Math.random() - 0.5) * r * 1.1,
          y: p.y + (Math.random() - 0.5) * r * 0.4,
          age: 0, life: 0.7 + Math.random() * 0.3,
        });
      }
    }

    if (spoon.state === 'park') {
      let deepest = null;
      for (const p of patches) {
        if (!p.summoned && (!deepest || p.heat > deepest.heat)) deepest = p;
      }
      if (deepest && deepest.heat >= TAP_AT) {
        deepest.summoned = true; // a patch summons the spoon once; it rests at its park between taps
        spoon.state = 'descend';
        spoon.t = 0;
        spoon.from = { x: W * 0.87, y: H * 0.24 };
        spoon.to = { x: deepest.x, y: deepest.y - 4 };
      }
    } else {
      spoon.t += dt;
      if (spoon.state === 'descend' && spoon.t >= TAP_DESCEND) {
        spoon.state = 'lift';
        spoon.t = 0;
        for (const p of patches) {
          if (p.heat >= CRACK_MIN && !p.cracked) {
            p.cracked = true;
            p.cracks = makeCracks(p);
          }
        }
        flash = { x: spoon.to.x, y: spoon.to.y, age: 0 };
        for (let i = 0; i < 10; i++) {
          shards.push({
            x: spoon.to.x, y: spoon.to.y,
            vx: (Math.random() - 0.5) * 260, vy: -(60 + Math.random() * 180),
            rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 10, age: 0,
          });
        }
      }
      if (spoon.state === 'lift' && spoon.t >= TAP_LIFT) spoon.state = 'park';
    }
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.age += dt;
    b.y -= 20 * dt;
    if (b.age >= b.life) bubbles.splice(i, 1);
  }
  if (flash) {
    flash.age += dt;
    if (flash.age > 0.45) flash = null;
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.age += dt;
    s.vy += 900 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    if (s.age > 0.6) shards.splice(i, 1);
  }
  updateChip();
}

function updateChip() {
  let maxHeat = 0;
  let anyCracked = false;
  for (const p of patches) {
    maxHeat = Math.max(maxHeat, p.heat);
    if (p.cracked) anyCracked = true;
  }
  const word = anyCracked ? 'shattered'
    : maxHeat >= 3.1 ? 'glassed'
    : maxHeat >= 1.9 ? 'glassing'
    : maxHeat >= 0.85 ? 'ambering'
    : maxHeat > 0.05 ? 'warming'
    : pointer.seen ? 'warming' : 'cold';
  if (word !== chipCache) {
    chipCache = word;
    chipWord.textContent = word;
  }
  const count = `${patches.length} patch${patches.length === 1 ? '' : 'es'}`;
  if (chipCount.textContent !== count) chipCount.textContent = count;
}

function flameShape(x, y, ux, uy, len, w, color) {
  const tx = x + ux * len;
  const ty = y + uy * len;
  const px = -uy, py = ux;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + px * w * 0.5, y + py * w * 0.5);
  ctx.quadraticCurveTo(x + px * w * 0.6 + ux * len * 0.35, y + py * w * 0.6 + uy * len * 0.35, tx, ty);
  ctx.quadraticCurveTo(x - px * w * 0.6 + ux * len * 0.35, y - py * w * 0.6 + uy * len * 0.35, x - px * w * 0.5, y - py * w * 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(time) {
  const cx = flame.x, cy = flame.y;
  const nx = cx + 118, ny = cy - 104;
  const dist = Math.max(1, Math.hypot(nx - cx, ny - cy));
  const ux = (cx - nx) / dist, uy = (cy - ny) / dist;
  const flick = 1 + 0.09 * Math.sin(time * 13 + Math.sin(time * 7.3) * 2);
  const fl = dist * flick;
  flameShape(nx, ny, ux, uy, fl, 26 * flick, 'rgba(58, 122, 255, 0.5)');
  flameShape(nx, ny, ux, uy, fl * 0.86, 15, 'rgba(112, 178, 255, 0.85)');
  flameShape(nx, ny, ux, uy, fl * 0.6, 7, 'rgba(232, 244, 255, 0.95)');
  ctx.fillStyle = 'rgba(255, 178, 74, 0.40)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 128, 0.50)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // torch body, held up and to the right of the flame
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(-0.76);
  const g = ctx.createLinearGradient(0, -16, 0, 16);
  g.addColorStop(0, '#d3cec6');
  g.addColorStop(0.5, '#a9a29a');
  g.addColorStop(1, '#7e7870');
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(0, -15, 150, 30, 12);
  else ctx.rect(0, -15, 150, 30);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(10, -11, 118, 4);
  ctx.fillStyle = '#3e3b38';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(18, -17, 44, 34, 8);
  else ctx.rect(18, -17, 44, 34);
  ctx.fill();
  ctx.fillStyle = '#5c5852';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-14, -6, 16, 12, 3);
  else ctx.rect(-14, -6, 16, 12);
  ctx.fill();
  ctx.fillStyle = '#1f1d1a';
  ctx.beginPath();
  ctx.arc(-14, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPatch(p) {
  const r = patchR(p);
  const ry = r * 0.36;
  if (p.heat < 0.85) {
    ctx.fillStyle = `rgba(198, 138, 44, ${0.36 + p.heat * 0.36})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.heat < 1.9) {
    const a = (p.heat - 0.85) / 1.05;
    ctx.fillStyle = `rgba(184, 104, 24, ${0.62 + a * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(146, 76, 14, ${0.30 + a * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.58, ry * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, 'rgba(120, 52, 8, 0.94)');
    g.addColorStop(0.7, 'rgba(156, 82, 18, 0.82)');
    g.addColorStop(1, 'rgba(196, 120, 44, 0.40)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const hg = ctx.createRadialGradient(
      p.x - r * 0.3, p.y - ry * 0.45, r * 0.05,
      p.x - r * 0.3, p.y - ry * 0.45, r * 0.5
    );
    hg.addColorStop(0, 'rgba(255, 246, 220, 0.60)');
    hg.addColorStop(1, 'rgba(255, 246, 220, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(p.x - r * 0.3, p.y - ry * 0.45, r * 0.5, ry * 0.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 205, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.62, ry * 0.62, -0.5, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  }
}

function drawCracks(p) {
  for (const seg of p.cracks) {
    ctx.strokeStyle = 'rgba(255, 236, 195, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(seg[0][0] + 1.5, seg[0][1] - 1.5);
    for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i][0] + 1.5, seg[i][1] - 1.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94, 44, 8, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(seg[0][0], seg[0][1]);
    for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i][0], seg[i][1]);
    ctx.stroke();
  }
}

function drawSpoon(time) {
  let x, y, ang;
  if (spoon.state === 'park') {
    x = W * 0.87;
    y = H * 0.24;
    ang = -0.55;
  } else if (spoon.state === 'descend') {
    const t = easeIn(Math.min(1, spoon.t / TAP_DESCEND));
    x = lerp(spoon.from.x, spoon.to.x, t);
    y = lerp(spoon.from.y, spoon.to.y, t);
    ang = lerp(-0.55, -0.08, t);
  } else {
    const t = easeOut(Math.min(1, spoon.t / TAP_LIFT));
    x = lerp(spoon.to.x, spoon.from.x, t);
    y = lerp(spoon.to.y, spoon.from.y, t);
    ang = lerp(-0.08, -0.55, t);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(90, 58, 24, 0.14)';
  ctx.beginPath();
  ctx.ellipse(4, 30, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -20, 0, 20);
  g.addColorStop(0, '#e6e6ee');
  g.addColorStop(0.5, '#c2c2cd');
  g.addColorStop(1, '#97979f');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#82828e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-6, -5, 12, 7, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.strokeStyle = '#82828e';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(26, -6, 96, 12, 6);
  else ctx.rect(26, -6, 96, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function draw(time) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, W, H);

  // dish shadow and foot
  ctx.fillStyle = 'rgba(96, 62, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(dishCx, wallBot + 42, dishRx * 0.8, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // ramekin wall with fluting
  ctx.fillStyle = ceramicGrad;
  ctx.beginPath();
  ctx.moveTo(dishCx - dishRx * 0.99, dishCy);
  ctx.bezierCurveTo(dishCx - dishRx * 0.97, dishCy + 90, dishCx - dishRx * 0.62, wallBot - 20, dishCx - dishRx * 0.52, wallBot);
  ctx.lineTo(dishCx + dishRx * 0.52, wallBot);
  ctx.bezierCurveTo(dishCx + dishRx * 0.62, wallBot - 20, dishCx + dishRx * 0.97, dishCy + 90, dishCx + dishRx * 0.99, dishCy);
  ctx.ellipse(dishCx, dishCy, dishRx * 0.99, dishRy * 0.99, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 120, 66, 0.14)';
  ctx.lineWidth = 2;
  for (let k = 0; k <= 23; k++) {
    const t = k / 23;
    if (Math.abs(t - 0.5) > 0.31) continue;
    const x = dishCx + (t - 0.5) * 1.9 * dishRx;
    const inside = Math.min(1, Math.abs(x - dishCx) / (dishRx * 0.98));
    if (inside >= 1) continue;
    const y0 = dishCy + dishRy * Math.sqrt(Math.max(0, 1 - inside * inside)) * 0.99;
    const y1 = wallBot - 6 - Math.abs(t - 0.5) * 22;
    const x1 = dishCx + (x - dishCx) * 0.86;
    ctx.beginPath();
    ctx.moveTo(x, y0 + 2);
    ctx.quadraticCurveTo((x + x1) / 2 + (x1 > x ? 6 : -6), (y0 + y1) / 2, x1, y1);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9c9ac';
  ctx.strokeStyle = 'rgba(150, 112, 60, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(dishCx, wallBot, dishRx * 0.52, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // rim plane, then the custard surface sitting inside it
  ctx.fillStyle = '#f9f3e7';
  ctx.beginPath();
  ctx.ellipse(dishCx, dishCy, dishRx, dishRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cdbb97';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(dishCx, dishCy, dishRx, dishRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 85, 40, 0.16)';
  ctx.beginPath();
  ctx.ellipse(dishCx, dishCy - dishRy * 0.04, cuRx * 1.02, cuRy * 1.05, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = custardGrad;
  ctx.beginPath();
  ctx.ellipse(cuCx, cuCy, cuRx, cuRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 140, 70, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cuCx, cuCy, cuRx, cuRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // caramel work, bubbles and cracks all live on the custard
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cuCx, cuCy, cuRx * 0.995, cuRy * 0.985, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const p of patches) drawPatch(p);
  for (const p of patches) if (p.cracked) drawCracks(p);
  for (const b of bubbles) {
    const a = Math.sin(Math.PI * Math.min(1, b.age / b.life));
    ctx.fillStyle = `rgba(240, 196, 110, ${0.85 * a})`;
    ctx.strokeStyle = `rgba(122, 62, 12, ${0.9 * a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  if (flash) {
    const a = 1 - flash.age / 0.45;
    ctx.strokeStyle = `rgba(255, 222, 150, ${0.7 * a})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(flash.x, flash.y, 20 + flash.age * 300, (20 + flash.age * 300) * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const s of shards) {
    const a = 1 - s.age / 0.6;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = `rgba(246, 229, 178, ${a})`;
    ctx.strokeStyle = `rgba(122, 62, 12, ${0.7 * a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(-3, -2, 6, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawSpoon(time);
  if (pointer.seen) drawTorch(time);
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
