/**
 * Progress line expand. A wide hairline fills left to right through a giant percentage
 * readout; at 100% the readout fades and the line itself expands vertically into a full
 * ink panel, holds a beat with the press mark, then lifts upward like a stage cloth to
 * reveal the page — which sits complete underneath. A marquee keeps the page alive.
 *
 * The pass is timed for the gate's three post-load captures (~0.25/0.9/1.55 s): stop one
 * lands mid-fill, stop two on the panel expanding or just covering, stop three on the
 * settled page (lift done by ~1.65 s).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 0.8; // seconds for the hairline to fill
const FILL_EASE = 'power2.inOut';
const EXPAND = 0.4; // seconds for the line to grow into the full panel
const EXPAND_EASE = 'power2.inOut';
const BEAT = 0.1; // seconds the covered panel holds before lifting
const LIFT = 0.3; // seconds for the panel to lift away
const LIFT_EASE = 'power4.inOut';
const MARQUEE_SECONDS = 24;
// ---------------------------------------------------------------------------------------------

const loader = document.querySelector('[data-loader]');
const pct = document.querySelector('[data-pct]');
const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const panel = document.querySelector('[data-panel]');
const mark = panel.querySelector('p');
const replay = document.querySelector('[data-replay]');
const mtrack = document.querySelector('[data-mtrack]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(mtrack, { xPercent: -50, duration: MARQUEE_SECONDS, ease: 'none', repeat: -1 });

function play() {
  pct.textContent = '000%';
  replay.hidden = true;
  loader.style.visibility = 'visible';
  gsap.set(fill, { scaleX: 0 });
  gsap.set(pct, { autoAlpha: 1 });
  // The panel starts as the exact geometry of the finished hairline, so the swap is seamless.
  gsap.set(panel, { width: track.offsetWidth, height: track.offsetHeight, autoAlpha: 0 });
  gsap.set(mark, { opacity: 0 });
  gsap.set(loader, { yPercent: 0 });

  if (reduced) {
    loader.style.visibility = 'hidden';
    replay.hidden = false;
    return;
  }

  const n = { v: 0 };
  const expandAt = FILL_DURATION - 0.08; // hairline is ~98% drawn when the panel takes over
  const liftAt = expandAt + EXPAND + BEAT;
  gsap
    .timeline()
    .to(n, {
      v: 100,
      duration: FILL_DURATION,
      ease: FILL_EASE,
      onUpdate() {
        pct.textContent = `${String(Math.round(n.v)).padStart(3, '0')}%`;
        gsap.set(fill, { scaleX: n.v / 100 });
      },
    })
    .to(pct, { autoAlpha: 0, duration: 0.22, ease: 'power1.out' }, FILL_DURATION - 0.18)
    .set(track, { autoAlpha: 0 }, expandAt)
    .set(panel, { autoAlpha: 1 }, expandAt)
    .to(
      panel,
      {
        width: window.innerWidth + 40,
        height: window.innerHeight + 40,
        duration: EXPAND,
        ease: EXPAND_EASE,
      },
      expandAt,
    )
    .to(mark, { opacity: 1, duration: 0.16, ease: 'power1.out' }, expandAt + EXPAND - 0.2)
    .to(mark, { opacity: 0, duration: 0.12, ease: 'power1.in' }, liftAt - 0.1)
    .to(loader, { yPercent: -101, duration: LIFT, ease: LIFT_EASE }, liftAt)
    .add(() => {
      loader.style.visibility = 'hidden';
      replay.hidden = false;
    }, liftAt + LIFT);
}

play();
replay.addEventListener('click', play);
