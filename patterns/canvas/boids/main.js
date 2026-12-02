/**
 * Boids. Every bird obeys three rules about the neighbours it can see: steer away from the ones
 * that are too close, match their average heading and drift toward their centre. Neighbours are
 * found through a spatial hash grid, so the cost grows with the flock instead of its square. The
 * pointer plays a hawk: birds inside its reach bolt, and the flock closes again behind them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BIRDS = 720; // size of the flock
const SIGHT = 64; // px: how far a bird sees its neighbours
const SPACE = 26; // px: closer than this, birds push apart
const SEPARATION = 1.5; // weight of "keep apart"
const ALIGNMENT = 1.0; // weight of "match headings"
const COHESION = 1.1; // weight of "stay with the group"
const SPEED = [105, 175]; // px/s: cruising speed of the farthest and of the nearest birds
const TURN = 520; // px/s²: the strongest correction the three rules can ask for
const HAWK = 150; // px: how far the pointer scares birds
const SCARE = 1300; // px/s²: push felt by a bird right under the pointer
const HOME = [0.62, 0.42]; // where the flock's meeting point sits, as shares of width and height
const WANDER = [0.05, 0.08]; // roam of the meeting point around it, as shares of width and height
const ROAM = [0.11, 0.15]; // rad/s: speed of that roam, across and down
const LOOSE = 150; // px: a bird farther than this from the meeting point turns back
const EDGE = 80; // px: soft wall that turns birds before they leave the frame
const FLOOR = 0.88; // share of the height below which birds are turned back up, above the shore
const CLEAR = [0.44, 0.42, 0.46]; // soft ground around the headline: its right edge and top in landscape, its bottom in portrait, as shares
const FLAP = 14; // rad/s: wing-beat speed
const GLIDE = 0.9; // rad/s: how often each bird takes a glide
const OPEN = [0.3, 0.85]; // radians: how far the wings sweep from the heading when closed and when open
const WARMUP = 4; // seconds of flocking simulated before the first frame
const WING = [2.8, 6.4]; // px: wing length of the farthest and of the nearest birds
const STEP = 1 / 60; // seconds of flocking per simulation step
const SKY = [
  // the dusk, top to bottom
  [0, '#4a3b78'],
  [0.26, '#8d6a98'],
  [0.46, '#dd9a8c'],
  [0.62, '#f8cda3'],
  [1, '#fde8c6'],
];
const LAYERS = [
  // line width in px and ink of the three depth layers, far to near
  [1.1, 'rgba(44, 32, 62, 0.55)'],
  [1.5, 'rgba(34, 24, 50, 0.8)'],
  [2, '#1c1428'],
];
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;

let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The flock: one typed array per property, so the loop allocates nothing.
const bx = new Float32Array(BIRDS);
const by = new Float32Array(BIRDS);
const bvx = new Float32Array(BIRDS);
const bvy = new Float32Array(BIRDS);
const quick = new Float32Array(BIRDS); // top speed
const least = new Float32Array(BIRDS); // speed a bird never drops below, so it never stalls
const wing = new Float32Array(BIRDS); // wing length in px
const phase = new Float32Array(BIRDS);
const tempo = new Float32Array(BIRDS);
const layer = new Uint8Array(BIRDS);
const cellOf = new Int32Array(BIRDS);
const link = new Int32Array(BIRDS); // spatial grid: the next bird in the same cell
let head = new Int32Array(1); // spatial grid: first bird in each cell
for (let i = 0; i < BIRDS; i++) {
  const depth = random() ** 1.4; // more birds far away than close
  quick[i] = SPEED[0] + (SPEED[1] - SPEED[0]) * depth;
  least[i] = quick[i] * 0.55;
  wing[i] = WING[0] + (WING[1] - WING[0]) * depth;
  layer[i] = depth < 0.42 ? 0 : depth < 0.74 ? 1 : 2;
  phase[i] = random() * TAU;
  tempo[i] = FLAP * (0.8 + random() * 0.5);
}

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let sight = SIGHT;
let space = SPACE;
let turn = TURN;
let hawkReach = HAWK;
let hawkPush = SCARE;
let loose = LOOSE;
let edge = EDGE;
let homeX = 0;
let homeY = 0;
let roamX = 0;
let roamY = 0;
let floor = 0;
let clearRight = 0;
let clearTop = 0;
let clearBottom = 0;
let portrait = false;
let cols = 1;
let rows = 1;
let hawkX = 0;
let hawkY = 0;
let hawkOn = 0;

// The dusk, the sun and the far shore never change: paint them once per resize.
const sky = document.createElement('canvas');

function paintSky(portrait) {
  sky.width = canvas.width;
  sky.height = canvas.height;
  const g = sky.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const wash = g.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of SKY) wash.addColorStop(at, color);
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  const sunX = portrait ? W * 0.5 : W * 0.78;
  const sunY = H * 0.3;
  const reach = 300 * unit;
  const halo = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, reach);
  halo.addColorStop(0, 'rgba(255, 246, 218, 0.9)');
  halo.addColorStop(0.3, 'rgba(255, 238, 205, 0.35)');
  halo.addColorStop(1, 'rgba(255, 238, 205, 0)');
  g.fillStyle = halo;
  g.fillRect(sunX - reach, sunY - reach, reach * 2, reach * 2);
  g.fillStyle = '#fff8e2';
  g.beginPath();
  g.arc(sunX, sunY, 46 * unit, 0, TAU);
  g.fill();

  const ridge = (x) => H * (0.925 + 0.022 * Math.sin((x / W) * 5.2 + 0.6) + 0.012 * Math.sin((x / W) * 13 + 2));
  g.fillStyle = '#1c1428';
  g.beginPath();
  g.moveTo(0, H);
  for (let i = 0; i <= 64; i++) g.lineTo((W * i) / 64, ridge((W * i) / 64));
  g.lineTo(W, H);
  g.closePath();
  g.fill();

  // Reeds along the shore, on the open side of the frame.
  g.strokeStyle = '#1c1428';
  g.lineCap = 'round';
  g.lineWidth = 1.3 * unit;
  for (let i = 0; i < 46; i++) {
    const x = W * (0.47 + 0.53 * random());
    const foot = ridge(x) + 2;
    const tall = (18 + random() * 34) * unit;
    const lean = (random() - 0.5) * 14 * unit;
    g.beginPath();
    g.moveTo(x, foot);
    g.quadraticCurveTo(x + lean * 0.3, foot - tall * 0.6, x + lean, foot - tall);
    g.stroke();
    g.beginPath();
    g.ellipse(x + lean, foot - tall, 1.7 * unit, 5.5 * unit, Math.atan2(lean, tall), 0, TAU);
    g.fill();
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  unit = Math.max(0.5, Math.min(H / 720, W / 1280));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  portrait = W < H * 0.95;
  homeX = W * (portrait ? 0.5 : HOME[0]);
  homeY = H * (portrait ? 0.62 : HOME[1]);
  roamX = W * WANDER[0];
  roamY = H * WANDER[1];
  floor = H * FLOOR;
  clearRight = W * CLEAR[0];
  clearTop = H * CLEAR[1];
  clearBottom = H * CLEAR[2];
  sight = SIGHT * unit;
  space = SPACE * unit;
  turn = TURN * unit;
  hawkReach = HAWK * unit;
  hawkPush = SCARE * unit;
  loose = LOOSE * unit;
  edge = EDGE * unit;
  cols = Math.max(1, Math.ceil(W / sight));
  rows = Math.max(1, Math.ceil(H / sight));
  head = new Int32Array(cols * rows);
  paintSky(portrait);
}

function scatter() {
  for (let i = 0; i < BIRDS; i++) {
    const angle = random() * TAU;
    bx[i] = homeX + (random() - 0.5) * 380 * unit;
    by[i] = homeY + (random() - 0.5) * 260 * unit;
    bvx[i] = Math.cos(angle) * least[i];
    bvy[i] = Math.sin(angle) * least[i];
  }
}

function step(dt, time) {
  // Drop every bird into a cell as wide as its sight, so a neighbour is always in a cell next door.
  head.fill(-1);
  for (let i = 0; i < BIRDS; i++) {
    const gx = Math.min(cols - 1, Math.max(0, (bx[i] / sight) | 0));
    const gy = Math.min(rows - 1, Math.max(0, (by[i] / sight) | 0));
    cellOf[i] = gy * cols + gx;
    link[i] = head[cellOf[i]];
    head[cellOf[i]] = i;
  }
  const sight2 = sight * sight;
  const space2 = space * space;
  const meetX = homeX + Math.cos(time * ROAM[0]) * roamX;
  const meetY = homeY + Math.sin(time * ROAM[1]) * roamY;

  for (let i = 0; i < BIRDS; i++) {
    const x = bx[i];
    const y = by[i];
    const vx = bvx[i];
    const vy = bvy[i];
    const top = quick[i];
    let mates = 0;
    let headingX = 0;
    let headingY = 0;
    let centreX = 0;
    let centreY = 0;
    let apartX = 0;
    let apartY = 0;
    const gx = cellOf[i] % cols;
    const gy = (cellOf[i] - gx) / cols;
    for (let oy = gy - 1; oy <= gy + 1; oy++) {
      if (oy < 0 || oy >= rows) continue;
      for (let ox = gx - 1; ox <= gx + 1; ox++) {
        if (ox < 0 || ox >= cols) continue;
        for (let j = head[oy * cols + ox]; j !== -1; j = link[j]) {
          if (j === i) continue;
          const dx = bx[j] - x;
          const dy = by[j] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 > sight2) continue;
          mates++;
          headingX += bvx[j];
          headingY += bvy[j];
          centreX += dx;
          centreY += dy;
          if (d2 < space2) {
            const d = Math.sqrt(d2) + 0.01;
            const w = 1 - d / space;
            apartX -= (dx / d) * w;
            apartY -= (dy / d) * w;
          }
        }
      }
    }

    let forceX = 0;
    let forceY = 0;
    if (mates) {
      // Each rule asks for a change of velocity toward a desired heading at full speed.
      let m = Math.sqrt(headingX * headingX + headingY * headingY);
      if (m > 0) {
        headingX = (headingX / m) * top - vx;
        headingY = (headingY / m) * top - vy;
      }
      m = Math.sqrt(centreX * centreX + centreY * centreY);
      if (m > 0) {
        centreX = (centreX / m) * top - vx;
        centreY = (centreY / m) * top - vy;
      }
      m = Math.sqrt(apartX * apartX + apartY * apartY);
      if (m > 0) {
        apartX = (apartX / m) * top - vx;
        apartY = (apartY / m) * top - vy;
      }
      forceX = apartX * SEPARATION + headingX * ALIGNMENT + centreX * COHESION;
      forceY = apartY * SEPARATION + headingY * ALIGNMENT + centreY * COHESION;
    }

    // Only a bird that has drifted loose is asked back toward the meeting point.
    let dx = meetX - x;
    let dy = meetY - y;
    let d = Math.sqrt(dx * dx + dy * dy);
    if (d > loose) {
      const w = (turn * 0.9 * Math.min(1, (d - loose) / (loose * 1.4))) / d;
      forceX += dx * w;
      forceY += dy * w;
    }
    // Soft walls: the edges of the frame, a floor above the shore, and the headline block, which the
    // flock curls away from instead of crossing the type.
    if (x < edge) forceX += turn * (1 - x / edge);
    else if (x > W - edge) forceX -= turn * (1 - (W - x) / edge);
    if (y < edge) forceY += turn * (1 - y / edge);
    else if (y > floor - edge) forceY -= turn * (1 - (floor - y) / edge);
    if (portrait) {
      if (y < clearBottom) forceY += turn * 0.8 * (1 - y / clearBottom);
    } else {
      const nearX = clearRight + edge - x;
      const nearY = y - clearTop + edge;
      if (nearX > 0 && nearY > 0) {
        forceX += turn * 0.8 * Math.min(1, nearX / edge);
        forceY -= turn * 0.5 * Math.min(1, nearY / edge);
      }
    }

    const pull = Math.sqrt(forceX * forceX + forceY * forceY);
    if (pull > turn) {
      forceX *= turn / pull;
      forceY *= turn / pull;
    }
    // The hawk outranks the rules, so its push is added after the cap.
    let fright = 0;
    if (hawkOn) {
      dx = x - hawkX;
      dy = y - hawkY;
      d = Math.sqrt(dx * dx + dy * dy);
      if (d < hawkReach) fright = hawkPush * (1 - d / hawkReach) ** 2 / (d + 1);
    }
    const nvx = vx + (forceX + dx * fright) * dt;
    const nvy = vy + (forceY + dy * fright) * dt;
    const speed = Math.sqrt(nvx * nvx + nvy * nvy) || 0.01;
    const cruise = Math.min(top, Math.max(least[i], speed));
    bvx[i] = (nvx / speed) * cruise;
    bvy[i] = (nvy / speed) * cruise;
    bx[i] = x + bvx[i] * dt;
    by[i] = y + bvy[i] * dt;
  }
}

function draw(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sky, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let depth = 0; depth < 3; depth++) {
    ctx.lineWidth = LAYERS[depth][0] * unit;
    ctx.strokeStyle = LAYERS[depth][1];
    ctx.beginPath();
    for (let i = 0; i < BIRDS; i++) {
      if (layer[i] !== depth) continue;
      const x = bx[i];
      const y = by[i];
      const speed = Math.sqrt(bvx[i] * bvx[i] + bvy[i] * bvy[i]) || 1;
      const dx = bvx[i] / speed;
      const dy = bvy[i] / speed;
      const span = wing[i] * unit;
      // Wings sweep back and open with the beat; a bird mid-glide holds them half open.
      const glide = Math.max(0, Math.sin(time * GLIDE + phase[i] * 1.7) - 0.45) * 1.8;
      const beat = OPEN[0] + (OPEN[1] - OPEN[0]) * (0.5 + 0.5 * Math.sin(time * tempo[i] + phase[i]));
      const open = beat + (OPEN[1] * 0.8 - beat) * Math.min(1, glide);
      const along = Math.cos(open) * span;
      const across = Math.sin(open) * span;
      ctx.moveTo(x + dx * along - dy * across, y + dy * along + dx * across);
      ctx.lineTo(x - dx * span * 0.35, y - dy * span * 0.35);
      ctx.lineTo(x + dx * along + dy * across, y + dy * along - dx * across);
    }
    ctx.stroke();
  }
}

hero.addEventListener('pointermove', (event) => {
  hawkX = event.clientX;
  hawkY = event.clientY;
  hawkOn = 1;
});
hero.addEventListener('pointerleave', () => (hawkOn = 0));

layout();
new ResizeObserver(layout).observe(hero);
scatter();
for (let tick = 0; tick < WARMUP / STEP; tick++) step(STEP, tick * STEP);

let last = performance.now();
let clock = WARMUP;
let owed = 0; // seconds of flocking still to run, so slow frames slow nothing down
requestAnimationFrame(function frame(now) {
  const started = performance.now();
  owed = Math.min(0.5, owed + (now - last) / 1000);
  last = now;
  while (owed >= STEP && performance.now() - started < 40) {
    step(STEP, clock);
    clock += STEP;
    owed -= STEP;
  }
  draw(clock);
  requestAnimationFrame(frame);
});
