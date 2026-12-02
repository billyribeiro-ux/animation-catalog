/**
 * Hero announcement bar rotating messages through a clipped vertical slot.
 *
 * Each slide holds while a bottom hairline progress bar sweeps across, then exits upward as the
 * next message rises cleanly into view with its category pill color updating to match.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_DURATION = 1.25; // seconds each announcement remains readable before rotating
const SWITCH_DURATION = 0.52; // seconds for the vertical slide-out and slide-in swap
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const MESSAGES = [
  {
    tag: 'Release 4.2',
    color: '#f08a5d',
    text: 'Variable optical grids and instant PDF/X-4 press exports are now live.',
    cta: 'Read changelog →',
  },
  {
    tag: 'Workshops',
    color: '#7dd3fc',
    text: 'Spring editorial typography intensives open in Tokyo, Zurich, and London.',
    cta: 'Reserve a seat →',
  },
  {
    tag: 'Benchmark',
    color: '#86efac',
    text: 'New GPU layout kernel renders 10,000 linked artboards at a locked 120 fps.',
    cta: 'Inspect numbers →',
  },
  {
    tag: 'Integration',
    color: '#fcd34d',
    text: 'Native design-token branching and real-time Git diff previews for teams.',
    cta: 'Explore docs →',
  },
];

const bar = document.querySelector('[data-announce]');
const viewport = document.querySelector('[data-viewport]');
const dotsWrap = document.querySelector('[data-dots]');
const fill = document.querySelector('[data-fill]');

const slides = MESSAGES.map((msg) => {
  const el = document.createElement('div');
  el.className = 'announce-item';
  el.innerHTML = `
    <span class="announce-pill" style="background:${msg.color}">${msg.tag}</span>
    <span class="announce-text">${msg.text}</span>
    <span class="announce-cta">${msg.cta}</span>
  `;
  viewport.appendChild(el);
  return el;
});

const dots = MESSAGES.map((_, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'announce-dot' + (index === 0 ? ' active' : '');
  btn.setAttribute('aria-label', `Announcement ${index + 1}`);
  btn.addEventListener('click', () => jumpTo(index));
  dotsWrap.appendChild(btn);
  return btn;
});

let current = 0;
let timerTween = null;
let paused = false;

gsap.set(slides, { yPercent: 120, opacity: 0 });
gsap.set(slides[0], { yPercent: 0, opacity: 1 });
gsap.set(fill, { scaleX: 0, backgroundColor: MESSAGES[0].color });

function updateChrome(index) {
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === index);
    dot.style.background = i === index ? MESSAGES[index].color : 'rgba(246, 242, 234, 0.28)';
  });
}

function startCycle() {
  if (timerTween) timerTween.kill();
  gsap.set(fill, { scaleX: 0, backgroundColor: MESSAGES[current].color });
  timerTween = gsap.to(fill, {
    scaleX: 1,
    duration: HOLD_DURATION,
    ease: 'none',
    onComplete: () => advance((current + 1) % MESSAGES.length),
  });
  if (paused) timerTween.pause();
}

function advance(nextIndex) {
  const outgoing = slides[current];
  const incoming = slides[nextIndex];
  current = nextIndex;
  updateChrome(current);

  gsap.to(outgoing, { yPercent: -120, opacity: 0, duration: SWITCH_DURATION, ease: EASE });
  gsap.fromTo(
    incoming,
    { yPercent: 120, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: SWITCH_DURATION,
      ease: EASE,
      onComplete: startCycle,
    },
  );
}

function jumpTo(index) {
  if (index === current) return;
  if (timerTween) timerTween.kill();
  advance(index);
}

bar.addEventListener('pointerenter', () => {
  paused = true;
  if (timerTween) timerTween.pause();
});
bar.addEventListener('pointerleave', () => {
  paused = false;
  if (timerTween) timerTween.play();
});

updateChrome(0);
startCycle();
