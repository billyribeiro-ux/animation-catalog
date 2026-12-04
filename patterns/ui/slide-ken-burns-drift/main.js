/**
 * Ken Burns slideshow.
 *
 * One repeating timeline owns the whole loop. Each slide holds the frame for SLIDE_SECONDS
 * while its photograph pans and zooms on a slow linear drift; the incoming slide fades in
 * above the outgoing one, captions swap on the same clock, and a segment bar fills per slide.
 * A ticker readout keeps a running timecode so the page is never fully still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_SECONDS = 7; // how long one slide holds the frame
const CROSSFADE = 1.3; // seconds of overlap between slides
const SCALE_FROM = 1.12;
const SCALE_TO = 1.27;
const PAN = 3.5; // horizontal drift, in percent of the image width, each way
const RISE = 2; // vertical drift, in percent of the image height, each way
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const imgs = slides.map((slide) => slide.querySelector('img'));
const caps = [...document.querySelectorAll('.caps [data-cap]')];
const segs = [...document.querySelectorAll('[data-seg]')];
const clockEl = document.querySelector('[data-clock]');

slides.forEach((slide) => gsap.set(slide, { autoAlpha: 0 }));
const firstCap = caps[0];
gsap.set(firstCap, { autoAlpha: 1 });

const timeline = gsap.timeline({ repeat: -1 });

slides.forEach((slide, i) => {
  const start = i * SLIDE_SECONDS;
  const prev = slides[(i + slides.length - 1) % slides.length];
  const prevCap = caps[(i + caps.length - 1) % caps.length];
  const cap = caps[i];
  const dir = i % 2 === 0 ? 1 : -1;

  timeline.set(slide, { autoAlpha: 1, zIndex: 20 }, start);
  timeline.set(prev, { zIndex: 10 }, start);
  timeline.to(prev, { autoAlpha: 0, duration: CROSSFADE, ease: 'power1.inOut' }, start);

  timeline.fromTo(
    imgs[i],
    { scale: SCALE_FROM, xPercent: -PAN * dir, yPercent: -RISE },
    { scale: SCALE_TO, xPercent: PAN * dir, yPercent: RISE, duration: SLIDE_SECONDS, ease: 'none', immediateRender: false },
    start
  );

  timeline.to(prevCap, { autoAlpha: 0, y: -14, duration: 0.4, ease: 'power2.in' }, start);
  timeline.fromTo(
    cap,
    { autoAlpha: 0, y: 22 },
    { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out', immediateRender: false },
    start + 0.25
  );

  timeline.fromTo(
    segs[i],
    { scaleX: 0 },
    { scaleX: 1, duration: SLIDE_SECONDS, ease: 'none', immediateRender: false },
    start
  );
});

gsap.ticker.add(() => {
  const t = timeline.time() % (slides.length * SLIDE_SECONDS);
  clockEl.textContent = `00:${String(Math.floor(t)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;
});
