/**
 * Blur luminance crossfade transition.
 *
 * The outgoing editorial view swells in blur, brightness and scale through a warm optical bloom
 * veil while the incoming view sharpens cleanly from luminous defocus into crisp framing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.9; // total crossfade seconds
const MAX_BLUR = 20; // peak Gaussian blur in px during bloom
const PEAK_BRIGHTNESS = 2.2; // CSS brightness multiplier at exposure peak
const BLOOM_ALPHA = 0.82; // peak opacity of the warm radial bloom veil
const SCALE_DRIFT = 0.06; // gentle zoom push on exit / pull on entry
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const bloom = document.querySelector('[data-bloom]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const counterEl = document.querySelector('[data-counter]');

let active = 0;
let busy = false;

function crossfade() {
  if (busy) return;
  busy = true;

  const from = scenes[active];
  const next = 1 - active;
  const to = scenes[next];

  const outState = { blur: 0, bright: 1, scale: 1 };
  const inState = { blur: MAX_BLUR * 0.85, bright: PEAK_BRIGHTNESS * 0.9, scale: 1 - SCALE_DRIFT };

  gsap.set(from, { zIndex: 2, autoAlpha: 1 });
  gsap.set(to, {
    zIndex: 3,
    autoAlpha: 0,
    scale: inState.scale,
    filter: `blur(${inState.blur}px) brightness(${inState.bright})`,
  });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(from, { autoAlpha: 0, zIndex: 1, filter: 'none', scale: 1 });
      gsap.set(to, { zIndex: 2, filter: 'none', scale: 1 });
      active = next;
      document.body.classList.toggle('is-dusk', next === 1);
      counterEl.textContent = next === 1 ? 'Essay 02 / 02 · Afterglow' : 'Essay 01 / 02 · Sunlit';
      labelEl.textContent = next === 1 ? 'Crossfade to Sunlit' : 'Crossfade to Afterglow';
      busy = false;
    },
  });

  // Outgoing scene blooms softly in luminance and blur while fading out.
  tl.to(
    outState,
    {
      blur: MAX_BLUR,
      bright: PEAK_BRIGHTNESS,
      scale: 1 + SCALE_DRIFT,
      duration: DURATION * 0.62,
      ease: 'power2.inOut',
      onUpdate() {
        from.style.filter = `blur(${outState.blur.toFixed(2)}px) brightness(${outState.bright.toFixed(2)})`;
        from.style.transform = `scale(${outState.scale.toFixed(4)})`;
      },
    },
    0
  );
  tl.to(from, { autoAlpha: 0, duration: DURATION * 0.52, ease: 'power1.inOut' }, DURATION * 0.22);

  // Warm radial bloom veil swells around the midpoint of the crossfade.
  tl.to(bloom, { opacity: BLOOM_ALPHA, duration: DURATION * 0.48, ease: 'sine.inOut' }, 0)
    .to(bloom, { opacity: 0, duration: DURATION * 0.52, ease: 'power2.out' }, DURATION * 0.48);

  // Incoming scene emerges from luminous blur into crisp focus.
  tl.to(to, { autoAlpha: 1, duration: DURATION * 0.56, ease: 'power2.out' }, DURATION * 0.34);
  tl.to(
    inState,
    {
      blur: 0,
      bright: 1,
      scale: 1,
      duration: DURATION * 0.64,
      ease: 'power3.out',
      onUpdate() {
        to.style.filter = `blur(${inState.blur.toFixed(2)}px) brightness(${inState.bright.toFixed(2)})`;
        to.style.transform = `scale(${inState.scale.toFixed(4)})`;
      },
    },
    DURATION * 0.36
  );
}

trigger.addEventListener('click', crossfade);
