/* whenSettled(el, run): calls run() once, when el is well inside the window and the page has stopped scrolling,
   so that a short animation starts where the eye already is and not at the very edge of the screen.
   Slow, endless scrolling (under SLOW px per ms) does not hold it back for longer than HOLD.
   ready() may return a promise (pictures): it is awaited first, and if the page has moved on meanwhile, the wait starts again.
   Returns a function that cancels the wait */
(() => {
  const STILL = 380, HOLD = 900, SLOW = 0.45;
  window.whenSettled = (el, ready, run) => {
    let loaded = false, loading = false, moved = 0, last = window.scrollY, speed = 0, since = 0, timer = 0, near = false;
    const placed = () => {
      const r = el.getBoundingClientRect(), vh = window.innerHeight, page = document.documentElement;
      if (!r.height || document.visibilityState !== 'visible') return false;
      const seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const end = window.scrollY + vh >= page.scrollHeight - 4;
      return seen >= Math.min(r.height, vh) * 0.75 && (end || r.bottom <= vh * 0.8 || r.top <= vh * 0.25);
    };
    const tick = () => {
      clearTimeout(timer);
      if (!near) return;
      const now = performance.now();
      if (!placed()) since = 0;
      else {
        since = since || now;
        if (!loading) { loading = true; Promise.resolve(ready()).then(() => { loaded = true; tick(); }); }
        if (loaded && (now - moved >= STILL || (speed < SLOW && now - since >= HOLD))) { stop(); run(); return; }
      }
      /* while nothing moves and the place is wrong, the next scroll wakes it up */
      if (since) timer = setTimeout(tick, 60);
    };
    const onScroll = () => {
      const now = performance.now(), y = window.scrollY;
      speed += (Math.abs(y - last) / Math.max(8, now - moved) - speed) * 0.3;
      last = y; moved = now; tick();
    };
    const io = new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; since = 0; tick(); });
    const stop = () => { near = false; clearTimeout(timer); io.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); document.removeEventListener('visibilitychange', tick); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('visibilitychange', tick);
    io.observe(el);
    return stop;
  };
})();
