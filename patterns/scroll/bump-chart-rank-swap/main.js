/**
 * Bump chart rank swap. Five ranked lines live in five fixed lanes; scroll advances the
 * decades and each line eases into whatever rank it holds in the next decade, crossing its
 * rivals as it moves. Name chips ride the leading edge of each line and re-order themselves
 * at every crossover, and a year readout ticks along. The frame is a pure function of scroll
 * progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DECADES = [1950, 1970, 1990, 2010, 2030];
const SERIES = [
  { name: 'Print', color: '#3e6fb0', ranks: [1, 2, 3, 5, 5] },
  { name: 'Radio', color: '#d9a13b', ranks: [2, 3, 2, 4, 4] },
  { name: 'Television', color: '#c05a4e', ranks: [3, 1, 1, 2, 3] },
  { name: 'Gaming', color: '#7b5ea7', ranks: [4, 4, 4, 3, 2] },
  { name: 'Internet', color: '#2f8f7a', ranks: [5, 5, 5, 1, 1] },
];
const PLOT_LEFT = 220; // px of the first decade column
const PLOT_RIGHT = 980; // px of the last decade column
const LANE_TOP = 168; // px of rank 1
const LANE_PITCH = 97; // px between adjacent ranks
const CHIP_X = 996; // px where the riding name chips sit
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const xAt = (d) => PLOT_LEFT + (d / (DECADES.length - 1)) * (PLOT_RIGHT - PLOT_LEFT);
const yAt = (rank) => LANE_TOP + (rank - 1) * LANE_PITCH;
const smooth = (t) => t * t * (3 - 2 * t);

let width = 1;
let height = 1;
let progress = 0;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(progress);
}

function draw(p) {
  progress = p;
  const span = DECADES.length - 1;
  const scaled = Math.max(0, Math.min(span, p * span));
  const s = Math.min(span - 1, Math.floor(scaled));
  const local = smooth(scaled - s);
  const year = Math.round(DECADES[s] + (DECADES[s + 1] - DECADES[s]) * (scaled - s));

  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(0, 0, width, height);

  // Rank lanes and badges.
  ctx.font = `600 16px ${MONO}`;
  for (let rank = 1; rank <= SERIES.length; rank++) {
    const y = yAt(rank);
    ctx.strokeStyle = 'rgba(27, 24, 18, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(140, y);
    ctx.lineTo(PLOT_RIGHT, y);
    ctx.stroke();
    ctx.fillStyle = '#8d8676';
    ctx.textAlign = 'right';
    ctx.fillText(String(rank), 124, y + 6);
  }

  // Decade ticks.
  ctx.font = `500 13px ${MONO}`;
  ctx.textAlign = 'center';
  for (let d = 0; d < DECADES.length; d++) {
    const x = xAt(d);
    ctx.strokeStyle = 'rgba(27, 24, 18, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x, 632);
    ctx.lineTo(x, 644);
    ctx.stroke();
    ctx.fillStyle = d <= s ? '#1b1812' : '#b3ab99';
    ctx.fillText(String(DECADES[d]), x, 666);
  }

  // Lines: the full path faint, the travelled path bold.
  const chips = [];
  for (const series of SERIES) {
    const pts = series.ranks.map((rank, d) => [xAt(d), yAt(rank)]);

    ctx.strokeStyle = series.color;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Bold up to the current interpolated position.
    const currentX = xAt(s + (scaled - s));
    const fromY = yAt(series.ranks[s]);
    const toY = yAt(series.ranks[Math.min(span, s + 1)]);
    const currentY = fromY + (toY - fromY) * local;
    ctx.strokeStyle = series.color;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let d = 0; d <= s; d++) (d === 0 ? ctx.moveTo(pts[d][0], pts[d][1]) : ctx.lineTo(pts[d][0], pts[d][1]));
    ctx.lineTo(currentX, currentY);
    ctx.stroke();

    // Vertex dots for decades already reached.
    for (let d = 0; d <= s; d++) {
      ctx.fillStyle = series.color;
      ctx.beginPath();
      ctx.arc(pts[d][0], pts[d][1], 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f4f0e8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    chips.push({ series, y: currentY });
  }

  // Name chips riding the lines, nudged apart so crossovers never overlap them.
  chips.sort((a, b) => a.y - b.y);
  for (let i = 1; i < chips.length; i++) {
    if (chips[i].y < chips[i - 1].y + 30) chips[i].y = chips[i - 1].y + 30;
  }
  for (const chip of chips) {
    const y = Math.max(LANE_TOP, Math.min(yAt(SERIES.length), chip.y));
    ctx.font = `600 12.5px ${MONO}`;
    const w = ctx.measureText(chip.series.name).width + 24;
    ctx.fillStyle = chip.series.color;
    ctx.beginPath();
    ctx.roundRect(CHIP_X, y - 13, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#f8f5ee';
    ctx.textAlign = 'left';
    ctx.fillText(chip.series.name, CHIP_X + 12, y + 4.5);
  }

  // Year readout.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1b1812';
  ctx.font = `700 46px ${MONO}`;
  ctx.fillText(String(year), 1212, 96);
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = '#8d8676';
  ctx.fillText('DECADE', 1212, 118);
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', resize);
resize();
