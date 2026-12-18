/**
 * Motion layer. Everything here is progressive enhancement: without JS, or with
 * prefers-reduced-motion, content is shown in its final state and nothing loops.
 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ── Nav: hairline once the page is scrolled ───────────────── */
const nav = document.querySelector<HTMLElement>('.nav');
if (nav) {
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 8);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });
}

/* ── Count-up: animates the first number in "150,000+", "~24 MB"… ── */
function countUp(el: HTMLElement) {
  const text = el.textContent ?? '';
  const match = text.match(/\d[\d.,\s  ]*\d|\d/);
  if (!match) return;
  const raw = match[0];
  const target = Number(raw.replace(/\D/g, ''));
  if (!target) return;
  const sep = raw.match(/\D/)?.[0] ?? '';
  const format = (n: number) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n));
  const before = text.slice(0, match.index);
  const after = text.slice((match.index ?? 0) + raw.length);
  const duration = 1400;
  const start = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 4);
    el.textContent = before + format(Math.round(target * eased)) + after;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ── Scroll reveal: once, 18px rise ────────────────────────── */
const revealables = document.querySelectorAll<HTMLElement>('[data-reveal]');
if (reduced || !('IntersectionObserver' in window)) {
  revealables.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('is-in');
        el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
        io.unobserve(el);
      }
    },
    // Small screens reveal a bit early, so content is there when you arrive.
    { rootMargin: matchMedia('(max-width: 760px)').matches ? '0px 0px 10% 0px' : '0px 0px -6% 0px', threshold: 0.01 },
  );
  revealables.forEach((el) => io.observe(el));
}

/* ── Hero entrance: settle each element once its animation is done ── */
document.querySelectorAll<HTMLElement>('[data-hero-in], .app-toast').forEach((el) => {
  const done = (e: AnimationEvent) => {
    if (e.target !== el) return; // a child's animation bubbling up
    el.classList.add('is-in');
    el.removeEventListener('animationend', done);
  };
  el.addEventListener('animationend', done);
});

/* ── Hero window: tilted back at rest, flat once scrolled into ── */
const flatten = document.querySelector<HTMLElement>('[data-flatten]');
if (flatten && !reduced && matchMedia('(min-width: 761px)').matches) {
  let raf = 0;
  const update = () => {
    raf = 0;
    const r = flatten.getBoundingClientRect();
    // 1 when the window top sits low in the viewport, 0 once it reaches ~38% from the top.
    const p = Math.min(1, Math.max(0, (r.top - innerHeight * 0.38) / (innerHeight * 0.5)));
    flatten.style.setProperty('--tilt', p.toFixed(3));
  };
  update();
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(update); });
}

/* ── Tour: tabs that switch the screenshot, auto-advancing while in view ── */
const tour = document.querySelector<HTMLElement>('[data-tour]');
if (tour) {
  const tabs = [...tour.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')!)!);
  const caption = tour.querySelector<HTMLElement>('.tour-caption');
  const STEP = 6500;
  let current = 0;
  let auto = !reduced;
  let visible = false;
  let paused = false;
  let started = 0;
  let elapsed = 0;
  let raf = 0;

  const select = (i: number, focus = false) => {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((tab, n) => {
      const on = n === current;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      tab.style.setProperty('--p', on && auto ? '0' : '1');
      panels[n].classList.toggle('is-active', on);
      panels[n].tabIndex = on ? 0 : -1;
      if (on) panels[n].removeAttribute('aria-hidden');
      else panels[n].setAttribute('aria-hidden', 'true');
    });
    if (caption) caption.textContent = tabs[current].querySelector('.tour-tab-text')?.textContent ?? '';
    if (focus) {
      tabs[current].focus();
      tabs[current].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    }
    elapsed = 0;
    started = performance.now();
  };

  const tick = (now: number) => {
    raf = 0;
    if (!auto || !visible || paused) return;
    const p = Math.min(1, (elapsed + now - started) / STEP);
    tabs[current].style.setProperty('--p', p.toFixed(4));
    if (p >= 1) select(current + 1);
    raf = requestAnimationFrame(tick);
  };
  const run = () => { if (!raf && auto && visible && !paused) { started = performance.now(); raf = requestAnimationFrame(tick); } };
  // Only a running timer adds time: holding twice must not count the pause.
  const hold = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    elapsed += performance.now() - started;
  };

  // A choice by the visitor ends the autoplay for good.
  const stopAuto = () => { auto = false; hold(); tabs.forEach((t) => t.style.setProperty('--p', '1')); };

  const rtl = getComputedStyle(tour).direction === 'rtl';
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => { stopAuto(); select(i); });
    tab.addEventListener('keydown', (e) => {
      const side = rtl ? -1 : 1;
      const keys: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: side, ArrowLeft: -side };
      if (e.key in keys) { e.preventDefault(); stopAuto(); select(current + keys[e.key], true); }
      if (e.key === 'Home') { e.preventDefault(); stopAuto(); select(0, true); }
      if (e.key === 'End') { e.preventDefault(); stopAuto(); select(tabs.length - 1, true); }
    });
  });
  tour.addEventListener('pointerenter', () => { paused = true; hold(); });
  tour.addEventListener('pointerleave', () => { paused = false; run(); });
  // Keyboard and screen-reader users get a still tour: no slide moves under them.
  tour.addEventListener('focusin', stopAuto);

  // Decode every screenshot before the first switch, so a new panel never fades in empty.
  let warmed = false;
  const warm = () => {
    if (warmed) return;
    warmed = true;
    panels.forEach((panel) => {
      const img = panel.querySelector('img');
      if (!img) return;
      img.loading = 'eager';
      img.decode?.().catch(() => {});
    });
  };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) warm();
    }, { rootMargin: '600px 0px' }).observe(tour);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run(); else hold();
    }, { threshold: 0.35 }).observe(tour);
  } else {
    warm();
  }
  select(0);
}

/* ── Install replay: types a link, runs the steps, shows the game, loops ── */
const demo = document.querySelector<HTMLElement>('[data-demo]');
if (demo) {
  const typed = demo.querySelector<HTMLElement>('[data-demo-type]')!;
  const text = typed.dataset.text ?? '';
  const field = demo.querySelector<HTMLElement>('.demo-input')!;
  const steps = [...demo.querySelectorAll<HTMLElement>('.demo-step')];

  if (reduced || !('IntersectionObserver' in window)) {
    typed.textContent = text;
    demo.dataset.phase = 'static';
  } else {
    let token = 0;
    const wait = (ms: number, t: number) =>
      new Promise<void>((resolve, reject) => setTimeout(() => (t === token ? resolve() : reject()), ms));

    const play = async (t: number) => {
      typed.textContent = '';
      steps.forEach((s) => s.classList.remove('is-running', 'is-done'));
      demo.dataset.phase = 'type';
      await wait(500, t);
      for (let i = 1; i <= text.length; i++) {
        typed.textContent = text.slice(0, i);
        field.scrollLeft = field.scrollWidth; // narrow screens: follow the caret
        await wait(28 + Math.random() * 40, t);
      }
      await wait(350, t);
      field.scrollLeft = 0;
      demo.dataset.phase = 'press';
      await wait(220, t);
      demo.dataset.phase = 'run';
      for (const step of steps) {
        step.classList.add('is-running');
        await wait(750 + Math.random() * 450, t);
        step.classList.replace('is-running', 'is-done');
      }
      demo.dataset.phase = 'done';
      await wait(4200, t);
      play(t).catch(() => {});
    };

    new IntersectionObserver(([entry]) => {
      token++;
      if (entry.isIntersecting) play(token).catch(() => {});
    }, { threshold: 0.4 }).observe(demo);
  }
}

root.classList.add('motion-ready');
