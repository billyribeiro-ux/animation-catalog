/**
 * Pinball flipper save. A lit playfield with two spring flippers; a click snaps both. The
 * ball coasts down the left lane toward the out-lane, teeters at the lip, and on a click is
 * kicked back up through the bumper nest while the score reels roll, then returns to the
 * lane and waits again. The whole choreography is a pure function of the click clock, drawn
 * on one canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_RUN = 3.2; // seconds for the ball to coast down the lane
const FLIP_UP_AT = 0.06; // click-time seconds when the flippers start to snap
const FLIP_UP_TO = 0.18; // when they reach the top
const FLIP_HOLD_TO = 0.45; // when they start dropping
const FLIP_DOWN_TO = 0.78; // when they are back at rest
const SCORE_FROM = 12450;
const SCORE_TO = 18960;
const REEL_AT = 0.9; // click-time seconds when the reels start rolling
const REEL_TO = 1.9; // when they stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d');

const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const outBack = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);

// Save flight, normalized [time, x, y] against the 1280x720 design frame.
const KICK = [
  [0.1, 0.275, 0.822],
  [0.3, 0.45, 0.62],
  [0.52, 0.55, 0.6],
  [0.74, 0.64, 0.53],
  [0.96, 0.746, 0.61],
  [1.26, 0.83, 0.417],
  [1.62, 0.85, 0.653],
  [2.06, 0.765, 0.833],
  [2.5, 0.59, 0.9],
  [2.9, 0.44, 0.907],
  [3.15, 0.35, 0.875],
  [3.5, 0.27, 0.45],
  [3.75, 0.26, 0.43],
];
const SAVE_LEN = 3.8;
const BUMPER_HITS = [
  { at: 0.52, x: 0.55, y: 0.6 },
  { at: 0.74, x: 0.64, y: 0.53 },
  { at: 0.96, x: 0.746, y: 0.61 },
];

let W = 0;
let H = 0;
const trail = [];
let hasSaved = false;
let clickT = -1;
let nowT = 0;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

stage.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (clickT >= 0 && nowT - clickT < SAVE_LEN) return;
  clickT = nowT;
});

function samplePath(t) {
  if (t <= KICK[0][0]) return [KICK[0][1], KICK[0][2]];
  for (let i = 0; i < KICK.length - 1; i++) {
    const a = KICK[i];
    const b = KICK[i + 1];
    if (t <= b[0]) {
      const q = seg(t, a[0], b[0]);
      const s = q * q * (3 - 2 * q);
      return [lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
    }
  }
  return [KICK[KICK.length - 1][1], KICK[KICK.length - 1][2]];
}

function flipperAngle(s, rest, up) {
  if (s < 0) return rest;
  const rise = seg(s, FLIP_UP_AT, FLIP_UP_TO);
  const fall = seg(s, FLIP_HOLD_TO, FLIP_DOWN_TO);
  if (fall >= 1) return rest;
  if (rise >= 1) return lerp(up, rest, outCubic(fall));
  return lerp(rest, up, outBack(rise));
}

function render(t) {
  const x = (fx) => fx * W;
  const y = (fy) => fy * H;
  const u = Math.min(W / 1280, H / 720);
  const s = clickT >= 0 ? t - clickT : -1;
  const saving = s >= 0 && s < SAVE_LEN;

  ctx.clearRect(0, 0, W, H);

  // Playfield base with a warm lamp glow from the top
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241243');
  g.addColorStop(0.55, '#1b0e33');
  g.addColorStop(1, '#130824');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(W * 0.5, -H * 0.15, 0, W * 0.5, -H * 0.15, H * 0.9);
  g.addColorStop(0, 'rgba(255, 190, 120, 0.22)');
  g.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Decorative arcs and guide curves
  ctx.strokeStyle = 'rgba(190, 160, 230, 0.12)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(x(0.64), y(0.62), 190 * u, rad(-160), rad(-20));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x(0.36), y(0.4), 150 * u, rad(-10), rad(140));
  ctx.stroke();

  // Cabinet rails
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
  ctx.lineWidth = 5 * u;
  ctx.strokeRect(6 * u, 6 * u, W - 12 * u, H - 12 * u);
  ctx.strokeStyle = 'rgba(120, 130, 150, 0.35)';
  ctx.lineWidth = 1.5 * u;
  ctx.strokeRect(14 * u, 14 * u, W - 28 * u, H - 28 * u);

  // Left feed lane
  ctx.strokeStyle = 'rgba(200, 180, 255, 0.22)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(x(0.225), y(0.3));
  ctx.lineTo(x(0.225), y(0.8));
  ctx.moveTo(x(0.295), y(0.3));
  ctx.lineTo(x(0.295), y(0.8));
  ctx.stroke();
  // Chasing lane arrows
  for (let i = 0; i < 3; i++) {
    const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 3 - i * 1.1));
    ctx.fillStyle = `rgba(255, 217, 138, ${(a * 0.8).toFixed(3)})`;
    const ax = x(0.26);
    const ay = y(0.42 + i * 0.11);
    ctx.beginPath();
    ctx.moveTo(ax - 9 * u, ay - 8 * u);
    ctx.lineTo(ax + 8 * u, ay);
    ctx.lineTo(ax - 9 * u, ay + 8 * u);
    ctx.lineTo(ax - 3 * u, ay);
    ctx.closePath();
    ctx.fill();
  }

  // Bumpers
  for (const b of BUMPER_HITS) {
    const flash = saving ? Math.max(0, 1 - (s - b.at) / 0.35) : 0.18 + 0.1 * Math.sin(t * 1.7 + b.x * 9);
    const bx = x(b.x);
    const by = y(b.y);
    const br = 36 * u;
    if (flash > 0) {
      const gr = ctx.createRadialGradient(bx, by, br * 0.4, bx, by, br * 3.2);
      gr.addColorStop(0, `rgba(255, 240, 190, ${(flash * 0.75).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(255, 240, 190, 0)');
      ctx.fillStyle = gr;
      ctx.fillRect(bx - br * 3.2, by - br * 3.2, br * 6.4, br * 6.4);
    }
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = '#2c1f4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = flash > 0.35 ? '#fff3cf' : '#c8452c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 235, 200, 0.5)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rad(i * 45 + t * 20);
      ctx.moveTo(bx + Math.cos(a) * br * 0.2, by + Math.sin(a) * br * 0.2);
      ctx.lineTo(bx + Math.cos(a) * br * 0.44, by + Math.sin(a) * br * 0.44);
    }
    ctx.strokeStyle = 'rgba(30, 16, 8, 0.55)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
  }

  // SAVE insert lamp
  const lampOn = saving ? s > 0.2 && s < 1.1 : false;
  const lx = x(0.4);
  const ly = y(0.5);
  ctx.save();
  ctx.translate(lx, ly);
  if (lampOn) {
    ctx.shadowColor = 'rgba(255, 217, 138, 0.9)';
    ctx.shadowBlur = 26 * u;
  }
  ctx.fillStyle = lampOn ? '#ffd98a' : '#2c1f4a';
  ctx.beginPath();
  ctx.roundRect(-45 * u, -17 * u, 90 * u, 34 * u, 17 * u);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 235, 200, 0.45)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = lampOn ? '#3a2506' : 'rgba(255, 217, 138, 0.5)';
  ctx.font = `700 ${14 * u}px var(--wide)`;
  ctx.textAlign = 'center';
  ctx.fillText('SAVE', 0, 5 * u);
  ctx.restore();

  // Score reels — from-value until the first save, then rolled and held
  const q = saving ? seg(s, REEL_AT, REEL_TO) : hasSaved ? 1 : 0;
  const from = String(SCORE_FROM).padStart(5, '0');
  const to = String(SCORE_TO).padStart(5, '0');
  const rx = 26 * u;
  const ry = 30 * u;
  const rw = 236 * u;
  const rh = 64 * u;
  ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 10 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = '#b99a6d';
  ctx.font = `600 ${10 * u}px 'Inter Var', system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', rx + 12 * u, ry + 18 * u);
  const dh = 30 * u;
  const digitW = 38 * u;
  ctx.font = `700 ${26 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  for (let i = 0; i < 5; i++) {
    const cx = rx + 16 * u + digitW * (i + 0.5);
    const cyv = ry + 30 * u;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - digitW / 2 + 2 * u, cyv, digitW - 4 * u, dh);
    ctx.clip();
    const rolling = q > 0 && q < 1 && from[i] !== to[i];
    if (q <= 0) {
      ctx.fillStyle = '#f4f1ea';
      ctx.fillText(from[i], cx, cyv + dh * 0.78);
    } else if (rolling) {
      const off = 1 - outCubic(q);
      ctx.fillStyle = 'rgba(244, 241, 234, 0.7)';
      ctx.fillText(from[i], cx, cyv + dh * 0.78 - off * dh);
      ctx.fillStyle = '#ffe9c2';
      ctx.fillText(to[i], cx, cyv + dh * 0.78 + (1 - off) * dh);
    } else {
      ctx.fillStyle = '#f4f1ea';
      ctx.fillText(to[i], cx, cyv + dh * 0.78);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#8f7f95';
  ctx.font = `600 ${11 * u}px var(--sans)`;
  ctx.textAlign = 'left';
  ctx.fillText('BALL 3', rx + 12 * u, ry + rh + 18 * u);

  // Slingshots above the flippers
  ctx.strokeStyle = 'rgba(255, 160, 120, 0.5)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(x(0.335), y(0.7));
  ctx.lineTo(x(0.30), y(0.79));
  ctx.lineTo(x(0.40), y(0.765));
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x(0.665), y(0.7));
  ctx.lineTo(x(0.70), y(0.79));
  ctx.lineTo(x(0.60), y(0.765));
  ctx.closePath();
  ctx.stroke();

  // Flippers
  const lRest = 32;
  const lUp = -26;
  const drawFlipper = (px, py, ang) => {
    const len = 150 * u;
    const tx = px + Math.cos(rad(ang)) * len;
    const ty = py + Math.sin(rad(ang)) * len;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 20 * u;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#8b95a6';
    ctx.lineWidth = 7 * u;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#4b5566';
    ctx.beginPath();
    ctx.arc(px, py, 11 * u, 0, Math.PI * 2);
    ctx.fill();
  };
  drawFlipper(x(0.367), y(0.833), flipperAngle(s, lRest, lUp));
  drawFlipper(x(0.633), y(0.833), flipperAngle(s - 0.03, -lRest, 180 - lUp));

  // Out-lane mouth
  ctx.fillStyle = 'rgba(210, 60, 40, 0.75)';
  ctx.font = `700 ${13 * u}px var(--wide)`;
  ctx.textAlign = 'center';
  ctx.fillText('OUT', x(0.135), y(0.83));

  // Ball
  let bx;
  let by;
  if (saving) {
    const p = samplePath(s);
    bx = p[0];
    by = p[1];
  } else {
    const idleT = t % IDLE_RUN;
    by = lerp(0.42, 0.765, idleT / IDLE_RUN);
    bx = 0.26 + Math.sin(t * 2.1) * 0.004;
  }
  trail.push([bx, by]);
  if (trail.length > 12) trail.shift();
  for (let i = 0; i < trail.length; i++) {
    const a = (i / trail.length) * 0.28;
    ctx.fillStyle = `rgba(220, 228, 240, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x(trail[i][0]), y(trail[i][1]), 9 * u * (i / trail.length), 0, Math.PI * 2);
    ctx.fill();
  }
  const br = 11 * u;
  g = ctx.createRadialGradient(x(bx) - br * 0.4, y(by) - br * 0.5, br * 0.2, x(bx), y(by), br);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#c9d2de');
  g.addColorStop(1, '#5c6674');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x(bx), y(by), br, 0, Math.PI * 2);
  ctx.fill();

  // Apron
  ctx.fillStyle = '#0d0818';
  ctx.fillRect(0, H - 40 * u, W, 40 * u);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.3)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(0, H - 40 * u);
  ctx.lineTo(W, H - 40 * u);
  ctx.stroke();
}

let lastT = 0;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.max(0.001, t - lastT);
  lastT = t;
  nowT = t;
  if (clickT >= 0 && t - clickT >= SAVE_LEN) {
    clickT = -1;
    hasSaved = true;
  }
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);
