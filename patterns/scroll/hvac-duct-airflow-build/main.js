/**
 * Duct airflow build. Scroll assembles a ceiling plenum over an office: trunk
 * sections fly in from the right and slot together elbow to elbow, branch runs
 * descend from behind the trunk with their linear diffusers attached, then
 * pale-blue streamlines curl out of each diffuser and drift over the desks. The
 * ribbons breathe on a slow clock, so the page never fully settles; everything
 * structural is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700;           // scroll track height, in viewport heights
const FLOW_L_S = 1240;          // supply-air readout once every run is flowing
const RIBBONS_PER_DIFFUSER = 3; // streamlines per diffuser
const SWAY_PX = 10;             // amplitude of the slow breathing sway
const SEED = 4;
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const SLAB_H = 80;
const TRUNK = { x: 560, y: 116, w: 696, h: 88 };
const SEG_W = [120, 118, 118, 118, 118, 104];
const SEG_AT = [0.16, 0.25, 0.34, 0.43, 0.52, 0.61];
const SEG_DUR = 0.14;
const BRANCH_X = [632, 770, 908, 1046, 1184];
const BRANCH_AT = [0.58, 0.645, 0.71, 0.775, 0.84];
const BRANCH_DUR = 0.09;
const DROP_TOP = 204;
const DROP_BOT = 322;
const DIFF_H = 14;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const dom = {
  sections: document.querySelector('[data-sections]'),
  runs: document.querySelector('[data-runs]'),
  flow: document.querySelector('[data-flow]'),
};

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// Segment slot positions along the trunk.
const SEGS = [];
{
  let x = TRUNK.x;
  for (let i = 0; i < SEG_W.length; i++) {
    SEGS.push({ x, w: SEG_W[i], at: SEG_AT[i] });
    x += SEG_W[i];
  }
}
const SEAMS = [];
for (let i = 1; i < SEGS.length; i++) SEAMS.push(SEGS[i].x);

const DESKS = [340, 545, 750, 955, 1105].map((x) => ({ x }));

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBranch(bx, yoff, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(bx, yoff);
  // transition from trunk bottom down to the drop
  ctx.beginPath();
  ctx.moveTo(-24, DROP_TOP);
  ctx.lineTo(24, DROP_TOP);
  ctx.lineTo(15, DROP_TOP + 24);
  ctx.lineTo(-15, DROP_TOP + 24);
  ctx.closePath();
  ctx.fillStyle = '#a9b6c2';
  ctx.fill();
  ctx.strokeStyle = '#5f6a75';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // vertical drop
  ctx.fillStyle = '#a2b0bd';
  ctx.fillRect(-15, DROP_TOP + 24, 30, DROP_BOT - DROP_TOP - 24);
  ctx.fillStyle = '#d5dde3';
  ctx.fillRect(-15, DROP_TOP + 24, 4, DROP_BOT - DROP_TOP - 24);
  ctx.fillStyle = '#6f7c89';
  ctx.fillRect(11, DROP_TOP + 24, 4, DROP_BOT - DROP_TOP - 24);
  // linear diffuser
  ctx.fillStyle = '#9aa8b4';
  ctx.fillRect(-56, DROP_BOT, 112, DIFF_H);
  ctx.fillStyle = '#5f6a75';
  ctx.fillRect(-48, DROP_BOT + 4, 96, 2);
  ctx.fillRect(-48, DROP_BOT + 9, 96, 2);
  ctx.fillStyle = '#5f6a75';
  ctx.fillRect(-56, DROP_BOT, 4, DIFF_H);
  ctx.fillRect(52, DROP_BOT, 4, DIFF_H);
  ctx.restore();
}

function ribbon(bx, k, phase, flow, now) {
  const ty = [560, 594, 612][k % 3];
  const sx = bx + (k - 1) * 20;
  const sway = Math.sin(now * 1.1 + phase * 2.7 + k * 1.3) * SWAY_PX * (0.4 + 0.6 * flow);
  const pts = [];
  const n = Math.max(3, Math.round(17 * flow));
  for (let i = 0; i <= n; i++) {
    const t = i / 16;
    const y = 336 + (ty - 336) * Math.min(1, t);
    const x = sx + Math.sin(Math.min(1, t) * 3.1 + phase) * (10 + t * 30) + sway * t;
    pts.push({ x, y });
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(79,135,173,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96,156,196,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  // two flecks riding each ribbon
  for (let f = 0; f < 2; f++) {
    const ft = (((now * 0.22 + phase + k * 0.53 + f * 0.41) % 1) + 1) % 1;
    const idx = Math.min(pts.length - 1, Math.round(ft * (pts.length - 1)));
    ctx.fillStyle = 'rgba(120,175,210,0.9)';
    ctx.beginPath();
    ctx.arc(pts[idx].x, pts[idx].y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(p, now) {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  // wall
  ctx.fillStyle = '#e8e3d7';
  ctx.fillRect(0, 0, W, H);
  const zone = ctx.createLinearGradient(0, SLAB_H, 0, 470);
  zone.addColorStop(0, 'rgba(138,128,108,0.18)');
  zone.addColorStop(1, 'rgba(138,128,108,0)');
  ctx.fillStyle = zone;
  ctx.fillRect(0, SLAB_H, W, 390);

  // slab
  ctx.fillStyle = '#b2aa9d';
  ctx.fillRect(0, 0, W, SLAB_H);
  for (let x = 44; x < W; x += 88) {
    ctx.fillStyle = '#968e80';
    ctx.beginPath();
    ctx.arc(x, 40, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7e7669';
    ctx.beginPath();
    ctx.arc(x, 40, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8a8274';
  ctx.fillRect(0, SLAB_H - 2, W, 2);
  const under = ctx.createLinearGradient(0, SLAB_H, 0, SLAB_H + 26);
  under.addColorStop(0, 'rgba(70,64,52,0.14)');
  under.addColorStop(1, 'rgba(70,64,52,0)');
  ctx.fillStyle = under;
  ctx.fillRect(0, SLAB_H, W, 26);

  // setting-out dashes for pieces not yet seated
  ctx.setLineDash([6, 5]);
  for (const seg of SEGS) {
    const e = ease((p - seg.at) / SEG_DUR);
    if (e >= 1) continue;
    ctx.strokeStyle = `rgba(90,99,112,${0.68 * (1 - e)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(seg.x + 0.5, TRUNK.y + 0.5, seg.w - 1, TRUNK.h - 1);
  }
  for (let i = 0; i < BRANCH_X.length; i++) {
    const e = ease((p - BRANCH_AT[i]) / BRANCH_DUR);
    if (e >= 1) continue;
    ctx.strokeStyle = `rgba(90,99,112,${0.6 * (1 - e)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(BRANCH_X[i] - 24.5, DROP_TOP + 0.5, 49, 24);
    ctx.strokeRect(BRANCH_X[i] - 15.5, DROP_TOP + 24.5, 31, DROP_BOT - DROP_TOP - 24);
    ctx.strokeRect(BRANCH_X[i] - 56.5, DROP_BOT + 0.5, 113, DIFF_H - 1);
  }
  ctx.setLineDash([]);

  // floor and desks
  ctx.fillStyle = '#d9d3c5';
  ctx.fillRect(0, 700, W, H - 700);
  ctx.fillStyle = '#b7afa0';
  ctx.fillRect(0, 699, W, 2);
  for (const d of DESKS) {
    ctx.fillStyle = 'rgba(88,82,68,0.10)';
    ctx.beginPath();
    ctx.ellipse(d.x + 80, 678, 84, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#39414c';
    ctx.fillRect(d.x + 62, 592, 6, 8);
    roundRect(d.x + 42, 564, 44, 30, 3);
    ctx.fill();
    ctx.fillStyle = '#55606d';
    ctx.fillRect(d.x + 46, 568, 36, 22);
    ctx.fillStyle = '#454d58';
    roundRect(d.x, 600, 130, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#39414c';
    ctx.fillRect(d.x + 8, 609, 7, 59);
    ctx.fillRect(d.x + 115, 609, 7, 59);
    roundRect(d.x + 148, 596, 11, 42, 4);
    ctx.fill();
    ctx.fillRect(d.x + 144, 638, 20, 7);
    ctx.fillRect(d.x + 152, 645, 4, 14);
    ctx.fillRect(d.x + 142, 659, 24, 3);
  }

  // hanger rods: trapeze pairs at trunk seams, singles beside each branch
  ctx.strokeStyle = '#6b7480';
  ctx.lineWidth = 2.5;
  for (const sx of SEAMS) {
    for (const off of [-36, 36]) {
      ctx.beginPath();
      ctx.moveTo(sx + off, SLAB_H);
      ctx.lineTo(sx + off, TRUNK.y - 4);
      ctx.stroke();
      ctx.fillStyle = '#6b7480';
      ctx.fillRect(sx + off - 4, TRUNK.y - 8, 8, 6);
    }
  }
  for (const bx of BRANCH_X) {
    ctx.beginPath();
    ctx.moveTo(bx + 28, SLAB_H);
    ctx.lineTo(bx + 28, TRUNK.y + TRUNK.h - 8);
    ctx.stroke();
  }

  // soft wall shadows of seated pieces
  ctx.fillStyle = 'rgba(88,82,68,0.10)';
  for (const seg of SEGS) {
    const e = ease((p - seg.at) / SEG_DUR);
    if (e < 1) continue;
    ctx.fillRect(seg.x + 10, TRUNK.y + 12, seg.w, TRUNK.h);
  }

  // branch runs: descend from behind the trunk, diffuser attached
  const seatedRuns = [];
  for (let i = 0; i < BRANCH_X.length; i++) {
    const e = ease((p - BRANCH_AT[i]) / BRANCH_DUR);
    if (e <= 0) continue;
    const yoff = (1 - e) * -86;
    drawBranch(BRANCH_X[i], yoff, Math.min(1, e * 4));
    if (e >= 1) seatedRuns.push(i);
  }

  // trunk sections
  let seatedSections = 0;
  for (const seg of SEGS) {
    const e = ease((p - seg.at) / SEG_DUR);
    if (e >= 1) seatedSections++;
  }
  for (const seg of SEGS) {
    const e = ease((p - seg.at) / SEG_DUR);
    if (e < 1) continue;
    const x = seg.x;
    ctx.fillStyle = '#a9b6c2';
    ctx.fillRect(x, TRUNK.y, seg.w, TRUNK.h);
    ctx.fillStyle = '#dde5ea';
    ctx.fillRect(x, TRUNK.y, seg.w, 8);
    ctx.fillStyle = '#7e8b98';
    ctx.fillRect(x, TRUNK.y + TRUNK.h - 10, seg.w, 10);
    ctx.fillStyle = '#5f6a75';
    ctx.fillRect(x + seg.w - 4, TRUNK.y, 4, TRUNK.h);
    ctx.fillStyle = '#5f6a75';
    ctx.fillRect(x, TRUNK.y, 4, TRUNK.h);
  }

  // ribbons of supply air
  let flowSum = 0;
  for (const i of seatedRuns) {
    const fs = BRANCH_AT[i] + 0.11;
    const flow = ease((p - fs) / Math.max(0.001, 1 - fs));
    flowSum += flow;
    if (flow <= 0.01) continue;
    for (let k = 0; k < RIBBONS_PER_DIFFUSER; k++) {
      ribbon(BRANCH_X[i], k, i * 1.7, flow, now);
    }
  }

  // trunk sections still in flight, rising into their setting-out slot, drawn on top with streaks
  for (const seg of SEGS) {
    const e = ease((p - seg.at) / SEG_DUR);
    if (e <= 0 || e >= 1) continue;
    const x = seg.x;
    const y = TRUNK.y + (1 - e) * 150; // the piece lifts from below the plenum into its slot
    ctx.fillStyle = '#a9b6c2';
    ctx.fillRect(x, y, seg.w, TRUNK.h);
    ctx.fillStyle = '#dde5ea';
    ctx.fillRect(x, y, seg.w, 8);
    ctx.fillStyle = '#7e8b98';
    ctx.fillRect(x, y + TRUNK.h - 10, seg.w, 10);
    ctx.fillStyle = '#5f6a75';
    ctx.fillRect(x + seg.w - 4, y, 4, TRUNK.h);
    if (e > 0.08 && e < 0.92) {
      ctx.strokeStyle = `rgba(120,128,138,${0.4 * (1 - e)})`;
      ctx.lineWidth = 2;
      for (const xx of [x + seg.w * 0.33, x + seg.w * 0.67]) {
        ctx.beginPath();
        ctx.moveTo(xx, y + TRUNK.h + 22);
        ctx.lineTo(xx, y + TRUNK.h + 86);
        ctx.stroke();
      }
    }
  }

  // readouts, derived from what is actually seated and flowing
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  setText(dom.sections, `${seatedSections} / 6`);
  setText(dom.runs, `${seatedRuns.length} / 5`);
  const flowAvg = seatedRuns.length ? flowSum / 5 : 0;
  const lps = Math.round(FLOW_L_S * flowAvg);
  setText(dom.flow, `${lps.toLocaleString('en-US')} L/s`);
}

let vw = 1;
let vh = 1;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
function layout() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  scale = Math.max(vw / W, vh / H);
  ox = (vw - W * scale) / 2;
  oy = (vh - H * scale) / 2;
}
window.addEventListener('resize', layout);
layout();

const state = { progress: 0 };
gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true, // instant: the build sits exactly at each scroll stop
    },
  })
  .to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

function frame(nowMs) {
  draw(state.progress, nowMs / 1000);
  requestAnimationFrame(frame);
}
draw(0, 0);
requestAnimationFrame(frame);
