/**
 * Origami fold transition.
 *
 * The outgoing view executes a classic blintz origami fold: all four triangular corners fold
 * inward along exact diagonal rotate3d creases onto a central diamond, revealing colored
 * washi-paper undersides, before the diamond splits down its vertical spine and swings open
 * as two folded 3D origami wings to unveil the incoming view.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // total seconds for the corner blintz fold and wing opening
const CORNER_STAGGER = 0.05; // normalized progress stagger across the four corner flaps
const CORNER_SPAN = 0.46; // normalized progress duration for each corner triangle fold
const WING_START = 0.56; // normalized progress where the folded diamond splits open
const WING_ANGLE = 108; // final outward swing angle in degrees of the left and right wings
const BACK_LIGHT_HEX = '#c84b31'; // vermilion washi reverse color when folding light view
const BACK_DARK_HEX = '#d5c6ab'; // warm sand washi reverse color when folding dark view
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-origami-stage]');
const buttons = [...document.querySelectorAll('[data-transition]')];

const CORNERS = [
  {
    id: 'tl',
    wing: 'left',
    clip: 'polygon(0% 0%, 50% 0%, 0% 50%)',
    origin: '25% 25%',
    axis: (w, h) => [-w, h],
    backShade: 'linear-gradient(135deg, rgba(255,255,255,0.22), rgba(0,0,0,0.24))',
  },
  {
    id: 'tr',
    wing: 'right',
    clip: 'polygon(50% 0%, 100% 0%, 100% 50%)',
    origin: '75% 25%',
    axis: (w, h) => [-w, -h],
    backShade: 'linear-gradient(225deg, rgba(255,255,255,0.16), rgba(0,0,0,0.3))',
  },
  {
    id: 'br',
    wing: 'right',
    clip: 'polygon(100% 50%, 100% 100%, 50% 100%)',
    origin: '75% 75%',
    axis: (w, h) => [w, -h],
    backShade: 'linear-gradient(315deg, rgba(255,255,255,0.12), rgba(0,0,0,0.34))',
  },
  {
    id: 'bl',
    wing: 'left',
    clip: 'polygon(0% 50%, 50% 100%, 0% 100%)',
    origin: '25% 75%',
    axis: (w, h) => [w, h],
    backShade: 'linear-gradient(45deg, rgba(255,255,255,0.2), rgba(0,0,0,0.26))',
  },
];

function cloneView(source) {
  const clone = source.cloneNode(true);
  clone.querySelectorAll('[data-transition]').forEach((el) => el.removeAttribute('data-transition'));
  clone.classList.add('is-active');
  return clone;
}

function makePiece(sourceView, clip, backColor, backShade) {
  const el = document.createElement('div');
  el.className = 'origami-piece';
  el.style.clipPath = clip;

  const front = document.createElement('div');
  front.className = 'facet-front';
  front.appendChild(cloneView(sourceView));

  const frontShade = document.createElement('div');
  frontShade.className = 'facet-shade';
  front.appendChild(frontShade);
  el.appendChild(front);

  let back = null;
  let backShadeEl = null;
  if (backColor) {
    back = document.createElement('div');
    back.className = 'facet-back';
    back.style.background = `${backShade}, ${backColor}`;

    backShadeEl = document.createElement('div');
    backShadeEl.className = 'facet-shade';
    back.appendChild(backShadeEl);
    el.appendChild(back);
  }

  return { el, front, frontShade, back, backShadeEl };
}

function buildOrigami(sourceView, isDarkOutgoing) {
  stage.innerHTML = '';
  const backColor = isDarkOutgoing ? BACK_DARK_HEX : BACK_LIGHT_HEX;

  const leftWing = document.createElement('div');
  leftWing.className = 'origami-wing';
  leftWing.style.transformOrigin = '0% 50%';

  const rightWing = document.createElement('div');
  rightWing.className = 'origami-wing';
  rightWing.style.transformOrigin = '100% 50%';

  const centerLeft = makePiece(sourceView, 'polygon(50% 0%, 50% 100%, 0% 50%)', null, '');
  const centerRight = makePiece(sourceView, 'polygon(50% 0%, 100% 50%, 50% 100%)', null, '');

  leftWing.appendChild(centerLeft.el);
  rightWing.appendChild(centerRight.el);

  const flaps = CORNERS.map((cfg, idx) => {
    const piece = makePiece(sourceView, cfg.clip, backColor, cfg.backShade);
    piece.el.style.transformOrigin = cfg.origin;
    (cfg.wing === 'left' ? leftWing : rightWing).appendChild(piece.el);
    return { cfg, idx, ...piece };
  });

  stage.appendChild(leftWing);
  stage.appendChild(rightWing);

  return { leftWing, rightWing, centerLeft, centerRight, flaps };
}

let current = 0;
let busy = false;

function setActive(index) {
  views.forEach((view, i) => view.classList.toggle('is-active', i === index));
  const bg = index === 0 ? '#f2ede2' : '#141820';
  document.documentElement.style.background = bg;
  document.body.style.background = bg;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const isDarkOutgoing = current === 1;
  const { leftWing, rightWing, centerLeft, centerRight, flaps } = buildOrigami(outgoing, isDarkOutgoing);

  stage.classList.add('is-running');
  current = nextIndex;
  setActive(current);
  gsap.set(incoming, { scale: 0.965 });

  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      const diag = Math.hypot(w, h);

      for (const flap of flaps) {
        const start = flap.idx * CORNER_STAGGER;
        const local = Math.max(0, Math.min(1, (p - start) / CORNER_SPAN));
        const eased = local * local * (3 - 2 * local);
        const angle = eased * 176;
        const [ax, ay] = flap.cfg.axis(w, h);
        const ux = ax / diag;
        const uy = ay / diag;

        // Slight translateZ lift prevents z-fighting once the folded corner rests on the diamond.
        const lift = Math.sin((angle * Math.PI) / 180) * 6 + (angle > 90 ? 1.5 : 0);
        flap.el.style.transform = `translateZ(${lift.toFixed(2)}px) rotate3d(${ux.toFixed(4)}, ${uy.toFixed(4)}, 0, ${angle.toFixed(2)}deg)`;

        const pastMid = angle >= 90;
        flap.front.style.opacity = pastMid ? '0' : '1';
        flap.back.style.opacity = pastMid ? '1' : '0';

        if (!pastMid) {
          const shade = Math.sin((angle * Math.PI) / 180) * 0.34;
          flap.frontShade.style.background = `rgba(0, 0, 0, ${shade.toFixed(3)})`;
        } else {
          const sheen = Math.sin(((180 - angle) * Math.PI) / 180) * 0.28;
          flap.backShadeEl.style.background = `rgba(255, 255, 255, ${sheen.toFixed(3)})`;
        }
      }

      const wingRaw = Math.max(0, Math.min(1, (p - WING_START) / (1 - WING_START)));
      const wingEase = wingRaw * wingRaw * (3 - 2 * wingRaw);
      const wingDeg = wingEase * WING_ANGLE;
      const slide = Math.pow(wingRaw, 2.2) * 28;
      const wingFade = p > 0.89 ? Math.max(0, 1 - (p - 0.89) / 0.11) : 1;

      leftWing.style.transform = `translate3d(${(-slide).toFixed(2)}%, 0, 0) rotateY(${(-wingDeg).toFixed(2)}deg)`;
      rightWing.style.transform = `translate3d(${slide.toFixed(2)}%, 0, 0) rotateY(${wingDeg.toFixed(2)}deg)`;
      leftWing.style.opacity = String(wingFade);
      rightWing.style.opacity = String(wingFade);

      const spineShade = Math.sin(Math.min(1, wingEase * 1.4) * Math.PI * 0.5) * 0.38;
      centerLeft.frontShade.style.background = `linear-gradient(to right, rgba(0,0,0,${(spineShade * 0.2).toFixed(3)}), rgba(0,0,0,${spineShade.toFixed(3)}))`;
      centerRight.frontShade.style.background = `linear-gradient(to left, rgba(0,0,0,${(spineShade * 0.2).toFixed(3)}), rgba(0,0,0,${spineShade.toFixed(3)}))`;

      const arrive = 1 - Math.pow(1 - Math.min(1, p / 0.92), 2);
      gsap.set(incoming, { scale: 0.965 + 0.035 * arrive });
    },
    onComplete() {
      gsap.set(incoming, { clearProps: 'transform' });
      stage.classList.remove('is-running');
      stage.innerHTML = '';
      busy = false;
    },
  });
}

buttons.forEach((button) => {
  button.addEventListener('click', () => transitionTo((current + 1) % views.length));
});
