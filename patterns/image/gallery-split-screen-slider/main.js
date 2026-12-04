/**
 * Split-screen slider. The left pane holds a stack of full-height images that
 * slides upward, while the right pane holds a stack of captions that slides
 * downward in lockstep — one timeline drives all four layers with the same
 * duration and ease, so the halves feel mechanically linked.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for one slide change
const EASE = 'power3.inOut'; // shared curve; keeps both halves in lockstep
// ---------------------------------------------------------------------------------------------

const imgs = gsap.utils.toArray('.pane.left img.layer');
const caps = gsap.utils.toArray('.caplayer');
const cur = document.querySelector('[data-cur]');
const dotsWrap = document.querySelector('[data-dots]');
const COUNT = imgs.length;
let index = 0;
let busy = false;

imgs.forEach((_, i) => {
  const dot = document.createElement('span');
  dot.className = 'dot' + (i === 0 ? ' active' : '');
  dotsWrap.appendChild(dot);
});
const dots = gsap.utils.toArray('.dot');

// Park every non-current layer offstage: images below the window, captions above it.
gsap.set(imgs.slice(1), { yPercent: 100 });
gsap.set(caps.slice(1), { yPercent: -100 });

function hud(i) {
  cur.textContent = String(i + 1).padStart(2, '0');
  dots.forEach((dot, di) => dot.classList.toggle('active', di === i));
}

function go(dir) {
  if (busy) return;
  busy = true;
  const next = (index + dir + COUNT) % COUNT;
  const outImg = imgs[index];
  const inImg = imgs[next];
  const outCap = caps[index];
  const inCap = caps[next];

  gsap.set(inImg, { yPercent: dir > 0 ? 100 : -100 });
  gsap.set(inCap, { yPercent: dir > 0 ? -100 : 100 });

  const tl = gsap.timeline({
    defaults: { duration: DURATION, ease: EASE },
    onComplete() {
      index = next;
      busy = false;
    },
  });
  tl.to(outImg, { yPercent: dir > 0 ? -100 : 100 }, 0)
    .to(inImg, { yPercent: 0 }, 0)
    .to(outCap, { yPercent: dir > 0 ? 100 : -100 }, 0)
    .to(inCap, { yPercent: 0 }, 0)
    .call(hud, [next], DURATION * 0.5);
}

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1));
