/**
 * Italic switch: every marked word is a clip window holding two faces — the roman grotesk on
 * top, the italic serif alternate below. Hovering rolls the stack half a window (exactly one
 * face) to bring the italic into view, tweens the window to the italic face's width so the
 * surrounding line re-spaces itself, and draws an underline that keeps drawing while the
 * pointer stays. Leaving rolls everything back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = 0.5; // seconds for the roll and the width change
const ROLL = -50; // yPercent of the two-face stack that shows the italic face
const UNDERLINE = 1.6; // seconds the underline keeps drawing while hovered
const RETRACT = 0.25; // seconds for the underline to disappear on leave
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-sw]').forEach((sw) => {
    const rollEl = sw.querySelector('[data-roll]');
    const roman = sw.querySelector('[data-roman]');
    const ital = sw.querySelector('[data-ital]');
    const underline = sw.querySelector('[data-underline]');

    let hovered = false;
    let wRoman = 0;
    let wItal = 0;
    const measure = () => {
      wRoman = roman.getBoundingClientRect().width;
      wItal = ital.getBoundingClientRect().width;
      gsap.set(sw, { width: hovered ? wItal : wRoman });
    };
    measure();
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 150);
    });

    sw.addEventListener('mouseenter', () => {
      hovered = true;
      gsap.to(rollEl, { yPercent: ROLL, duration: SWAP, ease: 'power3.inOut', overwrite: true });
      gsap.to(sw, { width: wItal, duration: SWAP, ease: 'power3.inOut', overwrite: true });
      gsap.to(underline, { scaleX: 1, duration: UNDERLINE, ease: 'none', overwrite: true });
    });
    sw.addEventListener('mouseleave', () => {
      hovered = false;
      gsap.to(rollEl, { yPercent: 0, duration: SWAP, ease: 'power3.inOut', overwrite: true });
      gsap.to(sw, { width: wRoman, duration: SWAP, ease: 'power3.inOut', overwrite: true });
      gsap.to(underline, { scaleX: 0, duration: RETRACT, ease: 'power2.in', overwrite: true });
    });
  });
});
