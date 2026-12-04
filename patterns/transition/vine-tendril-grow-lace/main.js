/**
 * Vine tendril grow-lace transition. Growing tips branch across the screen leaving tapered
 * strokes, leaves and blossoms on a persistent vine layer; once the foliage has laced the
 * screen the old view fades beneath it and the vines part to reveal the new page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW_TIME = 2.2; // seconds of active growth
const FADE_A = 1.15; // when the old view starts fading out
const PART_TIME = 2.15; // when the vines start to part
const SPEED = 300; // tip speed in px/s
const MAX_TIPS = 30;
const LEAVES = ['#3f7d3a', '#5a9e4b', '#2e5d2e', '#6fae52'];
const STEMS = ['#3c6b33', '#4d8040', '#2f5a29'];
const BLOSSOM = '#e782a9';
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const replay = document.querySelector('#replay');
const canvas = document.querySelector('#lattice');
const ctx = canvas.getContext('2d');
const vine = document.createElement('canvas'); // persistent growth layer
const vctx = vine.getContext('2d');

let W = 1;
let H = 1;
let tips = [];
const state = { vineAlpha: 1 };
let running = false;
let raf = 0;
let last = 0;
let elapsed = 0;
let tl = null;
let leafCount = 0;

let seed = 5;
const rng = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = vine.width = W;
  canvas.height = vine.height = H;
}

function baseTip(x, y, depth = 0) {
  return {
    x,
    y,
    a: -Math.PI / 2 + (rng() - 0.5) * 0.7,
    speed: SPEED * (0.8 + rng() * 0.5),
    w: 4.2 * Math.pow(0.72, depth),
    depth,
    phase: rng() * Math.PI * 2,
    travel: 0,
    nextBranch: 34 + rng() * 46,
    nextLeaf: 18 + rng() * 26,
    life: 2.1 + rng() * 1.3,
    age: 0,
  };
}

function spawnBases() {
  const n = 6;
  for (let i = 0; i < n; i++) tips.push(baseTip(W * (0.06 + (0.88 * i) / (n - 1)), H + 8));
}

function drawLeaf(x, y, angle, size) {
  const color = LEAVES[(rng() * LEAVES.length) | 0];
  vctx.save();
  vctx.translate(x, y);
  vctx.rotate(angle);
  vctx.fillStyle = color;
  vctx.globalAlpha = 0.88;
  vctx.beginPath();
  vctx.moveTo(0, 0);
  vctx.quadraticCurveTo(size * 0.42, -size * 0.4, size, 0);
  vctx.quadraticCurveTo(size * 0.42, size * 0.4, 0, 0);
  vctx.fill();
  vctx.globalAlpha = 0.5;
  vctx.strokeStyle = '#24401e';
  vctx.lineWidth = 1;
  vctx.beginPath();
  vctx.moveTo(0, 0);
  vctx.lineTo(size * 0.92, 0);
  vctx.stroke();
  vctx.restore();
  leafCount++;
}

function drawBlossom(x, y) {
  vctx.fillStyle = BLOSSOM;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    vctx.beginPath();
    vctx.arc(x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5, 3.4, 0, Math.PI * 2);
    vctx.fill();
  }
  vctx.fillStyle = '#ffd98f';
  vctx.beginPath();
  vctx.arc(x, y, 2.6, 0, Math.PI * 2);
  vctx.fill();
}

function grow(dt) {
  const step = 7;
  for (let i = tips.length - 1; i >= 0; i--) {
    const t = tips[i];
    t.age += dt;
    let dist = t.speed * dt;
    while (dist > 0) {
      const d = Math.min(step, dist);
      dist -= d;
      t.a += Math.sin(t.age * 3.2 + t.phase) * 0.05 + (rng() - 0.5) * 0.06;
      t.a += (-Math.PI / 2 - t.a) * 0.004; // gentle pull upward
      const nx = t.x + Math.cos(t.a) * d;
      const ny = t.y + Math.sin(t.a) * d;
      vctx.strokeStyle = STEMS[Math.min(STEMS.length - 1, t.depth)];
      vctx.lineWidth = Math.max(1, t.w);
      vctx.lineCap = 'round';
      vctx.beginPath();
      vctx.moveTo(t.x, t.y);
      vctx.lineTo(nx, ny);
      vctx.stroke();
      t.x = nx;
      t.y = ny;
      t.travel += d;

      if (t.travel > t.nextLeaf) {
        t.nextLeaf = t.travel + 16 + rng() * 22;
        drawLeaf(t.x, t.y, t.a + (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.5), 11 + rng() * 15 * Math.pow(0.85, t.depth));
      }
      if (t.travel > t.nextBranch && t.depth < 3 && tips.length < MAX_TIPS) {
        t.nextBranch = t.travel + 42 + rng() * 52;
        const child = baseTip(t.x, t.y, t.depth + 1);
        child.a = t.a + (rng() < 0.5 ? -1 : 1) * (0.45 + rng() * 0.5);
        child.speed = t.speed * 0.92;
        tips.push(child);
      }
    }
    const dead =
      t.age > t.life || t.x < -40 || t.x > W + 40 || t.y < -40 || (t.depth >= 3 && t.travel > 90);
    if (dead) {
      if (t.depth >= 2 && rng() < 0.3 && leafCount < 620) drawBlossom(t.x, t.y);
      tips.splice(i, 1);
    }
  }
  if (elapsed < GROW_TIME * 0.7 && tips.length < 12) spawnBases();
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.3, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (running) grow(dt);
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = state.vineAlpha;
  ctx.drawImage(vine, 0, 0);
  ctx.globalAlpha = 1;
  if (!running && state.vineAlpha <= 0.001) {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H);
  }
}

function play() {
  reset();
  running = true;
  elapsed = 0;
  last = performance.now();
  spawnBases();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  tl = gsap
    .timeline({ onComplete() { running = false; } })
    .to(viewA, { autoAlpha: 0, duration: 0.7, ease: 'power1.inOut' }, FADE_A)
    .fromTo(
      '.view-b .copy > *',
      { y: 26, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, stagger: 0.09, duration: 0.7, ease: 'power2.out' },
      PART_TIME - 0.2
    )
    .to(state, { vineAlpha: 0, duration: 1.1, ease: 'power2.inOut' }, PART_TIME)
    .fromTo(replay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, PART_TIME + 0.9);
}

function reset() {
  if (tl) tl.kill();
  running = false;
  tips = [];
  leafCount = 0;
  state.vineAlpha = 1;
  vctx.clearRect(0, 0, W, H);
  ctx.clearRect(0, 0, W, H);
  gsap.set(viewA, { autoAlpha: 1 });
  gsap.set('.view-b .copy > *', { autoAlpha: 1, y: 0 });
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', () => {
  reset();
  cancelAnimationFrame(raf);
});

window.addEventListener('resize', () => {
  resize();
  reset();
  cancelAnimationFrame(raf);
});

resize();
gsap.set(replay, { autoAlpha: 0 });
