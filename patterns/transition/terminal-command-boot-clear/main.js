/**
 * Terminal command boot clear transition.
 *
 * Clicking run types the deploy command character by character and streams two output
 * lines. A bright scan bar then sweeps down the stage, and the light overview view is
 * revealed directly behind it through a matching clip, so there is never a blank frame
 * between the two views. Once the sweep passes, the console's header, stat cards, chart
 * bars and preview boot in with a stagger. One timeline drives typing, scan and boot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TYPE_CPS = 45;        // characters per second while the command types
const SCAN_AT = 0.5;        // second the scan starts
const SCAN_DUR = 0.6;       // seconds for the scan to cross the screen
const BOOT_AT = 1.05;       // second the overview starts booting in
const BOOT_STAGGER = 0.06;  // seconds between booting elements
const BOOT_DUR = 0.4;       // seconds for one element to boot in
const CMD = 'pulse deploy --prod';
const OUT1 = 'building 42 modules … ok (2.1s)';
const OUT2 = 'pushing to 12 edge regions … ok (0.8s)';
// ---------------------------------------------------------------------------------------------

const consoleView = document.querySelector('.view--console');
const overviewView = document.querySelector('.view--overview');
const cmdTxt = document.querySelector('[data-cmd-txt]');
const cmdLine = document.querySelector('[data-cmd]');
const out1 = document.querySelector('[data-out1]');
const out2 = document.querySelector('[data-out2]');
const scanBar = document.querySelector('[data-scan]');

const type = { n: 0 };
const scan = { p: 0 };

function renderCmd() {
  const count = Math.max(0, Math.min(CMD.length, Math.floor(type.n)));
  cmdTxt.textContent = CMD.slice(0, count);
  // the line starts hidden in CSS so the idle console shows no empty prompt
  cmdLine.style.visibility = count > 0 ? 'visible' : 'hidden';
}

// The scan bar sweeps down while the overview unclips right above it.
function applyScan() {
  const vh = window.innerHeight;
  scanBar.style.transform = `translateY(${scan.p * (vh + 110) - 110}px)`;
  overviewView.style.clipPath = `inset(0% 0% ${(100 - scan.p * 100).toFixed(2)}% 0%)`;
}

function resetStage() {
  gsap.set(consoleView, { autoAlpha: 1, scale: 1, yPercent: 0 });
  gsap.set(overviewView, { autoAlpha: 1, clipPath: 'inset(0% 0% 100% 0%)' });
  gsap.set(scanBar, { autoAlpha: 1 });
  gsap.set('[data-out1], [data-out2]', { autoAlpha: 0 });
  gsap.set('[data-boot]', { autoAlpha: 0, y: 18 });
  gsap.set('[data-art]', { autoAlpha: 0, y: 18 });
  gsap.set('.bars i', { scaleY: 0 });
  type.n = 0;
  scan.p = 0;
  renderCmd();
  applyScan();
}

resetStage();

const tl = gsap.timeline({ paused: true });
tl.to(type, { n: CMD.length, duration: CMD.length / TYPE_CPS, ease: 'none', onUpdate: renderCmd }, 0)
  .set(out1, { autoAlpha: 1 }, 0.6)
  .set(out2, { autoAlpha: 1 }, 0.8)
  .to(scan, { p: 1, duration: SCAN_DUR, ease: 'none', onUpdate: applyScan }, SCAN_AT)
  .set(scanBar, { autoAlpha: 0 }, SCAN_AT + SCAN_DUR)
  .set(consoleView, { autoAlpha: 0 }, SCAN_AT + SCAN_DUR)
  .fromTo(
    '[data-boot]',
    { autoAlpha: 0, y: 18 },
    { autoAlpha: 1, y: 0, duration: BOOT_DUR, ease: 'power3.out', stagger: BOOT_STAGGER, immediateRender: false },
    BOOT_AT
  )
  .fromTo(
    '[data-art]',
    { autoAlpha: 0, y: 18 },
    { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out', immediateRender: false },
    BOOT_AT + 0.08
  )
  .fromTo(
    '.bars i',
    { scaleY: 0 },
    { scaleY: 1, duration: 0.4, ease: 'power2.out', stagger: 0.04, immediateRender: false },
    BOOT_AT + 0.1
  );

function run() {
  if (tl.isActive()) return;
  resetStage();
  tl.restart();
}

function backToConsole() {
  tl.pause(0);
  resetStage();
}

document.querySelector('.run-btn').addEventListener('click', run);
document.querySelector('.back-btn').addEventListener('click', backToConsole);
