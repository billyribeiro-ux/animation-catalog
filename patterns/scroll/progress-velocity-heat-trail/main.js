/**
 * Velocity heat trail. A fixed hairline progress bar sits at the top of the page. Scroll
 * velocity charges a heat value that swells the bar into a glowing amber trail with a hot
 * head at its leading edge; an exponential cool-down returns it to a hairline at rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COOL = 0.7;     // seconds; decay constant of the heat
const SATURATE = 6.5; // viewport-heights of scroll per second that saturate the heat
// -----------------------------------------------------------------------------------------------

const fill = document.querySelector('[data-fill]');
const heat = document.querySelector('[data-heat]');
const head = document.querySelector('[data-head]');
const vEl = document.querySelector('[data-v]');
const hEl = document.querySelector('[data-h]');
const meter = document.querySelector('[data-meter]');

let lastY = window.scrollY;
let lastT = performance.now();
let heatV = 0;
let shown = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  const dy = Math.abs(window.scrollY - lastY);
  lastY = window.scrollY;

  const v = Math.min(1, dy / dt / (window.innerHeight * SATURATE));
  heatV = Math.max(heatV * Math.exp(-dt / COOL), v);
  shown += (v - shown) * (1 - Math.exp(-dt * 8));

  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  const w = window.innerWidth;

  fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  const h = 2 + heatV * 12;
  heat.style.width = (p * w).toFixed(1) + 'px';
  heat.style.height = h.toFixed(1) + 'px';
  heat.style.top = (7 - h / 2).toFixed(1) + 'px';
  heat.style.opacity = Math.pow(heatV, 0.7).toFixed(3);
  heat.style.boxShadow =
    '0 0 ' + (4 + 24 * heatV).toFixed(1) + 'px ' + (0.5 + 5 * heatV).toFixed(1) +
    'px rgba(255, 130, 64, ' + (0.55 * heatV).toFixed(3) + ')';
  head.style.transform =
    'translateX(' + (p * w).toFixed(1) + 'px) scale(' + (0.3 + 0.7 * heatV).toFixed(3) + ')';
  head.style.opacity = Math.pow(heatV, 0.5).toFixed(3);

  vEl.textContent = shown.toFixed(2);
  hEl.textContent = Math.round(heatV * 100) + '%';
  meter.style.transform = 'scaleX(' + shown.toFixed(3) + ')';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
