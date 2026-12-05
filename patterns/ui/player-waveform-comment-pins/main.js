/**
 * Waveform comment pins. Comment avatars pop onto the waveform at their timestamps while a
 * playhead drifts across the drawn bars. Moving the pointer along the wave raises the pin
 * nearest to it and lifts that commenter's note in a bubble above the track; moving on hands
 * the raise to the next pin. Clicking a pin (or a chapter chip) seeks the playhead.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 170; // bars drawn across the waveform
const NEAR_PX = 120; // how close the pointer must be to raise a pin
const PLAYHEAD_SPEED = 26; // px per second the playhead drifts
const TOTAL = 2880; // seconds of fake episode; 48:00
// ---------------------------------------------------------------------------------------------

const COMMENTS = [
  { at: 0.1, who: 'Devin A.', initials: 'D', color: '#7aa7ff', time: '04:48', text: 'The field-recording cold open still gives me chills.' },
  { at: 0.3, who: 'Mara K.', initials: 'M', color: '#ffb35c', time: '14:24', text: 'This transition into the marsh tapes is unreal.' },
  { at: 0.52, who: 'Jonas P.', initials: 'J', color: '#7ee0a3', time: '24:57', text: 'Played this stretch on repeat through the whole ferry crossing.' },
  { at: 0.72, who: 'Sana R.', initials: 'S', color: '#f28cb4', time: '34:34', text: 'The interview answers sneak up on you right here.' },
  { at: 0.9, who: 'Theo V.', initials: 'T', color: '#9d8cff', time: '43:12', text: 'Final mix note: leave the rain in. Perfect ending.' },
];

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-wave]');
const ctx = canvas.getContext('2d');
const head = document.querySelector('[data-head]');
const headTime = document.querySelector('[data-head-time]');
const playBtn = document.querySelector('[data-play]');
const timeEl = document.querySelector('[data-time]');
const chips = [...document.querySelectorAll('.chip')];

const rnd = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let W = 1;
let H = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

// Precompute the bar profile: seeded noise smoothed by two sine layers.
const heights = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const envelope = Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
  const h =
    0.3 * rnd(i) + 0.24 * Math.sin(i * 0.22 + 1.3) + 0.16 * Math.sin(i * 0.53 + 0.4) + 0.3 * envelope;
  heights.push(Math.max(0.1, Math.min(1, h)));
}

// Build pins and their bubbles.
const pins = COMMENTS.map((c, i) => {
  const pin = document.createElement('button');
  pin.className = 'pin';
  pin.style.left = `${(c.at * 100).toFixed(2)}%`;
  pin.setAttribute('aria-label', `Comment by ${c.who} at ${c.time}`);
  const dot = document.createElement('span');
  dot.className = 'pin-dot';
  dot.style.setProperty('--c', c.color);
  dot.style.animationDelay = `${(i * 0.42).toFixed(2)}s`;
  dot.textContent = c.initials;
  pin.append(dot);
  pin.addEventListener('click', () => {
    state.headPx = c.at * W;
  });
  stage.append(pin);

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.style.setProperty('--c', c.color);
  bubble.style.setProperty('--tip', '50%');
  bubble.innerHTML = `<b>${c.who} · ${c.time}</b><p>${c.text}</p>`;
  gsap.set(bubble, { autoAlpha: 0, y: 10 });
  stage.append(bubble);
  return { c, el: pin, bubble };
});

function placeBubbles() {
  pins.forEach((p) => {
    const x = p.c.at * W;
    const left = Math.max(128, Math.min(W - 128, x));
    p.bubble.style.left = `${left.toFixed(1)}px`;
    p.bubble.style.setProperty('--tip', `${(x - left + 118).toFixed(0)}px`);
  });
}
placeBubbles();
new ResizeObserver(placeBubbles).observe(stage);

let active = null;
function setActive(next) {
  if (next === active) return;
  if (active) {
    gsap.to(active.el, { y: 0, scale: 1, duration: 0.35, ease: 'power2.out' });
    gsap.to(active.bubble, { autoAlpha: 0, y: 8, duration: 0.22, ease: 'power2.in' });
  }
  active = next;
  if (active) {
    gsap.to(active.el, { y: -16, scale: 1.16, duration: 0.45, ease: 'back.out(2)' });
    gsap.fromTo(active.bubble, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power3.out' });
  }
}

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const px = e.clientX - r.left;
  let best = null;
  let bestDist = NEAR_PX;
  for (const p of pins) {
    const d = Math.abs(p.c.at * W - px);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  setActive(best);
});
stage.addEventListener('pointerleave', () => setActive(null));

// Pins pop in on load.
gsap.from(
  pins.map((p) => p.el),
  { scale: 0.3, autoAlpha: 0, y: 16, duration: 0.5, ease: 'back.out(1.8)', stagger: 0.1, delay: 0.15 }
);

chips.forEach((chip, i) => {
  chip.addEventListener('click', () => {
    state.headPx = ((i + 0.5) / chips.length) * W;
  });
});

const state = { headPx: 0, playing: true, lastSec: -1, head: 0 };
state.headPx = 0.22 * W;

function draw() {
  ctx.clearRect(0, 0, W, H);
  const midY = H * 0.52;
  const slot = W / BAR_COUNT;
  const barW = Math.max(2, slot * 0.55);
  ctx.fillStyle = '#2a3140';
  for (let i = 0; i < BAR_COUNT; i++) {
    const x = i * slot + (slot - barW) / 2;
    if (x < state.headPx) continue;
    const barH = heights[i] * H * 0.34;
    ctx.fillRect(x, midY - barH, barW, barH * 2);
  }
  ctx.fillStyle = '#ffb35c';
  for (let i = 0; i < BAR_COUNT; i++) {
    const x = i * slot + (slot - barW) / 2;
    if (x >= state.headPx) break;
    const barH = heights[i] * H * 0.34;
    ctx.fillRect(x, midY - barH, barW, barH * 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(0, midY - 0.5, W, 1);
}

function frame(now) {
  const last = state.last || now;
  const dt = Math.min(0.25, (now - last) / 1000);
  state.last = now;
  if (state.playing) {
    state.headPx += PLAYHEAD_SPEED * dt;
    if (state.headPx > W) state.headPx -= W;
  }
  head.style.transform = `translateX(${state.headPx.toFixed(1)}px)`;
  const sec = Math.floor((state.headPx / W) * TOTAL);
  if (sec !== state.lastSec) {
    state.lastSec = sec;
    const label = fmt(sec);
    headTime.textContent = label;
    timeEl.textContent = `${label} / ${fmt(TOTAL)}`;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

playBtn.addEventListener('click', () => {
  state.playing = !state.playing;
  playBtn.classList.toggle('is-paused', !state.playing);
});
