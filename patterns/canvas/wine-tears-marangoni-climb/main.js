/**
 * Tears of wine — the Marangoni effect, drawn as a backlit stemless goblet in section.
 * Evaporation steals alcohol from the film of wine above the surface; surface tension drags
 * the film up the inner wall until it gathers into beads that let go, fall at their own slow
 * pace and run back to the pool in sheets. Every frame is a pure function of the clock, so
 * the loop warms, loops and seeks without state.
 */

// --- Tunables ------------------------------------------------------------------------
const LOOP = 8.4;      // seconds in one cycle
const STILL_END = 1.6; // surface at rest, beads swelling at the meniscus
const CLIMB_END = 3.4; // legs climbing the wall
const FALL_END = 6.2;  // beads falling back in sheets, then the surface settles
const LEG_COUNT = 11;  // tears on the wall at once
// --------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const legsEl = document.querySelector('[data-legs]');
const fallEl = document.querySelector('[data-fall]');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));

let W = 8, H = 8, U = 1, t0 = -1;
let G = null, glowCv = null, vinG = null;

const states = Array.from({ length: LEG_COUNT }, () => ({}));

const c01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (p) => p * p * (3 - 2 * p);
const setText = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };

// Explicit choreography for one loop. Around the 2.7 s still the legs are mid-climb at widely
// spread heights (three reach within ~60 px of the rim); around the 4.3-4.5 s still four beads
// are in flight below the standing heads with sheets trailing them, and two have already
// landed and are spreading ripples on the surface.
const tears = [
  { u: 0.14, rise: 0.96, delay: 0.05, climbDur: 0.95, fallAt: 5.05, fallDur: 1.50, w: 6.5, phase: 0.0 },
  { u: 0.52, rise: 0.92, delay: 0.12, climbDur: 1.00, fallAt: 5.30, fallDur: 1.40, w: 5.5, phase: 1.9 },
  { u: 0.85, rise: 0.94, delay: 0.18, climbDur: 0.95, fallAt: 5.15, fallDur: 1.50, w: 8.5, phase: 3.8 },
  { u: 0.33, rise: 0.66, delay: 0.30, climbDur: 1.15, fallAt: 5.50, fallDur: 1.20, w: 7.0, phase: 5.7 },
  { u: 0.24, rise: 0.60, delay: 0.30, climbDur: 1.00, fallAt: 3.40, fallDur: 1.30, w: 9.0, phase: 7.6 },
  { u: 0.63, rise: 0.52, delay: 0.40, climbDur: 1.00, fallAt: 3.65, fallDur: 1.15, w: 5.0, phase: 9.5 },
  { u: 0.45, rise: 0.46, delay: 0.50, climbDur: 1.00, fallAt: 3.90, fallDur: 1.05, w: 7.5, phase: 11.4 },
  { u: 0.77, rise: 0.40, delay: 0.55, climbDur: 0.95, fallAt: 3.90, fallDur: 0.85, w: 6.0, phase: 13.3 },
  { u: 0.68, rise: 0.34, delay: 0.60, climbDur: 0.90, fallAt: 3.15, fallDur: 0.80, w: 8.0, phase: 15.2 },
  { u: 0.06, rise: 0.28, delay: 0.65, climbDur: 0.85, fallAt: 3.20, fallDur: 0.70, w: 5.5, phase: 17.1 },
  { u: 0.94, rise: 0.18, delay: 2.30, climbDur: 1.60, fallAt: 6.60, fallDur: 1.20, w: 7.0, phase: 19.0 },
];

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  const bx = W * 0.665;
  const rimY = H * 0.10;
  const botY = H * 0.80;
  const rw = W * 0.225;
  const TH = 12 * U;
  const rwIn = rw - TH;
  const arcD = 24 * U;
  const ySurf = botY - 0.30 * (botY - rimY);
  const span = (y, half0) => Math.max(6, half0 * (1 - 0.30 * c01((y - rimY) / (botY - rimY))));

  const path = (half0, y0) => {
    const p = new Path2D();
    p.moveTo(bx - span(y0, half0), y0);
    for (let i = 1; i <= 22; i++) {
      const y = y0 + ((botY - arcD - y0) * i) / 22;
      p.lineTo(bx - span(y, half0), y);
    }
    p.quadraticCurveTo(bx - span(botY - arcD, half0), botY, bx, botY);
    for (let i = 22; i >= 1; i--) {
      const y = y0 + ((botY - arcD - y0) * i) / 22;
      p.lineTo(bx + span(y, half0), y);
    }
    p.lineTo(bx + span(y0, half0), y0);
    return p;
  };

  const profile = new Path2D();
  profile.moveTo(bx - rw, rimY);
  for (let i = 1; i <= 22; i++) {
    const y = rimY + ((botY - arcD - rimY) * i) / 22;
    profile.lineTo(bx - span(y, rw), y);
  }
  profile.quadraticCurveTo(bx - span(botY - arcD, rw), botY, bx, botY);
  for (let i = 22; i >= 1; i--) {
    const y = rimY + ((botY - arcD - rimY) * i) / 22;
    profile.lineTo(bx + span(y, rw), y);
  }

  G = {
    bx, rimY, botY, rw, rwIn, ySurf,
    half: (y) => span(y, rwIn),
    outerPath: path(rw, rimY),
    cavityPath: path(rwIn, rimY + 4),
    poolPath: path(rwIn, ySurf),
    profilePath: profile,
  };

  // Backlight behind the bowl, drawn once to an offscreen canvas.
  glowCv = document.createElement('canvas');
  glowCv.width = canvas.width;
  glowCv.height = canvas.height;
  const g2 = glowCv.getContext('2d');
  g2.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gy = rimY + (botY - rimY) * 0.55;
  const gr = g2.createRadialGradient(bx, gy, 0, bx, gy, rw * 2.3);
  gr.addColorStop(0, 'rgba(255,96,130,0.42)');
  gr.addColorStop(0.55, 'rgba(190,40,80,0.16)');
  gr.addColorStop(1, 'rgba(190,40,80,0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, W, H);

  vinG = ctx.createRadialGradient(bx, H * 0.42, Math.min(W, H) * 0.22, bx, H * 0.42, Math.max(W, H) * 0.78);
  vinG.addColorStop(0, 'rgba(6,3,4,0)');
  vinG.addColorStop(1, 'rgba(6,3,4,0.62)');
}

function bead(x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#e75f80';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.36, Math.max(0.6, r * 0.34), 0, Math.PI * 2);
  ctx.fillStyle = '#ffdce6';
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Fill a ribbon of wine along a polyline: pts carry {x, y, f} and width(f) gives the local
// width, so bodies taper and bulge. Used for the climbing legs (dark edge + bright wet core)
// and for the sheets that trail falling beads.
function ribbon(pts, width, style) {
  const left = [];
  const right = [];
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k];
    const q = pts[Math.min(k + 1, pts.length - 1)];
    const o = pts[Math.max(k - 1, 0)];
    let nx = -(q.y - o.y);
    let ny = q.x - o.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const hw = width(p.f) / 2;
    left.push(p.x + nx * hw, p.y + ny * hw);
    right.push(p.x - nx * hw, p.y - ny * hw);
  }
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  for (let k = 1; k < left.length / 2; k++) ctx.lineTo(left[k * 2], left[k * 2 + 1]);
  for (let k = right.length / 2 - 1; k >= 0; k--) ctx.lineTo(right[k * 2], right[k * 2 + 1]);
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function render(t) {
  const { bx, rimY, botY, rw, rwIn, ySurf, half } = G;
  const cavH = ySurf - rimY;
  const hs = half(ySurf);
  let climbing = 0;
  let falling = 0;

  ctx.fillStyle = '#0c0609';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(glowCv, 0, 0, W, H);

  ctx.fillStyle = 'rgba(228,182,194,0.05)';
  ctx.fill(G.outerPath);

  // Cavity above the wine, with the tears on its curved back wall.
  ctx.save();
  ctx.clip(G.cavityPath);
  ctx.fillStyle = 'rgba(20,10,14,0.62)';
  ctx.fillRect(bx - rw - 4, rimY - 30, rw * 2 + 8, botY - rimY + 60);
  // The backlight bleeds through the wine and up the empty glass above the surface.
  const cg = ctx.createRadialGradient(bx, ySurf, 0, bx, ySurf, cavH * 0.62);
  cg.addColorStop(0, 'rgba(255,110,142,0.17)');
  cg.addColorStop(1, 'rgba(255,110,142,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(bx - rw - 4, rimY - 30, rw * 2 + 8, ySurf - rimY + 30);
  ctx.fillStyle = 'rgba(255,230,238,0.05)';
  ctx.fillRect(bx - rwIn * 0.62, rimY + 16 * U, 9 * U, cavH - 10 * U);
  ctx.fillRect(bx + rwIn * 0.5, rimY + 26 * U, 6 * U, cavH - 18 * U);

  // Beads swelling at the meniscus while the surface rests.
  if (t < STILL_END + 0.4) {
    const swell = c01(t / STILL_END);
    const a = 1 - c01((t - STILL_END) / 0.4);
    for (let i = 0; i < 6; i++) {
      const u = 0.05 + i * 0.18;
      bead(bx + (u * 2 - 1) * (hs - 5 * U), ySurf - 2 * U, (1.4 + 2.8 * swell) * U, 0.9 * a);
    }
  }

  // The tears: state first, then drawing.
  for (let i = 0; i < tears.length; i++) {
    const leg = tears[i];
    const s = states[i];
    const xs = leg.u * 2 - 1;
    const cp = c01((t - STILL_END - leg.delay) / leg.climbDur);
    const headY = ySurf - leg.rise * (cavH - 26 * U) * smooth(cp);
    const q = c01((t - leg.fallAt) / leg.fallDur);
    const beadY = q > 0 ? headY + (ySurf - 3 * U - headY) * q * q : headY;
    s.x0 = bx + xs * (hs - 6 * U);
    s.x1 = bx + xs * (half(headY) - 6 * U);
    s.y0 = ySurf;
    s.y1 = headY;
    s.beadY = beadY;
    s.cp = cp;
    s.q = q;
    s.arr = leg.fallAt + leg.fallDur;
    s.w = leg.w;
    if (cp > 0 && cp < 1) climbing++;
    if (q > 0 && q < 1) falling++;
    if (cp <= 0.02) continue;

    const r = (2 + 3.6 * cp) * U;
    const yBase = ySurf - 2 * U;
    const drop = yBase - s.y1;

    // A climbing leg: a wobbling body of wine, wide at the pool and tapering as it rises,
    // swelling into the bead it carries. Dark garnet edge, bright wet core.
    if (s.q <= 0 && drop > 2 * U) {
      const N = 10;
      const pts = [];
      for (let k = 0; k <= N; k++) {
        const f = k / N;
        const y = yBase - drop * f;
        const x = s.x0 + (s.x1 - s.x0) * f + Math.sin(f * 9.2 + leg.phase) * 1.1 * U * Math.sin(Math.PI * f);
        pts.push({ x, y, f });
      }
      const prof = (f) => {
        let w = s.w * U * (1 - 0.42 * f);
        if (f > 0.78) w += r * 1.6 * Math.sin(Math.min(1, (f - 0.78) / 0.22) * Math.PI);
        return w;
      };
      ribbon(pts, prof, 'rgba(139,20,52,0.85)');
      ribbon(pts, (f) => prof(f) * 0.42, 'rgba(255,146,174,0.92)');
    }

    // A bead on its way home drags a widening sheet of wine behind it, visible until it lands.
    if (s.q > 0 && s.q < 1) {
      const sp = [
        { x: s.x1, y: s.y1, f: 0 },
        { x: s.x1, y: (s.y1 + beadY) / 2, f: 0.5 },
        { x: s.x1, y: beadY, f: 1 },
      ];
      ribbon(sp, (f) => s.w * U * (0.55 + 1.75 * f), 'rgba(226,74,110,0.5)');
      ribbon(sp, (f) => s.w * U * (0.22 + 0.66 * f), 'rgba(255,150,178,0.5)');
    }

    if (s.q < 1) bead(s.x1, beadY, r, 1);
  }
  ctx.restore();

  // The pool of wine, backlit from behind: ruby where the light passes through, garnet
  // toward the walls, falling to near-black in the belly of the bowl.
  ctx.save();
  ctx.clip(G.poolPath);
  const wg = ctx.createLinearGradient(0, ySurf, 0, botY);
  wg.addColorStop(0, '#7c1535');
  wg.addColorStop(0.5, '#4e0c23');
  wg.addColorStop(1, '#1e040d');
  ctx.fillStyle = wg;
  ctx.fillRect(bx - rw, ySurf - 2, rw * 2, botY - ySurf + 4);
  const bl = ctx.createRadialGradient(bx, ySurf + 44 * U, 0, bx, ySurf + 44 * U, rw * 1.12);
  bl.addColorStop(0, 'rgba(255,88,120,0.62)');
  bl.addColorStop(0.42, 'rgba(216,46,86,0.28)');
  bl.addColorStop(1, 'rgba(122,16,44,0)');
  ctx.fillStyle = bl;
  ctx.fillRect(bx - rw, ySurf - 2, rw * 2, botY - ySurf + 4);
  const eg = ctx.createLinearGradient(bx - rw, 0, bx + rw, 0);
  eg.addColorStop(0, 'rgba(43,4,15,0.66)');
  eg.addColorStop(0.32, 'rgba(43,4,15,0)');
  eg.addColorStop(0.68, 'rgba(43,4,15,0)');
  eg.addColorStop(1, 'rgba(43,4,15,0.66)');
  ctx.fillStyle = eg;
  ctx.fillRect(bx - rw, ySurf - 2, rw * 2, botY - ySurf + 4);
  ctx.restore();

  // Surface line, meniscus wedges, sparkles.
  ctx.strokeStyle = 'rgba(255,176,200,0.95)';
  ctx.lineWidth = 1.8 * U;
  ctx.beginPath();
  ctx.ellipse(bx, ySurf, hs, Math.max(2, hs * 0.085), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,176,198,0.8)';
  ctx.fillRect(bx - hs - 1, ySurf - 9 * U, 2 * U, 11 * U);
  ctx.fillRect(bx + hs - 1, ySurf - 9 * U, 2 * U, 11 * U);
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4 + i * 2.1));
    ctx.fillStyle = '#ffcdd9';
    ctx.fillRect(bx + (0.14 + i * 0.18) * 2 * hs - hs * 0.86 + (i - 2) * 0.5, ySurf - 1, 1.8 * U, 1.8 * U);
  }
  ctx.globalAlpha = 1;

  // Ripples and splash droplets where the beads come home.
  for (let i = 0; i < tears.length; i++) {
    const s = states[i];
    const rr = t - s.arr;
    if (!(rr > 0) || rr > 1.15) continue;
    const a = 1 - rr / 1.15;
    ctx.strokeStyle = `rgba(255,190,208,${0.75 * a})`;
    ctx.lineWidth = 1.8 * U;
    ctx.beginPath();
    ctx.ellipse(s.x1, ySurf, (10 + rr * 64) * U, (2.3 + rr * 14.7) * U, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(s.x1, ySurf, (6 + rr * 40) * U, (1.4 + rr * 9.2) * U, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (rr < 0.5) {
      ctx.fillStyle = `rgba(255,170,192,${(1 - rr / 0.5) * 0.85})`;
      for (let k = -1; k <= 1; k++) {
        const dy = -(120 * rr - 300 * rr * rr) * U;
        ctx.beginPath();
        ctx.arc(s.x1 + k * 6 * U, ySurf - dy, 1.7 * U, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Glass outline, rim highlights, lip and foot shadow.
  ctx.strokeStyle = 'rgba(255,205,218,0.30)';
  ctx.lineWidth = 2 * U;
  ctx.stroke(G.profilePath);
  ctx.strokeStyle = 'rgba(255,228,236,0.85)';
  ctx.lineWidth = 2.6 * U;
  const sy = rimY + (botY - rimY) * 0.30;
  const ey = rimY + (botY - rimY) * 0.46;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bx + sgn * (rw + 2 * U), rimY + 22 * U);
    ctx.quadraticCurveTo(bx + sgn * (rw - 4 * U), sy, bx + sgn * (rw - 16 * U), ey);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,214,226,0.5)';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.ellipse(bx, rimY, rw, Math.max(2.5, rw * 0.05), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(bx, botY + 16 * U, rw * 0.6, 7 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,218,0.35)';
  ctx.beginPath();
  ctx.ellipse(bx, botY + 9 * U, rw * 0.42, 5 * U, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = vinG;
  ctx.fillRect(0, 0, W, H);

  setText(phaseEl, t < STILL_END ? 'surface at rest' : t < CLIMB_END ? 'film climbing' : t < FALL_END ? 'beads falling' : 'settling back');
  setText(legsEl, String(climbing));
  setText(fallEl, String(falling));
}

function frame(now) {
  if (t0 < 0) t0 = now;
  render(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
document.fonts.ready.then(() => {
  t0 = -1;
  requestAnimationFrame(frame);
});
