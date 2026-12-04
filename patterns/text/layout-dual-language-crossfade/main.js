/**
 * Dual language crossfade. Two headline lines — English and French — share one grid cell,
 * one typeface, one size and one bottom edge, so their baselines match exactly. Each swap
 * masks the outgoing line up and out while the incoming line rises in, with a partial
 * fade so it reads as a crossfade, not a slide. A slow variable-weight breathe keeps the
 * resting line alive between swaps.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = 0.5; // seconds the outgoing line takes to leave
const HOLD = 0.62; // seconds the active language rests
const BREATHE_LO = 620; // resting variable-font weight of the headline
const BREATHE_HI = 700; // peak weight of the slow headline breathe
// ---------------------------------------------------------------------------------------------

const en = document.querySelector('[data-en]');
const fr = document.querySelector('[data-fr]');
const subEn = document.querySelector('[data-sub-en]');
const subFr = document.querySelector('[data-sub-fr]');
const ind = document.querySelector('[data-ind]');
const tabEn = document.querySelector('[data-tab="en"]');
const tabFr = document.querySelector('[data-tab="fr"]');

// Resting states before anything moves.
gsap.set(fr, { yPercent: 118, autoAlpha: 0 });
gsap.set(subFr, { autoAlpha: 0, y: 10 });

// A quiet breathe on the shared baseline so a resting headline is never frozen.
gsap.to([en, fr], {
  fontWeight: BREATHE_HI,
  duration: 0.85,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

function setLang(lang) {
  ind.style.transform = 'translateX(' + (lang === 'fr' ? '100%' : '0%') + ')';
  tabEn.classList.toggle('on', lang === 'en');
  tabFr.classList.toggle('on', lang === 'fr');
  const outSub = lang === 'fr' ? subEn : subFr;
  const inSub = lang === 'fr' ? subFr : subEn;
  gsap.to(outSub, { autoAlpha: 0, y: -8, duration: 0.24, ease: 'power2.in' });
  gsap.fromTo(
    inSub,
    { autoAlpha: 0, y: 10 },
    { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out', delay: 0.16 }
  );
}

const PHASE = OUT + HOLD;
const tl = gsap.timeline({ repeat: -1, repeatDelay: HOLD });

function swap(hide, show, at, lang) {
  tl.set(show, { yPercent: 118 }, at);
  tl.to(hide, { yPercent: -118, duration: OUT, ease: 'power2.in' }, at);
  tl.to(hide, { autoAlpha: 0.3, duration: OUT * 0.45, ease: 'power1.in' }, at);
  tl.set(show, { autoAlpha: 1 }, at + 0.08);
  tl.to(show, { yPercent: 0, duration: OUT + 0.08, ease: 'power3.out' }, at + 0.08);
  tl.call(setLang, [lang], at + 0.22);
}

swap(en, fr, 0, 'fr');
swap(fr, en, PHASE, 'en');
