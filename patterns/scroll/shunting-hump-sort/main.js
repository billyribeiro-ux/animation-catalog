/**
 * Hump yard. One scroll-scrubbed progress value drives the whole cut: wagons advance over
 * the crest, roll the descending grade on a gravity-and-retarder speed profile (slowing
 * twice, with sparks where the brakes grip), then settle into strings on the fan of
 * destination tracks. Every wagon position is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;       // seconds the yard lags behind the scroll
const WAGONS = 10;       // wagons in the cut
const RELEASE0 = 0.055;  // progress when the first wagon passes the crest
const RELEASE_STEP = 0.075;
const ROLL_TIME = 0.13;  // progress a wagon takes from crest to its slot
const TRACKS = 5;
const QUEUE_GAP = 0.085; // arclength between queued wagons, fraction of the approach
const RETARDERS = [0.35, 0.72]; // arclength fractions along the hill's descending grade
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Piecewise-linear curve through [t, value] knots: the gravity-and-brake speed profile.
function seg(knots, x) {
  if (x <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    if (x <= knots[i][0]) {
      const [t0, v0] = knots[i - 1];
      const [t1, v1] = knots[i];
      return v0 + ((x - t0) / (t1 - t0)) * (v1 - v0);
    }
  }
  return knots[knots.length - 1][1];
}
// Slow zones align with the two retarders; fast in between, easing out onto the string.
const ROLL_SHAPE = [
  [0, 0], [0.1, 0.11], [0.15, 0.135], [0.22, 0.175], [0.27, 0.2], [0.33, 0.245],
  [0.45, 0.375], [0.5, 0.415], [0.56, 0.47], [0.7, 0.62], [0.85, 0.79], [0.93, 0.875], [1, 1],
];

function makePath(pts) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push({ a: pts[i - 1], b: pts[i], d, s0: total });
    total += d;
  }
  return {
    pts,
    total,
    at(f) {
      const s = clamp(f, 0, 1) * total;
      for (const g of segs) {
        if (s <= g.s0 + g.d + 1e-9) {
          const t = g.d > 0 ? (s - g.s0) / g.d : 0;
          return {
            x: lerp(g.a[0], g.b[0], t),
            y: lerp(g.a[1], g.b[1], t),
            ang: Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]),
          };
        }
      }
      const g = segs[segs.length - 1];
      return { x: g.b[0], y: g.b[1], ang: Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]) };
    },
  };
}

// Normalised geometry: x in stage widths, y in stage heights. The approach runs in low across
// the left, below the copy card, and tops out at a crest to the right of the card.
const APPROACH = makePath([
  [-0.62, 0.8], [-0.3, 0.788], [0.0, 0.745], [0.14, 0.705], [0.28, 0.668], [0.4, 0.638], [0.465, 0.615], [0.52, 0.565],
]);
const DESCENT_COMMON = [[0.52, 0.565], [0.585, 0.597], [0.65, 0.628], [0.715, 0.66], [0.78, 0.695]];
const hillPath = makePath(DESCENT_COMMON);
const trackY = (j) => 0.712 + j * 0.018;

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const CAR_COLORS = ['#8a4526', '#753a24', '#96542e', '#6b3722', '#a15c33'];
const wagonPaths = [];
const zones = [];
for (let i = 0; i < WAGONS; i++) {
  const track = i % TRACKS;
  const k = Math.floor(i / TRACKS);
  const ty = trackY(track);
  const pts = k === 0
    ? [...DESCENT_COMMON, [0.815, ty - 0.006], [0.852, ty], [0.878 + track * 0.012, ty]]
    : [...DESCENT_COMMON, [0.815, ty - 0.006], [0.82 + track * 0.012, ty]];
  const pth = makePath(pts);
  wagonPaths.push(pth);
  zones.push(RETARDERS.map((a) => (a * hillPath.total) / pth.total));
}
const SPARKS = Array.from({ length: 7 }, () => ({ dx: (rnd() - 0.5) * 0.045, dy: 0.004 + rnd() * 0.012, r: 1 + rnd() * 1.6 }));
const flecks = Array.from({ length: 70 }, () => ({ u: 0.77 + rnd() * 0.23, v: 0.7 + rnd() * 0.085 }));
const clouds = [
  { u: 0.58, v: 0.1, puffs: [[0, 0, 0.034], [0.03, 0.012, 0.026], [-0.03, 0.01, 0.022]] },
  { u: 0.76, v: 0.19, puffs: [[0, 0, 0.028], [0.026, 0.01, 0.02], [-0.026, 0.008, 0.018]] },
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cutEl = document.querySelector('[data-cut]');
const whereEl = document.querySelector('[data-where]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
const state = { progress: 0 };

function drawWagon(x, y, ang, i) {
  const w = 0.075 * W;
  ctx.save();
  ctx.translate(x * W, y * H);
  // Damp the polyline angle: the grade should read, not a tumble.
  ctx.rotate(ang * 0.6);
  const r = 0.0095 * H;
  ctx.fillStyle = '#241b14';
  for (const wx of [-w * 0.3, -w * 0.18, w * 0.18, w * 0.3]) {
    ctx.beginPath();
    ctx.arc(wx, -r, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const bodyTop = -0.058 * H;
  const bodyBot = -0.02 * H;
  ctx.fillStyle = CAR_COLORS[i % CAR_COLORS.length];
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-w / 2, bodyTop, w, bodyBot - bodyTop, 2);
  else ctx.rect(-w / 2, bodyTop, w, bodyBot - bodyTop);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 224, 0.22)';
  ctx.fillRect(-w / 2, bodyTop, w, 0.004 * H);
  ctx.fillStyle = 'rgba(20, 10, 6, 0.28)';
  ctx.fillRect(-w * 0.16, bodyTop + 0.005 * H, w * 0.32, bodyBot - bodyTop - 0.01 * H);
  ctx.fillStyle = 'rgba(242, 236, 226, 0.7)';
  ctx.fillRect(w * 0.3, bodyTop + 0.006 * H, 5, 3.5);
  ctx.fillStyle = '#1d150e';
  ctx.fillRect(-w / 2 - 7, bodyBot + 0.004 * H, 7, 2.5);
  ctx.fillRect(w / 2, bodyBot + 0.004 * H, 7, 2.5);
  ctx.restore();
}

function drawRetarder(a, grip) {
  const pt = hillPath.at(a);
  ctx.save();
  ctx.translate(pt.x * W, pt.y * H);
  ctx.rotate(pt.ang);
  const postH = 0.05 * H;
  ctx.fillStyle = '#8f3c1e';
  ctx.fillRect(-0.006 * W, -postH, 0.008 * W, postH + 0.012 * H);
  ctx.fillRect(0.024 * W, -postH, 0.008 * W, postH + 0.012 * H);
  const beamY = -(0.026 + (grip ? 0.004 : 0.012)) * H;
  ctx.fillStyle = grip ? '#b3491f' : '#7c3620';
  ctx.fillRect(-0.01 * W, beamY, 0.05 * W, 0.011 * H);
  ctx.fillStyle = 'rgba(240, 230, 215, 0.75)';
  for (let sx = -0.008 * W; sx < 0.038 * W; sx += 0.012 * W) ctx.fillRect(sx, beamY, 0.005 * W, 0.011 * H);
  ctx.restore();
}

function draw(p) {
  p = clamp(p, 0, 1);

  // Pale industrial sky.
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#e6d6bc');
  g.addColorStop(0.5, '#d8bd9c');
  g.addColorStop(0.8, '#c5a688');
  g.addColorStop(1, '#b0927a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glowX = 0.88 * W;
  const glowY = 0.1 * H;
  g = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, 0.3 * H);
  g.addColorStop(0, 'rgba(255, 236, 200, 0.55)');
  g.addColorStop(1, 'rgba(255, 236, 200, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(glowX - 0.3 * H, glowY - 0.3 * H, 0.6 * H, 0.6 * H);
  for (const c of clouds) {
    ctx.fillStyle = 'rgba(249, 241, 227, 0.55)';
    for (const [du, dv, r] of c.puffs) {
      ctx.beginPath();
      ctx.ellipse((c.u + du) * W, (c.v + dv) * H, r * W, r * W * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Back structures.
  ctx.fillStyle = 'rgba(158, 134, 108, 0.55)';
  ctx.fillRect(0.52 * W, 0.13 * H, 0.1 * W, 0.26 * H);
  ctx.beginPath();
  ctx.moveTo(0.51 * W, 0.39 * H);
  ctx.lineTo(0.63 * W, 0.39 * H);
  ctx.lineTo(0.57 * W, 0.47 * H);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(0.525 * W, 0.39 * H, 0.008 * W, 0.16 * H);
  ctx.fillRect(0.605 * W, 0.39 * H, 0.008 * W, 0.16 * H);
  ctx.fillRect(0.845 * W, 0.4 * H, 0.006 * W, 0.22 * H);
  ctx.fillRect(0.925 * W, 0.4 * H, 0.006 * W, 0.22 * H);
  ctx.fillRect(0.84 * W, 0.395 * H, 0.1 * W, 0.012 * H);
  const lamps = ['#a3492a', '#c07b35', '#d8b06a'];
  lamps.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc((0.86 + i * 0.03) * W, 0.416 * H, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Wagon states first, so the retarders know whether to grip.
  const states = [];
  for (let i = 0; i < WAGONS; i++) {
    const r = RELEASE0 + i * RELEASE_STEP;
    if (p < r) {
      const q = APPROACH.at(lerp(1 - (WAGONS - i) * QUEUE_GAP, 1, p / Math.max(r, 1e-4)));
      states.push({ ...q, phase: 'queue', arc: 0 });
    } else if (p < r + ROLL_TIME) {
      const arc = seg(ROLL_SHAPE, (p - r) / ROLL_TIME);
      states.push({ ...wagonPaths[i].at(arc), phase: 'roll', arc });
    } else {
      states.push({ ...wagonPaths[i].at(1), phase: 'set', arc: 1 });
    }
  }
  const nextCut = p > 0.88
    ? [APPROACH.at(lerp(0.5, 0.62, (p - 0.88) / 0.12)), APPROACH.at(lerp(0.41, 0.53, (p - 0.88) / 0.12))]
    : [];
  const grip = RETARDERS.map((_, j) =>
    states.some((st, i) => st.phase === 'roll' && Math.abs(st.arc - zones[i][j]) < 0.045)
  );

  // Earth mound under the hill.
  ctx.beginPath();
  ctx.moveTo(-0.62 * W, 0.8 * H);
  for (const [u, v] of APPROACH.pts.slice(1)) ctx.lineTo(u * W, v * H);
  for (const [u, v] of DESCENT_COMMON.slice(1)) ctx.lineTo(u * W, v * H);
  ctx.lineTo(0.82 * W, 0.745 * H);
  ctx.lineTo(0.76 * W, 0.79 * H);
  ctx.lineTo(-0.62 * W, 0.79 * H);
  ctx.closePath();
  g = ctx.createLinearGradient(0, 0.42 * H, 0, 0.79 * H);
  g.addColorStop(0, '#96795f');
  g.addColorStop(1, '#5f4a3a');
  ctx.fillStyle = g;
  ctx.fill();

  // Track bed and rails along the hill.
  const bedPath = () => {
    ctx.beginPath();
    ctx.moveTo(-0.62 * W, 0.8 * H);
    for (const [u, v] of APPROACH.pts.slice(1)) ctx.lineTo(u * W, v * H);
    for (const [u, v] of DESCENT_COMMON.slice(1)) ctx.lineTo(u * W, v * H);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#b39a80';
  ctx.lineWidth = 0.014 * H;
  bedPath();
  ctx.stroke();
  ctx.strokeStyle = '#ecdac2';
  ctx.lineWidth = 2;
  bedPath();
  ctx.stroke();

  // Fan ballast and gravel.
  ctx.beginPath();
  ctx.moveTo(0.765 * W, 0.683 * H);
  ctx.lineTo(W + 2, 0.698 * H);
  ctx.lineTo(W + 2, 0.8 * H);
  ctx.lineTo(0.775 * W, 0.79 * H);
  ctx.closePath();
  ctx.fillStyle = '#8f775e';
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 44, 32, 0.5)';
  for (const s of flecks) ctx.fillRect(s.u * W, s.v * H, 2, 1.5);

  // Destination tracks.
  for (let j = 0; j < TRACKS; j++) {
    const ty = trackY(j);
    ctx.strokeStyle = j >= 3 ? 'rgba(236, 216, 192, 0.95)' : 'rgba(236, 216, 192, 0.7)';
    ctx.lineWidth = j >= 3 ? 2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(0.775 * W, (0.688 + j * 0.003) * H);
    ctx.quadraticCurveTo(0.83 * W, (ty - 0.004) * H, W + 2, ty * H);
    ctx.stroke();
  }

  // Retarders grip when a wagon is inside their zone.
  drawRetarder(RETARDERS[0], grip[0]);
  drawRetarder(RETARDERS[1], grip[1]);

  // Wagons: queue, rollers, and the formed strings.
  states.forEach((st, i) => drawWagon(st.x, st.y, st.ang, i));
  nextCut.forEach((q, i) => drawWagon(q.x, q.y, q.ang, WAGONS + i));

  // Sparks where a retarder is gripping.
  RETARDERS.forEach((a, j) => {
    if (!grip[j]) return;
    const pt = hillPath.at(a);
    for (const s of SPARKS) {
      ctx.fillStyle = 'rgba(255, 207, 122, 0.9)';
      ctx.beginPath();
      ctx.arc(pt.x * W + s.dx * W, pt.y * H + s.dy * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Foreground ballast band.
  ctx.fillStyle = '#4e3d30';
  ctx.fillRect(0, 0.79 * H, W, 0.21 * H);
  ctx.fillStyle = 'rgba(28, 20, 14, 0.55)';
  ctx.fillRect(0, 0.79 * H, W, 0.008 * H);

  // Readout.
  const released = states.filter((st) => st.phase !== 'queue').length;
  const rolling = states.findIndex((st) => st.phase === 'roll');
  if (cutEl) cutEl.textContent = `CUT ${String(released).padStart(2, '0')}/${WAGONS}`;
  if (whereEl) {
    whereEl.textContent = rolling >= 0
      ? `TRACK ${(rolling % TRACKS) + 1} · ROLLING`
      : released >= WAGONS
        ? 'YARD SORTED'
        : 'AT CREST';
  }
  if (fill) gsap.set(fill, { scaleX: p });
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(state.progress);
}
window.addEventListener('resize', resize);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    draw(clamp(state.progress, 0, 1));
  },
});
timeline.to(state, { progress: 1, ease: 'none' }, 0);
