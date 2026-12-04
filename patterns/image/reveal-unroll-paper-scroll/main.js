/**
 * Paper scroll unroll. The print is covered by a blank paper backing; scroll rolls the
 * sheet down its own height, so the photograph is revealed from the top edge downward. A
 * rolled paper lip rides the reveal line with a highlight gradient and casts a soft shadow
 * on the un-printed sheet below, and the whole press sways slightly under the pull. The
 * reveal is driven by one progress value, so the lip, the backing and the readout all move
 * together.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the unroll lags behind the scroll
const ROLL_START = 0.04; // where the roll begins on the timeline
const ROLL_DURATION = 0.84; // share of the timeline the unroll takes
const CURL_HIDE = 0.965; // progress at which the lip lifts away
const SWAY = 0.6; // degrees the press sways under the pull
// ---------------------------------------------------------------------------------------------

const press = document.querySelector('[data-press]');
const backing = document.querySelector('[data-backing]');
const curl = document.querySelector('[data-curl]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const roll = { p: 0 };
const apply = () => {
  const p = roll.p;
  backing.style.clipPath = `inset(${(p * 100).toFixed(2)}% 0% 0% 0%)`;
  curl.style.transform = `translateY(${(p * press.clientHeight).toFixed(1)}px)`;
  curl.style.opacity = p >= CURL_HIDE ? '0' : '1';
};

apply();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .fromTo(roll, { p: 0 }, { p: 1, duration: ROLL_DURATION, ease: 'power1.inOut', onUpdate: apply }, ROLL_START)
  .to(press, { rotation: SWAY, duration: 0.3, ease: 'sine.inOut' }, 0.08)
  .to(press, { rotation: -SWAY * 0.8, duration: 0.35, ease: 'sine.inOut' }, 0.38)
  .to(press, { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, 0.73);

window.addEventListener('resize', apply);
