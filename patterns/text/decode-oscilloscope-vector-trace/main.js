/**
 * Oscilloscope vector trace. A phosphor beam whips across a graticule and traces each
 * letter of the headline as a polyline stroke, travelling between letters on Lissajous
 * curves. Resolved strokes stay lit with a slow flicker while the tube's residual
 * phosphor decays every frame, so the trails, the halation and the reset at the end of
 * the loop all come from the same fade. Pure canvas 2D, a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'PHOSPHOR';
const LEAD_IN = 0.7; // seconds of whip before the first letter is traced
const LETTER_TIME = 0.5; // seconds the beam spends tracing one letter
const TRAVEL_TIME = 0.3; // seconds of Lissajous whip between letters
const HOLD = 2.6; // seconds the finished word glows before the fade
const FADE = 1.0; // seconds of the closing fade
const DECAY = 0.3; // share of residual phosphor wiped each frame (lower = longer trails)
const FLICKER = 0.18; // depth of the brightness flicker on resolved strokes
const PHOSPHOR = '128, 255, 180';
const HOT = '#f0fff6';
// ---------------------------------------------------------------------------------------------

// A stroke font in a unit box, y downward, lines only — the way a vector display drew.
const GLYPHS = {
  P: [[[0, 1], [0, 0]], [[0, 0], [0.6, 0], [0.8, 0.14], [0.8, 0.38], [0.6, 0.52], [0, 0.52]]],
  H: [[[0, 0], [0, 1]], [[0.76, 0], [0.76, 1]], [[0, 0.52], [0.76, 0.52]]],
  S: [[[0.74, 0.06], [0.18, 0.02], [0.04, 0.2], [0.2, 0.38], [0.58, 0.46], [0.8, 0.62], [0.66, 0.92], [0.1, 0.88]]],
  R: [[[0, 1], [0, 0]], [[0, 0], [0.6, 0], [0.8, 0.14], [0.8, 0.38], [0.6, 0.52], [0, 0.52]], [[0.44, 0.52], [0.78, 1]]],
};
const ring = [];
for (let i = 0; i <= 14; i++) {
  const a = (i / 14) * Math.PI * 2 - Math.PI / 2;
  ring.push([0.4 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.5]);
}
GLYPHS.O = [ring];

// Flatten each letter of the headline into one polyline with cumulative length, so the
// beam can sit anywhere along it given a single 0..1 parameter.
const LETTERS = [...HEADLINE].map((ch) => {
  const pts = [];
  let cum = 0;
  let px = null;
  let py = null;
  for (const poly of GLYPHS[ch]) {
    for (const [gx, gy] of poly) {
      if (px !== null) cum += Math.hypot(gx - px, gy - py);
      pts.push({ x: gx, y: gy, cum });
      px = gx;
      py = gy;
    }
  }
  return { pts, total: cum };
});

const N = LETTERS.length;
const STEP = LETTER_TIME + TRAVEL_TIME;
const DECODE_END = LEAD_IN + N * STEP - TRAVEL_TIME;
const LOOP = DECODE_END + HOLD + FADE;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const beamOut = document.querySelector('[data-beam]');
let W = 1;
let H = 1;
let S = 10;
let x0 = 0;
let y0 = 0;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const wordUnits = N - 1 + 0.8;
  S = Math.min((W * 0.74) / wordUnits, H * 0.3);
  x0 = (W - wordUnits * S) / 2;
  y0 = H * 0.5 - S * 0.5;
}

function pointAt(letter, u) {
  const { pts, total } = letter;
  const target = Math.max(0, Math.min(1, u)) * total;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].cum >= target) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = b.cum - a.cum || 1;
      const k = (target - a.cum) / seg;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
  }
  return pts[pts.length - 1];
}

// Letter-local unit coordinates to screen.
const at = (i, u) => {
  const p = pointAt(LETTERS[i], u);
  return { x: x0 + (i + p.x) * S, y: y0 + p.y * S };
};

function strokeLetter(i, upTo, alpha, blur) {
  const pts = LETTERS[i].pts;
  const target = upTo * LETTERS[i].total;
  ctx.strokeStyle = `rgba(${PHOSPHOR}, ${alpha})`;
  ctx.lineWidth = Math.max(1.6, S * 0.05);
  ctx.shadowBlur = blur;
  ctx.beginPath();
  ctx.moveTo(x0 + (i + pts[0].x) * S, y0 + pts[0].y * S);
  for (let k = 1; k < pts.length; k++) {
    if (pts[k].cum > target) break;
    ctx.lineTo(x0 + (i + pts[k].x) * S, y0 + pts[k].y * S);
  }
  ctx.stroke();
}

// Where the beam is and what it is doing at this moment of the loop.
function beamAt(loopT) {
  if (loopT < LEAD_IN) {
    const k = loopT / LEAD_IN;
    const start = at(0, 0);
    return { x: -30 + (start.x + 30) * k, y: H * 0.5 + Math.sin(k * 9) * H * 0.16, mode: 'lead', a: 0.7 };
  }
  for (let i = 0; i < N; i++) {
    const t0 = LEAD_IN + i * STEP;
    if (loopT < t0 + LETTER_TIME) {
      const p = at(i, (loopT - t0) / LETTER_TIME);
      return { x: p.x, y: p.y, mode: 'draw', i, u: (loopT - t0) / LETTER_TIME, a: 0.9 };
    }
    if (loopT < t0 + STEP && i < N - 1) {
      const k = (loopT - t0 - LETTER_TIME) / TRAVEL_TIME;
      const A = at(i, 1);
      const B = at(i + 1, 0);
      const lift = Math.sin(k * Math.PI);
      return {
        x: A.x + (B.x - A.x) * k + Math.sin(k * 12) * 26 * lift,
        y: A.y + (B.y - A.y) * k - lift * (46 + Math.sin(k * 23) * 22),
        mode: 'travel',
        a: 0.8,
      };
    }
  }
  const a = loopT - DECODE_END;
  return {
    x: W * 0.5 + Math.cos(a * 0.85) * W * 0.3,
    y: H * 0.5 + Math.sin(a * 1.35) * H * 0.22,
    mode: 'roam',
    a: 0.25,
  };
}

let prev = null;
let prevLoopT = -1;
let tick = 0;

function render(loopT, t) {
  const fadeK = loopT > DECODE_END + HOLD ? (loopT - DECODE_END - HOLD) / FADE : 0;
  ctx.fillStyle = `rgba(4, 11, 8, ${Math.min(0.85, DECAY + fadeK * 0.5)})`;
  ctx.fillRect(0, 0, W, H);

  // Graticule: redrawn faintly every frame so it settles to a steady glow.
  ctx.strokeStyle = 'rgba(128, 255, 180, 0.045)';
  ctx.lineWidth = 1;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 1; i < 12; i++) {
    const x = (W / 12) * i;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let j = 1; j < 8; j++) {
    const y = (H / 8) * j;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  const glow = S * 0.16;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = `rgba(${PHOSPHOR}, 0.85)`;

  for (let i = 0; i < N; i++) {
    if (loopT >= LEAD_IN + i * STEP + LETTER_TIME) {
      const flick = 0.55 + FLICKER * (0.5 + 0.5 * Math.sin(t * 21 + i * 5.3));
      strokeLetter(i, 1, flick * (1 - fadeK), glow);
    }
  }

  const beam = beamAt(loopT);
  if (beam.mode === 'draw') {
    ctx.shadowColor = `rgba(${PHOSPHOR}, 1)`;
    strokeLetter(beam.i, beam.u, 0.95, glow * 1.6);
  }

  if (prev && loopT >= prevLoopT) {
    ctx.strokeStyle = `rgba(${PHOSPHOR}, ${beam.a * 0.8})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `rgba(${PHOSPHOR}, 0.9)`;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(beam.x, beam.y);
    ctx.stroke();
  }
  ctx.fillStyle = HOT;
  ctx.shadowColor = 'rgba(220, 255, 235, 0.95)';
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(beam.x, beam.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  prev = beam;
  prevLoopT = loopT;

  if (++tick % 4 === 0) {
    beamOut.textContent = `X.${String(Math.round(beam.x)).padStart(4, '0')} · Y.${String(Math.round(beam.y)).padStart(4, '0')}`;
  }
}

layout();
function frame(ms) {
  const t = ms / 1000;
  const loopT = t % LOOP;
  if (loopT < prevLoopT) prev = null;
  render(loopT, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => {
  layout();
  prev = null;
});
