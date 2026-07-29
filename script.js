/* БЛИК — поведение страницы.
   Всё необязательное отключается при prefers-reduced-motion. */

(() => {
  'use strict';

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ── вступление ─────────────────────────────────────────── */
  requestAnimationFrame(() => document.body.classList.add('loaded'));

  /* ── плёнка прогресса + прилипшая шапка ─────────────────── */
  const bar = $('.scrollfilm i');
  const nav = $('#nav');
  let ticking = false;

  const onScroll = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = `scaleX(${h > 0 ? clamp(window.scrollY / h, 0, 1) : 0})`;
    if (nav) nav.classList.toggle('is-stuck', window.scrollY > 24);
    ticking = false;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ── мобильное меню ─────────────────────────────────────── */
  const burger = $('.burger');
  const menu = $('#mobilemenu');
  if (burger && menu) {
    const setOpen = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      menu.hidden = !open;
    };
    burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if (e.target.tagName === 'A') setOpen(false); });
  }

  /* ── появление блоков ───────────────────────────────────── */
  const targets = $$('.reveal');
  if ('IntersectionObserver' in window && !calm) {
    // соседи одной сетки выезжают лесенкой
    const groups = new Map();
    targets.forEach((el) => {
      const key = el.parentElement;
      const list = groups.get(key) || [];
      list.push(el);
      groups.set(key, list);
    });
    groups.forEach((list) => list.forEach((el, i) => {
      if (!el.style.getPropertyValue('--i')) el.style.setProperty('--i', i);
    }));

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    targets.forEach((el) => io.observe(el));

    // страховка: что попало в окно, но почему-то не проявилось — показываем
    const sweep = () => targets.forEach((el) => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.94 && r.bottom > 0) { el.classList.add('in'); io.unobserve(el); }
    });
    addEventListener('scroll', sweep, { passive: true });
    addEventListener('resize', sweep);
    setTimeout(sweep, 1200);
  } else {
    targets.forEach((el) => el.classList.add('in'));
  }

  /* ── счётчики в строке фактов ───────────────────────────── */
  const nice = (n) => n.toLocaleString('ru-RU').replace(/ /g, ' ');
  $$('.count').forEach((el) => {
    const to = Number(el.dataset.to || 0);
    const suffix = el.dataset.suffix || '';
    if (calm) { el.textContent = nice(to) + suffix; return; }
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const t0 = performance.now();
      const dur = 1400;
      const step = (t) => {
        const p = clamp((t - t0) / dur, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = nice(Math.round(to * eased)) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { run(); io.disconnect(); } }, { threshold: .4 });
      io.observe(el);
    } else run();
  });

  /* ── подпись страницы: «проведите по фото» ──────────────── */
  const frame = $('.compare__frame');
  const handle = $('#compareHandle');
  if (frame && handle) {
    let pos = 50;
    const paint = () => {
      frame.style.setProperty('--pos', pos + '%');
      handle.setAttribute('aria-valuenow', Math.round(pos));
      handle.setAttribute('aria-valuetext', Math.round(pos) + ' процентов');
    };
    const setFromX = (clientX) => {
      const r = frame.getBoundingClientRect();
      pos = clamp(((clientX - r.left) / r.width) * 100, 0, 100);
      paint();
    };

    let dragging = false;
    frame.addEventListener('pointerdown', (e) => {
      dragging = true;
      frame.setPointerCapture(e.pointerId);
      setFromX(e.clientX);
    });
    frame.addEventListener('pointermove', (e) => { if (dragging) setFromX(e.clientX); });
    const stop = (e) => {
      if (!dragging) return;
      dragging = false;
      if (frame.hasPointerCapture?.(e.pointerId)) frame.releasePointerCapture(e.pointerId);
    };
    frame.addEventListener('pointerup', stop);
    frame.addEventListener('pointercancel', stop);

    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 3;
      if (e.key === 'ArrowLeft')  { pos = clamp(pos - step, 0, 100); paint(); e.preventDefault(); }
      if (e.key === 'ArrowRight') { pos = clamp(pos + step, 0, 100); paint(); e.preventDefault(); }
      if (e.key === 'Home') { pos = 0;   paint(); e.preventDefault(); }
      if (e.key === 'End')  { pos = 100; paint(); e.preventDefault(); }
    });

    paint();

    // один раз показываем, что ручку можно тянуть
    if (!calm && 'IntersectionObserver' in window) {
      const hint = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        hint.disconnect();
        const t0 = performance.now();
        const wave = (t) => {
          const p = (t - t0) / 2200;
          if (p >= 1) { pos = 50; paint(); return; }
          pos = 50 + Math.sin(p * Math.PI * 2) * 26;
          paint();
          requestAnimationFrame(wave);
        };
        setTimeout(() => requestAnimationFrame(wave), 380);
      }, { threshold: .5 });
      hint.observe(frame);
    }
  }

  /* ── наклон карточек витрины ────────────────────────────── */
  if (!calm && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('.tilt').forEach((card) => {
      const reset = () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); };
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        card.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-y * 9).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', reset);
      card.addEventListener('blur', reset, true);
    });

    /* ── свечение за курсором в тёмной части ──────────────── */
    const glow = $('.pointerglow');
    const hero = $('.hero');
    if (glow && hero) {
      let raf = 0, gx = 0, gy = 0;
      addEventListener('pointermove', (e) => {
        gx = e.clientX; gy = e.clientY;
        const overHero = e.clientY < hero.getBoundingClientRect().bottom;
        document.body.classList.toggle('pointer-on', overHero);
        if (!raf) raf = requestAnimationFrame(() => {
          glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
          raf = 0;
        });
      }, { passive: true });
    }
  }
})();
