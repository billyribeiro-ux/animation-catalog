/**
 * Card ripple border: luminous arcs travel in opposite directions along each card's SVG
 * perimeter from the pointer's nearest edge point, with continuous ambient travel while hovered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIPPLE_LENGTH = 210; // px length of each travelling border pulse
const TRAVEL_DURATION = 1.35; // seconds for a pulse to sweep the perimeter
const BORDER_RADIUS = 18; // px corner radius matching the card
const STROKE_WIDTH = 2.5; // px thickness of the luminous border pulse
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const cards = [...document.querySelectorAll('[data-ripple-card]')];

function setupCard(card) {
  const svg = card.querySelector('[data-border-svg]');
  const glow = card.querySelector('[data-glow]');
  let perimeter = 1000;
  let pulses = [];
  let hovered = false;
  let loopTween = null;

  function buildGeometry() {
    const w = card.clientWidth;
    const h = card.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = '';

    const defs = document.createElementNS(SVG_NS, 'defs');
    const gradId = `rg-${Math.random().toString(36).slice(2, 8)}`;
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', gradId);
    grad.setAttribute('x1', '0%');
    grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '100%');
    grad.setAttribute('y2', '100%');
    [
      ['0%', '#38bdf8'],
      ['50%', '#a5f3fc'],
      ['100%', '#818cf8'],
    ].forEach(([offset, color]) => {
      const stop = document.createElementNS(SVG_NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      grad.appendChild(stop);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);

    pulses = [0, 1].map(() => {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', '1');
      rect.setAttribute('y', '1');
      rect.setAttribute('width', String(Math.max(1, w - 2)));
      rect.setAttribute('height', String(Math.max(1, h - 2)));
      rect.setAttribute('rx', String(BORDER_RADIUS));
      rect.setAttribute('ry', String(BORDER_RADIUS));
      rect.setAttribute('fill', 'none');
      rect.setAttribute('stroke', `url(#${gradId})`);
      rect.setAttribute('stroke-width', String(STROKE_WIDTH));
      rect.setAttribute('stroke-linecap', 'round');
      rect.setAttribute('opacity', '0');
      svg.appendChild(rect);
      return rect;
    });

    perimeter = pulses[0].getTotalLength();
    pulses.forEach((p) => {
      p.setAttribute('stroke-dasharray', `${RIPPLE_LENGTH} ${perimeter}`);
    });
  }

  function launchRipple(originOffset) {
    if (loopTween) loopTween.kill();
    const state = { t: 0 };
    pulses.forEach((p) => p.setAttribute('opacity', '1'));
    loopTween = gsap.to(state, {
      t: 1,
      duration: TRAVEL_DURATION,
      ease: 'none',
      repeat: -1,
      onUpdate() {
        const travel = state.t * perimeter;
        pulses[0].setAttribute('stroke-dashoffset', String(-(originOffset + travel)));
        pulses[1].setAttribute('stroke-dashoffset', String(-(originOffset - travel)));
      },
    });
  }

  function pointerToOffset(event) {
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    glow.style.setProperty('--gx', `${x}px`);
    glow.style.setProperty('--gy', `${y}px`);
    const nx = x / Math.max(1, rect.width);
    const ny = y / Math.max(1, rect.height);
    return ((nx * 0.5 + ny * 0.5) * perimeter) % perimeter;
  }

  card.addEventListener('pointerenter', (event) => {
    hovered = true;
    gsap.to(glow, { opacity: 1, duration: 0.3 });
    launchRipple(pointerToOffset(event));
  });

  card.addEventListener('pointermove', (event) => {
    if (!hovered) return;
    const rect = card.getBoundingClientRect();
    glow.style.setProperty('--gx', `${event.clientX - rect.left}px`);
    glow.style.setProperty('--gy', `${event.clientY - rect.top}px`);
  });

  card.addEventListener('pointerleave', () => {
    hovered = false;
    gsap.to(glow, { opacity: 0, duration: 0.35 });
    if (loopTween) loopTween.kill();
    pulses.forEach((p) => gsap.to(p, { attr: { opacity: 0 }, duration: 0.35 }));
  });

  new ResizeObserver(buildGeometry).observe(card);
  buildGeometry();
}

cards.forEach(setupCard);
