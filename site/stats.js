/* What the visit counter (Umami) is told besides page views. Every event is sent once per page view, no personal data.
   Names are in Russian, because they are read by the owner of the site; both languages use the same names.
   - [data-read] headings: how far the page was read. A heading counts after it has stayed on screen for a moment;
   - showreel: watched for 10 seconds, watched to the end, a chapter was picked;
   - photos under the stone: started playing, looked through 3 photos, looked through all of them.
   Links and buttons with data-umami-event are counted by Umami itself. Without the counter nothing here happens. */
(function () {
  var sent = {}, queue = [], timer = null, tries = 0;
  function flush() {
    timer = null;
    if (window.umami && window.umami.track) { queue.splice(0).forEach(function (n) { window.umami.track(n); }); return; }
    if (++tries < 60) timer = setTimeout(flush, 1000);   // the counter loads on its own and may be late or blocked
  }
  function send(name) {
    if (sent[name]) return;
    sent[name] = true; queue.push(name);
    if (!timer) flush();
  }

  if ("IntersectionObserver" in window) {
    var wait = new Map();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        clearTimeout(wait.get(e.target));
        if (e.isIntersecting) wait.set(e.target, setTimeout(function () { io.unobserve(e.target); send(e.target.getAttribute("data-read")); }, 700));
      });
    }, { rootMargin: "0px 0px -15% 0px" });
    document.querySelectorAll("[data-read]").forEach(function (h) { io.observe(h); });
  }

  document.querySelectorAll("[data-reel]").forEach(function (reel) {
    var v = reel.querySelector("video"), last = null, seen = 0;
    if (!v) return;
    v.addEventListener("timeupdate", function () {
      var d = last === null ? 0 : v.currentTime - last; last = v.currentTime;
      if (d > 0 && d < 1.5) seen += d;                    // jumps between chapters are not watching
      if (seen >= 10) send("Ролик: смотрели 10 секунд");
      if (v.duration && seen >= v.duration * 0.9) send("Ролик: досмотрели до конца");
    });
    reel.addEventListener("click", function (e) { if (e.target.closest("[data-reel-ch]")) send("Ролик: выбрали главу"); });
  });

  document.querySelectorAll("photo-stone").forEach(function (ps) {
    function touched(e) {
      if (!e.target.closest(".ps-print, .ps-stone")) return;
      send("Фото: начали разбирать");
      setTimeout(function () {
        var n = (ps.landed || []).length, all = n + (ps.pile || []).length;
        if (n >= 3) send("Фото: посмотрели 3 снимка");
        if (n && n >= all - 1) send("Фото: посмотрели все снимки");
      }, 1200);
    }
    ps.addEventListener("click", touched);                // a tap, a click, Enter, and the end of a drag; the last print is seen while it still lies in the pile
  });
})();
