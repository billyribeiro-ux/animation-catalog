/**
 * Acrostic spine letters. One scrubbed ScrollTrigger reads progress across the stanzas; each
 * stanza fades and rises over its own segment of that progress, its spine letter lights when
 * the stanza is half-shown, the rail fills downward, and once the last stanza lands the whole
 * word glows as complete. Everything is a pure function of progress, so scrubbing back and
 * forth is lossless.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL_SPAN = 0.16; // share of the scroll each stanza takes to arrive
const LIT_AT = 0.55; // stanza reveal progress at which its spine letter lights
const DONE_AT = 0.985; // overall progress at which the word counts as complete
// ---------------------------------------------------------------------------------------------

const spine = document.querySelector('[data-spine]');
const railfill = document.querySelector('[data-railfill]');
const stanzas = gsap.utils.toArray('[data-stanza]');
const letters = spine.querySelectorAll('b');
const n = stanzas.length;

const easeOut = (t) => 1 - (1 - t) * (1 - t);

function render(p) {
  stanzas.forEach((stanza, i) => {
    const local = Math.min(1, Math.max(0, (p - i / n) / REVEAL_SPAN));
    const e = easeOut(local);
    stanza.style.opacity = e.toFixed(3);
    stanza.style.transform = `translateY(${((1 - e) * 46).toFixed(1)}px)`;
    letters[i].classList.toggle('lit', local > LIT_AT);
  });
  railfill.style.transform = `scaleY(${Math.min(1, p / DONE_AT).toFixed(4)})`;
  spine.classList.toggle('done', p >= DONE_AT);
}

ScrollTrigger.create({
  trigger: '[data-story]',
  start: 'top 75%',
  end: 'bottom 92%',
  onUpdate(self) {
    render(self.progress);
  },
});

render(0);
