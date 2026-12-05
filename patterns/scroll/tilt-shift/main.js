/**
 * Tilt-shift: two copies of the same photograph are stacked. The top one is blurred and masked
 * so that only a feathered band around --band lets the sharp copy show through. Scroll moves the
 * band from the sky to the foreground; the focus line, readout and dot track the same value.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the focus band lags behind the scroll
const BAND_START = 10; // centre of the sharp band at the top of the track, in % of the frame height
const BAND_END = 68; // centre of the sharp band at the end of the track, clear of the caption
const FEATHER = 13; // % of the frame height over which sharp fades into blur on each side
const BLUR = 40; // blur radius of the soft copy, in px
const SATURATE = 1.3; // saturation boost, the look of a tilt-shift photo
const DEFOCUS_SATURATE = 0.62; // how washed out the defocus sits over an already-soft scene
const DEFOCUS_HAZE = 1.12; // brightness lift of the defocus, the haze a lens adds out of focus
const GRAIN = 0.5; // strength of the film grain that lives only inside the sharp band
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sharp = document.querySelector('.photo img');
const soft = document.querySelector('.soft img');
const grain = document.querySelector('.grain');
const readout = document.querySelector('[data-readout]');
const dot = document.querySelector('[data-dot]');

stage.style.setProperty('--feather', `${FEATHER}%`);
const grade = `saturate(${SATURATE}) contrast(1.04)`;
sharp.style.filter = grade;
soft.style.filter = `blur(${BLUR}px) saturate(${DEFOCUS_SATURATE}) brightness(${DEFOCUS_HAZE}) ${grade}`;
grain.style.opacity = String(GRAIN);

// Progress lives on a plain object so the timeline can scrub it like any other value.
const focus = { at: BAND_START };

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: apply,
});

timeline.to(focus, { at: BAND_END }, 0);

// Reading the band off the timeline keeps it in step with the scrub's smoothing.
function apply() {
  const at = focus.at;
  stage.style.setProperty('--band', `${at.toFixed(2)}%`);
  readout.textContent = String(Math.round(at)).padStart(3, '0');
  dot.style.left = `${(((at - BAND_START) / (BAND_END - BAND_START)) * 100).toFixed(1)}%`;
}
