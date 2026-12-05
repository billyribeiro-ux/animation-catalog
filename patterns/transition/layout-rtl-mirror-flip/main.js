/**
 * RTL mirror flip. Clicking the locale switch flips the whole publication sheet to
 * right-to-left: the `dir` attribute re-tiles every flex row and logical property at once,
 * and a GSAP Flip tween glides each block from its old position to its mirrored one, so
 * the masthead, feature, sidebar and list all cross the page together.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 2.05; // seconds the mirror glide takes
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const locale = document.querySelector('[data-locale]');
const targets = document.querySelectorAll('[data-mirror]');
const mark = document.querySelector('.brand i');

let rtl = false;
let flipTween = null;
let markTween = null;

const toggleLocale = () => {
  rtl = !rtl;
  const state = Flip.getState(targets);
  sheet.setAttribute('dir', rtl ? 'rtl' : 'ltr');
  sheet.classList.toggle('rtl', rtl);
  if (flipTween) flipTween.kill();
  if (markTween) markTween.kill();
  flipTween = Flip.from(state, { duration: GLIDE, ease: EASE });
  markTween = gsap.to(mark, { rotate: rtl ? 225 : 45, duration: GLIDE, ease: EASE });
};

locale.addEventListener('click', toggleLocale);
