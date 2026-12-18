/**
 * Winch-launch scene. The page is one canvas painted as a pure function of scroll progress:
 * a scrubbed timeline tweens a single progress value and repaints the field, the glider, the
 * cable and the sky at every step, so the gate's stops always land on a settled, composed
 * frame. Nothing animates on its own; the scroll is the clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ALT_KEYS = [[0, 0], [0.18, 0.02], [0.5, 0.3], [0.8, 0.86], [1, 1]]; // altitude 0-1
const PITCH_KEYS = [[0, 0], [0.3, 3], [0.52, 15], [0.78, 11], [1, 2]]; // nose-up degrees
const SCALE_KEYS = [[0, 1], [0.5, 1.06], [1, 0.7]]; // glider size vs the opening shot
const X_KEYS = [[0, 0.74], [0.5, 0.57], [1, 0.47]]; // glider centre x, fraction of width
const Y_KEYS = [[0, 0.6], [0.4, 0.58], [0.7, 0.4], [1, 0.4]]; // glider centre y
const HORIZON_KEYS = [[0, 0.46], [0.5, 0.66], [0.8, 1.1], [1, 1.8]]; // horizon y vs height
const SPEED_KEYS = [[0.16, 0], [0.45, 1], [0.72, 1], [0.88, 0]]; // ground-speed proxy
const GROW_KEYS = [[0.5, 0], [0.82, 1]]; // the high cumulus build in during the climb
const RELEASE_AT = 0.84; // progress where the cable lets go
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const key = (p, stops) => {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [t0, v0] = stops[i - 1];
      const [t1, v1] = stops[i];
      const u = (p - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (u * u * (3 - 2 * u));
    }
  }
  return stops[stops.length - 1][1];
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
let W = 1;
let H = 1;

function layout() {
  const stage = canvas.parentElement;
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function cloud(c, x, y, s, a) {
  if (a <= 0.02) return;
  const blobs = [[0, 0, 36], [30, 10, 26], [-30, 12, 24], [12, -16, 24], [-14, -10, 20]];
  c.globalAlpha = a * 0.7;
  c.fillStyle = 'rgb(214, 195, 160)';
  c.beginPath();
  for (const [bx, by, r] of blobs) {
    c.moveTo(x + (bx + r) * s, y + (by + 7) * s);
    c.arc(x + bx * s, y + (by + 7) * s, r * s, 0, Math.PI * 2);
  }
  c.fill();
  c.globalAlpha = a;
  c.fillStyle = '#fbf6ea';
  c.beginPath();
  for (const [bx, by, r] of blobs) {
    c.moveTo(x + (bx + r) * s, y + by * s);
    c.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2);
  }
  c.fill();
  c.globalAlpha = 1;
}

function glider(c, cx, cy, hs, lf, pitchDeg) {
  c.save();
  c.translate(cx, cy);
  c.rotate((pitchDeg * Math.PI) / 180);
  c.lineJoin = 'round';
  // far wing, sweeping up and back
  c.fillStyle = '#c7cec9';
  c.beginPath();
  c.moveTo(lf * 0.02, -9);
  c.lineTo(hs * 0.9, -hs * 0.34);
  c.lineTo(hs, -hs * 0.26);
  c.lineTo(lf * 0.1, -1);
  c.closePath();
  c.fill();
  // fuselage
  c.fillStyle = '#f2f4ef';
  c.strokeStyle = 'rgba(31, 43, 37, 0.4)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-lf * 0.5, 0);
  c.bezierCurveTo(-lf * 0.36, -7, -lf * 0.12, -11, lf * 0.12, -10);
  c.lineTo(lf * 0.46, -5);
  c.lineTo(lf * 0.46, 5);
  c.bezierCurveTo(lf * 0.1, 9, -lf * 0.3, 8, -lf * 0.5, 4);
  c.closePath();
  c.fill();
  c.stroke();
  // canopy
  c.fillStyle = 'rgba(38, 56, 64, 0.9)';
  c.beginPath();
  c.ellipse(-lf * 0.2, -9, lf * 0.1, 4.6, 0, 0, Math.PI * 2);
  c.fill();
  // nose stripe
  c.fillStyle = '#b8451a';
  c.beginPath();
  c.ellipse(-lf * 0.44, 1.5, lf * 0.055, 3.4, -0.12, 0, Math.PI * 2);
  c.fill();
  // fin and tailplane
  c.fillStyle = '#f2f4ef';
  c.strokeStyle = 'rgba(31, 43, 37, 0.4)';
  c.beginPath();
  c.moveTo(lf * 0.3, -6);
  c.lineTo(lf * 0.44, -lf * 0.3);
  c.lineTo(lf * 0.5, -lf * 0.29);
  c.lineTo(lf * 0.47, -4);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#dfe3de';
  c.beginPath();
  c.moveTo(lf * 0.33, -4);
  c.lineTo(lf * 0.52, -7);
  c.lineTo(lf * 0.52, -3.4);
  c.lineTo(lf * 0.36, -0.5);
  c.closePath();
  c.fill();
  // near wing, sweeping down and back
  c.fillStyle = '#eef1ec';
  c.strokeStyle = 'rgba(31, 43, 37, 0.35)';
  c.beginPath();
  c.moveTo(-lf * 0.05, -7);
  c.lineTo(hs * 0.76, hs * 0.16);
  c.lineTo(hs * 0.9, hs * 0.25);
  c.lineTo(lf * 0.08, 0);
  c.closePath();
  c.fill();
  c.stroke();
  // main wheel and tail wheel
  c.fillStyle = '#232a2c';
  c.beginPath();
  c.arc(-lf * 0.03, 12, 7, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(lf * 0.43, 10, 4.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function draw(p) {
  const hz = key(p, HORIZON_KEYS) * H;

  // Sky and low sun.
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(hz, H * 0.75));
  sky.addColorStop(0, '#7ea9bd');
  sky.addColorStop(0.55, '#ccd9cf');
  sky.addColorStop(1, '#f3ddaa');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const sunA = key(p, [[0, 0.9], [0.5, 0.3], [0.8, 0]]);
  if (sunA > 0.02) {
    ctx.globalAlpha = sunA;
    ctx.fillStyle = '#f7d9a0';
    ctx.beginPath();
    ctx.arc(W * 0.16, hz - H * 0.055, W * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Cumulus: a few small ones near the horizon, the big ones build in with altitude.
  cloud(ctx, W * 0.62, H * 0.25, 0.34, 1);
  cloud(ctx, W * 0.85, H * 0.33, 0.44, 1);
  cloud(ctx, W * 0.35, H * 0.3, 0.26, 1);
  const grow = key(p, GROW_KEYS);
  cloud(ctx, W * 0.78, H * 0.26, 1.4 * grow, grow);
  cloud(ctx, W * 0.14, H * 0.42, 1.0 * grow, grow);
  cloud(ctx, W * 0.9, H * 0.5, 1.2 * grow, grow);
  cloud(ctx, W * 0.5, H * 0.16, 0.8 * grow, grow);

  // Hedgerow on the horizon.
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#33502d';
  ctx.beginPath();
  ctx.arc(W * 0.5, hz - 16, 44, 0, Math.PI * 2);
  ctx.arc(W * 0.82, hz - 8, 34, 0, Math.PI * 2);
  for (let x = 0; x <= W + 60; x += 55) {
    const r = 14 + rnd() * 24;
    ctx.moveTo(x + r, hz + 2);
    ctx.arc(x, hz + 2, r, 0, Math.PI * 2);
  }
  ctx.fill();

  // Grass, mowing bands, dew.
  if (hz < H) {
    const g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, '#7d9a58');
    g.addColorStop(1, '#37502c');
    ctx.fillStyle = g;
    ctx.fillRect(0, hz, W, H - hz);
    for (let k = 0; k < 7; k++) {
      const y0 = hz + (H - hz) * Math.pow(k / 7, 1.6);
      const y1 = hz + (H - hz) * Math.pow((k + 1) / 7, 1.6);
      ctx.fillStyle = k % 2 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(12, 24, 14, 0.07)';
      ctx.fillRect(0, y0, W, y1 - y0);
    }
    ctx.fillStyle = 'rgb(240, 248, 235)';
    for (let i = 0; i < 60; i++) {
      const fx = (((i * 197) % 1000) / 1000) * W;
      const fy = hz + (H - hz) * (((i * 131) % 97) / 97);
      ctx.globalAlpha = 0.12 + 0.4 * ((fy - hz) / Math.max(1, H - hz));
      ctx.fillRect(fx, fy, 2.4, 1.2);
    }
    ctx.globalAlpha = 1;
    // Speed streaks over the grass while the launch runs.
    const sp = key(p, SPEED_KEYS);
    if (sp > 0.05) {
      ctx.strokeStyle = 'rgb(243, 248, 238)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const fy = hz + (H - hz) * (0.2 + 0.75 * (((i * 37) % 23) / 23));
        const fx = (((i * 0.113 + p * 0.5) % 1)) * W;
        const len = (26 + 60 * sp) * (0.6 + ((i * 17) % 10) / 10);
        ctx.globalAlpha = 0.35 * sp;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx - len, fy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // The winch drum at the far hedge.
  const drumA = clamp01((H * 0.98 - hz) / (H * 0.2));
  if (drumA > 0.02) {
    const dx0 = W * 0.3;
    ctx.globalAlpha = drumA;
    ctx.fillStyle = '#46403a';
    ctx.fillRect(dx0 - 16, hz - 16, 32, 16);
    ctx.fillStyle = '#2e2925';
    ctx.beginPath();
    ctx.arc(dx0, hz - 20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a625a';
    ctx.beginPath();
    ctx.arc(dx0, hz - 20, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const drum = [W * 0.3, hz - 22];

  // Glider.
  const pitch = key(p, PITCH_KEYS);
  const scale = key(p, SCALE_KEYS);
  const hs = W * 0.185 * scale;
  const lf = W * 0.2 * scale;
  const cx = key(p, X_KEYS) * W;
  const cy = key(p, Y_KEYS) * H;
  const rad = (pitch * Math.PI) / 180;
  const hx = cx + -lf * 0.1 * Math.cos(rad) - 10 * Math.sin(rad);
  const hy = cy + -lf * 0.1 * Math.sin(rad) + 10 * Math.cos(rad);

  // The cable, drum to hook, tautening as the launch starts.
  if (p < RELEASE_AT && hz < H * 1.05) {
    const taut = key(p, [[0, 0], [0.42, 1]]);
    const sag = 10 + (1 - taut) * 74;
    ctx.strokeStyle = 'rgba(74, 66, 58, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + drum[0]) / 2, (hy + drum[1]) / 2 + sag, drum[0], drum[1]);
    ctx.stroke();
  }

  glider(ctx, cx, cy, hs, lf, pitch);

  // After release the cable parachutes back toward the field.
  if (p >= RELEASE_AT) {
    const q = clamp01((p - RELEASE_AT) / 0.16);
    const bx = W * 0.6;
    const by = H * (0.46 + 0.22 * q);
    ctx.strokeStyle = '#5a544c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 24, by);
    ctx.lineTo(bx, by + 30);
    ctx.moveTo(bx + 24, by);
    ctx.lineTo(bx, by + 30);
    ctx.stroke();
    ctx.fillStyle = '#c9773a';
    ctx.beginPath();
    ctx.arc(bx, by, 24, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a4d22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - 24, by);
    ctx.lineTo(bx + 24, by);
    ctx.stroke();
    ctx.strokeStyle = '#6b645a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + 34);
    ctx.quadraticCurveTo(bx + 2, by + 30, bx + 12, by + 40);
    ctx.stroke();
  }
}

const state = { p: 0 };
function apply() {
  draw(state.p);
  readout.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: state.p });
}

layout();
const caps = [0, 1, 2].map((i) => document.querySelector(`#cap-${i}`));
gsap.set(caps[0], { autoAlpha: 1 });
gsap.set([caps[1], caps[2]], { autoAlpha: 0, yPercent: 12 });

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
tl.to(state, { p: 1, duration: 1, onUpdate: apply }, 0);
tl.to(caps[0], { autoAlpha: 0, yPercent: -10, duration: 0.08 }, 0.3);
tl.fromTo(caps[1], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.4);
tl.to(caps[1], { autoAlpha: 0, yPercent: -10, duration: 0.08 }, 0.66);
tl.fromTo(caps[2], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08 }, 0.78);
apply();

window.addEventListener('resize', () => {
  layout();
  apply();
});
