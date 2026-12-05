/**
 * Spiral arm wipe on a 2D canvas.
 *
 * The wipe runs in two turns of one continuous sweep (720 degrees total). During the first
 * turn the covered region is the spiral sector under the leading edge r = maxR * theta / 2pi.
 * During the second turn that whole sector plus a full-radius sector sweeping from angle 0
 * to (sweep - 2pi) is covered, which closes the winding slit and finishes the frame. Both
 * regions are filled as canvas subpaths and used as one clip, so the incoming plate can be
 * composited through the arm.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  { src: '/assets/abstract-05.jpg', title: 'Dune relief' },
  { src: '/assets/abstract-07.jpg', title: 'Ellipse overlap' },
  { src: '/assets/abstract-02.jpg', title: 'Arc field' },
];
const TOTAL_SWEEP = Math.PI * 4; // radians: two full turns, 720 degrees
const DURATION = 2.3; // seconds for the whole sweep
const EASE = 'power1.inOut';
const EDGE = '#ff5a1f'; // colour of the glowing cutting edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const counterEl = document.querySelector('[data-counter]');
const plateEl = document.querySelector('[data-plate]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
let W = 1;
let H = 1;
let maxR = 1;
let cur = 0;
let nxt = 1;
let busy = false;
let tl = null;
const state = { a: 0 };

const images = PLATES.map((p) => {
  const img = new Image();
  img.src = p.src;
  return img;
});
const offs = new Array(PLATES.length).fill(null);

function buildOff(img) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(W * DPR));
  off.height = Math.max(1, Math.round(H * DPR));
  const c = off.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return off;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.max(1, Math.round(W * DPR));
  canvas.height = Math.max(1, Math.round(H * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maxR = Math.hypot(W, H) / 2 + 2;
  images.forEach((img, i) => {
    if (img.complete && img.naturalWidth) offs[i] = buildOff(img);
  });
  render();
}

function render() {
  ctx.fillStyle = '#101013';
  ctx.fillRect(0, 0, W, H);
  const from = offs[cur];
  if (from) ctx.drawImage(from, 0, 0, W, H);
  const sweep = state.a;
  if (sweep <= 0.001) return;
  const to = offs[nxt];
  const cx = W / 2;
  const cy = H / 2;

  ctx.save();
  ctx.beginPath();
  if (sweep <= TAU) {
    // First turn: spiral sector under the leading edge.
    ctx.moveTo(cx, cy);
    const steps = 80;
    for (let i = 1; i <= steps; i++) {
      const th = (sweep * i) / steps;
      const r = (maxR * th) / TAU;
      ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r);
    }
    ctx.closePath();
  } else {
    // Full spiral sector from turn one...
    ctx.moveTo(cx, cy);
    const steps = 110;
    for (let i = 1; i <= steps; i++) {
      const th = (TAU * i) / steps;
      const r = (maxR * i) / steps;
      ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r);
    }
    ctx.closePath();
    // ...plus the full-radius sector of turn two, closing the slit.
    ctx.moveTo(cx + maxR, cy);
    ctx.arc(cx, cy, maxR, 0, sweep - TAU);
    ctx.closePath();
  }
  ctx.clip();
  if (to) ctx.drawImage(to, 0, 0, W, H);
  ctx.restore();

  // Glowing cutting edge: the spiral leading edge, then the radial edge and slit wall.
  const drawEdge = () => {
    ctx.beginPath();
    if (sweep <= TAU) {
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const th = (sweep * i) / steps;
        const r = (maxR * th) / TAU;
        const x = cx + Math.cos(th) * r;
        const y = cy + Math.sin(th) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    } else {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * maxR, cy + Math.sin(sweep) * maxR);
      const start = sweep - TAU;
      const steps = 50;
      for (let i = 0; i <= steps; i++) {
        const th = start + ((TAU - start) * i) / steps;
        const r = (maxR * th) / TAU;
        ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r);
      }
    }
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255, 90, 31, 0.28)';
  ctx.lineWidth = 9;
  drawEdge();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2.5;
  drawEdge();
  ctx.restore();
}

function advance() {
  if (busy) {
    tl.kill();
    state.a = TOTAL_SWEEP;
    render();
    cur = nxt;
    busy = false;
  }
  nxt = (cur + 1) % PLATES.length;
  state.a = 0;
  busy = true;
  counterEl.textContent = `0${nxt + 1} / 0${PLATES.length}`;
  plateEl.textContent = PLATES[nxt].title;
  gsap.fromTo(
    [counterEl, plateEl],
    { y: 10, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out', stagger: 0.06 }
  );
  tl = gsap.to(state, {
    a: TOTAL_SWEEP,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete() {
      cur = nxt;
      busy = false;
      render();
    },
  });
}

const ready = Promise.all(
  images.map(
    (img) =>
      new Promise((resolve) => {
        if (img.complete && img.naturalWidth) resolve();
        else {
          img.onload = resolve;
          img.onerror = resolve;
        }
      })
  )
);
ready.then(() => {
  images.forEach((img, i) => {
    if (img.naturalWidth) offs[i] = buildOff(img);
  });
  render();
});

stage.addEventListener('click', advance);
window.addEventListener('resize', layout);
layout();
