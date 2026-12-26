/* لقيته La2eeto */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) $('#stage svg').pauseAnimations();

  /* القائمة */
  const nav = $('#nav'), menu = $('#menu'), burger = $('#burger');
  const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

  /* صور ناقصة */
  $$('.shot img').forEach(img => {
    const miss = () => img.classList.add('missing');
    img.addEventListener('error', miss);
    if (img.complete && !img.naturalWidth) miss();
  });

  /* ظهور العناصر والعدّادات */
  const count = el => {
    const to = +el.dataset.to, t0 = performance.now();
    const step = now => {
      const p = Math.max(0, Math.min(1, (now - t0) / 1200));
      el.textContent = Math.round(to * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    if (!calm) $$('[data-to]', en.target).forEach(count);
    io.unobserve(en.target);
  }), { threshold: .12 });
  $$('.rv').forEach(el => io.observe(el));

  /* ترتيب صحيح للنص العربي داخل المخططات */
  $$('.fig text').forEach(t => {
    if (/[\u0600-\u06FF]/.test(t.textContent) && getComputedStyle(t).textAnchor === 'middle') t.style.direction = 'rtl';
  });

  /* المخططات */
  $$('.draw:not(.ret)').forEach(p => p.setAttribute('pathLength', '1'));
  const viewer = $('.viewer'), tabs = $$('[role=tab]'), panels = $$('.panel');
  const play = panel => { panel.classList.remove('play'); void panel.offsetWidth; panel.classList.add('play'); };
  const select = tab => {
    tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    panels.forEach(p => p.classList.toggle('on', p.id === tab.getAttribute('aria-controls')));
    play($('.panel.on'));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = tabs[(i + d + tabs.length) % tabs.length];
      select(next); next.focus();
    });
  });
  new IntersectionObserver((es, o) => es.forEach(en => {
    if (en.isIntersecting) { play($('.panel.on')); o.disconnect(); }
  }), { threshold: .15 }).observe(viewer);
  const zoom = $('#zoom');
  const setZoom = on => {
    viewer.classList.toggle('big', on);
    viewer.classList.add('in');
    $('#diagrams').style.zIndex = on ? 80 : '';
    $('#diagrams').style.position = on ? 'relative' : '';
    nav.style.visibility = on ? 'hidden' : '';
    document.body.style.overflow = on ? 'hidden' : '';
    zoom.textContent = on ? 'Close' : 'Enlarge diagram';
  };
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('big')));
  addEventListener('keydown', e => { if (e.key === 'Escape') { setZoom(false); setMenu(false); } });

  /* حاسبة المطابقة */
  const ranges = $$('.calc input');
  ranges.forEach(r => r.addEventListener('input', () => {
    r.nextElementSibling.textContent = r.value + '%';
    $('#score b').textContent = Math.round(ranges.reduce((s, x) => s + x.value * x.dataset.w / 100, 0));
  }));

  /* ── الطريق والدبوس المتحرك ── */
  const main = $('#main'), route = $('#route'), pin = $('#pin'), label = $('#pinLabel'), done = $('#done');
  const secs = $$('.sec');
  let stops = [], length = 0, startY = 0, endY = 0, curY = null, raf = 0, idle = 0;

  function build() {
    const w = route.clientWidth, mid = w / 2, amp = w * .24;
    const pts = secs.map((s, i) => ({
      x: mid + (i === 0 || i === secs.length - 1 ? 0 : i % 2 ? amp : -amp),
      y: s.offsetTop + (i === 0 ? innerHeight * .34 : Math.min(150, s.offsetHeight / 3)),
      sec: s
    }));
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], k = (b.y - a.y) / 2;
      d += ` C${a.x} ${a.y + k} ${b.x} ${b.y - k} ${b.x} ${b.y}`;
    }
    $$('#routeSvg path').forEach(p => p.setAttribute('d', d));
    length = done.getTotalLength();
    done.style.strokeDasharray = length;
    startY = pts[0].y; endY = pts.at(-1).y;
    const box = $('#stops');
    box.innerHTML = '';
    stops = pts.map(p => {
      const b = document.createElement('button');
      b.className = 'stop';
      b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
      b.setAttribute('aria-label', p.sec.dataset.title);
      b.innerHTML = `<span>${p.sec.dataset.title}</span>`;
      b.onclick = () => p.sec.scrollIntoView();
      box.append(b);
      return { el: b, ...p };
    });
    request();
  }

  /* المسار ينزل دائمًا لأسفل، فنبحث عن الطول الموافق لارتفاع معيّن */
  function lengthAt(y) {
    let lo = 0, hi = length;
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2;
      done.getPointAtLength(m).y < y ? lo = m : hi = m;
    }
    return lo;
  }

  function frame() {
    raf = 0;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const t = Math.min(1, Math.max(0, scrollY / max));
    const goal = Math.min(endY, Math.max(startY, scrollY - main.offsetTop + innerHeight * (.34 + .5 * t)));
    const target = t > .995 ? endY : goal;
    if (curY === null || calm) curY = target;
    const delta = target - curY;
    curY += delta * .12;
    if (Math.abs(target - curY) < .5) curY = target;

    const L = lengthAt(curY), p = done.getPointAtLength(L), q = done.getPointAtLength(Math.min(length, L + 14));
    pin.style.transform = `translate(${p.x}px,${p.y}px)`;
    pin.style.setProperty('--tilt', Math.max(-18, Math.min(18, (q.x - p.x) * 2.4)) + 'deg');
    done.style.strokeDashoffset = length - L;

    let here = stops[0];
    stops.forEach(s => {
      const passed = s.y <= curY + 2;
      s.el.classList.toggle('passed', passed);
      if (passed) here = s;
    });
    label.textContent = here.sec.dataset.title;
    pin.classList.toggle('arrived', curY >= endY - 4);
    $('#bar').style.transform = `scaleX(${t})`;
    nav.classList.toggle('stuck', scrollY > 10);
    $$('a', menu).forEach(a => a.classList.toggle('on', a.hash === '#' + here.sec.id));

    if (curY !== target) {
      pin.classList.add('moving');
      clearTimeout(idle);
      idle = setTimeout(() => pin.classList.remove('moving'), 700);
      request();
    }
  }
  function request() { if (!raf) raf = requestAnimationFrame(frame); }

  addEventListener('scroll', request, { passive: true });
  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(build, 120); }).observe(main);
  build();

  /* ── الخلفية: عدسة تبحث عن الحاجات الضايعة مع السكرول ── */
  const things = $$('.thing'), lens = $('#lens');
  let lx = innerWidth * .2, ly = innerHeight * .5, sraf = 0, pos = scrollY;

  function scene() {
    sraf = 0;
    const W = innerWidth, H = innerHeight, span = H + 240;
    const max = Math.max(1, document.documentElement.scrollHeight - H);
    pos = calm ? 0 : pos + (scrollY - pos) * .1;
    const pts = things.map((el, i) => {
      const edge = [.07, .9, .2, .76, .12, .84, .3, .66, .05, .8][i];
      const x = W * edge;
      const y = (((i * span / things.length * 3 - pos * (.25 + (i % 3) * .09)) % span) + span) % span - 120;
      el.style.transform = `translate(${x}px,${y}px) rotate(${(i % 2 ? 1 : -1) * (12 + pos * .07)}deg)`;
      return { el, x, y };
    });

    /* العدسة تتجه لأقرب حاجة ظاهرة من نقطة بحث تتحرك مع السكرول */
    const p = pos / max;
    const sx = W * (.5 - .4 * Math.cos(p * Math.PI * 7)), sy = H * (.55 + .2 * Math.sin(p * Math.PI * 11));
    const seen = pts.filter(t => t.y > 90 && t.y < H - 60);
    const aim = seen.sort((a, b) => Math.hypot(a.x - sx, a.y - sy) - Math.hypot(b.x - sx, b.y - sy))[0] || { x: sx, y: sy };
    lx = calm ? aim.x : lx + (aim.x - lx) * .08;
    ly = calm ? aim.y : ly + (aim.y - ly) * .08;
    lens.style.transform = `translate(${lx}px,${ly}px) rotate(${Math.sin(p * 30) * 14}deg)`;
    pts.forEach(t => t.el.classList.toggle('found', Math.hypot(t.x - lx, t.y - ly) < 70));

    if (!calm && (Math.abs(scrollY - pos) > .5 || Math.hypot(aim.x - lx, aim.y - ly) > 1)) wake();
  }
  function wake() { if (!sraf) sraf = requestAnimationFrame(scene); }
  if (!calm) addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake, { passive: true });
  wake();
})();
