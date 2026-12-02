/**
 * Terminal tab switch: glides an emerald underline across session tabs while
 * cross-sliding the outgoing and incoming terminal panes with staggered line reveals.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWITCH_DURATION = 1.4; // seconds for the pane transition
const LINE_STAGGER = 0.06; // seconds between incoming terminal lines
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const panes = [...document.querySelectorAll('[data-pane]')];
const underline = document.querySelector('[data-underline]');
const sessionLabel = document.querySelector('[data-session]');

const SESSION_NAMES = ['dev-server', 'test-runner', 'deploy-logs'];
let activeIndex = 0;

panes.forEach((pane, i) => {
  gsap.set(pane, { autoAlpha: i === 0 ? 1 : 0, xPercent: i === 0 ? 0 : 12 });
});

function moveUnderline(index, animate = true) {
  const tab = tabs[index];
  const vars = { x: tab.offsetLeft, width: tab.offsetWidth };
  if (!animate) {
    gsap.set(underline, vars);
    return;
  }
  gsap.to(underline, { ...vars, duration: SWITCH_DURATION * 0.6, ease: EASE });
}

function switchTab(nextIndex) {
  if (nextIndex === activeIndex) return;
  const dir = nextIndex > activeIndex ? 1 : -1;
  const outgoing = panes[activeIndex];
  const incoming = panes[nextIndex];
  const lines = incoming.querySelectorAll('.line');

  activeIndex = nextIndex;
  tabs.forEach((btn, i) => btn.classList.toggle('active', i === activeIndex));
  sessionLabel.textContent = `session: ${SESSION_NAMES[activeIndex]} · zsh`;
  moveUnderline(activeIndex, true);

  gsap.killTweensOf([outgoing, incoming, ...lines]);
  gsap.to(outgoing, {
    autoAlpha: 0,
    xPercent: -14 * dir,
    duration: SWITCH_DURATION * 0.55,
    ease: 'power2.in',
  });

  gsap.set(incoming, { autoAlpha: 1, xPercent: 14 * dir });
  gsap.set(lines, { opacity: 0, y: 8 });

  gsap.to(incoming, {
    xPercent: 0,
    duration: SWITCH_DURATION,
    ease: EASE,
  });
  gsap.to(lines, {
    opacity: 1,
    y: 0,
    duration: 0.45,
    stagger: LINE_STAGGER,
    delay: 0.25,
    ease: 'power2.out',
  });
}

tabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(Number(btn.dataset.tab)));
});

window.addEventListener('resize', () => moveUnderline(activeIndex, false));
moveUnderline(0, false);
