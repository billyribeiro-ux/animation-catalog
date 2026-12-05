/**
 * Squash-and-stretch course. Scroll progress scrubs a ball along a sampled course path.
 * The ball deforms on every scripted impact (a gaussian keyed to the path fraction),
 * stretches along the tangent when the grade is steep, kicks up deterministic dust, and
 * rotates as it rolls. Nothing is simulated: every frame is a pure function of progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMPACTS = [0.145, 0.29, 0.4, 0.5, 0.64, 0.78]; // path fractions with an impact
const SQUASH_W = 0.02; // width of the squash window around an impact
const SQUASH = 0.5; // how flat the ball gets at max squash
const STRETCH = 0.3; // extra stretch per unit of steepness
const BALL_R = 17; // ball radius, px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hairline = document.querySelector('[data-hairline]');
const distOut = document.querySelector('[data-dist]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

const COURSE_UV = [
  [0.03, 0.55], [0.08, 0.42], [0.145, 0.63], [0.2, 0.4], [0.29, 0.65],
  [0.35, 0.44], [0.4, 0.67], [0.455, 0.42], [0.5, 0.69], [0.56, 0.44],
  [0.64, 0.68], [0.7, 0.42], [0.78, 0.66], [0.84, 0.5], [0.9, 0.57], [0.955, 0.53],
];

let pts = [];

function sample() {
  pts = [];
  const per = 20;
  const P = (i) => COURSE_UV[Math.max(0, Math.min(COURSE_UV.length - 1, i))];
  for (let i = 0; i < COURSE_UV.length - 1; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3) * W;
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3) * H;
      pts.push([x, y]);
    }
  }
  const last = COURSE_UV[COURSE_UV.length - 1];
  pts.push([last[0] * W, last[1] * H]);
}

function stateAt(frac) {
  const f = Math.min(0.9999, Math.max(0, frac)) * (pts.length - 1);
  const i = Math.floor(f);
  const t = f - i;
  const a = pts[i];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: a[0] + dx * t,
    y: a[1] + dy * t,
    angle: Math.atan2(dy, dx),
    steep: Math.abs(dy / len),
  };
}

const impactG = (frac, imp) => Math.exp(-(((frac - imp) / SQUASH_W) ** 2));

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sample();
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  // course: a warm shelf under the ink line
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e3d7bd';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = '#17130c';
  ctx.lineWidth = 5;
  ctx.stroke();

  // start block
  const s0 = stateAt(0);
  ctx.fillStyle = '#17130c';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillRect(s0.x - 14 + col * 7, s0.y - 26 + row * 7, 7, 7);
      }
    }
  }
  // finish banner
  const fin = stateAt(0.965);
  ctx.strokeStyle = '#17130c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fin.x, fin.y);
  ctx.lineTo(fin.x, fin.y - 64);
  ctx.moveTo(fin.x + 70, fin.y - 10);
  ctx.lineTo(fin.x + 70, fin.y - 64);
  ctx.stroke();
  ctx.fillStyle = '#e8541f';
  ctx.fillRect(fin.x, fin.y - 64, 70, 26);
  ctx.fillStyle = '#f6f1e7';
  ctx.font = "700 13px 'Inter Var', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIN', fin.x + 35, fin.y - 51);

  // distance ticks
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  for (let k = 1; k < 8; k++) {
    const f = k / 8;
    const at = stateAt(f);
    ctx.fillStyle = 'rgba(23,19,12,0.55)';
    ctx.fillRect(at.x - 0.5, at.y + 10, 1, 8);
    ctx.fillText(`${Math.round(f * 100)}m`, at.x, at.y + 32);
  }

  // pennants at the impact points
  for (const imp of IMPACTS) {
    const at = stateAt(imp);
    ctx.strokeStyle = '#17130c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - 6);
    ctx.lineTo(at.x, at.y - 34);
    ctx.stroke();
    ctx.fillStyle = '#e8541f';
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - 34);
    ctx.lineTo(at.x + 20, at.y - 28);
    ctx.lineTo(at.x, at.y - 22);
    ctx.closePath();
    ctx.fill();
  }

  // the ball, squashed at impacts and stretched on steeps
  const s = p;
  const at = stateAt(s);
  let g = 0;
  for (const imp of IMPACTS) g = Math.max(g, impactG(s, imp));
  const steep = at.steep;
  const sx = 1 + g * SQUASH + (1 - g) * steep * STRETCH;
  const sy = 1 - g * SQUASH * 0.8 - (1 - g) * steep * STRETCH * 0.45;

  // dust at every nearby impact
  for (const imp of IMPACTS) {
    const gi = impactG(s, imp);
    if (gi < 0.03) continue;
    const ip = stateAt(imp);
    ctx.fillStyle = `rgba(216,205,180,${(0.6 * gi).toFixed(3)})`;
    for (let d = 0; d < 3; d++) {
      const spread = 10 + d * 12 + 16 * gi;
      ctx.beginPath();
      ctx.arc(ip.x - spread + d * 6, ip.y - 8 - d * 4 * gi, 2.5 + 5 * gi, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // motion streaks when stretched on a steep run
  if (steep > 0.3 && g < 0.2) {
    ctx.strokeStyle = `rgba(23,19,12,${(0.22 * steep).toFixed(3)})`;
    ctx.lineWidth = 2;
    for (let k = 1; k <= 3; k++) {
      const back = stateAt(s - k * 0.012);
      ctx.beginPath();
      ctx.moveTo(back.x, back.y);
      ctx.lineTo(back.x - (at.x - back.x) * 1.6, back.y - (at.y - back.y) * 1.6);
      ctx.stroke();
    }
  }

  // landing target: the next impact ahead, as a dashed ghost
  const next = IMPACTS.find((imp) => imp > s + 0.01);
  if (next && next - s < 0.12) {
    const ip = stateAt(next);
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(232,84,31,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ip.x, ip.y - BALL_R * 0.4, BALL_R * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.angle);
  ctx.scale(sx, sy);
  const roll = -(s / (BALL_R * 0.014)); // radians travelled
  ctx.save();
  ctx.rotate(roll);
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fillStyle = '#e8541f';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, BALL_R, -0.5, 0.9);
  ctx.closePath();
  ctx.fillStyle = '#b53c12';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#f6f1e7';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(23,19,12,0.5)';
  ctx.lineWidth = 1.5 / Math.max(sx, sy);
  ctx.stroke();
  ctx.restore();

  distOut.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} m`;
  hairline.style.transform = `scaleX(${p.toFixed(4)})`;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function render() {
  draw(progress());
}

layout();
render();
window.addEventListener('scroll', render, { passive: true });
window.addEventListener('resize', () => {
  layout();
  render();
});
document.fonts.ready.then(render);
