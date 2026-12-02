/**
 * Sun-to-moon morph: clicking the theme toggle retracts and spins the eight sun rays,
 * expands the core disc while sliding an SVG mask circle across it to carve a crescent
 * moon, reveals three stars, and transitions the page palette from warm paper to midnight.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for the sun-to-moon morph and theme shift
const RAY_SPIN = 90; // degrees the rays rotate while retracting
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-theme-btn]');
const card = document.querySelector('[data-card]');
const topBar = document.querySelector('[data-top]');
const modeLabel = document.querySelector('[data-mode]');
const title = document.querySelector('[data-title]');
const copy = document.querySelector('[data-copy]');
const rays = document.querySelector('[data-rays]');
const core = document.querySelector('[data-core]');
const cut = document.querySelector('[data-cut]');
const stars = [...document.querySelectorAll('[data-stars] circle')];

gsap.set(rays, { transformOrigin: '32px 32px', rotation: 0, scale: 1, opacity: 1 });
gsap.set(core, { transformOrigin: '32px 32px', scale: 1 });
gsap.set(stars, { transformOrigin: '50% 50%', scale: 0, opacity: 0 });

let dark = false;
let activeTl = null;

function toggleTheme() {
  if (activeTl) activeTl.kill();
  dark = !dark;

  const maskPos = { cx: dark ? 48 : 39, cy: dark ? 18 : 25 };
  activeTl = gsap.timeline();

  if (dark) {
    modeLabel.textContent = 'Midnight';
    title.textContent = 'Deep Indigo';
    copy.textContent = 'Low-glare midnight palette active. Click again to return to warm daylight.';

    activeTl
      .to(rays, { rotation: RAY_SPIN, scale: 0.35, opacity: 0, duration: DURATION * 0.55, ease: 'power2.in' }, 0)
      .to(core, { scale: 1.32, duration: DURATION * 0.72, ease: 'power2.inOut' }, DURATION * 0.12)
      .to(
        maskPos,
        {
          cx: 39,
          cy: 25,
          duration: DURATION * 0.75,
          ease: 'power2.inOut',
          onUpdate() {
            cut.setAttribute('cx', String(maskPos.cx));
            cut.setAttribute('cy', String(maskPos.cy));
          },
        },
        DURATION * 0.16,
      )
      .to(stars, { scale: 1, opacity: 1, duration: DURATION * 0.4, stagger: 0.1, ease: 'back.out(2.2)' }, DURATION * 0.52)
      .to([document.documentElement, document.body], { backgroundColor: '#0c101c', duration: DURATION * 0.5, ease: 'power2.inOut' }, 0)
      .to([document.documentElement, document.body], { color: '#eef2ff', duration: DURATION * 0.25, ease: 'power2.out' }, DURATION * 0.12)
      .to(card, { backgroundColor: '#141a2b', borderColor: 'rgba(199, 210, 254, 0.12)', duration: DURATION * 0.5, ease: 'power2.inOut' }, 0)
      .to(topBar, { color: '#8f9bb8', duration: DURATION * 0.35, ease: 'power2.out' }, DURATION * 0.12)
      .to(copy, { color: '#a5b0cc', duration: DURATION * 0.35, ease: 'power2.out' }, DURATION * 0.12)
      .to(btn, { backgroundColor: '#1e2742', borderColor: 'rgba(199, 210, 254, 0.2)', color: '#c7d2fe', duration: DURATION * 0.55, ease: 'power2.inOut' }, 0);
  } else {
    modeLabel.textContent = 'Daylight';
    title.textContent = 'Warm Paper';
    copy.textContent = 'Click the celestial toggle to morph the sun into a crescent moon and shift the interface palette.';

    activeTl
      .to(stars, { scale: 0, opacity: 0, duration: DURATION * 0.3, stagger: 0.06, ease: 'power2.in' }, 0)
      .to(
        maskPos,
        {
          cx: 48,
          cy: 18,
          duration: DURATION * 0.7,
          ease: 'power2.inOut',
          onUpdate() {
            cut.setAttribute('cx', String(maskPos.cx));
            cut.setAttribute('cy', String(maskPos.cy));
          },
        },
        DURATION * 0.1,
      )
      .to(core, { scale: 1, duration: DURATION * 0.7, ease: 'power2.inOut' }, DURATION * 0.12)
      .to(rays, { rotation: 0, scale: 1, opacity: 1, duration: DURATION * 0.58, ease: 'back.out(1.6)' }, DURATION * 0.36)
      .to([document.documentElement, document.body], { backgroundColor: '#f5efe3', color: '#1c1915', duration: DURATION * 0.8, ease: 'power2.inOut' }, 0)
      .to(card, { backgroundColor: '#fffcf6', borderColor: 'rgba(28, 25, 21, 0.1)', duration: DURATION * 0.8, ease: 'power2.inOut' }, 0)
      .to(topBar, { color: '#82796b', duration: DURATION * 0.8, ease: 'power2.inOut' }, 0)
      .to(copy, { color: '#6b6356', duration: DURATION * 0.8, ease: 'power2.inOut' }, 0)
      .to(btn, { backgroundColor: '#f7ebd2', borderColor: 'rgba(28, 25, 21, 0.1)', color: '#d97706', duration: DURATION * 0.8, ease: 'power2.inOut' }, 0);
  }
}

btn.addEventListener('click', toggleTheme);
