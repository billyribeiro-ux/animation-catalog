/**
 * Press-and-hold voice note button.
 *
 * Holding the mic starts a recording: an SVG ring fills around the button over the full
 * hold, level bars pulse in a live panel and a tenth-second timer runs. Releasing early
 * drains the ring and cancels; completing the hold pops the button and confirms the send.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_FILL = 2.1; // seconds a full hold takes to fill the ring
const BAR_COUNT = 9; // level bars in the live panel
const PULSE_SPEED = 8.5; // speed of the bar oscillation
const PULSE_SPREAD = 1.35; // phase spacing between neighbouring bars
const CANCEL_TIME = 0.45; // seconds the ring takes to drain on an early release
const RING_LIVE = '#ff5361';
const RING_DONE = '#5eea7a';
// ---------------------------------------------------------------------------------------------

const mic = document.querySelector('[data-mic]');
const ring = document.querySelector('[data-ring]');
const wave = document.querySelector('[data-wave]');
const barsBox = document.querySelector('[data-bars]');
const timerEl = document.querySelector('[data-timer]');
const hintEl = document.querySelector('[data-hint]');

const CIRC = 2 * Math.PI * 36;
ring.style.strokeDasharray = String(CIRC);
ring.style.strokeDashoffset = String(CIRC);

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('i');
  barsBox.appendChild(bar);
  bars.push(bar);
}

gsap.set(wave, { y: 10 });

const hold = { t: 0 };
let fillTween = null;
let fadeTween = null;

const format = (seconds) => {
  const whole = Math.floor(seconds);
  const tenth = Math.floor((seconds - whole) * 10);
  return '0:' + String(whole).padStart(2, '0') + '.' + tenth;
};

const renderHold = () => {
  ring.style.strokeDashoffset = String(CIRC * (1 - hold.t));
  timerEl.textContent = format(hold.t * RING_FILL);
  const now = performance.now() / 1000;
  const energy = 0.3 + 0.7 * hold.t;
  bars.forEach((bar, i) => {
    const wobble =
      0.5 +
      0.5 * Math.sin(now * PULSE_SPEED + i * PULSE_SPREAD + Math.sin(now * PULSE_SPEED * 0.37 + i * 2.1) * 1.1);
    bar.style.transform = 'scaleY(' + (0.12 + 0.88 * wobble * energy).toFixed(3) + ')';
  });
};

const resetAfterFade = () => {
  hold.t = 0;
  ring.style.strokeDashoffset = String(CIRC);
  ring.style.stroke = RING_LIVE;
  timerEl.textContent = '0:00.0';
  bars.forEach((bar) => {
    bar.style.transform = 'scaleY(0.15)';
  });
  hintEl.textContent = 'Recording — release to send';
};

const scheduleFade = (delay) => {
  if (fadeTween) fadeTween.kill();
  fadeTween = gsap.to(wave, { autoAlpha: 0, y: 8, duration: 0.4, delay, ease: 'power2.in', onComplete: resetAfterFade });
};

const confirmSend = () => {
  ring.style.stroke = RING_DONE;
  hintEl.textContent = 'Voice note sent';
  gsap.fromTo(mic, { scale: 1 }, { scale: 1.15, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 });
  scheduleFade(1.2);
};

const cancelHold = () => {
  hintEl.textContent = 'Canceled';
  gsap.fromTo(mic, { scale: 0.92 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  gsap.to(hold, { t: 0, duration: CANCEL_TIME, ease: 'power2.out', onUpdate: renderHold });
  scheduleFade(0.55);
};

const endHold = () => {
  if (!mic.classList.contains('is-holding')) return;
  mic.classList.remove('is-holding');
  if (fillTween) fillTween.kill();
  if (hold.t >= 1) confirmSend();
  else cancelHold();
};

mic.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  try {
    mic.setPointerCapture(event.pointerId);
  } catch {}
  if (fadeTween) fadeTween.kill();
  mic.classList.add('is-holding');
  ring.style.stroke = RING_LIVE;
  gsap.to(wave, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  fillTween = gsap.to(hold, { t: 1, duration: RING_FILL, ease: 'none', onUpdate: renderHold });
});
mic.addEventListener('pointerup', endHold);
mic.addEventListener('pointercancel', endHold);
mic.addEventListener('lostpointercapture', endHold);
