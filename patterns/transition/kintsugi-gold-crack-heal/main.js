/**
 * Kintsugi transition. Clicking the trigger veins hairline cracks across the view from the
 * button itself, molten gold rises into the seams, and the cracked surface heals into the
 * next page while the seams stay behind as permanent gold repair lines. A second control
 * retracts the gold and returns to the first view, so the transition replays.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CRACK_TIME = 0.7; // seconds for the cracks to vein across the view
const GOLD_TIME = 0.5; // seconds for the gold to rise into the seams
const HEAL_TIME = 0.5; // seconds for the healed page to emerge
const CRACKS = 7; // main cracks radiating from the origin
const SEAM_WIDTH = 4.6; // full width of a gold-filled seam, px
const SEED = 4; // deterministic crack pattern
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-seams]');
const ctx = canvas.getContext('2d');
const viewB = document.querySelector('#view-b');
const trigger = document.querySelector('[data-restore]');
const back = document.querySelector('[data-back]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let cracks = null; // { list: [{ pts, branch }] } in 0..1 page coordinates
const prog = { crack: 0, gold: 0 };
let busy = false;

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

function buildCracks(ox, oy) {
  seed = SEED;
  const step = Math.min(W, H) * 0.075;
  const list = [];
  for (let i = 0; i < CRACKS; i++) {
    let a = (i / CRACKS) * Math.PI * 2 + rnd() * 0.7;
    let x = ox;
    let y = oy;
    const px = [[x, y]];
    for (let s = 0; s < 15; s++) {
      a += (rnd() - 0.5) * 0.6;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      px.push([x, y]);
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) break;
    }
    let branch = null;
    if (rnd() > 0.35 && px.length > 4) {
      const bi = 2 + Math.floor(rnd() * Math.min(3, px.length - 3));
      const prev = px[bi - 1];
      const here = px[bi];
      let ba =
        Math.atan2(here[1] - prev[1], here[0] - prev[0]) + (rnd() > 0.5 ? 0.85 : -0.85);
      let bx = here[0];
      let by = here[1];
      branch = [[bx, by]];
      for (let s = 0; s < 3; s++) {
        ba += (rnd() - 0.5) * 0.5;
        bx += Math.cos(ba) * step * 0.55;
        by += Math.sin(ba) * step * 0.55;
        branch.push([bx, by]);
      }
    }
    list.push({
      pts: px.map(([ax, ay]) => [ax / W, ay / H]),
      branch: branch ? branch.map(([ax, ay]) => [ax / W, ay / H]) : null,
    });
  }
  cracks = { origin: [ox / W, oy / H], list };
}

function strokePolyline(pts, frac, width, color, alpha) {
  if (frac <= 0 || width <= 0) return;
  const f = frac * (pts.length - 1);
  const full = Math.floor(f);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
  for (let i = 1; i <= full; i++) ctx.lineTo(pts[i][0] * W, pts[i][1] * H);
  if (full < pts.length - 1) {
    const t = f - full;
    const [ax, ay] = pts[full];
    const [bx, by] = pts[full + 1];
    ctx.lineTo((ax + (bx - ax) * t) * W, (ay + (by - ay) * t) * H);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (!cracks) return;
  // pass 1: the dark seam the crack opens
  cracks.list.forEach((c, i) => {
    const local = clamp01(prog.crack * 1.35 - i * 0.05);
    strokePolyline(c.pts, local, 3.2, '#1d1508', 0.92);
    if (c.branch) strokePolyline(c.branch, clamp01(local * 1.4), 2.2, '#1d1508', 0.85);
  });
  // pass 2: molten gold rising into the seam
  if (prog.gold > 0) {
    cracks.list.forEach((c) => {
      strokePolyline(c.pts, 1, SEAM_WIDTH * prog.gold, '#a87c22', 0.95);
      if (c.branch) strokePolyline(c.branch, 1, SEAM_WIDTH * prog.gold * 0.6, '#a87c22', 0.9);
    });
    // pass 3: bright core
    cracks.list.forEach((c) => {
      strokePolyline(c.pts, 1, SEAM_WIDTH * prog.gold * 0.42, '#f3d47a', 0.95);
      if (c.branch) strokePolyline(c.branch, 1, SEAM_WIDTH * prog.gold * 0.3, '#f3d47a', 0.9);
    });
    // gold nodes where the seam changes direction
    cracks.list.forEach((c) => {
      for (let i = 2; i < c.pts.length - 1; i += 3) {
        ctx.globalAlpha = prog.gold;
        ctx.fillStyle = '#f3d47a';
        ctx.beginPath();
        ctx.arc(c.pts[i][0] * W, c.pts[i][1] * H, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
    ctx.fillStyle = '#f3d47a';
    ctx.globalAlpha = prog.gold;
    ctx.beginPath();
    ctx.arc(cracks.origin[0] * W, cracks.origin[1] * H, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

let crackOrigin = null; // [ox, oy, R] in px of the last forward run, for the reverse trip

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  const r = trigger.getBoundingClientRect();
  const ox = r.left + r.width / 2;
  const oy = r.top + r.height / 2;
  buildCracks(ox, oy);
  const R = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 40;
  crackOrigin = [ox, oy, R];
  // The healed page is revealed fully opaque through an expanding island of repair
  // spreading from the break. Never fade it in: a crossfade overprints the two pages
  // into an unreadable blend.
  const closed = `ellipse(0px 0px at ${ox}px ${oy}px)`;
  const open = `ellipse(${R}px ${R}px at ${ox}px ${oy}px)`;
  gsap.set(viewB, {
    autoAlpha: 1,
    scale: 1.045,
    transformOrigin: `${ox}px ${oy}px`,
    clipPath: closed,
  });
  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(viewB, { clearProps: 'clipPath' });
      busy = false;
    },
  });
  tl.to(prog, { crack: 1, duration: CRACK_TIME, ease: 'power2.out', onUpdate: draw })
    .to(prog, { gold: 1, duration: GOLD_TIME, ease: 'power1.inOut', onUpdate: draw }, '-=0.1')
    .fromTo(
      viewB,
      { clipPath: closed, scale: 1.045 },
      { clipPath: open, scale: 1, duration: HEAL_TIME, ease: 'power2.inOut' },
      '-=0.2'
    );
});

back.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  const [ox, oy, R] = crackOrigin || [W / 2, H / 2, Math.hypot(W, H) / 2 + 40];
  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });
  tl.fromTo(
    viewB,
    { clipPath: `ellipse(${R}px ${R}px at ${ox}px ${oy}px)`, scale: 1 },
    {
      clipPath: `ellipse(0px 0px at ${ox}px ${oy}px)`,
      scale: 1.045,
      duration: 0.55,
      ease: 'power2.in',
    },
    0
  )
    .set(viewB, { autoAlpha: 0, clearProps: 'clipPath' }, 0.56)
    .to(prog, { gold: 0, duration: 0.5, ease: 'power1.in', onUpdate: draw }, 0.15)
    .to(prog, { crack: 0, duration: 0.65, ease: 'power2.in', onUpdate: draw }, 0.4);
});

resize();
window.addEventListener('resize', resize);
