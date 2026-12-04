/**
 * Mute toggle for a music player. Muting sucks the three sound-wave arcs back into the
 * speaker (scale toward its mouth, outermost first), draws a crisp diagonal slash across the
 * icon, drains the volume bar while the readout rolls to zero, and springs in a small
 * "Muted" chip. Unmuting reverses the whole sequence.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_TIME = 0.38; // seconds for each wave arc to collapse
const WAVE_STAGGER = 0.1; // seconds between wave arcs
const SLASH_AT = 0.4; // when the diagonal slash starts drawing
const SLASH_TIME = 0.6; // seconds for the slash to draw
const DRAIN_AT = 0.1; // when the volume bar starts draining
const DRAIN_TIME = 0.9; // seconds for the volume bar to reach zero
const CHIP_AT = 0.95; // when the "Muted" chip springs in
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-mute]');
const chip = document.querySelector('[data-chip]');
const waves = btn.querySelectorAll('.wave');
const slash = btn.querySelector('.slash');
const volFill = document.querySelector('.vol-fill');
const volDot = document.querySelector('.vol-dot');
const volEl = document.querySelector('[data-vol]');

const vol = { value: 72 };
gsap.set(slash, { drawSVG: '0%' });
gsap.set(volFill, { scaleX: 0.72 });

const mute = gsap.timeline({ paused: true });
mute
  .to(waves, {
    scaleX: 0.05,
    opacity: 0,
    transformOrigin: 'left center',
    duration: WAVE_TIME,
    stagger: { each: WAVE_STAGGER, from: 'end' },
    ease: 'power2.in',
  }, 0)
  .to(slash, { drawSVG: '100%', duration: SLASH_TIME, ease: 'power3.inOut' }, SLASH_AT)
  .to(btn, {
    backgroundColor: 'rgba(255, 107, 94, 0.14)',
    borderColor: 'rgba(255, 107, 94, 0.45)',
    duration: 0.5,
    ease: 'power1.inOut',
  }, 0.3)
  .to(volFill, { scaleX: 0, duration: DRAIN_TIME, ease: 'power2.inOut' }, DRAIN_AT)
  .to(volDot, { left: '0%', duration: DRAIN_TIME, ease: 'power2.inOut' }, DRAIN_AT)
  // Silent playback dims the artwork, the title and the progress bar with the volume.
  .to('.art', { opacity: 0.45, duration: 0.65, ease: 'power1.inOut' }, DRAIN_AT)
  .to('.track h2', { color: '#565d69', duration: 0.65, ease: 'power1.inOut' }, DRAIN_AT)
  .to('.track p', { color: '#454b55', duration: 0.65, ease: 'power1.inOut' }, DRAIN_AT)
  .to('.p-fill', { backgroundColor: '#5c6370', duration: 0.65, ease: 'power1.inOut' }, DRAIN_AT)
  .to(
    vol,
    {
      value: 0,
      duration: DRAIN_TIME,
      ease: 'power2.inOut',
      onUpdate: () => {
        volEl.textContent = String(Math.round(vol.value));
      },
    },
    DRAIN_AT
  )
  .fromTo(chip, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(1.8)', immediateRender: false }, CHIP_AT);

btn.addEventListener('click', () => {
  const muted = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(muted));
  btn.setAttribute('aria-label', muted ? 'Unmute the audio' : 'Mute the audio');
  if (muted) mute.play();
  else mute.reverse();
});
