import gsap from 'gsap';

// --- Tunables ---
const SLIDE_DURATION = 1.65;
const SLIDE_EASE = 'power3.inOut';
const STRETCH_SCALE_Y = 1.32;

const VIEWS = {
  overview: {
    kicker: 'Workspace · Overview',
    title: 'System Overview',
    desc: 'Real-time health and request throughput across 18 edge regions.',
    status: 'All regions nominal',
    metrics: [
      ['Requests / min', '48,920'],
      ['Median Latency', '24 ms'],
      ['Cache Hit Rate', '96.4%'],
    ],
  },
  analytics: {
    kicker: 'Workspace · Analytics',
    title: 'Traffic Analytics',
    desc: 'Unique sessions, conversion funnels, and regional bandwidth.',
    status: '+14.2% this week',
    metrics: [
      ['Active Sessions', '12,480'],
      ['Bounce Rate', '28.1%'],
      ['Avg. Duration', '4m 18s'],
    ],
  },
  projects: {
    kicker: 'Workspace · Projects',
    title: 'Active Projects',
    desc: 'Managed repositories connected to automated preview pipelines.',
    status: '12 repositories',
    metrics: [
      ['Production Apps', '8'],
      ['Preview Branches', '19'],
      ['Build Success', '99.1%'],
    ],
  },
  deployments: {
    kicker: 'Workspace · Deployments',
    title: 'Production Deployments',
    desc: 'Immutable release artifacts promoted across global edge PoPs.',
    status: '3 releases today',
    metrics: [
      ['Latest Build', '#4819'],
      ['Rollout Time', '11.4 s'],
      ['Zero-Downtime', '100%'],
    ],
  },
  logs: {
    kicker: 'Workspace · Edge Logs',
    title: 'Structured Edge Logs',
    desc: 'Sub-second stream of HTTP invocations and worker exceptions.',
    status: 'Streaming live',
    metrics: [
      ['Events / sec', '1,840'],
      ['Error Rate', '0.02%'],
      ['Retention', '30 days'],
    ],
  },
  billing: {
    kicker: 'Workspace · Billing',
    title: 'Usage & Billing',
    desc: 'Current cycle consumption and metered bandwidth allocation.',
    status: 'Pro Plan active',
    metrics: [
      ['Current Cycle', '$420.00'],
      ['Bandwidth Used', '1.8 TB'],
      ['Next Invoice', 'Nov 01'],
    ],
  },
  settings: {
    kicker: 'Workspace · Settings',
    title: 'Cluster Settings',
    desc: 'Access policies, SSO providers, and environment secrets.',
    status: 'SSO enforced',
    metrics: [
      ['Team Members', '16'],
      ['API Tokens', '9 active'],
      ['Audit Log', 'Enabled'],
    ],
  },
};

const indicator = document.querySelector('.nav-indicator');
const items = Array.from(document.querySelectorAll('.nav-item'));
const contentEl = document.querySelector('.content');

const kickerEl = document.getElementById('panel-kicker');
const titleEl = document.getElementById('panel-title');
const descEl = document.getElementById('panel-desc');
const statusEl = document.getElementById('panel-status');
const mLabels = [1, 2, 3].map((i) => document.getElementById(`m${i}-label`));
const mVals = [1, 2, 3].map((i) => document.getElementById(`m${i}-val`));

let activeBtn = items[0];
let slideTl = null;

function positionIndicatorImmediate(btn) {
  gsap.set(indicator, {
    y: btn.offsetTop,
    height: btn.offsetHeight,
    scaleY: 1,
  });
}

function selectItem(btn) {
  if (btn === activeBtn) return;
  activeBtn.classList.remove('is-active');
  btn.classList.add('is-active');
  activeBtn = btn;

  const targetY = btn.offsetTop;
  const targetH = btn.offsetHeight;
  const view = VIEWS[btn.dataset.id];

  if (slideTl) slideTl.kill();
  slideTl = gsap.timeline();

  slideTl.to(
    indicator,
    {
      y: targetY,
      height: targetH,
      duration: SLIDE_DURATION,
      ease: SLIDE_EASE,
    },
    0,
  );

  slideTl.to(
    indicator,
    {
      scaleY: STRETCH_SCALE_Y,
      duration: SLIDE_DURATION * 0.42,
      ease: 'power2.out',
    },
    0,
  );

  slideTl.to(
    indicator,
    {
      scaleY: 1,
      duration: SLIDE_DURATION * 0.58,
      ease: 'power3.out',
    },
    SLIDE_DURATION * 0.42,
  );

  if (view) {
    slideTl.to(
      contentEl,
      {
        opacity: 0.45,
        y: 6,
        duration: SLIDE_DURATION * 0.35,
        ease: 'power2.in',
        onComplete: () => {
          kickerEl.textContent = view.kicker;
          titleEl.textContent = view.title;
          descEl.textContent = view.desc;
          statusEl.textContent = view.status;
          view.metrics.forEach(([label, val], idx) => {
            mLabels[idx].textContent = label;
            mVals[idx].textContent = val;
          });
        },
      },
      0,
    );

    slideTl.to(
      contentEl,
      {
        opacity: 1,
        y: 0,
        duration: SLIDE_DURATION * 0.55,
        ease: 'power2.out',
      },
      SLIDE_DURATION * 0.35,
    );
  }
}

positionIndicatorImmediate(activeBtn);

items.forEach((btn) => {
  btn.addEventListener('click', () => selectItem(btn));
});

window.addEventListener('resize', () => {
  positionIndicatorImmediate(activeBtn);
});
