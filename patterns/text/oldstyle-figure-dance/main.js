/**
 * Oldstyle figure dance. A type-specimen page sets one numeric line on a mounted plate and
 * swaps it between lining and oldstyle figures. No OpenType feature is relied on: every
 * digit is drawn in a fixed slot and animated to the posture real oldstyle figures take —
 * 0 1 2 settle on the baseline at x-height, 6 8 keep their full height, 3 4 5 7 9 grow
 * slightly and dip below the baseline. Cap, x-height, baseline and descender guides, a live
 * depth bracket and a seated-figure readout measure the dance. Every frame is a pure
 * function of a clock that latches when the page fonts are ready, so captures land on the
 * planned stages of the loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NUMBER = '1497'; // the numeric line being set; every digit here moves
const FONT_SIZE = 360; // px size of the figures at 1280x720
const TRACKING = 0.02; // em between digits
const HOLD_LINING = 1.1; // seconds the lining state holds before the first wave
const MOVE_DURATION = 0.9; // seconds one digit takes to reach its new posture
const WAVE_STAGGER = 0.28; // seconds between successive digits in a wave
const WAVE_GAP = 0.12; // settle seconds between a wave ending and the hold starting
const HOLD_OLDSTYLE = 1.2; // seconds the oldstyle state holds before the wave returns
const CAP_EM = 0.71; // lining cap height in em
const XH_EM = 0.49; // oldstyle x-height in em
const DESC_EM = 0.24; // how far descending oldstyle figures hang below the baseline
const PAPER = '#f3eee2';
const PLATE = '#e4d6b8';
const INK = '#1d1a13';
const DIM = '#6f6759';
const FAINT = 'rgba(29, 26, 19, 0.34)';
const HAIR = 'rgba(29, 26, 19, 0.13)';
const ACCENT = '#b8451a';
const SANS = '"Inter Var", system-ui, sans-serif';
const WIDE = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';
const SERIF = '"Lora Var", Georgia, serif';
// ---------------------------------------------------------------------------------------------

// Oldstyle postures: scale and vertical offset (em, down is positive) applied to the lining glyph.
const POSTURES = {
  x: { s: XH_EM / CAP_EM, dy: 0 }, // 0 1 2 settle at x-height
  cap: { s: 1, dy: 0 }, // 6 8 keep full height
  desc: { s: (XH_EM + DESC_EM) / CAP_EM, dy: DESC_EM }, // 3 4 5 7 9 dip below the baseline
  fixed: { s: 1, dy: 0 }, // punctuation never moves
};
const postureOf = (ch) =>
  '012'.includes(ch) ? 'x' : '68'.includes(ch) ? 'cap' : '34579'.includes(ch) ? 'desc' : 'fixed';

// Choreography, all derived from the tunables.
const N = NUMBER.length;
const SWAP1_END = HOLD_LINING + (N - 1) * WAVE_STAGGER + MOVE_DURATION;
const HOLD2_START = SWAP1_END + WAVE_GAP;
const SWAP2 = HOLD2_START + HOLD_OLDSTYLE;
const SWAP2_END = SWAP2 + (N - 1) * WAVE_STAGGER + MOVE_DURATION;
const LOOP = SWAP2_END + HOLD_LINING + 0.35;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const inOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const mix = (a, b, t) => a + (b - a) * t;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let W = 2;
let H = 2;
let u = 1;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
}
new ResizeObserver(layout).observe(hero);
layout();

// State for one moment of the loop: per-digit wave progress and the derived readouts.
function figureState(t) {
  const digits = [...NUMBER].map((ch, i) => {
    const rise = clamp01((t - (HOLD_LINING + i * WAVE_STAGGER)) / MOVE_DURATION);
    const fall = clamp01((t - (SWAP2 + i * WAVE_STAGGER)) / MOVE_DURATION);
    return { ch, posture: postureOf(ch), rise, fall };
  });
  let seated = 0;
  let movable = 0;
  let maxDip = 0;
  let mover = null; // the digit most visibly in flight right now
  let moverX = null;
  ctx.font = `${FONT_SIZE * u}px ${SERIF}`;
  const advs = digits.map((d) => ctx.measureText(d.ch).width + TRACKING * FONT_SIZE * u);
  const total = advs.reduce((a, b) => a + b, 0) - TRACKING * FONT_SIZE * u;
  let x = W / 2 + 24 * u - total / 2;
  digits.forEach((d, i) => {
    const target = POSTURES[d.posture];
    const travel = target.dy === 0 && target.s === 1 ? 0 : 1;
    if (travel) movable += 1;
    const travelMix = inOutCubic(d.rise) - inOutCubic(d.fall);
    d.s = mix(1, target.s, travelMix);
    d.dy = target.dy * travelMix * FONT_SIZE * u;
    if (travel) {
      if (d.rise >= 1 && d.fall === 0) seated += 1;
      maxDip = Math.max(maxDip, d.dy);
      if (d.rise > 0 && d.rise < 1 && d.fall === 0) {
        const cx = x + (advs[i] - TRACKING * FONT_SIZE * u) / 2;
        if (mover === null || travelMix > mover.mix) mover = { x: cx, mix: travelMix };
      }
    }
    d.x = x;
    x += advs[i];
  });
  moverX = mover === null ? null : mover.x;
  return { digits, total, seated, movable, maxDip, moverX };
}

function render(t) {
  const FS = FONT_SIZE * u;
  const leftX = 64 * u;
  const rightX = W - leftX;
  const baselineY = H * 0.8;
  const st = figureState(t);
  const depth = st.maxDip / FS;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Kicker, headline, lede, readout — the copy block keeps its own clear ground on the paper.
  ctx.fillStyle = ACCENT;
  ctx.fillRect(leftX, 74 * u, 9, 9);
  ctx.fillStyle = DIM;
  ctx.font = `600 ${Math.max(9, 11 * u)}px ${SANS}`;
  ctx.letterSpacing = `${2.4 * u}px`;
  ctx.fillText('TYPE SPECIMEN · FIGURES 04', leftX + 21 * u, 84 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = INK;
  ctx.font = `640 ${Math.max(32, 68 * u)}px ${WIDE}`;
  ctx.letterSpacing = `${-1.3 * u}px`;
  ctx.fillText('Figures take the floor', leftX, 156 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = 'rgba(29, 26, 19, 0.8)';
  ctx.font = `400 ${Math.max(12, 19 * u)}px ${SANS}`;
  ctx.fillText('A numeric line swaps between lining and oldstyle figures:', leftX, 198 * u);
  ctx.fillText('each digit settles at x-height or dips below the baseline in a staggered wave.', leftX, 226 * u);

  // Readout pill, filled ink so it reads as a stamp on the paper.
  const phase = st.seated === 0 ? 'LINING FIGURES' : st.seated === st.movable ? 'OLDSTYLE FIGURES' : 'SWAPPING';
  const chipText = `STYLE — ${phase} · ${st.seated} / ${st.movable} SET`;
  ctx.font = `600 ${Math.max(10, 13 * u)}px ${SANS}`;
  const cw = ctx.measureText(chipText).width;
  const chipY = 254 * u;
  const chipH = 34 * u;
  ctx.beginPath();
  ctx.roundRect(leftX, chipY, cw + 32 * u, chipH, 17 * u);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.fillText(chipText, leftX + 16 * u, chipY + 23 * u);

  // The mounted specimen plate: the figures and their guides live here, copy never crosses it.
  const plateX = 152 * u;
  const plateY = 308 * u;
  const plateW = W - 152 * u - 64 * u;
  const plateH = 368 * u;
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateW, plateH, 14 * u);
  ctx.fillStyle = PLATE;
  ctx.fill();
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Guides: cap height, x-height, baseline, descender.
  const capY = baselineY - CAP_EM * FS;
  const xhY = baselineY - XH_EM * FS;
  const descY = baselineY + DESC_EM * FS;
  const guide = (y, label, dashed) => {
    ctx.save();
    ctx.strokeStyle = dashed ? 'rgba(29, 26, 19, 0.2)' : FAINT;
    ctx.lineWidth = 1;
    ctx.setLineDash(dashed ? [5 * u, 7 * u] : []);
    ctx.beginPath();
    ctx.moveTo(leftX, Math.round(y) + 0.5);
    ctx.lineTo(rightX, Math.round(y) + 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = DIM;
    ctx.font = `600 ${Math.max(8, 11 * u)}px ${SANS}`;
    ctx.letterSpacing = `${1.6 * u}px`;
    ctx.fillText(label, leftX, y - 8 * u);
    ctx.letterSpacing = '0px';
  };
  guide(capY, 'CAP HEIGHT', true);
  guide(xhY, 'X-HEIGHT', true);
  guide(baselineY, 'BASELINE', false);
  guide(descY, 'DESCENDER', true);

  // The figures, each in its fixed slot, scaled and dipped to its current posture.
  ctx.font = `${FS}px ${SERIF}`;
  st.digits.forEach((d) => {
    ctx.save();
    ctx.translate(d.x, baselineY + d.dy);
    ctx.scale(d.s, d.s);
    ctx.fillStyle = INK;
    ctx.fillText(d.ch, 0, 0);
    ctx.restore();
  });

  // A dot on the baseline marks the digit that is moving right now.
  if (st.moverX !== null) {
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(st.moverX, baselineY, 5 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // Depth bracket at the right of the line, measured to the deepest hanging digit.
  const bx = W / 2 + 24 * u + st.total / 2 + 26 * u;
  const depthPx = Math.max(2 * u, st.maxDip);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(bx, baselineY);
  ctx.lineTo(bx, baselineY + depthPx);
  ctx.moveTo(bx - 6 * u, baselineY);
  ctx.lineTo(bx + 6 * u, baselineY);
  ctx.moveTo(bx - 6 * u, baselineY + depthPx);
  ctx.lineTo(bx + 6 * u, baselineY + depthPx);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${Math.max(10, 13 * u)}px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${depth.toFixed(2)} em below baseline`, rightX, Math.min(H - 30 * u, baselineY + depthPx + 26 * u));
  ctx.textAlign = 'left';

  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${Math.max(10, 13 * u)}px ${SANS}`;
  ctx.letterSpacing = `${1.2 * u}px`;
  ctx.fillText('FIG. 04 — POSTURE EMULATED PER DIGIT · WORKS ON ANY LINING FACE', leftX, H - 18 * u);
  ctx.letterSpacing = '0px';
}

// The loop's time zero latches when the fonts are ready, so the gate's captures land on
// the planned stages: lining hold, mid-swap, oldstyle hold.
let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function frame(now) {
  const t = t0 === null ? 0 : ((((now - t0) / 1000) % LOOP) + LOOP) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
