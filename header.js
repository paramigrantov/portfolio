/* Site header: leaves with the page, comes back on its own weight.
   Scrolling down: the header is lying on the page, so it rides away with it at the page's own pace.
   Scrolling back up: it is let go and slides in like a sheet of paper on a table: soft start, soft stop, no bounce.
   Both are one critically damped spring, so a change of direction halfway keeps the speed it had.
   - always in place at the top of the page and while a link in it has keyboard focus;
   - with Reduce Motion it changes place without moving. */
(function () {
  if (window.SiteHeader) return;
  window.SiteHeader = true;
  var DOWN = 24, UP = 8;    // spring stiffness, rad/s: DOWN keeps up with the page, UP settles in about 0.7 s
  var SLOP = 6;             // px of upward travel before it counts as intent, not a trembling finger
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var y = 0, v = 0, goal = 0, stiff = UP, up = 0, last = pos(), raf = 0, time = 0, idle = 0;

  function el() { return document.querySelector(".site-header"); }
  function pos() {
    var d = document.scrollingElement || document.documentElement;
    return Math.max(0, Math.min(d.scrollTop, d.scrollHeight - window.innerHeight)); // ignores rubber-band overscroll
  }
  function height() { var h = el(); return h ? h.offsetHeight : 0; }
  function held() { var h = el(), a = document.activeElement; return !!(h && a && h.contains(a) && a.matches(":focus-visible")); }

  function draw() {
    var h = el(); if (!h) return;
    h.style.transform = y ? "translate3d(0," + y.toFixed(2) + "px,0)" : "";
    h.style.visibility = y <= -h.offsetHeight ? "hidden" : "";
  }
  function step(now) {
    var dt = Math.min(0.032, (now - time) / 1000 || 0.016); time = now;
    // exact solution of a critically damped spring over dt
    var x = y - goal, b = v + stiff * x, e = Math.exp(-stiff * dt);
    y = goal + (x + b * dt) * e; v = (b - stiff * (x + b * dt)) * e;
    if (y > 0) { y = 0; v = 0; }
    if (Math.abs(y - goal) < 0.2 && Math.abs(v) < 4) { y = goal; v = 0; raf = 0; } else raf = requestAnimationFrame(step);
    draw();
  }
  function move(to, k) {
    goal = to; stiff = k;
    if (reduce.matches) { y = goal; v = 0; draw(); return; }
    if (!raf && y !== goal) { time = performance.now(); raf = requestAnimationFrame(step); }
  }

  function onScroll() {
    var p = pos(), d = p - last, H = height(); last = p;
    clearTimeout(idle);
    if (p <= 0 || held()) { up = 0; move(0, UP); return; }
    if (d > 0) {
      up = 0;
      move(reduce.matches ? -H : Math.max(-H, Math.min(goal, y) - d), DOWN);
      idle = setTimeout(function () { if (goal < 0) move(pos() > height() ? -height() : 0, UP); }, 160); // never stays half hidden
    } else if (d < 0) {
      up -= d;
      if (up > SLOP || goal === 0) move(0, UP);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("focusin", function () { if (held()) move(0, UP); });
  // a hidden header must still be reachable with Tab
  document.addEventListener("keydown", function (e) { var h = e.key === "Tab" && el(); if (h) h.style.visibility = ""; }, true);
})();
