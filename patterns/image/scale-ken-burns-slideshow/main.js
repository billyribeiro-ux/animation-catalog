/**
 * Ken Burns crossfading slideshow.
 *
 * Driven purely by a wall-clock timeline so every slide maintains continuous slow zoom and pan
 * throughout both its hold window and its crossfade overlap without frame-drop drift or loop
 * seams. Clicking any progress pill seeks directly to that slide.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 2.2; // seconds between slide centers
const FADE_DURATION = 1.05; // seconds of crossfade overlap between consecutive slides
const ZOOM_FROM = 1.0; // starting Ken Burns scale
const ZOOM_TO = 1.28; // ending Ken Burns scale over the slide's full visible span
const PAN_PERCENT = 4.2; // subtle directional pan in percent across each slide's travel
// ---------------------------------------------------------------------------------------------

const SLIDE_META = [
  {
    kicker: 'Series I · Concentric Light',
    title: 'Orbital Studies',
    subtitle: 'Slow camera magnification glides across overlapping rings while the next plate dissolves in.',
    dir: 1,
    dx: -1,
    dy: -0.6,
  },
  {
    kicker: 'Series II · Curved Tension',
    title: 'Harmonic Arcs',
    subtitle: 'Alternating pull-back motion keeps consecutive plates in gentle visual counterpoint.',
    dir: -1,
    dx: 1,
    dy: 0.5,
  },
  {
    kicker: 'Series III · Surface Grid',
    title: 'Chromatic Mosaic',
    subtitle: 'Overlapping exposure envelopes ensure neither photograph stops breathing during a cut.',
    dir: 1,
    dx: 0.8,
    dy: -0.7,
  },
  {
    kicker: 'Series IV · Chromatic Drift',
    title: 'Atmospheric Field',
    subtitle: 'Continuous pan and scale carry the viewer seamlessly back into the opening plate.',
    dir: -1,
    dx: -0.9,
    dy: 0.6,
  },
];

const slides = [...document.querySelectorAll('[data-slide]')];
const imgs = slides.map((s) => s.querySelector('img'));
const pills = [...document.querySelectorAll('[data-pill]')];
const fills = pills.map((p) => p.querySelector('.pill-fill'));
const counterEl = document.querySelector('[data-counter]');
const kickerEl = document.querySelector('[data-kicker]');
const titleEl = document.querySelector('[data-title]');
const subtitleEl = document.querySelector('[data-subtitle]');

const count = slides.length;
const cycle = count * SLIDE_DURATION;
const visibleSpan = SLIDE_DURATION + FADE_DURATION;
const easeFade = gsap.parseEase('sine.inOut');

let startMs = performance.now();
let timeOffset = 0.25;
let activeIdx = -1;

// Shortest signed distance on a periodic circle of length `cycle`.
function wrappedDelta(t, anchor) {
  let d = (t - anchor) % cycle;
  if (d < -cycle / 2) d += cycle;
  if (d > cycle / 2) d -= cycle;
  return d;
}

function render(nowMs) {
  const t = (((nowMs - startMs) / 1000 + timeOffset) % cycle + cycle) % cycle;
  const lead = Math.floor(t / SLIDE_DURATION) % count;
  const localProgress = (t - lead * SLIDE_DURATION) / SLIDE_DURATION;

  let leadScale = ZOOM_FROM;

  for (let i = 0; i < count; i++) {
    const start = i * SLIDE_DURATION;
    const end = start + SLIDE_DURATION;
    // Distance from the slide's active start edge in [-FADE_DURATION, SLIDE_DURATION + FADE_DURATION]
    const sinceStart = wrappedDelta(t, start);
    const fadeInStart = -FADE_DURATION / 2;
    const fadeInEnd = FADE_DURATION / 2;
    const fadeOutStart = SLIDE_DURATION - FADE_DURATION / 2;
    const fadeOutEnd = SLIDE_DURATION + FADE_DURATION / 2;

    let alpha = 0;
    if (sinceStart >= fadeInStart && sinceStart <= fadeOutEnd) {
      if (sinceStart < fadeInEnd) {
        alpha = easeFade((sinceStart - fadeInStart) / FADE_DURATION);
      } else if (sinceStart > fadeOutStart) {
        alpha = 1 - easeFade((sinceStart - fadeOutStart) / FADE_DURATION);
      } else {
        alpha = 1;
      }
    }

    const life = gsap.utils.clamp(0, 1, (sinceStart - fadeInStart) / visibleSpan);
    const meta = SLIDE_META[i];
    const scale =
      meta.dir > 0
        ? ZOOM_FROM + (ZOOM_TO - ZOOM_FROM) * life
        : ZOOM_TO - (ZOOM_TO - ZOOM_FROM) * life;
    const xPercent = meta.dx * PAN_PERCENT * (life - 0.5) * 2;
    const yPercent = meta.dy * PAN_PERCENT * (life - 0.5) * 2;

    gsap.set(slides[i], { opacity: alpha, zIndex: i === lead ? 2 : alpha > 0 ? 1 : 0 });
    if (alpha > 0.001) {
      gsap.set(imgs[i], { scale, xPercent, yPercent });
    }
    if (i === lead) leadScale = scale;

    const barScale = i < lead ? 1 : i === lead ? localProgress : 0;
    gsap.set(fills[i], { scaleX: barScale });
    pills[i].classList.toggle('is-active', i === lead);
  }

  if (lead !== activeIdx) {
    activeIdx = lead;
    const meta = SLIDE_META[lead];
    kickerEl.textContent = meta.kicker;
    titleEl.textContent = meta.title;
    subtitleEl.textContent = meta.subtitle;
  }

  counterEl.textContent = `${String(lead + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')} · ${leadScale.toFixed(2)}×`;
}

pills.forEach((pill, idx) => {
  pill.addEventListener('click', () => {
    startMs = performance.now();
    timeOffset = idx * SLIDE_DURATION + 0.01;
    render(startMs);
  });
});

render(startMs);
gsap.ticker.lagSmoothing(0);
gsap.ticker.add(() => render(performance.now()));
