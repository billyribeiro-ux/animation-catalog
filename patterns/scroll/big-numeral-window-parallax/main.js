import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const chapters = Array.from(document.querySelectorAll('.chapter')).map((el, index) => ({
  el,
  index,
  img: el.querySelector('.parallax-img'),
  wash: el.querySelector('.cobalt-wash'),
  outline: el.querySelector('.numeral-outline'),
  dot: el.querySelector('.chapter-dot'),
  eyebrow: el.querySelector('.chapter-eyebrow'),
  bar: el.querySelector('.focus-fill'),
}));

const navCounter = document.getElementById('navCounter');

const INK = { r: 20, g: 22, b: 27 };
const COBALT = { r: 27, g: 75, b: 255 };

function mixColor(a, b, t) {
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

let metrics = [];
let maxScroll = 1;
let vh = window.innerHeight;

function measure() {
  vh = window.innerHeight;
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  metrics = chapters.map((ch) => ({
    top: ch.el.offsetTop,
    height: ch.el.offsetHeight,
  }));
}

const proxy = { p: 0 };

function render() {
  const scrollY = proxy.p * maxScroll;
  const viewCenter = scrollY + vh * 0.5;
  let activeIdx = 0;
  let bestDist = Infinity;

  chapters.forEach((ch, i) => {
    const m = metrics[i];
    const center = m.top + m.height * 0.5;
    // Signed distance normalized across the viewport
    const dist = (center - viewCenter) / (vh * 0.85);
    const clamped = Math.max(-1, Math.min(1, dist));

    // Photo drifts upward smoothly as the chapter travels up through the viewport
    const imgY = -190 + clamped * 165;
    ch.img.setAttribute('y', imgY.toFixed(1));

    // Focus peaks tightly when the numeral crosses the vertical center of view
    // so chapter 01 (low) and 03 (arriving) stay crisp ink outlines while 02 fills cobalt
    const rawFocus = 1 - Math.abs(center - viewCenter) / (vh * 0.145);
    const focus = Math.max(0, Math.min(1, rawFocus));
    const eased = focus * focus * (3 - 2 * focus);

    const absCenterDist = Math.abs(center - viewCenter);
    if (absCenterDist < bestDist) {
      bestDist = absCenterDist;
      activeIdx = i;
    }

    const strokeColor = mixColor(INK, COBALT, eased);
    const strokeWidth = 3.5 + eased * 13.5;

    ch.outline.setAttribute('stroke', strokeColor);
    ch.outline.setAttribute('stroke-width', strokeWidth.toFixed(2));

    // Subtle rising cobalt accent wash inside the window while keeping photo crisp
    ch.wash.setAttribute('opacity', (eased * 0.30).toFixed(3));
    ch.dot.style.background = strokeColor;
    ch.eyebrow.style.color = mixColor({ r: 86, g: 91, b: 101 }, COBALT, eased);
    ch.bar.style.transform = `scaleX(${eased.toFixed(3)})`;
  });

  navCounter.textContent = `0${activeIdx + 1} / 03`;
}

async function init() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  measure();
  render();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : 0.55,
    },
  });

  window.addEventListener('resize', () => {
    measure();
    ScrollTrigger.refresh();
    render();
  });
}

init();
