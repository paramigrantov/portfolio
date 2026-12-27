/* whenSettled(el, ready, run, left): calls run() when el is well inside the window and the page is not flying past it.
   It does not wait for the page to stand still: a motion that starts after a pause looks like a late download.
   Slower than SLOW px per ms: starts at once. Faster: STILL ms after the last movement.
   Close to the lower edge (a low window): once the page has rested for REST ms and el is seen whole.
   ready() is called a screen in advance and may return a promise (pictures), so nothing is loaded in front of the visitor.
   Without left it happens once. With it, every time el comes back: once el is completely out of the window, left() is called and the wait starts again.
   Returns a function that cancels the wait */
(() => {
  const STILL = 90, SLOW = 0.8, REST = 250;
  window.whenSettled = (el, ready, run, left) => {
    let loaded = false, loading = false, moved = 0, last = window.scrollY, speed = 0, timer = 0, near = false, played = false;
    const placed = (rest) => {
      const r = el.getBoundingClientRect(), vh = window.innerHeight, page = document.documentElement;
      if (!r.height || document.visibilityState !== 'visible') return false;
      const seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const end = window.scrollY + vh >= page.scrollHeight - 4;
      return seen >= Math.min(r.height, vh) * 0.75 && (end || r.bottom <= vh * (rest ? 1 : 0.88) || r.top <= vh * 0.25);
    };
    const tick = () => {
      clearTimeout(timer);
      if (!near || played) return;
      const now = performance.now();
      if (!loading) { loading = true; Promise.resolve(ready()).then(() => { loaded = true; tick(); }); }
      /* while the place is wrong, the next scroll wakes it up */
      if (!loaded || !placed(true)) return;
      if (!placed(now - moved >= REST)) { timer = setTimeout(tick, 60); return; }
      if (now - moved >= STILL || speed < SLOW) { if (left) played = true; else stop(); run(); return; }
      timer = setTimeout(tick, 30);
    };
    const onScroll = () => {
      const now = performance.now(), y = window.scrollY;
      speed += (Math.abs(y - last) / Math.max(8, now - moved) - speed) * 0.3;
      last = y; moved = now; tick();
    };
    const io = new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; tick(); }, { rootMargin: '100% 0px' });
    const out = left && new IntersectionObserver((list) => { if (played && !list[list.length - 1].isIntersecting) { played = false; left(); tick(); } });
    const stop = () => { near = false; clearTimeout(timer); io.disconnect(); out && out.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); document.removeEventListener('visibilitychange', tick); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('visibilitychange', tick);
    io.observe(el);
    out && out.observe(el);
    return stop;
  };
})();
