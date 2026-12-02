/**
 * Diagonal wipe. A picture is clipped to a polygon with one slanted edge; scrolling scrubs
 * that edge across its frame from one side to the other. A solid band runs just ahead of the
 * edge, so each picture arrives in this order: bare frame, band, picture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the edge lags behind the scroll
const SLANT = 0.3; // how far the edge runs sideways from top to bottom, as a share of the frame width
const EDGE = 0.065; // width of the leading band, as a share of the frame width
const START = 'top 96%'; // the frame's top crosses this line: the band enters
const END = 'top 22%'; // ...and here the picture is fully open
const EASE = 'power2.in'; // the wipe creeps as the frame peeks in, then accelerates
const LAG = 0.16; // share of the scroll range by which a frame with data-lag trails its neighbour
// ---------------------------------------------------------------------------------------------

const poly = (points) => `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y}%`).join(', ')})`;

// The two shapes at progress 0..1: the visible part of the picture and the band ahead of its
// edge. `from` is the side the wipe starts from; `lean` tilts the edge like "/" (1) or "\" (-1).
const shapesAt = (progress, from, lean) => {
  const dir = from === 'right' ? -1 : 1;
  const slant = lean * SLANT * 100;
  const band = EDGE * 100;
  const travel = 100 + Math.abs(slant) + band;
  const x =
    dir < 0
      ? 100 + Math.max(slant, 0) + band - progress * travel
      : (slant > 0 ? -band : slant - band) + progress * travel;
  const bottom = x - slant;
  return [
    poly(dir < 0 ? [[x, 0], [100, 0], [100, 100], [bottom, 100]] : [[0, 0], [x, 0], [bottom, 100], [0, 100]]),
    poly(dir < 0 ? [[x - band, 0], [x, 0], [bottom - band, 100], [bottom, 100]] : [[x, 0], [x + band, 0], [bottom, 100], [bottom + band, 100]]),
  ];
};

const ease = gsap.parseEase(EASE);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.utils.toArray('[data-from]').forEach((frame) => {
  const picture = frame.querySelector('img');
  const band = frame.querySelector('.band');
  const lag = Number(frame.dataset.lag ?? 0);
  const draw = (progress) => {
    [picture.style.clipPath, band.style.clipPath] = shapesAt(ease(progress), frame.dataset.from, Number(frame.dataset.lean));
  };
  draw(0);
  if (reduced) return draw(1);

  ScrollTrigger.create({
    trigger: frame,
    start: START,
    end: END,
    scrub: SCRUB,
    onUpdate: (self) => draw(gsap.utils.clamp(0, 1, (self.progress - lag) / (1 - LAG))),
  });
});
