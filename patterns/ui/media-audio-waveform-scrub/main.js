/**
 * Audio waveform scrub. The waveform is a row of vertical bars; pressing and dragging along
 * it scrubs playback — bars to the left of the playhead light up amber, a timestamp bubble
 * rides the playhead, and on release the track keeps playing from wherever the scrub landed.
 * Without a press the track plays on its own and the playhead crawls forward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 72;        // vertical bars in the waveform
const DURATION = 222;        // track length in seconds (3:42)
const START_AT = 0.31;       // playback position when the page opens, 0..1
const SCRUB_SMOOTH = 0.28;   // how quickly the playhead chases the pointer while scrubbing
const BUBBLE_HOLD = 0.6;     // seconds the timestamp bubble lingers after release
// ---------------------------------------------------------------------------------------------

const wave = document.querySelector('[data-wave]');
const cursor = document.querySelector('[data-cursor]');
const bubble = document.querySelector('[data-bubble]');
const currentLabel = document.querySelector('[data-current]');
const playButton = document.querySelector('[data-play]');
const iconPlay = document.querySelector('[data-icon-play]');
const iconPause = document.querySelector('[data-icon-pause]');

// A deterministic but organic-looking peak profile.
let seed = 9;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const peaks = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const swell = 0.5 + 0.5 * Math.sin(i / 7.3) * Math.sin(i / 2.17 + 1.3);
  peaks.push(Math.min(1, 0.2 + 0.95 * Math.abs(swell) * (0.55 + 0.45 * rand())));
}
const bars = peaks.map((peak) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.height = Math.round(10 + peak * 90) + '%';
  wave.appendChild(bar);
  return bar;
});

const format = (seconds) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
let progress = START_AT;
let litCount = -1;
let playing = true;
let scrubbing = false;
let scrubTarget = progress;
let last = performance.now();

function setProgress(value) {
  progress = ((value % 1) + 1) % 1;
  const x = progress * wave.clientWidth;
  cursor.style.transform = 'translateX(' + x + 'px)';
  bubble.style.left = x + 'px';
  bubble.textContent = format(progress * DURATION);
  const lit = Math.round(progress * BAR_COUNT);
  if (lit !== litCount) {
    const from = Math.min(lit, litCount < 0 ? 0 : litCount);
    const to = Math.max(lit, litCount < 0 ? 0 : litCount);
    for (let i = from; i < to; i++) bars[i].classList.toggle('on', i < lit);
    litCount = lit;
  }
  const text = format(progress * DURATION);
  if (currentLabel.textContent !== text) currentLabel.textContent = text;
}

function showBubble() {
  gsap.killTweensOf(bubble);
  gsap.to(bubble, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' });
}

function hideBubble() {
  gsap.to(bubble, { autoAlpha: 0, y: -6, duration: 0.3, ease: 'power2.in', delay: BUBBLE_HOLD });
}

function wavePosition(event) {
  const r = wave.getBoundingClientRect();
  return Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
}

wave.addEventListener('pointerdown', (event) => {
  scrubbing = true;
  scrubTarget = wavePosition(event);
  wave.setPointerCapture(event.pointerId);
  showBubble();
});
wave.addEventListener('pointermove', (event) => {
  if (scrubbing) scrubTarget = wavePosition(event);
});
function endScrub() {
  if (!scrubbing) return;
  scrubbing = false;
  setIcon(true);
  hideBubble();
}
wave.addEventListener('pointerup', endScrub);
wave.addEventListener('pointercancel', endScrub);

function setIcon(isPlaying) {
  iconPlay.style.display = isPlaying ? 'none' : 'block';
  iconPause.style.display = isPlaying ? 'block' : 'none';
  playButton.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
}

playButton.addEventListener('click', () => {
  playing = !playing;
  setIcon(playing);
});

setIcon(true);
setProgress(progress);
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (scrubbing) {
    setProgress(progress + (scrubTarget - progress) * SCRUB_SMOOTH);
  } else if (playing) {
    setProgress(progress + dt / DURATION);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
