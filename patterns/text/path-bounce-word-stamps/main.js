/**
 * Bounce stamp. A ball drops onto a dotted route, bounces arc to arc, and every impact
 * stamps the next word upright at the contact point, with a squash at the ball, an ink
 * ring at the contact and a short settle. The run is a pure function of the loop clock,
 * so it warm-starts and loops without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['Craft', 'Rhythm', 'Weight', 'Impact', 'Trust', 'Arrive'];
const DROP = 0.5; // seconds the ball falls onto the first point
const ARC = 0.8; // seconds per bounce arc
const STAMP = 0.55; // seconds one word takes to stamp in
const HOLD = 1.6; // seconds the finished line holds before the words fade
const FADE = 0.6; // seconds the fade takes, then the run restarts
const BOUNCE_H = 0.18; // arc height as a share of stage height
const DROP_H = 0.22; // drop-in height as a share of stage height
const BALL_R = 13; // ball radius in px at reference scale
const WORD_SIZE = 40; // stamped word size in px at reference scale
const INK = '#1a1712';
const BALL = '#b8451a';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const N = WORDS.length;
const RUN = DROP + (N - 1) * ARC; // moment of the last landing
const LOOP = RUN + HOLD + FADE;
const landing = (k) => DROP + k * ARC;
const clamp01 = (u) => Math.max(0, Math.min(1, u));
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);

let width = 1;
let height = 1;
let scale = 1;
let routeY = 0;
let points = [];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.min(1, width / 1000);
  routeY = height * 0.72;
  const margin = width * 0.14;
  const span = width - margin * 2;
  points = WORDS.map((_, i) => ({ x: margin + (span * i) / (N - 1), y: routeY }));
}

function ballAt(t) {
  if (t <= DROP) {
    const u = t / DROP;
    return { x: points[0].x, y: routeY - height * DROP_H * (1 - u * u) };
  }
  const k = Math.min(N - 2, Math.floor((t - DROP) / ARC));
  const u = clamp01((t - (DROP + k * ARC)) / ARC);
  const a = points[k];
  const b = points[k + 1];
  return {
    x: a.x + (b.x - a.x) * u,
    y: routeY - height * BOUNCE_H * 4 * u * (1 - u),
  };
}

function render(now) {
  const t = now % LOOP;
  const fade = t > RUN + HOLD ? 1 - (t - RUN - HOLD) / FADE : 1;

  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Dotted route and landing points (static, never faded).
  ctx.strokeStyle = 'rgba(26, 23, 18, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([1.5, 13]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x - 26, routeY);
  ctx.lineTo(points[N - 1].x + 26, routeY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = INK;
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = fade;

  // Ink rings expanding from every landing.
  for (let k = 0; k < N; k++) {
    const u = (t - landing(k)) / 0.55;
    if (u <= 0 || u >= 1) continue;
    ctx.strokeStyle = `rgba(184, 69, 26, ${0.45 * (1 - u)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(points[k].x, points[k].y, 7 + 32 * easeOutCubic(u), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stamped words, upright at the contact points.
  ctx.font = `800 ${Math.round(WORD_SIZE * scale)}px 'Mona Sans Var'`;
  for (let k = 0; k < N; k++) {
    const sp = clamp01((t - landing(k)) / STAMP);
    if (sp <= 0) continue;
    const s = 1 + 1.1 * Math.pow(1 - sp, 3);
    const tilt = (k % 2 === 0 ? -1 : 1) * 0.03;
    ctx.save();
    ctx.translate(points[k].x, routeY + 52 * scale);
    ctx.rotate(tilt * (1 + (1 - sp)));
    ctx.scale(s, s);
    ctx.globalAlpha = fade * Math.min(1, sp * 4);
    ctx.fillStyle = INK;
    ctx.fillText(WORDS[k], 0, 0);
    ctx.restore();
  }

  // Ball shadow on the route.
  const ball = ballAt(t);
  const air = clamp01((routeY - ball.y) / (height * 0.34));
  ctx.globalAlpha = fade * (0.05 + 0.14 * (1 - air));
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(ball.x, routeY + 9, BALL_R * scale * (1.5 + 1.1 * air), 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ball with a squash anchored at the contact point just after each landing.
  let sx = 1;
  let sy = 1;
  if (t >= DROP) {
    const lastLanding = DROP + Math.min(N - 1, Math.floor((t - DROP) / ARC)) * ARC;
    const dt = t - lastLanding;
    const q = 1 - dt / 0.13;
    if (q > 0) {
      sx = 1 + 0.42 * q * q;
      sy = 1 - 0.36 * q * q;
    }
  }
  ctx.globalAlpha = fade;
  ctx.save();
  ctx.translate(ball.x, ball.y + BALL_R * scale * (1 - sy));
  ctx.scale(sx, sy);
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R * scale, 0, Math.PI * 2);
  ctx.fillStyle = BALL;
  ctx.fill();
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = '#7c2d10';
  ctx.stroke();
  ctx.restore();

  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();

Promise.all([
  document.fonts.load(`800 ${WORD_SIZE}px 'Mona Sans Var'`),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  render(0);
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
