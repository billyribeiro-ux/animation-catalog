/**
 * Hamster ball with true rolling contact. The ball patters after the cursor along the floor,
 * turning exactly as far as it travels; overspeed it, or bump it into the burrow mound at the
 * foot of the copy, and the hamster tumbles inside the clear sphere, then regroups and resumes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHASE_K = 20;       // spring pull toward the cursor, 1/s^2 (critically damped: mid-roll when a still lands)
const CHASE_C = 8.95;     // damping on the chase, 1/s
const TUMBLE_SPEED = 400; // reference px/s that breaks the hamster's footing
const JOLT_SPEED = 170;   // impact speed against the burrow mound that breaks it too
const RECOVER_SPEED = 150;
const MIN_TUMBLE = 1.1;   // shortest scramble, seconds
const REGROUP_T = 0.35;   // seconds shaking it off
const R = 165;            // ball radius, reference px
const HAM_SCALE = 1.5;    // passenger size, so the animal reads at a glance
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const vOut = document.querySelector('[data-v]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let floorY = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  floorY = H * 0.795;
}
layout();
window.addEventListener('resize', layout);

let cx = 0;
let v = 0;
let theta = 0;
let tx = 0;
let ham = 'idle'; // idle | run | tumble | recover | regroup
let phi = Math.PI / 2; // hamster angle around the ball centre; pi/2 is the bottom
let tumT = 0;
let regT = 0;
let stride = 0;
let sniff = 0;
let nextShuffle = 6.5; // first idle shuffle lands after any capture window
let facing = 1;
let tNow = 0;
let speedNow = 0;

// Left boundary of the chase: the ball stops short of the lede block, against the burrow mound.
const chaseWall = () => Math.min(W - R * u - 12, Math.max(R * u + 12, W * 0.06 + 553));

// The passenger dozes through the first 0.35 s of pointer activity, so a sweep in from the
// screen edge cannot fling the ball before the cursor has come to rest. The latest position
// is buffered and chased once it wakes (the cursor may already be parked).
let wakeAt = Infinity;
let pendingX = null;
const chaseOf = (x) => Math.min(W - R * u - 12, Math.max(R * u + 12, x));
window.addEventListener('pointermove', (ev) => {
  pendingX = chaseOf(ev.clientX);
  if (!isFinite(wakeAt)) wakeAt = tNow + 0.35;
});
window.addEventListener('pointerdown', () => {
  if (!isFinite(wakeAt)) wakeAt = tNow + 0.35;
});
cx = Math.min(W - R * u - 12, Math.max(R * u + 12, W * 0.67));
tx = cx;

const fleckColors = ['rgba(190, 150, 80, 0.85)', 'rgba(224, 200, 150, 0.85)', 'rgba(160, 118, 58, 0.85)'];
const flecks = Array.from({ length: 64 }, () => ({
  x: Math.random(),
  y: 0.08 + Math.random() * 0.9,
  s: 3 + Math.random() * 4.5,
  r: Math.random() * Math.PI,
  c: fleckColors[Math.floor(Math.random() * fleckColors.length)],
}));

function step(dt) {
  const prevCx = cx;
  if (pendingX !== null && tNow >= wakeAt) tx = pendingX;
  const ax = CHASE_K * (tx - cx) - CHASE_C * v;
  v += ax * dt;
  v = Math.max(-900 * u, Math.min(900 * u, v));
  cx += v * dt;
  // the burrow mound stops the ball short of the copy block; a hard bump breaks the passenger's footing
  const wall = chaseWall();
  if (cx < wall) {
    cx = wall;
    if (v < 0) {
      if ((ham === 'idle' || ham === 'run') && Math.abs(v) > JOLT_SPEED * u) {
        ham = 'tumble';
        tumT = 0;
      }
      v = 0;
    }
  }
  const dTheta = (cx - prevCx) / (R * u);
  theta += dTheta;
  speedNow = Math.abs(v);

  if (ham === 'idle' || ham === 'run') {
    if (speedNow > TUMBLE_SPEED * u) {
      ham = 'tumble';
      tumT = 0;
    } else {
      ham = speedNow > 40 * u ? 'run' : 'idle';
      if (v !== 0) facing = v > 0 ? 1 : -1;
    }
  } else if (ham === 'tumble') {
    tumT += dt;
    phi += dTheta * 0.9;
    const nearTarget = Math.abs(tx - cx) < 30 * u;
    const pressed = cx <= wall + 1; // backed against the mound, nothing left to chase
    if (tumT > MIN_TUMBLE && speedNow < RECOVER_SPEED * u && (nearTarget || pressed)) ham = 'recover';
  } else if (ham === 'recover') {
    phi += (Math.PI / 2 - phi) * Math.min(1, dt * 7);
    if (Math.abs(phi - Math.PI / 2) < 0.07) {
      phi = Math.PI / 2;
      ham = 'regroup';
      regT = 0;
    }
  } else {
    regT += dt;
    if (regT > REGROUP_T) ham = speedNow > 40 * u ? 'run' : 'idle';
  }

  if (ham === 'run') stride += speedNow * dt * 0.1;
  sniff += dt;
  if (ham === 'idle' && sniff > nextShuffle) {
    v += (Math.random() > 0.5 ? 1 : -1) * 110 * u;
    sniff = 0;
    nextShuffle = 2.4 + Math.random() * 2.2;
  }
}

function drawRoom() {
  // wall
  ctx.fillStyle = '#efe4d0';
  ctx.fillRect(0, 0, W, floorY);
  // framed burrow map: survey dashes, the tunnel run and the nest, signed like the rover log
  const pxp = W * 0.7;
  const pxw = W * 0.23;
  const py = H * 0.1;
  const ph = H * 0.24;
  ctx.fillStyle = '#f4ead6';
  ctx.fillRect(pxp, py, pxw, ph);
  ctx.strokeStyle = '#b39a72';
  ctx.lineWidth = 3 * u;
  ctx.strokeRect(pxp, py, pxw, ph);
  let seed = 5;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // survey dashes along the top of the sheet
  ctx.strokeStyle = 'rgba(138, 124, 95, 0.4)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  let yy = py + 15 * u;
  for (let row = 0; row < 2; row += 1) {
    let xx = pxp + 16 * u;
    const end = pxp + pxw - 16 * u;
    while (xx < end - 14 * u) {
      const seg = (10 + rand() * 26) * u;
      ctx.moveTo(xx, yy);
      ctx.lineTo(Math.min(xx + seg, end), yy);
      xx += seg + 8 * u;
    }
    yy += 13 * u;
  }
  ctx.stroke();
  // the tunnel run, entrance to nest
  const ex = pxp + 26 * u;
  const ey = py + ph - 42 * u;
  const c1x = pxp + pxw * 0.44;
  const c1y = py + ph * 0.52;
  const c2x = pxp + pxw * 0.72;
  const c2y = py + ph * 0.36;
  ctx.setLineDash([7 * u, 6 * u]);
  ctx.strokeStyle = 'rgba(138, 124, 95, 0.8)';
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.quadraticCurveTo(pxp + pxw * 0.28, py + ph * 0.66, c1x, c1y);
  ctx.quadraticCurveTo(pxp + pxw * 0.62, py + ph * 0.42, c2x, c2y);
  ctx.stroke();
  ctx.setLineDash([]);
  // chambers along the run, nest marked with a cross
  ctx.strokeStyle = 'rgba(138, 124, 95, 0.8)';
  ctx.lineWidth = 1.6 * u;
  for (const [chx, chy, cr] of [[c1x, c1y, 8], [c2x, c2y, 11]]) {
    ctx.beginPath();
    ctx.arc(chx, chy, cr * u, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b4622a';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(c2x - 4 * u, c2y - 4 * u);
  ctx.lineTo(c2x + 4 * u, c2y + 4 * u);
  ctx.moveTo(c2x + 4 * u, c2y - 4 * u);
  ctx.lineTo(c2x - 4 * u, c2y + 4 * u);
  ctx.stroke();
  // entrance mouth on the sheet
  ctx.fillStyle = '#b4622a';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.5 * u, 0, Math.PI * 2);
  ctx.fill();
  // label
  ctx.fillStyle = '#96835e';
  ctx.font = `600 ${10 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('BURROW MAP · NO 7', pxp + pxw / 2, py + ph - 12 * u);
  ctx.textAlign = 'left';
  // baseboard
  ctx.fillStyle = '#dcc49b';
  ctx.fillRect(0, floorY - 12 * u, W, 12 * u);
  ctx.strokeStyle = 'rgba(120, 90, 50, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY - 12 * u);
  ctx.lineTo(W, floorY - 12 * u);
  ctx.stroke();
  // wood floor
  ctx.fillStyle = '#c9a067';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(122, 88, 40, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 44 * u; x < W; x += 88 * u) {
    ctx.moveTo(x, floorY);
    ctx.lineTo(x - 20 * u, H);
  }
  ctx.stroke();
  // bedding flecks
  for (const f of flecks) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.ellipse(f.x * W, floorY + f.y * (H - floorY), f.s * u, f.s * 0.55 * u, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // the burrow mound the ball bumps against, with its entrance and a spill of kibble
  const mx = W * 0.4;
  ctx.fillStyle = '#b3854e';
  ctx.beginPath();
  ctx.moveTo(W * 0.345, floorY + 2);
  ctx.quadraticCurveTo(mx - 30 * u, floorY - 64 * u, mx, floorY - 66 * u);
  ctx.quadraticCurveTo(mx + 34 * u, floorY - 60 * u, W * 0.46, floorY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3420';
  ctx.beginPath();
  ctx.ellipse(W * 0.381, floorY + 2, 15 * u, 26 * u, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6a3a';
  for (const [kx, ky, ks] of [[0.462, 12, 3.5], [0.478, 19, 3], [0.452, 22, 3]]) {
    ctx.beginPath();
    ctx.ellipse(W * kx, floorY + ky * u, ks * u, ks * 0.6 * u, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHamster(hx, hy, bodyRot) {
  const s = u * HAM_SCALE;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(bodyRot);
  ctx.scale(facing, 1);
  // tail
  ctx.fillStyle = '#c78a4e';
  ctx.beginPath();
  ctx.ellipse(-27 * s, 6 * s, 6 * s, 4.5 * s, 0.6, 0, Math.PI * 2);
  ctx.fill();
  // body and belly
  ctx.fillStyle = '#d99a5b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * s, 21 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0dfc8';
  ctx.beginPath();
  ctx.ellipse(2 * s, 8 * s, 20 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // head, ears, face
  const headBob = ham === 'idle' ? Math.sin(sniff * 5) * 1.5 * s : 0;
  const hx2 = 24 * s;
  const hy2 = -8 * s + headBob;
  ctx.fillStyle = '#d99a5b';
  ctx.beginPath();
  ctx.arc(hx2, hy2, 13.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx2 - 2 * s, hy2 - 12 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b2b8';
  ctx.beginPath();
  ctx.arc(hx2 - 2 * s, hy2 - 12 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2016';
  ctx.beginPath();
  ctx.arc(hx2 + 6 * s, hy2 - 2 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  const noseS = ham === 'idle' ? 1 + 0.35 * Math.max(0, Math.sin(sniff * 6)) : 1;
  ctx.fillStyle = '#b05a4a';
  ctx.beginPath();
  ctx.arc(hx2 + 12.5 * s, hy2 + 3 * s, 2.6 * s * noseS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 44, 28, 0.7)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  for (let i = -1; i <= 1; i += 1) {
    ctx.moveTo(hx2 + 12 * s, hy2 + 4 * s);
    ctx.lineTo(hx2 + 24 * s, hy2 + 4 * s + i * 4 * s);
  }
  ctx.stroke();
  // paws: striding, or flailing in the scramble
  ctx.fillStyle = '#c78a4e';
  for (let i = 0; i < 4; i += 1) {
    let pxOff = -14 + i * 10;
    let pyOff = 16;
    if (ham === 'run') pyOff += Math.sin(stride * Math.PI * 2 + i * 1.6) * 4;
    if (ham === 'tumble') {
      pxOff += Math.sin(tNow * 30 + i * 2) * 7;
      pyOff += Math.cos(tNow * 26 + i) * 8;
    }
    ctx.beginPath();
    ctx.arc(pxOff * s, pyOff * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBall() {
  const bx = cx;
  const by = floorY - R * u;
  const dir = v >= 0 ? 1 : -1;
  const shift = Math.min(58 * u, speedNow * 0.26); // shadow trails the roll
  // contact shadow
  ctx.fillStyle = 'rgba(74, 54, 24, 0.2)';
  ctx.beginPath();
  ctx.ellipse(
    bx - dir * shift,
    floorY + 6 * u,
    R * u * (0.9 + Math.min(0.14, speedNow / 1400)),
    9 * u,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  // clear sphere
  const g = ctx.createRadialGradient(
    bx - R * u * 0.35,
    by - R * u * 0.45,
    R * u * 0.1,
    bx,
    by,
    R * u
  );
  g.addColorStop(0, 'rgba(214, 238, 250, 0.22)');
  g.addColorStop(0.6, 'rgba(168, 210, 235, 0.10)');
  g.addColorStop(1, 'rgba(140, 190, 220, 0.16)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bx, by, R * u, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, R * u * 0.97, 0, Math.PI * 2);
  ctx.clip();
  // bedding flecks stuck to the inside of the shell, riding the rotation
  for (let i = 0; i < 5; i += 1) {
    const a = theta + i * 1.7;
    ctx.fillStyle = fleckColors[i % 2];
    ctx.beginPath();
    ctx.ellipse(
      bx + Math.cos(a) * R * u * 0.82,
      by + Math.sin(a) * R * u * 0.36,
      (5 + (i % 3)) * u,
      (3 + (i % 2)) * u,
      a,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  // seam line, breathing with the roll
  ctx.strokeStyle = 'rgba(150, 195, 220, 0.28)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.ellipse(bx, by, R * u * 0.94, R * u * 0.94 * (0.1 + 0.22 * Math.abs(Math.sin(theta))), 0, 0, Math.PI * 2);
  ctx.stroke();
  // the passenger
  const hr = (R - 38) * u;
  const hx = bx + Math.cos(phi) * hr;
  const hy = by + Math.sin(phi) * hr;
  let bodyRot = phi - Math.PI / 2;
  if (ham === 'run') bodyRot += -facing * 0.12;
  if (ham === 'tumble') {
    // flipped on its back inside the shell, legs up, within ~0.2 s of losing footing
    const p = Math.min(1, tumT / 0.18);
    bodyRot += Math.PI * p * p * (3 - 2 * p);
  }
  if (ham === 'regroup') bodyRot += Math.sin(regT * 40) * 0.14;
  const bob = ham === 'run' ? Math.abs(Math.sin(stride * Math.PI)) * 3 * u : ham === 'idle' ? Math.sin(sniff * 5) * 1.2 * u : 0;
  drawHamster(hx, hy - bob, bodyRot);
  // rolling blur: horizontal smears across the shell, growing with speed. They take the rim's
  // blue: a near-white stroke vanished on the pale shell.
  if (speedNow > 50 * u) {
    const blur = Math.min(0.42, (speedNow / u - 40) / 420);
    ctx.strokeStyle = `rgba(148, 196, 224, ${blur.toFixed(3)})`;
    ctx.lineWidth = 5 * u;
    ctx.lineCap = 'round';
    for (const ro of [-0.44, -0.12, 0.2, 0.5]) {
      const sy = by + ro * R * u;
      const half = Math.sqrt(Math.max(0, (R * u * 0.93) ** 2 - (sy - by) ** 2));
      if (half < 20 * u) continue;
      const off = dir * half * 0.28;
      ctx.beginPath();
      ctx.moveTo(bx + off - half * 0.42, sy);
      ctx.lineTo(bx + off + half * 0.42, sy);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ctx.restore();

  // shell rim and fixed light sheen
  ctx.strokeStyle = 'rgba(148, 196, 224, 0.85)';
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.arc(bx, by, R * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.arc(bx, by, R * u * 0.84, -2.35, -1.25);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(bx - R * u * 0.42, by - R * u * 0.5, 5 * u, 0, Math.PI * 2);
  ctx.fill();

  const labels = { idle: 'SNIFFING', run: 'PATTERNING', tumble: 'SCRAMBLING', recover: 'CLIMBING DOWN', regroup: 'REGROUPING' };
  vOut.textContent = `v ${String(Math.round(speedNow / u)).padStart(3, '0')} px/s · ${labels[ham]}`;
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawRoom();
  drawBall();
}

// Fixed wall-clock sub-steps: the chase and the scramble keep their real timing even when
// the browser only paints a few frames per second.
let prev = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(0.25, (now - prev) / 1000);
  prev = now;
  const h = 1 / 120;
  let guard = 0;
  while (acc >= h && guard < 40) {
    step(h);
    acc -= h;
    guard += 1;
  }
  tNow = now / 1000;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
