/* ==========================================================================
   Sasha & Kirill — New Year Edition
   Навигация, бегущая строка, появление при скролле, параллакс,
   снег и золотые/рубиновые искры по клику на финальную кнопку.
   ========================================================================== */
(() => {
  'use strict';

  const doc = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ======================================================================
     1. Полноэкранная навигация
     ====================================================================== */
  const topbar = $('.topbar');
  const main = $('main');
  const finale = $('.finale');
  const navOverlay = $('#site-nav');
  const navOpenBtn = $('[data-nav-open]');
  const navCloseBtn = $('[data-nav-close]');
  const canvas = $('#celebration-canvas');
  const toast = $('#toast');
  let lastFocused = null;

  function setBackgroundInert(isInert) {
    [topbar, main, finale, canvas, toast].forEach((el) => {
      if (!el) return;
      if (isInert) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }

  function openNav() {
    if (!navOverlay || navOverlay.classList.contains('is-open')) return;
    lastFocused = document.activeElement;
    navOverlay.classList.add('is-open');
    navOverlay.setAttribute('aria-hidden', 'false');
    if (navOpenBtn) navOpenBtn.setAttribute('aria-expanded', 'true');
    body.classList.add('nav-open');
    setBackgroundInert(true);
    window.requestAnimationFrame(() => {
      if (navCloseBtn) navCloseBtn.focus({ preventScroll: true });
    });
  }

  function closeNav(returnFocus = true) {
    if (!navOverlay || !navOverlay.classList.contains('is-open')) return;
    navOverlay.classList.remove('is-open');
    navOverlay.setAttribute('aria-hidden', 'true');
    if (navOpenBtn) navOpenBtn.setAttribute('aria-expanded', 'false');
    body.classList.remove('nav-open');
    setBackgroundInert(false);
    if (returnFocus) {
      const target = lastFocused && document.contains(lastFocused) ? lastFocused : navOpenBtn;
      if (target) target.focus({ preventScroll: true });
    }
  }

  if (navOpenBtn) navOpenBtn.addEventListener('click', openNav);
  if (navCloseBtn) navCloseBtn.addEventListener('click', () => closeNav(true));

  document.addEventListener('keydown', (event) => {
    if (!navOverlay || !navOverlay.classList.contains('is-open')) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeNav(true);
      return;
    }

    if (event.key === 'Tab') {
      const focusable = $$('a[href], button:not([disabled])', navOverlay)
        .filter((el) => el.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!navOverlay.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ======================================================================
     2. Плавный скролл по якорям
     ====================================================================== */
  $$('main section[id], .finale[id]').forEach((section) => {
    section.setAttribute('tabindex', '-1');
  });

  function scrollToHash(hash) {
    const target = hash === '#top' ? null : document.querySelector(hash);
    if (hash !== '#top' && !target) return;
    const behavior = reduceMotion.matches ? 'auto' : 'smooth';

    if (hash === '#top') {
      window.scrollTo({ top: 0, behavior });
    } else {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior, block: 'start' });
    }

    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', hash);
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
    if (!link) return;

    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;

    const target = hash === '#top' ? doc : document.querySelector(hash);
    if (hash !== '#top' && !target) return;

    event.preventDefault();
    const overlayWasOpen = navOverlay && navOverlay.classList.contains('is-open');

    if (overlayWasOpen) {
      closeNav(false);
      window.setTimeout(() => scrollToHash(hash), 340);
    } else {
      scrollToHash(hash);
    }
  });

  /* ======================================================================
     3. Появление секций при прокрутке (IntersectionObserver)
     ====================================================================== */
  const revealElements = $$('[data-reveal]');
  let revealObserver = null;

  function revealAll() {
    revealElements.forEach((el) => el.classList.add('is-visible'));
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
  }

  function initReveal() {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -6% 0px'
    });

    revealElements.forEach((el) => revealObserver.observe(el));
  }

  initReveal();

  /* ======================================================================
     4. Бегущая строка (бесшовная, скорость зависит от ширины)
     ====================================================================== */
  const marquee = $('[data-marquee]');
  const marqueeTrack = $('[data-marquee-track]');
  const marqueeBase = $('[data-marquee-group]');
  const marqueeBaseHTML = marqueeBase ? marqueeBase.innerHTML : '';
  let marqueeResizeTimer = null;

  function buildMarquee() {
    if (!marquee || !marqueeTrack || !marqueeBaseHTML) return;

    const viewportWidth = marquee.clientWidth || window.innerWidth || 1;
    marqueeTrack.classList.remove('is-ready');
    marqueeTrack.style.animation = 'none';
    marqueeTrack.innerHTML = '';

    // Измеряем один набор фраз
    const unit = document.createElement('div');
    unit.className = 'marquee__group';
    unit.innerHTML = marqueeBaseHTML;
    marqueeTrack.appendChild(unit);
    const unitWidth = unit.getBoundingClientRect().width || 1;

    // Половина ленты должна быть не короче экрана
    const copies = Math.max(1, Math.ceil(viewportWidth / unitWidth) + 1);
    marqueeTrack.innerHTML = '';

    const half = document.createElement('div');
    half.className = 'marquee__group';
    for (let i = 0; i < copies; i += 1) {
      half.insertAdjacentHTML('beforeend', marqueeBaseHTML);
    }
    const secondHalf = half.cloneNode(true);
    marqueeTrack.append(half, secondHalf);

    const halfWidth = half.getBoundingClientRect().width || 1;
    const duration = Math.max(24, halfWidth / 78);
    marqueeTrack.style.setProperty('--marquee-duration', `${duration.toFixed(2)}s`);

    // Перезапускаем анимацию с нуля
    void marqueeTrack.offsetWidth;
    marqueeTrack.style.animation = '';
    marqueeTrack.classList.add('is-ready');
  }

  buildMarquee();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(buildMarquee).catch(() => {});
  }

  window.addEventListener('resize', () => {
    window.clearTimeout(marqueeResizeTimer);
    marqueeResizeTimer = window.setTimeout(buildMarquee, 160);
  }, { passive: true });

  // Останавливаем ленту, когда она вне экрана
  if (marquee && marqueeTrack && 'IntersectionObserver' in window) {
    const marqueeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        marqueeTrack.classList.toggle('is-paused', !entry.isIntersecting);
      });
    }, { threshold: 0 });
    marqueeObserver.observe(marquee);
  }

  /* ======================================================================
     5. Лёгкий параллакс фото в Hero
     ====================================================================== */
  const hero = $('#hero');
  const heroImg = $('.hero__img');
  let heroTicking = false;

  function updateHeroParallax() {
    heroTicking = false;
    if (!hero || !heroImg) return;

    if (reduceMotion.matches) {
      heroImg.style.setProperty('--hero-y', '0px');
      return;
    }

    const rect = hero.getBoundingClientRect();
    if (rect.bottom < -100 || rect.top > window.innerHeight) return;

    const scrolled = Math.max(0, -rect.top);
    const y = Math.min(scrolled * 0.24, 96);
    heroImg.style.setProperty('--hero-y', `${y.toFixed(1)}px`);
  }

  window.addEventListener('scroll', () => {
    if (heroTicking) return;
    heroTicking = true;
    window.requestAnimationFrame(updateHeroParallax);
  }, { passive: true });

  window.addEventListener('resize', updateHeroParallax, { passive: true });
  updateHeroParallax();

  /* ======================================================================
     6. Снег и искры на canvas
     ====================================================================== */
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  const celebrateBtn = $('#celebrate');

  const MAX_PARTICLES = 1300;
  const SNOW_RATE = 34;
  const SNOW_DURATION = 5600;

  const SPARK_COLORS = {
    gold: '#E6C27A',
    lightGold: '#FFE7B0',
    cream: '#FFF3DF',
    ruby: '#D9384A',
    deepRuby: '#A31F31',
    rose: '#FF7C89'
  };

  let sprites = null;
  let cw = 0;
  let ch = 0;
  let dpr = 1;
  let particles = [];
  let rafId = null;
  let lastFrame = 0;
  let snowAccumulator = 0;
  let snowUntil = 0;
  let toastTimer = null;
  let celebrateResetTimer = null;

  function hexToRgb(hex) {
    const value = parseInt(hex.slice(1), 16);
    return `${(value >> 16) & 255},${(value >> 8) & 255},${value & 255}`;
  }

  function createSpriteCanvas(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }

  function makeGlowSprite(hex, size = 64) {
    const c = createSpriteCanvas(size);
    const g = c.getContext('2d');
    const mid = size / 2;
    const [r, gr, b] = hexToRgb(hex).split(',').map(Number);
    const grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
    grad.addColorStop(0, 'rgba(255,255,255,0.96)');
    grad.addColorStop(0.16, `rgba(${Math.min(255, r + 70)},${Math.min(255, gr + 60)},${Math.min(255, b + 50)},0.95)`);
    grad.addColorStop(0.4, `rgba(${r},${gr},${b},0.56)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function makeStarSprite(hex, size = 64) {
    const c = createSpriteCanvas(size);
    const g = c.getContext('2d');
    const mid = size / 2;
    const outer = size * 0.36;
    const inner = outer * 0.22;
    g.translate(mid, mid);
    g.shadowColor = hex;
    g.shadowBlur = 10;
    g.fillStyle = hex;
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const radius = i % 2 === 0 ? outer : inner;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.beginPath();
    g.arc(0, 0, size * 0.045, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function makeSnowflakeSprite(size = 64) {
    const c = createSpriteCanvas(size);
    const g = c.getContext('2d');
    const mid = size / 2;
    const radius = size * 0.37;
    g.translate(mid, mid);
    g.strokeStyle = 'rgba(255,250,247,0.95)';
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.lineCap = 'round';
    g.shadowColor = 'rgba(255,255,255,0.75)';
    g.shadowBlur = 3;

    for (let i = 0; i < 6; i += 1) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -radius);
      g.stroke();

      g.lineWidth = 1.5;
      [[0.52, 0.24], [0.76, 0.17]].forEach(([distance, length]) => {
        g.beginPath();
        g.moveTo(0, -radius * distance);
        g.lineTo(-radius * length, -radius * (distance + length * 0.85));
        g.moveTo(0, -radius * distance);
        g.lineTo(radius * length, -radius * (distance + length * 0.85));
        g.stroke();
      });
      g.restore();
    }

    g.beginPath();
    g.arc(0, 0, 2.2, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function initSprites() {
    if (sprites) return;
    sprites = {};
    Object.entries(SPARK_COLORS).forEach(([name, hex]) => {
      sprites[name] = {
        glow: makeGlowSprite(hex),
        star: makeStarSprite(hex),
        rgb: hexToRgb(hex)
      };
    });
    sprites.snowDot = makeGlowSprite('#FFF8F5');
    sprites.snowflake = makeSnowflakeSprite();
  }

  function resizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnSnow(initial) {
    const flake = Math.random() < 0.24;
    const size = flake ? 2.5 + Math.random() * 2.3 : 1.2 + Math.random() * 2.5;
    const baseX = Math.random() * (cw + 100) - 50;
    const y = initial
      ? Math.random() * (ch * 0.9) - ch * 0.12
      : -18 - Math.random() * 30;

    particles.push({
      kind: 'snow',
      baseX,
      x: baseX,
      y,
      size,
      vy: 34 + size * 11 + Math.random() * 34,
      wind: 5 + Math.random() * 15,
      drift: 12 + Math.random() * 32,
      freq: 0.45 + Math.random() * 0.95,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * (flake ? 1.3 : 0.35),
      alpha: 0.48 + Math.random() * 0.48,
      flake
    });
  }

  function spawnSpark(x, y, angle, speed, options = {}) {
    const palette = ['gold', 'lightGold', 'cream', 'gold', 'ruby', 'rose', 'ruby', 'deepRuby'];
    const colorKey = options.colorKey || palette[(Math.random() * palette.length) | 0];
    const source = sprites[colorKey];
    const isStar = Boolean(options.star);

    particles.push({
      kind: 'spark',
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: options.size || (isStar ? 3 + Math.random() * 3.4 : 1.1 + Math.random() * 2.2),
      life: options.life || (isStar ? 2.2 + Math.random() * 2 : 1.3 + Math.random() * 2.1),
      age: 0,
      drag: options.drag || (isStar ? 0.9 : 0.55 + Math.random() * 0.6),
      gravity: options.gravity || (isStar ? 70 + Math.random() * 100 : 380 + Math.random() * 260),
      source,
      isStar,
      streak: !isStar && Math.random() < 0.8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 6,
      seed: Math.random() * 10
    });
  }

  function launchCelebration(cx, cy) {
    initSprites();
    resizeCanvas();

    const now = performance.now();
    snowUntil = Math.max(snowUntil, now + SNOW_DURATION);
    snowAccumulator = 0;

    // Лёгкий «уже идущий» снегопад — чтобы снег появился сразу по всей высоте
    for (let i = 0; i < 72; i += 1) spawnSnow(true);
    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }

    const power = Math.max(0.72, Math.min(1, cw / 1440));

    // Вспышка искр из кнопки
    for (let i = 0; i < 96; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.55;
      const speed = (170 + Math.pow(Math.random(), 0.72) * 620) * power;
      spawnSpark(cx, cy, angle, speed, {
        size: 1 + Math.random() * 2.2,
        life: 1.25 + Math.random() * 1.9
      });
    }

    // Золотые и рубиновые звёздочки
    for (let i = 0; i < 22; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
      const colorKey = Math.random() < 0.66 ? 'gold' : (Math.random() < 0.5 ? 'lightGold' : 'rose');
      spawnSpark(cx, cy, angle, (110 + Math.random() * 400) * power, {
        star: true,
        colorKey,
        size: 3.2 + Math.random() * 3.4,
        life: 2.4 + Math.random() * 2.1,
        gravity: 110 + Math.random() * 110,
        drag: 0.92
      });
    }

    // Две боковые пушки
    [-1, 1].forEach((side) => {
      const originX = side < 0 ? -14 : cw + 14;
      const originY = ch + 16;
      for (let i = 0; i < 66; i += 1) {
        const angle = -Math.PI / 2 + side * 0.35 + (Math.random() - 0.5) * 0.4;
        const speed = (740 + Math.random() * 620) * power;
        spawnSpark(originX, originY, angle, speed, {
          size: 1.2 + Math.random() * 2.1,
          life: 2 + Math.random() * 1.9,
          gravity: 460 + Math.random() * 230,
          drag: 0.7 + Math.random() * 0.35
        });

        if (i % 8 === 0) {
          spawnSpark(originX, originY, angle + (Math.random() - 0.5) * 0.2, speed * 0.8, {
            star: true,
            colorKey: Math.random() < 0.6 ? 'gold' : 'rose',
            size: 3 + Math.random() * 3,
            life: 2.6 + Math.random() * 1.8,
            gravity: 140,
            drag: 0.9
          });
        }
      }
    });

    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }

    if (!rafId) {
      lastFrame = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  function renderFrame(now) {
    rafId = null;
    if (!ctx || !sprites) return;

    const rawDelta = (now - lastFrame) / 1000;
    const dt = Math.min(0.034, Math.max(0.001, rawDelta || 0.016));
    lastFrame = now;

    // Непрерывное рождение снежинок
    if (now < snowUntil) {
      snowAccumulator += dt * SNOW_RATE;
      while (snowAccumulator >= 1) {
        snowAccumulator -= 1;
        if (particles.length < MAX_PARTICLES) spawnSnow(false);
      }
    }

    ctx.clearRect(0, 0, cw, ch);

    // Сначала снег
    ctx.globalCompositeOperation = 'source-over';
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      if (p.kind !== 'snow') continue;

      p.phase += p.freq * dt;
      p.baseX += p.wind * dt;
      p.y += p.vy * dt;
      p.x = p.baseX + Math.sin(p.phase) * p.drift;
      p.rot += p.vrot * dt;

      if (p.y > ch + 30 || p.x < -110 || p.x > cw + 110) {
        particles.splice(i, 1);
        continue;
      }

      const sprite = p.flake ? sprites.snowflake : sprites.snowDot;
      const size = p.flake ? p.size * 3.5 : p.size * 4.2;
      ctx.globalAlpha = p.alpha;
      if (p.flake) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, p.x - size / 2, p.y - size / 2, size, size);
      }
    }

    // Затем искры — в аддитивном режиме
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      if (p.kind !== 'spark') continue;

      p.px = p.x;
      p.py = p.y;
      const damping = Math.exp(-p.drag * dt);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.age += dt;
      p.rot += p.vrot * dt;

      if (p.age >= p.life || p.y > ch + 70 || p.x < -90 || p.x > cw + 90) {
        particles.splice(i, 1);
        continue;
      }

      const progress = p.age / p.life;
      const fade = (1 - progress) * (1 - progress) * Math.min(1, p.age * 20);
      const alpha = Math.max(0, fade * (p.isStar ? 0.72 + 0.28 * Math.sin(p.age * 11 + p.seed) : 1));

      if (p.isStar) {
        const size = p.size * 8;
        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(p.source.star, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        const speed = Math.hypot(p.vx, p.vy);
        if (p.streak && speed > 34) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(${p.source.rgb},${(alpha * 0.62).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.6, p.size * 0.72);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }

        const size = p.size * 9 + Math.min(10, speed * 0.008);
        ctx.globalAlpha = alpha;
        ctx.drawImage(p.source.glow, p.x - size / 2, p.y - size / 2, size, size);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    if (particles.length > 0 || now < snowUntil) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      ctx.clearRect(0, 0, cw, ch);
    }
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 3800);
  }

  function handleCelebrate() {
    if (!celebrateBtn) return;

    celebrateBtn.classList.remove('is-celebrating');
    void celebrateBtn.offsetWidth;
    celebrateBtn.classList.add('is-celebrating');
    window.clearTimeout(celebrateResetTimer);
    celebrateResetTimer = window.setTimeout(() => {
      celebrateBtn.classList.remove('is-celebrating');
    }, 1300);

    showToast('С Новым годом, родная! ✨');

    if (reduceMotion.matches || !ctx) return;

    const rect = celebrateBtn.getBoundingClientRect();
    launchCelebration(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  if (celebrateBtn) {
    celebrateBtn.addEventListener('click', handleCelebrate);
    celebrateBtn.addEventListener('animationend', (event) => {
      if (event.animationName === 'celebrateRing') {
        celebrateBtn.classList.remove('is-celebrating');
      }
    });
  }

  if (canvas && ctx) {
    resizeCanvas();
  }

  window.addEventListener('resize', () => {
    if (!canvas || !ctx) return;
    resizeCanvas();
    if (rafId) {
      ctx.clearRect(0, 0, cw, ch);
    }
  }, { passive: true });

  // Реакция на смену системной настройки уменьшения движения
  const onMotionPreferenceChange = () => {
    if (reduceMotion.matches) {
      revealAll();
      if (heroImg) heroImg.style.setProperty('--hero-y', '0px');
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
        particles = [];
        if (ctx) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
          ctx.clearRect(0, 0, cw, ch);
        }
      }
    }
    buildMarquee();
  };

  if (typeof reduceMotion.addEventListener === 'function') {
    reduceMotion.addEventListener('change', onMotionPreferenceChange);
  } else if (typeof reduceMotion.addListener === 'function') {
    reduceMotion.addListener(onMotionPreferenceChange);
  }
})();
