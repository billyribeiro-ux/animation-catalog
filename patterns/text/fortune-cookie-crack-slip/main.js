/**
 * Fortune cookie crack & slip. A scroll-scrubbed canvas still life: the cookie sits whole on
 * its plate, the folded seam splits as the page scrolls, the two halves hinge apart around
 * the bottom pinch, and a paper slip lifts out of the gap and unrolls flat, printed fortune
 * and all. Every frame is a pure function of scroll progress, so it scrubs both ways.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 380; // scroll track height, in viewport heights
const CRACK_AT = [0.2, 0.5]; // progress window in which the seam splits
const HINGE_AT = [0.48, 0.8]; // progress window in which the halves hinge apart
const EMERGE_AT = [0.56, 0.74]; // the slip rises out of the gap
const UNROLL_AT = [0.7, 0.96]; // the slip unrolls flat
const CRUMB_N = 5; // flecks that shake loose at the seam
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const stageOut = document.querySelector('[data-stage-name]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

let W = 1, H = 1, U = 100, CX = 0, CY = 0, PLATE_Y = 0, SLIP_Y = 0;

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const crumbs = [];
for (let i = 0; i < CRUMB_N; i++) {
  crumbs.push({
    side: i % 2 ? 1 : -1,
    x: 0.03 + rnd() * 0.06,
    delay: rnd() * 0.1,
    size: 2.5 + rnd() * 3,
    drift: (rnd() - 0.5) * 26,
  });
}
const crackJag = [];
for (let k = 0; k <= 8; k++) {
  crackJag.push(k === 0 || k === 8 ? 0 : (k % 2 ? 1 : -1) * (2 + ((k * 13) % 7) * 0.9));
}

// static film-grain tile
const grain = document.createElement('canvas');
grain.width = 256;
grain.height = 256;
{
  const g = grain.getContext('2d');
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(255,240,220,${Math.random() * 0.045})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(20,10,4,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
}
let grainPattern = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W * 0.25, H * 0.47, 330);
  CX = W * 0.625;
  CY = H * 0.5;
  PLATE_Y = CY + U * 0.62;
  SLIP_Y = CY - U * 0.32;
  grainPattern = ctx.createPattern(grain, 'repeat');
  track.style.height = TRACK_VH + 'vh';
}

let progress = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  const name = progress < 0.36 ? '01 · WHOLE' : progress < 0.64 ? '02 · CRACKED' : '03 · OPEN';
  if (stageOut.textContent !== name) stageOut.textContent = name;
  fill.style.transform = `scaleX(${progress})`;
}
window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', () => {
  layout();
  readScroll();
});
layout();
readScroll();

function drawHalf(side, hinge) {
  const u = U;
  ctx.save();
  ctx.translate(CX, CY);
  ctx.scale(side, 1);
  ctx.translate(0, u * 0.42);
  ctx.rotate(hinge);
  ctx.translate(0, -u * 0.42);

  const path = new Path2D();
  path.moveTo(0, -0.52 * u);
  path.bezierCurveTo(0.42 * u, -0.5 * u, 0.82 * u, -0.24 * u, u, 0.02 * u);
  path.bezierCurveTo(0.72 * u, 0.26 * u, 0.4 * u, 0.4 * u, 0, 0.42 * u);
  path.bezierCurveTo(-0.05 * u, 0.16 * u, -0.06 * u, -0.28 * u, 0, -0.52 * u);
  path.closePath();

  const body = ctx.createLinearGradient(0, -0.52 * u, 0.25 * u, 0.42 * u);
  body.addColorStop(0, '#efba66');
  body.addColorStop(0.55, '#dd9a41');
  body.addColorStop(1, '#bb7c2e');
  ctx.fillStyle = body;
  ctx.fill(path);

  ctx.save();
  ctx.clip(path);
  const crease = ctx.createLinearGradient(0, 0, 0.32 * u, 0);
  crease.addColorStop(0, 'rgba(97,55,15,0.34)');
  crease.addColorStop(1, 'rgba(97,55,15,0)');
  ctx.fillStyle = crease;
  ctx.fillRect(-0.05 * u, -0.62 * u, 0.55 * u, 1.24 * u);
  const sheen = ctx.createRadialGradient(0.26 * u, -0.28 * u, 0, 0.26 * u, -0.28 * u, 0.4 * u);
  sheen.addColorStop(0, 'rgba(255,232,180,0.28)');
  sheen.addColorStop(1, 'rgba(255,232,180,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-0.1 * u, -0.62 * u, 1.2 * u, 1.2 * u);
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(118,72,24,0.95)';
  ctx.lineWidth = 3;
  ctx.stroke(path);
  ctx.restore();
}

function drawSlip(p) {
  const e = smooth(EMERGE_AT[0], EMERGE_AT[1], p);
  const q = smooth(UNROLL_AT[0], UNROLL_AT[1], p);
  if (e <= 0.001) return;
  const u = U;
  const w = lerp(46, 420, q);
  const h = lerp(40, 108, q);
  const cx = CX;
  const cy = lerp(CY + u * 0.02, SLIP_Y, e) + (1 - q) * 16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.045);

  ctx.fillStyle = 'rgba(10,5,2,0.3)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6, -h / 2 + 10, w, h, 7);
  ctx.fill();

  const paper = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  paper.addColorStop(0, '#faf3e2');
  paper.addColorStop(1, '#ead9b8');
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 7);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,100,64,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // crepe folds and the two curling ends while it is still rolled
  const curl = (1 - q) * 14 + 2.5;
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,124,84,0.4)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const yy = -h / 2 + (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, yy);
    ctx.lineTo(w / 2 - 4, yy);
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(s * (w / 2 - curl * 2), 0, s * w / 2, 0);
    g.addColorStop(0, 'rgba(250,243,226,0)');
    g.addColorStop(1, 'rgba(196,170,124,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(s > 0 ? w / 2 - curl * 2 : -w / 2, -h / 2, curl * 2, h);
  }
  ctx.restore();

  // the printed fortune, revealed as the slip flattens
  const tAlpha = clamp((q - 0.45) / 0.35, 0, 1);
  if (tAlpha > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 12, -h / 2 + 8, w - 24, h - 16, 4);
    ctx.clip();
    ctx.globalAlpha = tAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4a3c26';
    ctx.font = 'italic 400 24px "Lora", Georgia, serif';
    ctx.fillText('A pleasant journey begins', 0, -14);
    ctx.fillText('with a single, unhurried step.', 0, 16);
    ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#a5906a';
    ctx.fillText('LUCKY Nº 04 · 13 · 28 · 41', 0, 38);
    ctx.restore();
  }
  ctx.restore();
}

function drawProgress(p) {
  const u = U;
  ctx.clearRect(0, 0, W, H);

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#26170a');
  sky.addColorStop(0.55, '#1a1008');
  sky.addColorStop(1, '#110a05');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(CX, CY, 0, CX, CY, H * 0.78);
  glow.addColorStop(0, 'rgba(255,176,92,0.14)');
  glow.addColorStop(1, 'rgba(255,176,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const crack = smooth(CRACK_AT[0], CRACK_AT[1], p);
  const hinge = smooth(HINGE_AT[0], HINGE_AT[1], p) * 0.5 + smooth(0.42, 0.5, p) * 0.038;

  // plate
  ctx.save();
  ctx.translate(CX, PLATE_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 4, u * 0.72, u * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 8, u * 0.98, u * 0.17, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#221a11';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 2, u * 0.94, u * 0.15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2e2417';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 2, u * 0.94, u * 0.15, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.strokeStyle = 'rgba(255,214,160,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  drawHalf(-1, hinge);
  drawHalf(1, hinge);

  // the crack line, fading as the halves part
  const crackAlpha = crack * (1 - smooth(0.52, 0.66, p));
  if (crackAlpha > 0.01) {
    ctx.save();
    ctx.translate(CX, CY);
    // a fissure that follows the crease's own bow, with small uneven jaws
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const y = lerp(-0.52 * u, 0.42 * u, t);
      const x =
        -0.035 * u * Math.sin(Math.PI * t) +
        (k === 0 || k === 10 ? 0 : (k % 2 ? 1 : -1) * (1.2 + ((k * 13) % 5) * 0.7)) * (0.35 + 0.65 * crack);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(28,16,6,${0.3 * crackAlpha})`;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = `rgba(46,26,10,${0.95 * crackAlpha})`;
    ctx.lineWidth = lerp(2, 5.5, crack);
    ctx.stroke();
    ctx.restore();
  }

  drawSlip(p);

  // crumbs shaken loose at the seam
  for (const c of crumbs) {
    const fp = clamp((p - 0.3 - c.delay) / 0.3, 0, 1);
    if (fp <= 0.001) continue;
    const x = CX + c.side * u * c.x + c.drift * fp;
    const y = lerp(CY + u * 0.15, PLATE_Y - 8, fp * fp);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(fp * 2.4 * c.side);
    ctx.beginPath();
    ctx.moveTo(-c.size, c.size * 0.6);
    ctx.lineTo(0, -c.size * 0.8);
    ctx.lineTo(c.size, c.size * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#a06a24';
    ctx.fill();
    ctx.strokeStyle = 'rgba(74,46,14,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (grainPattern) {
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, W, H);
  }
}

function frame() {
  drawProgress(progress);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.fonts.ready.then(() => drawProgress(progress));
