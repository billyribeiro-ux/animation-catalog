/**
 * Speaker mute/unmute: clicking the audio button collapses the radiating sound-wave arcs
 * sequentially into the speaker cone, draws the mute cross, and drops the channel level
 * meters to zero.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for the mute/unmute transition
const BAR_LEVELS = [0.42, 0.78, 0.94, 0.65, 0.86, 0.52]; // resting meter heights when active
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-mute-btn]');
const cone = document.querySelector('[data-cone]');
const waves = [...document.querySelectorAll('[data-wave]')];
const crosses = [...document.querySelectorAll('[data-cross]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const readout = document.querySelector('[data-readout]');
const title = document.querySelector('[data-title]');
const sub = document.querySelector('[data-sub]');

const crossLen = Math.hypot(10, 10);
crosses.forEach((line) => {
  line.setAttribute('stroke-dasharray', String(crossLen));
  line.setAttribute('stroke-dashoffset', String(crossLen));
});

gsap.set(cone, { transformOrigin: '16px 24px', x: 0 });
gsap.set(waves, { transformOrigin: '26px 24px', scale: 1, opacity: 1 });
bars.forEach((bar, i) => gsap.set(bar, { scaleY: BAR_LEVELS[i] }));

let muted = false;
let activeTl = null;

function toggleMute() {
  if (activeTl) activeTl.kill();
  muted = !muted;
  readout.dataset.muted = String(muted);

  const crossState = { a: muted ? crossLen : 0, b: muted ? crossLen : 0 };
  activeTl = gsap.timeline();

  if (muted) {
    readout.textContent = 'MUTED · 0.0 dB';
    title.textContent = 'Master Output Muted';
    sub.textContent = 'Reference bus silenced. Click the speaker again to restore monitoring.';

    activeTl
      .to(
        [...waves].reverse(),
        { scale: 0.4, opacity: 0, duration: DURATION * 0.42, stagger: 0.1, ease: 'power2.in' },
        0,
      )
      .to(cone, { x: -3, duration: DURATION * 0.18, ease: 'power2.out' }, DURATION * 0.15)
      .to(cone, { x: 0, duration: DURATION * 0.35, ease: 'elastic.out(1, 0.5)' }, DURATION * 0.33)
      .to(
        crossState,
        {
          a: 0,
          duration: DURATION * 0.35,
          ease: 'power2.out',
          onUpdate() {
            crosses[0].setAttribute('stroke-dashoffset', String(crossState.a));
          },
        },
        DURATION * 0.45,
      )
      .to(
        crossState,
        {
          b: 0,
          duration: DURATION * 0.35,
          ease: 'power2.out',
          onUpdate() {
            crosses[1].setAttribute('stroke-dashoffset', String(crossState.b));
          },
        },
        DURATION * 0.62,
      )
      .to(bars, { scaleY: 0.08, backgroundColor: '#524940', duration: DURATION * 0.7, stagger: 0.04, ease: 'power3.out' }, 0.08)
      .to(
        btn,
        {
          color: '#ef4444',
          borderColor: 'rgba(239, 68, 68, 0.38)',
          backgroundColor: '#2b1a1a',
          duration: DURATION * 0.65,
          ease: 'power2.inOut',
        },
        0.1,
      );
  } else {
    readout.textContent = '-6.2 dB · LIVE';
    title.textContent = 'Master Output Active';
    sub.textContent = '48 kHz · 24-bit reference bus. Click the speaker to mute monitoring.';

    activeTl
      .to(
        crossState,
        {
          a: crossLen,
          b: crossLen,
          duration: DURATION * 0.35,
          ease: 'power2.in',
          onUpdate() {
            crosses[0].setAttribute('stroke-dashoffset', String(crossState.a));
            crosses[1].setAttribute('stroke-dashoffset', String(crossState.b));
          },
        },
        0,
      )
      .to(waves, { scale: 1, opacity: 1, duration: DURATION * 0.52, stagger: 0.12, ease: 'back.out(1.8)' }, DURATION * 0.3)
      .to(
        bars,
        {
          scaleY: (i) => BAR_LEVELS[i],
          backgroundColor: '#f59e0b',
          duration: DURATION * 0.65,
          stagger: 0.05,
          ease: 'back.out(1.4)',
        },
        DURATION * 0.25,
      )
      .to(
        btn,
        {
          color: '#f59e0b',
          borderColor: 'rgba(245, 158, 11, 0.3)',
          backgroundColor: '#27221d',
          duration: DURATION * 0.65,
          ease: 'power2.inOut',
        },
        0.1,
      );
  }
}

btn.addEventListener('click', toggleMute);
