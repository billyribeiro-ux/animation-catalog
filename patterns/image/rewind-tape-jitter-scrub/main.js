/**
 * Tape rewind. Pressing REW runs the 48-frame sequence backwards fast with a decelerating
 * ease: the picture jitters horizontally, two bright tracking bands roll down the frame,
 * the lamp blinks, both tape reels spin, and the frame counter counts home to 000. After a
 * hold the deck re-threads itself back to frame 047 so the rewind can play again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48;
const REWIND_TIME = 2.3; // seconds for the tape to run home
const REWIND_EASE = (p) => 1 - (1 - p) ** 2; // fast start, gentle settle on the leader
const PLAY_FPS = 14;
const FF_FPS = 44;
const HOLD_AT_END = 1.35; // seconds at frame 000 before the deck re-threads
const BAND_ROLL_A = 540; // px/s the main tracking band rolls down
const BAND_ROLL_B = 380;
// ---------------------------------------------------------------------------------------------

const viewer = document.querySelector('[data-viewer]');
const counter = document.querySelector('[data-counter]');
const lamp = document.querySelector('[data-lamp]');
const status = document.querySelector('[data-status]');
const bands = [document.querySelector('[data-band-a]'), document.querySelector('[data-band-b]')];
const reels = [document.querySelector('[data-reel-a]'), document.querySelector('[data-reel-b]')];
const buttons = {
  rew: document.querySelector('[data-rew]'),
  play: document.querySelector('[data-play]'),
  ff: document.querySelector('[data-ff]'),
  stop: document.querySelector('[data-stop]'),
};

const frameURL = (index) => `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
const pad = (value) => String(value).padStart(3, '0');

for (let index = 0; index < FRAME_COUNT; index++) {
  const image = new Image();
  image.src = frameURL(index);
}

let frame = FRAME_COUNT - 1;
let mode = 'ready'; // ready | rew | play | ff | stopped
let modeStart = performance.now();
let modeFrom = frame;
let stoppedAt = 0;
let reelAngle = 0;
let reelSpeed = 0;
let last = performance.now();

function setFrame(next) {
  if (next === frame) return;
  frame = next;
  viewer.src = frameURL(frame);
  counter.textContent = pad(frame);
}

function start(nextMode) {
  if (mode === 'rew' && nextMode !== 'stop') return;
  mode = nextMode;
  modeStart = performance.now();
  modeFrom = frame;
  buttons.rew.classList.toggle('active', mode === 'rew');
  buttons.play.classList.toggle('active', mode === 'play');
  buttons.ff.classList.toggle('active', mode === 'ff');
  lamp.classList.toggle('on', mode === 'rew');
  status.textContent =
    mode === 'rew'
      ? 'Rewinding · tracking'
      : mode === 'play'
        ? 'Playing · 14 fps'
        : mode === 'ff'
          ? 'Fast forward'
          : 'Standby';
}

buttons.rew.addEventListener('click', () => start('rew'));
buttons.play.addEventListener('click', () => start('play'));
buttons.ff.addEventListener('click', () => start('ff'));
buttons.stop.addEventListener('click', () => {
  setFrame(FRAME_COUNT - 1);
  start('ready');
  status.textContent = 'Standby · frame 047';
});

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const elapsed = (now - modeStart) / 1000;
  const viewHeight = viewer.clientHeight || 450;

  let jitter = 0;
  let bandAlpha = 0;
  let reelTarget = 0;

  if (mode === 'rew') {
    const progress = Math.min(1, elapsed / REWIND_TIME);
    const eased = REWIND_EASE(progress);
    setFrame(Math.round(modeFrom * (1 - eased)));
    jitter = 1 - progress * 0.7;
    bandAlpha = 0.75;
    reelTarget = -10 * (1 - progress * 0.55);
    if (progress >= 1) {
      mode = 'stopped';
      stoppedAt = now;
      status.textContent = 'End of tape · frame 000';
      buttons.rew.classList.remove('active');
      lamp.classList.remove('on');
    }
  } else if (mode === 'play') {
    setFrame(Math.min(FRAME_COUNT - 1, Math.floor(modeFrom + elapsed * PLAY_FPS)));
    reelTarget = 3.4;
    if (frame >= FRAME_COUNT - 1) start('ready');
  } else if (mode === 'ff') {
    setFrame(Math.min(FRAME_COUNT - 1, Math.floor(modeFrom + elapsed * FF_FPS)));
    bandAlpha = 0.35;
    jitter = 0.25;
    reelTarget = 12;
    if (frame >= FRAME_COUNT - 1) start('ready');
  } else if (mode === 'stopped') {
    if (now - stoppedAt > HOLD_AT_END * 1000) {
      setFrame(FRAME_COUNT - 1);
      start('ready');
      status.textContent = 'Re-threaded · frame 047';
    }
  }

  // Reels ease toward the transport speed.
  reelSpeed += (reelTarget - reelSpeed) * Math.min(1, dt * 6);
  reelAngle += reelSpeed * dt;
  reels[0].style.transform = `rotate(${(reelAngle * 57.3).toFixed(2)}deg)`;
  reels[1].style.transform = `rotate(${(reelAngle * 44).toFixed(2)}deg)`;

  // Tape jitter shakes the picture while the bands roll down it.
  if (jitter > 0.02) {
    const jx = (Math.sin(now * 0.061) + Math.sin(now * 0.113)) * 4.5 * jitter;
    const jy = Math.sin(now * 0.083) * 2 * jitter;
    viewer.style.transform = `translate3d(${jx.toFixed(2)}px, ${jy.toFixed(2)}px, 0)`;
  } else {
    viewer.style.transform = 'translate3d(0, 0, 0)';
  }
  bands.forEach((band, index) => {
    const speed = index === 0 ? BAND_ROLL_A : BAND_ROLL_B;
    const offset = index === 0 ? 0 : viewHeight * 0.55;
    const y = ((now / 1000) * speed + offset) % (viewHeight + 90) - 90;
    band.style.transform = `translateY(${y.toFixed(1)}px)`;
    band.style.opacity = bandAlpha;
  });

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
