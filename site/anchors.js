/* Menu links from one page to a section of another: "../#experience".
   The page draws itself after the browser has looked for the section, so the browser stays at the top.
   This waits for the section, goes to it and holds it in place while pictures and fonts load, until the visitor moves the page. */
(function () {
  if (window.Anchors) return;
  window.Anchors = true;
  var KEY = "go-to-section", HOLD = 1500, WAIT = 6000;
  function name(path) { try { return decodeURIComponent(path).split("/").pop(); } catch (e) { return path; } }

  // the name of the section is also kept for a moment, in case the viewer drops it from the address
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href*='.html#']");
    if (!a) return;
    try {
      var u = new URL(a.getAttribute("href"), document.baseURI);
      sessionStorage.setItem(KEY, JSON.stringify({ page: name(u.pathname), id: u.hash.slice(1), at: Date.now() }));
    } catch (err) {}
  }, true);

  var id = location.hash.slice(1);
  try {
    var kept = JSON.parse(sessionStorage.getItem(KEY) || "null");
    sessionStorage.removeItem(KEY);
    if (!id && kept && kept.page === name(location.pathname) && Date.now() - kept.at < 15000) id = kept.id;
  } catch (err) {}
  var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  if (!/^[A-Za-z][\w-]*$/.test(id) || (nav && nav.type === "back_forward")) return;

  var start = performance.now(), found = 0, over = false;
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (t) {
    window.addEventListener(t, function () { over = true; }, { passive: true, once: true });
  });
  function look() {
    if (over) return;
    var now = performance.now(), s = document.getElementById(id);
    if (s && s.offsetHeight) {
      if (!found) found = now;
      var gap = s.getBoundingClientRect().top - (parseFloat(getComputedStyle(s).scrollMarginTop) || 0);
      if (Math.abs(gap) > 1) s.scrollIntoView({ block: "start", behavior: "instant" });
    }
    if (found ? now - found < HOLD : now - start < WAIT) setTimeout(look, 60);
  }
  look();
})();
