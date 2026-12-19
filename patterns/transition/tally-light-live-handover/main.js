/**
 * Tally-light live handover. In a master-control studio the programme monitor holds A on
 * air with its tally lamp burning red while B waits in preview. The take button dims the
 * studio, sweeps the programme monitor from A to B behind a bright wipe line, drops the
 * preview to standby bars and brings the working lights back — leaving B live. Pressing
 * the same button cues A back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIM_AT = 0.15; // seconds after the take when the room starts to dim
const DIM_RUN = 0.55; // seconds the dim takes to reach full
const CUE_AT = 0.35; // seconds when the preview drops to standby
const WIPE_AT = 0.6; // seconds when the programme wipe starts
const WIPE_RUN = 0.95; // seconds the wipe takes to cross the monitor
const BACK_AT = 1.6; // seconds when the working lights come back
const BACK_RUN = 0.3; // seconds the lights take to return
// ---------------------------------------------------------------------------------------------

const dim = document.querySelector('[data-dim]');
const progchip = document.querySelector('[data-progchip]');
const prevchip = document.querySelector('[data-prevchip]');
const takelabel = document.querySelector('[data-takelabel]');
const tcEl = document.querySelector('[data-tc]');

const fwd = gsap.timeline({ paused: true });
fwd
  .to(dim, { opacity: 1, duration: DIM_RUN, ease: 'power2.inOut' }, DIM_AT)
  .to('[data-lamp]', { scale: 1.3, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.inOut' }, DIM_AT)
  .to('[data-thumbb]', { opacity: 0, duration: 0.28, ease: 'power1.out' }, CUE_AT)
  .to('[data-standby]', { opacity: 1, duration: 0.38, ease: 'power1.out' }, CUE_AT + 0.12)
  .call(() => { prevchip.textContent = 'Standby'; }, null, CUE_AT + 0.4)
  .fromTo(
    '[data-pageb]',
    { clipPath: 'inset(0% 100% 0% 0%)' },
    { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_RUN, ease: 'none' },
    WIPE_AT,
  )
  .fromTo(
    '[data-divider]',
    { left: '0%', opacity: 1 },
    { left: '100%', duration: WIPE_RUN, ease: 'none', immediateRender: false },
    WIPE_AT,
  )
  .to('[data-divider]', { opacity: 0, duration: 0.12, ease: 'power1.out' }, WIPE_AT + WIPE_RUN)
  .call(() => { progchip.textContent = 'B'; }, null, WIPE_AT + WIPE_RUN * 0.5)
  .to(dim, { opacity: 0, duration: BACK_RUN, ease: 'power2.out' }, BACK_AT);

const rev = gsap.timeline({ paused: true });
rev
  .to(dim, { opacity: 1, duration: 0.42, ease: 'power2.inOut' }, 0)
  .to('[data-pageb]', { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.8, ease: 'power2.inOut' }, 0.1)
  .fromTo(
    '[data-divider]',
    { left: '0%', opacity: 1 },
    { left: '100%', duration: 0.8, ease: 'power2.inOut', immediateRender: false },
    0.1,
  )
  .to('[data-divider]', { opacity: 0, duration: 0.12 }, 0.92)
  .to('[data-standby]', { opacity: 0, duration: 0.3, ease: 'power1.in' }, 0.5)
  .to('[data-thumba]', { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0.7)
  .call(() => { prevchip.textContent = 'Cue A'; }, null, 0.95)
  .call(() => { progchip.textContent = 'A'; }, null, 0.92)
  .to(dim, { opacity: 0, duration: 0.38, ease: 'power2.out' }, 1.0);

let mode = 'a';
fwd.eventCallback('onComplete', () => {
  mode = 'b';
  takelabel.textContent = 'Cue A — back to A';
});
rev.eventCallback('onComplete', () => {
  mode = 'a';
  takelabel.textContent = 'Take — put B on air';
});

document.querySelector('[data-take]').addEventListener('click', () => {
  if (mode === 'a') {
    mode = 'moving';
    fwd.restart();
  } else if (mode === 'b') {
    mode = 'moving';
    rev.restart();
  }
});

function tickTC(nowMs) {
  const t = nowMs / 1000;
  const ff = Math.floor((t % 1) * 25);
  const ss = Math.floor(t) % 60;
  const mm = Math.floor(t / 60) % 60;
  const hh = Math.floor(t / 3600) % 24;
  const two = (v) => String(v).padStart(2, '0');
  tcEl.textContent = `${two(hh)}:${two(mm)}:${two(ss)}:${two(ff)}`;
}

requestAnimationFrame(function frame(now) {
  tickTC(now);
  requestAnimationFrame(frame);
});
