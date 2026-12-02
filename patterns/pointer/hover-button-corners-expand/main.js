/**
 * Hover button corners expand.
 *
 * Four architectural corner brackets expand outward and lengthen on hover, framing the button
 * like a viewfinder reticle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.05; // seconds for the corner brackets to expand
const EXPAND_OFFSET = 14; // px each corner shifts outward along x and y
const EXPAND_SIZE = 34; // px width and height of each bracket when expanded
const REST_SIZE = 18; // px width and height of each bracket at rest
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-corners-btn]');
const tl = document.querySelector('[data-corner="tl"]');
const tr = document.querySelector('[data-corner="tr"]');
const bl = document.querySelector('[data-corner="bl"]');
const br = document.querySelector('[data-corner="br"]');
const allCorners = [tl, tr, bl, br];

const expandTl = gsap.timeline({ paused: true });
expandTl
  .to(tl, { x: -EXPAND_OFFSET, y: -EXPAND_OFFSET, duration: EXPAND_DURATION, ease: EASE }, 0)
  .to(tr, { x: EXPAND_OFFSET, y: -EXPAND_OFFSET, duration: EXPAND_DURATION, ease: EASE }, 0)
  .to(bl, { x: -EXPAND_OFFSET, y: EXPAND_OFFSET, duration: EXPAND_DURATION, ease: EASE }, 0)
  .to(br, { x: EXPAND_OFFSET, y: EXPAND_OFFSET, duration: EXPAND_DURATION, ease: EASE }, 0)
  .to(allCorners, { width: EXPAND_SIZE, height: EXPAND_SIZE, duration: EXPAND_DURATION, ease: EASE }, 0)
  .to(button, { color: '#2454ff', borderColor: 'rgba(36, 84, 255, 0.28)', duration: EXPAND_DURATION * 0.7, ease: 'power2.out' }, 0);

button.addEventListener('pointerenter', () => expandTl.play());
button.addEventListener('pointerleave', () => expandTl.reverse());
button.addEventListener('focus', () => expandTl.play());
button.addEventListener('blur', () => expandTl.reverse());

gsap.set(allCorners, { width: REST_SIZE, height: REST_SIZE });
