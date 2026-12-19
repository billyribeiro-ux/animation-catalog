/**
 * Block-and-tackle worked by drag. The pointer grabs the fall line and hauls it down: the
 * sheaves spin, the sag runs out of the hemp spans, and the crate climbs at a quarter of
 * the pull (four rope parts support the load). The cam cleat above the fall grips the rope
 * the moment it is released, so the load stays exactly where it was left.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HAUL_MAX = 320;   // px of fall line the drag can pull
const PURCHASE = 4;     // rope parts supporting the load; the crate rises pull / PURCHASE
const FOLLOW = 11;      // spring rate of the rope end toward the pointer
const SWAY_RATE = 8;    // spring rate of the lateral sway of the rope end
const PX_PER_IN = 40;   // screen px displayed as one inch on the readout
const SAG_REST = 0.14;  // sag of a span at rest, as a fraction of its length
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('.stage');
const ctx = canvas.getContext('2d');
const handle = document.querySelector('.rope-handle');
const haulEl = document.querySelector('[data-haul]');
const risenEl = document.querySelector('[data-risen]');

let W = 1;
let H = 1;
let haul = 0;
let haulTarget = 0;
let sway = 0;
let swayTarget = 0;
let dragging = false;
let pressX = 0;
let pressY = 0;
let rotF = 0;
let rotM = 0;

function geo() {
  const beamTop = H * 0.06;
  const beamBot = beamTop + 36;
  const floorY = H * 0.86;
  const fx = W * 0.615;
  const rise = haul / PURCHASE;
  const crateTop = floorY - 214 - rise;
  const fY = beamTop + 92;
  const mY = crateTop - 58;
  return {
    beamTop,
    beamBot,
    floorY,
    fx,
    rise,
    crateTop,
    fY,
    mY,
    fA: { x: fx - 24, y: fY },
    fB: { x: fx + 24, y: fY },
    mA: { x: fx - 24, y: mY },
    mB: { x: fx + 24, y: mY },
    rF: 23,
    rM: 21,
    anchor: { x: fx - 42, y: beamTop + 118 },
    cleat: { x: fx + 138, y: beamTop + 57 },
    toggleX: fx + 150 + sway,
    toggleY: H * 0.472 + haul,
  };
}

function update(dt) {
  const k = 1 - Math.exp(-FOLLOW * dt);
  const prev = haul;
  haul += (haulTarget - haul) * k;
  const dH = haul - prev;
  rotF += dH / 23;
  rotM -= dH / 21;
  const ks = 1 - Math.exp(-SWAY_RATE * dt);
  sway += (swayTarget - sway) * ks;
  haulEl.textContent = (haul / PX_PER_IN).toFixed(2);
  risenEl.textContent = (haul / PURCHASE / PX_PER_IN).toFixed(2);
}

function ropeSpan(x1, y1, x2, y2, sag) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c49a5e';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([7, 9]);
  ctx.strokeStyle = 'rgba(122,92,44,0.4)';
  ctx.stroke();
  ctx.restore();
}

function sheave(x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = '#a8783f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5c3f1e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, TAU);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(92,63,30,0.5)';
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = '#7c5427';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos((i * TAU) / 3) * r * 0.9, Math.sin((i * TAU) / 3) * r * 0.9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, TAU);
  ctx.fillStyle = '#4c3318';
  ctx.fill();
  ctx.restore();
}

function blockBody(x, topCapY, botCapY, sheaveCY, r, rots) {
  ctx.beginPath();
  ctx.roundRect(x - 50, topCapY, 100, 20, 6);
  ctx.fillStyle = '#6d4a28';
  ctx.fill();
  ctx.strokeStyle = '#4c3318';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - 50, botCapY, 100, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a6136';
  ctx.fillRect(x - 52, topCapY + 18, 14, botCapY - topCapY - 20);
  ctx.fillRect(x + 38, topCapY + 18, 14, botCapY - topCapY - 20);
  sheave(x - 24, sheaveCY, r, rots[0]);
  sheave(x + 24, sheaveCY, r, rots[1]);
}

function drawCrate(g) {
  const x = g.fx - 125;
  const y = g.crateTop;
  const w = 250;
  const h = 214;
  const sh = Math.max(0.25, 1 - g.rise / 140);
  ctx.beginPath();
  ctx.ellipse(g.fx, g.floorY + 6, 130 * sh + 60, 12, 0, 0, TAU);
  ctx.fillStyle = `rgba(70,52,30,${0.22 * sh})`;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fillStyle = '#b98d58';
  ctx.fill();
  ctx.strokeStyle = '#7c5427';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(96,66,30,0.55)';
  for (let i = 1; i < 5; i++) {
    const ly = y + (h * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x + 4, ly);
    ctx.lineTo(x + w - 4, ly);
    ctx.stroke();
  }
  ctx.fillStyle = '#a8783f';
  ctx.fillRect(x - 7, y + 6, 14, h - 12);
  ctx.fillRect(x + w - 7, y + 6, 14, h - 12);
  ctx.fillStyle = 'rgba(60,42,20,0.55)';
  ctx.textAlign = 'center';
  ctx.font = `700 17px 'Mona Sans Var', 'Inter Var', sans-serif`;
  ctx.fillText('PICKLES & SON', g.fx, y + h * 0.42);
  ctx.font = `600 11px 'Inter Var', system-ui, sans-serif`;
  ctx.fillText('THIS SIDE UP · № 9', g.fx, y + h * 0.58);
  ctx.textAlign = 'left';
}

function drawCleat(g) {
  const { x, y } = g.cleat;
  ctx.strokeStyle = '#57422a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, g.beamBot);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 10, 40, 22, 5);
  ctx.fillStyle = '#8f979e';
  ctx.fill();
  ctx.strokeStyle = '#6e6a66';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const open = dragging ? 0.55 : 0.14;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(x + s * 14, y);
    ctx.rotate(s * (1.1 + open));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -3, 13, 8);
    ctx.quadraticCurveTo(4, 9, 0, 5);
    ctx.closePath();
    ctx.fillStyle = '#d6d9de';
    ctx.fill();
    ctx.strokeStyle = '#8f979e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawToggle(g) {
  ctx.save();
  ctx.translate(g.toggleX, g.toggleY);
  ctx.rotate(sway * 0.003);
  ctx.beginPath();
  ctx.roundRect(-13, -34, 26, 68, 12);
  ctx.fillStyle = '#a8783f';
  ctx.fill();
  ctx.strokeStyle = '#5c3f1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(92,63,30,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5, -24);
  ctx.lineTo(-5, 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5, -24);
  ctx.lineTo(5, 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -26, 4, 0, TAU);
  ctx.fillStyle = '#3c2a14';
  ctx.fill();
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(8, -22);
  ctx.stroke();
  ctx.restore();
}

function drawLabel(text, tx, ty, align, dotX, dotY) {
  ctx.font = `600 11px 'Inter Var', system-ui, sans-serif`;
  ctx.letterSpacing = '1.5px';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = '#5d5344';
  ctx.textAlign = align;
  ctx.fillText(text, tx, ty);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  const ex = align === 'right' ? tx + 8 : tx + w + 8;
  ctx.strokeStyle = 'rgba(93,83,68,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ex, ty - 4);
  ctx.lineTo(dotX, dotY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 2.4, 0, TAU);
  ctx.fillStyle = '#5d5344';
  ctx.fill();
}

function drawCoil(floorY) {
  const cx0 = 190;
  const cy0 = floorY + 38;
  ctx.lineWidth = 5.5;
  const tones = ['#c49a5e', '#b98d58', '#a8783f'];
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx0, cy0, 52 - i * 15, 30 - i * 8, 0, 0, TAU);
    ctx.strokeStyle = tones[i];
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx0 - 52, cy0);
  ctx.quadraticCurveTo(cx0 - 120, cy0 + 30, cx0 - 58, floorY + 64);
  ctx.strokeStyle = '#c49a5e';
  ctx.lineWidth = 6;
  ctx.stroke();
}

function draw(t) {
  const g = geo();
  const slack = 1 - 0.8 * (haul / HAUL_MAX);

  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#eee3cc');
  wall.addColorStop(1, '#e4d6b8');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#b98d58';
  ctx.fillRect(0, g.floorY, W, H - g.floorY);
  ctx.strokeStyle = 'rgba(96,66,30,0.45)';
  ctx.lineWidth = 2;
  for (let y = g.floorY + 26; y < H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(96,66,30,0.3)';
  for (let i = 0; i < 9; i++) {
    const vx = 120 + ((i * 197) % (W - 200));
    const vy = g.floorY + 26 + ((i * 3) % 2) * 30;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(vx, Math.min(H, vy + 30));
    ctx.stroke();
  }

  // Beam
  ctx.fillStyle = '#57422a';
  ctx.fillRect(0, g.beamTop, W, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, g.beamTop, W, 3);
  ctx.fillStyle = '#8f979e';
  ctx.fillRect(g.fx - 96, g.beamTop + 12, 18, 12);
  ctx.fillRect(g.fx + 78, g.beamTop + 12, 18, 12);

  drawCoil(g.floorY);
  ctx.fillStyle = '#a8783f';
  ctx.fillRect(320, g.floorY + 26, 200, 15);
  ctx.strokeStyle = '#7c5427';
  ctx.lineWidth = 2;
  ctx.strokeRect(320, g.floorY + 26, 200, 15);
  ctx.fillStyle = '#8a6136';
  ctx.fillRect(334, g.floorY + 43, 172, 15);
  ctx.strokeRect(334, g.floorY + 43, 172, 15);

  drawCrate(g);

  // Hook and strap from the moving block to the crate
  ctx.strokeStyle = '#8a6136';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(g.fx, g.crateTop - 15);
  ctx.lineTo(g.fx, g.crateTop - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(g.fx, g.crateTop + 3, 6, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineWidth = 4;
  ctx.stroke();

  // Fixed block strap
  ctx.strokeStyle = '#8a6136';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(g.fx, g.beamBot);
  ctx.lineTo(g.fx, g.beamTop + 48);
  ctx.stroke();

  blockBody(g.fx, g.beamTop + 48, g.beamTop + 118, g.fY, g.rF, [rotF, rotF + 0.9]);
  blockBody(g.fx, g.crateTop - 98, g.crateTop - 35, g.mY, g.rM, [rotM, rotM + 0.9]);

  // Rope spans: anchor, around the moving sheaves, over the fixed sheaves, to the cleat
  const len0 = Math.hypot(g.mA.x - g.anchor.x, g.mA.y + g.rM - g.anchor.y);
  ropeSpan(g.anchor.x, g.anchor.y, g.mA.x, g.mA.y + g.rM, len0 * SAG_REST * slack);
  const len1 = g.fA.y - g.rF - (g.mA.y + g.rM);
  ropeSpan(g.mA.x, g.mA.y + g.rM, g.fA.x, g.fA.y - g.rF, Math.max(2, len1 * SAG_REST * slack));
  const len2 = Math.hypot(g.mB.x - g.fA.x, (g.mB.y + g.rM) - (g.fA.y - g.rF));
  ropeSpan(g.fA.x, g.fA.y - g.rF, g.mB.x, g.mB.y + g.rM, len2 * SAG_REST * slack);
  const len3 = g.fB.y - g.rF - (g.mB.y + g.rM);
  ropeSpan(g.mB.x, g.mB.y + g.rM, g.fB.x, g.fB.y - g.rF, Math.max(2, len3 * SAG_REST * slack));
  ropeSpan(g.fB.x, g.fB.y - g.rF, g.cleat.x, g.cleat.y, 8 * slack);
  // Fall from the cleat down to the toggle
  ctx.beginPath();
  ctx.moveTo(g.cleat.x, g.cleat.y);
  ctx.quadraticCurveTo(
    (g.cleat.x + g.toggleX) / 2 + 24 * slack,
    (g.cleat.y + g.toggleY - 26) / 2,
    g.toggleX,
    g.toggleY - 26
  );
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c49a5e';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([7, 9]);
  ctx.strokeStyle = 'rgba(122,92,44,0.4)';
  ctx.stroke();
  ctx.restore();

  // Anchor whip
  ctx.beginPath();
  ctx.arc(g.anchor.x, g.anchor.y, 5, 0, TAU);
  ctx.fillStyle = '#8a6136';
  ctx.fill();

  drawCleat(g);
  drawToggle(g);

  // Parts labels: each leader lands on the feature it names
  drawLabel('FIXED BLOCK', 600, 132, 'left', g.fx - 46, g.fY - 6);
  drawLabel('MOVING BLOCK', 600, 302, 'left', g.fx - 46, g.mY - 6);
  drawLabel('CAM CLEAT', 1015, 94, 'right', g.cleat.x + 18, g.cleat.y);
  const u = 0.8;
  drawLabel(
    'FALL LINE',
    1015,
    302,
    'right',
    g.cleat.x + (g.toggleX - g.cleat.x) * u,
    g.cleat.y + (g.toggleY - 26 - g.cleat.y) * u
  );
}

handle.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragging = true;
  pressX = e.clientX;
  pressY = e.clientY;
  handle.classList.add('grabbing');
  if (handle.setPointerCapture) handle.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  haulTarget = Math.max(0, Math.min(HAUL_MAX, e.clientY - pressY));
  swayTarget = Math.max(-70, Math.min(70, (e.clientX - pressX) * 0.5));
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  swayTarget = 0;
  handle.classList.remove('grabbing');
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('resize', layout);

function layout() {
  W = Math.max(320, canvas.clientWidth || window.innerWidth);
  H = Math.max(240, canvas.clientHeight || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  handle.style.left = `${W * 0.615 + 150 - 55}px`;
  handle.style.top = `${H * 0.472 - 65}px`;
}

layout();
draw(performance.now() / 1000);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
