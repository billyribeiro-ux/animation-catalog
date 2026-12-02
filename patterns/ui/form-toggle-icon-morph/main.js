/**
 * Form toggle icon morph: clicking the visibility button morphs the closed eyelid paths
 * into an open eye with a dilating iris via MorphSVGPlugin, retracts the diagonal slash
 * with DrawSVGPlugin, and wipes the masked dots into plain-text characters.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // total seconds for the icon morph and credential wipe
const EASE = 'power2.inOut';
const IRIS_DELAY = 0.28; // seconds after lid opens before iris expands
const ACCENT = '#2748e5';
// ---------------------------------------------------------------------------------------------

const toggleBtn = document.querySelector('[data-toggle]');
const input = document.querySelector('[data-input]');
const box = document.querySelector('[data-box]');
const tint = document.querySelector('[data-tint]');
const masked = document.querySelector('[data-masked]');
const plain = document.querySelector('[data-plain]');
const pill = document.querySelector('[data-pill]');
const dot = document.querySelector('[data-dot]');
const statusText = document.querySelector('[data-status]');
const hintText = document.querySelector('[data-hint]');
const accessText = document.querySelector('[data-access]');

const lidTop = document.querySelector('[data-lid-top]');
const lidBottom = document.querySelector('[data-lid-bottom]');
const iris = document.querySelector('[data-iris]');
const slash = document.querySelector('[data-slash]');
const lashes = document.querySelectorAll('[data-lash-a], [data-lash-b], [data-lash-c]');

gsap.set(slash, { drawSVG: '0% 100%' });

let revealed = false;
let views = 0;

const tl = gsap.timeline({ paused: true, defaults: { ease: EASE } });

tl.to(slash, { drawSVG: '100% 100%', duration: DURATION * 0.48 }, 0)
  .to(lashes, { autoAlpha: 0, y: -3, duration: DURATION * 0.35, stagger: 0.04 }, 0.05)
  .to(lidTop, { morphSVG: '[data-lid-top-open]', stroke: ACCENT, duration: DURATION * 0.82 }, 0.14)
  .to(lidBottom, { morphSVG: '[data-lid-bottom-open]', stroke: ACCENT, duration: DURATION * 0.82 }, 0.14)
  .to(iris, { morphSVG: '[data-iris-open]', opacity: 1, fill: ACCENT, duration: DURATION * 0.65, ease: 'back.out(1.6)' }, IRIS_DELAY)
  .to(box, { borderColor: ACCENT, duration: DURATION * 0.7 }, 0.1)
  .to(tint, { scaleX: 1, duration: DURATION * 0.92, ease: 'power2.inOut' }, 0.08)
  .to(masked, { clipPath: 'inset(0 0 0 100%)', duration: DURATION * 0.92, ease: 'power2.inOut' }, 0.08)
  .to(plain, { clipPath: 'inset(0 0% 0 0)', duration: DURATION * 0.92, ease: 'power2.inOut' }, 0.08)
  .to(toggleBtn, { backgroundColor: '#eef2ff', borderColor: 'rgba(39, 72, 229, 0.32)', duration: DURATION * 0.6 }, 0.15)
  .to(pill, { backgroundColor: '#e4ebff', color: '#1d39c4', duration: DURATION * 0.5 }, 0.25)
  .to(dot, { backgroundColor: ACCENT, duration: DURATION * 0.5 }, 0.25);

toggleBtn.addEventListener('click', () => {
  revealed = !revealed;
  input.type = revealed ? 'text' : 'password';
  toggleBtn.setAttribute('aria-pressed', String(revealed));

  if (revealed) {
    views += 1;
    statusText.textContent = 'Visible';
    hintText.textContent = 'Click icon to mask';
    accessText.textContent = `${views} ${views === 1 ? 'view' : 'views'} this session`;
    tl.play();
  } else {
    statusText.textContent = 'Masked';
    hintText.textContent = 'Click icon to reveal';
    tl.reverse();
  }
});
