/**
 * Rain streaks glass clear. Rain streaks down a window pane on a 2D canvas; clicking the
 * pane whips up a squall and a widening translucent band clears from the centre of the
 * glass, revealing the night feed beneath. The next click closes the band over and lets the
 * morning feed back in. Streak colour adapts to whichever feed is in front.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLEAR_T = 2.0; // seconds the clear band takes to widen across the glass
const IDLE_RATE = 26; // drops spawned per second at rest
const SQUALL_RATE = 190; // extra drops per second while the squall runs
const SQUALL_DECAY = 55; // how fast the squall loses force, per second
const MAX_DROPS = 240; // cap on live drops
// ---------------------------------------------------------------------------------------------

const pane = document.querySelector('[data-pane]');
const band = document.querySelector('[data-band]');
const canvas = document.querySelector('[data-canvas]');
const feedEl = document.querySelector('[data-feed]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, pane.clientWidth);
  H = Math.max(1, pane.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
window.addEventListener('resize', resize);

const drops = [];
let spawnAcc = 0;
let squall = 0; // extra spawn force, decays over time
let last = performance.now();

function addDrop() {
  if (drops.length >= MAX_DROPS) return;
  drops.push({
    x: Math.random() * (W + 80) - 40,
    y: -30 - Math.random() * 60,
    vy: 320 + Math.random() * 420,
    vx: -14 + Math.random() * 28,
    len: 14 + Math.random() * 22,
    w: 1 + Math.random() * 0.8,
  });
}

// Streak tint: dark slate over the day feed, pale over the night feed.
const tint = { v: 0 }; // 0 = day, 1 = night

function drawFrame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (squall > 0) squall = Math.max(0, squall - SQUALL_DECAY * dt);
  spawnAcc += (IDLE_RATE + squall) * dt;
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    addDrop();
  }

  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round';
  const r = Math.round(38 + (205 - 38) * tint.v);
  const g = Math.round(48 + (224 - 48) * tint.v);
  const b = Math.round(62 + (238 - 62) * tint.v);
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.y += d.vy * dt;
    d.x += d.vx * dt;
    if (d.y > H + 40) {
      drops.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (0.14 + Math.min(0.4, d.vy / 1500)).toFixed(3) + ')';
    ctx.lineWidth = d.w;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y - d.len);
    ctx.lineTo(d.x + d.vx * 0.06, d.y);
    ctx.stroke();
  }
  requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

let nightFront = false; // which feed is showing through the glass
let busy = false;

function clearThrough() {
  if (busy) return;
  busy = true;
  const toNight = !nightFront;
  squall = SQUALL_RATE;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  if (toNight) {
    band.classList.remove('settled');
    tl.fromTo(
      band,
      { width: 0, opacity: 0.55 },
      { width: pane.clientWidth, duration: CLEAR_T, ease: 'power2.inOut' },
      0.05
    );
    tl.to(band, { opacity: 1, duration: 0.7, ease: 'power1.out' }, 0.5);
    tl.call(() => {
      band.classList.add('settled');
      nightFront = true;
      feedEl.textContent = 'Old Quay · 19:48';
    }, null, CLEAR_T * 0.72);
    gsap.to(tint, { v: 1, duration: 1.1, delay: 1.1 });
  } else {
    band.classList.remove('settled');
    tl.to(band, { opacity: 0.55, duration: 0.45, ease: 'power1.in' }, 0);
    tl.to(band, { width: 0, duration: CLEAR_T * 0.85, ease: 'power2.inOut' }, 0.25);
    tl.to(band, { opacity: 0, duration: 0.35 }, CLEAR_T * 0.85 + 0.2);
    tl.call(() => {
      nightFront = false;
      feedEl.textContent = 'North Pier · 06:12';
    }, null, 0.8);
    gsap.to(tint, { v: 0, duration: 1.1, delay: 0.5 });
  }
}

pane.addEventListener('click', clearThrough);
