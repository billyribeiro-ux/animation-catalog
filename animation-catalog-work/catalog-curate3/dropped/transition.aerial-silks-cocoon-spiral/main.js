/**
 * Aerial-silks cocoon pass. On click one silk drops from the grid, the outgoing page is
 * cinched into a bundle at the silk's foot while three fabric straps wind around it, then
 * the whole rig is thrown upward in a single unfurling motion and the incoming page hangs
 * where the bundle was. The way back runs the same pass in the opposite direction.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_T = 0.5; // seconds the silk takes to fall from the grid
const CINCH_AT = 0.7; // seconds after the click when the page starts to cinch
const CINCH_T = 0.8; // seconds the contraction takes
const WIND_AT = 0.95; // seconds after the click when the straps start winding
const WIND_T = 0.85; // seconds the winding takes
const WIND_TURNS = 320; // degrees the main strap travels while winding
const UNFURL_AT = 1.72; // seconds after the click when the rig is thrown upward
const UNFURL_T = 0.26; // seconds the upward throw takes
const UNFURL_VH = 135; // how far the rig travels upward, in viewport heights
const RIG_X = 50; // viewport width percent the silk hangs at
const RIG_Y = 52; // viewport height percent of the bundle centre
const BUNDLE_SCALE = 0.58; // scale the outgoing page cinches down to
const PLATE_DROP_VH = 4; // how far the incoming plate hangs low before it settles
const COPY_DIM = 0.42; // opacity the outgoing copy keeps while wrapped, so it stays readable
const STRAP_REST = { one: -24, two: 42, three: -63 }; // resting angles of the three straps
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const rig = document.querySelector('[data-rig]');
const hanger = document.querySelector('[data-hanger]');
const bandOne = document.querySelector('[data-band-one]');
const bandTwo = document.querySelector('[data-band-two]');
const bandThree = document.querySelector('[data-band-three]');
const bands = [bandOne, bandTwo, bandThree];
const REST = [STRAP_REST.one, STRAP_REST.two, STRAP_REST.three];

let busy = false;
const vh = (n) => (n * window.innerHeight) / 100;

gsap.set(bands, { rotation: (i) => REST[i] });
gsap.set(rig, { autoAlpha: 0 });

function runPass(fromView, toView) {
  if (busy) return;
  busy = true;

  const fromCopy = fromView.querySelectorAll('[data-fx]');
  const toCopy = toView.querySelectorAll('[data-fx]');
  const toPlate = toView.querySelector('[data-plate]');

  gsap.set(toView, { autoAlpha: 1 });
  gsap.set(toCopy, { autoAlpha: 0, y: vh(1.6) });
  gsap.set(toPlate, { autoAlpha: 0, y: vh(PLATE_DROP_VH) });
  gsap.set(rig, { autoAlpha: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(fromView, { autoAlpha: 0 });
      gsap.set(fromView, { clearProps: 'transform,filter,borderRadius' });
      gsap.set(rig, { autoAlpha: 0, y: 0 });
      gsap.set(hanger, { y: 0, rotation: 0, skewX: 0 });
      gsap.set(bands, { rotation: (i) => REST[i] });
      busy = false;
    },
  });

  tl
    // The silk drops from the grid and swings to rest over the outgoing page.
    .to(hanger, { y: vh(59), duration: DROP_T, ease: 'power3.out' }, 0)
    .to(hanger, { rotation: 2.2, duration: 0.22, ease: 'power1.out' }, 0.18)
    .to(hanger, { rotation: -1.1, duration: 0.28, ease: 'power1.inOut' }, 0.42)
    .to(hanger, { rotation: 0, duration: 0.3, ease: 'power1.inOut' }, 0.72)
    // Torque ripples through the hanging fabric while the straps wind the bundle.
    .to(hanger, { skewX: 3, duration: 0.32, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 0.6)
    // The old copy stays on its page, dimmed, while it is being wrapped.
    .to(fromCopy, { autoAlpha: COPY_DIM, y: vh(-1.2), duration: 0.3, ease: 'power1.in' }, 0.4)
    // Cinch: the outgoing page contracts into the bundle at the silk's foot.
    .to(fromView, {
      scale: BUNDLE_SCALE,
      rotation: -4,
      borderRadius: '2.5vh',
      filter: 'brightness(0.85)',
      transformOrigin: `${RIG_X}% ${RIG_Y}%`,
      duration: CINCH_T,
      ease: 'power2.inOut',
    }, CINCH_AT)
    // Three fabric straps wind around the bundle in opposite phase.
    .to(bandOne, { rotation: STRAP_REST.one + WIND_TURNS, duration: WIND_T, ease: 'power1.inOut' }, WIND_AT)
    .to(bandTwo, { rotation: STRAP_REST.two - WIND_TURNS * 0.75, duration: WIND_T, ease: 'power1.inOut' }, WIND_AT)
    .to(bandThree, { rotation: STRAP_REST.three + WIND_TURNS * 0.8, duration: WIND_T, ease: 'power1.inOut' }, WIND_AT)
    // The new page's copy surfaces only once the silk has left the text column.
    .to(toCopy, { autoAlpha: 1, y: 0, duration: 0.42, ease: 'power1.out', stagger: 0.05 }, 1.4)
    // The incoming plate fades in low, then settles where the bundle was.
    .to(toPlate, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 1.5)
    .to(toPlate, { y: 0, duration: 0.3, ease: 'power2.out' }, 1.62)
    // Unfurl: one upward throw takes silk, straps and bundle clear of the page.
    .to([rig, fromView], { y: -vh(UNFURL_VH), duration: UNFURL_T, ease: 'power3.in' }, UNFURL_AT)
    .to(bands, { rotation: '+=215', duration: UNFURL_T, ease: 'power2.in' }, UNFURL_AT)
    .to(hanger, { skewX: '+=9', duration: UNFURL_T, ease: 'power2.in' }, UNFURL_AT)
    .set(rig, { autoAlpha: 0 }, 1.985)
    .set(fromView, { autoAlpha: 0 }, 1.985);
}

document.querySelector('[data-go]').addEventListener('click', () => runPass(viewA, viewB));
document.querySelector('[data-back]').addEventListener('click', () => runPass(viewB, viewA));
