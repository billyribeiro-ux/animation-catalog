/**
 * Scroll-linked marquee. Each strip is a train of identical groups. Its horizontal offset is
 * computed directly from the scroll position and wrapped by the width of one group, so the
 * loop is seamless, needs no timer, and reverses when the scroll reverses.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COPIES = 3; // identical groups in each train: one can scroll out while two cover the screen
// Strip speed lives in data-speed on each .band: strip pixels moved per scroll pixel; negative moves right
// ---------------------------------------------------------------------------------------------

const readouts = [...document.querySelectorAll('[data-readout]')];
const strips = [...document.querySelectorAll('[data-strip]')].map((strip) => {
  const train = strip.querySelector('.train');
  const group = train.firstElementChild;
  for (let copy = 1; copy < COPIES; copy += 1) train.appendChild(group.cloneNode(true));
  return { train, group, speed: Number(strip.dataset.speed) };
});

const render = (scroll) => {
  readouts.forEach((node) => (node.textContent = String(Math.round(scroll)).padStart(4, '0')));
  strips.forEach(({ train, group, speed }) => {
    const width = group.getBoundingClientRect().width;
    const offset = ((scroll * Math.abs(speed)) % width + width) % width;
    train.style.transform = `translate3d(${speed < 0 ? offset - width : -offset}px, 0, 0)`;
  });
};

// One trigger spans the whole page, so onUpdate receives every scroll position from top to bottom.
ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => render(self.scroll()),
  onRefresh: (self) => render(self.scroll()),
});
render(0);
